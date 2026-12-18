import { polishWeird } from "@/lib/ai/appropriateness-reviewer";
import { runAccountResearcher } from "@/lib/ai/account-researcher";
import { runCreativeDirector } from "@/lib/ai/creative-director";
import { runDecisionMakerFinder } from "@/lib/ai/decision-maker-finder";
import { findVendorOptions } from "@/lib/ai/gift-sourcer";
import { runInterestResearcher } from "@/lib/ai/interest-researcher";
import { runOutreachWriter } from "@/lib/ai/outreach-writer";
import { runProductAnalyst } from "@/lib/ai/product-analyst";
import type { DB } from "@/lib/db/index";
import {
  addSource,
  consumeSimulatedFailure,
  getAccount,
  getApprovedProfile,
  getGift,
  getProfile,
  getProspect,
  getSettings,
  listGifts,
  listInterests,
  listProfiles,
  listSources,
  logActivity,
  replaceActiveGifts,
  replaceSources,
  replaceVendors,
  saveAccount,
  saveDraft,
  saveInterest,
  saveProfile,
  saveProspect,
  clearProspectResearch,
} from "@/lib/db/queries";
import { buildGiftConcepts } from "@/lib/demo/gifts";
import {
  ambiguousPerson,
  DEMO_MICHAEL_ID,
  demoInterests,
  demoPeople,
  demoSources,
  isNorthlineInput,
  isRelayInput,
  relayIntelligence,
} from "@/lib/demo/fixtures";
import { GIFT_TEMPLATES } from "@/lib/demo/templates";
import { AppError } from "@/lib/errors";
import { renderOutreach } from "@/lib/outreach/render";
import { assessAppropriateness, passesHardRules } from "@/lib/scoring/appropriateness";
import { scoreThoughtfulness } from "@/lib/scoring/thoughtfulness";
import { accountQuery, decisionMakerQueries, discoverQuery, interestQueries, productQuery, sourcingQuery } from "@/lib/search/queries";
import { tavilySearch, type SearchHit } from "@/lib/search/tavily";
import { createId, initials, nowIso, surnameOf } from "@/lib/utils";
import type { GiftConcept, ProductProfile, StreamEvent } from "@/types/domain";
import { assertProspectApproved, assertUsableInterests } from "@/lib/workflow/gates";

type Send = (event: StreamEvent) => void;

function text(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === "string" ? value.trim() : "";
}

function num(body: Record<string, unknown>, key: string, fallback: number) {
  const value = body[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function stop(isCancelled: () => boolean) {
  if (isCancelled()) throw new AppError("Research was cancelled.", "CANCELLED");
}

function guard(db: DB) {
  if (consumeSimulatedFailure(db)) {
    throw new AppError("Simulated provider failure. Nothing was sent. You can retry.", "PROVIDER");
  }
}

function asHits(sources: Array<{ id: string; title: string; url: string; excerpt: string }>): SearchHit[] {
  return sources.map((source) => ({ ...source, publishedAt: null, query: "saved" }));
}

export async function runResearch(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  const action = text(body, "action");
  try {
    if (action === "analyze-product") await analyzeProduct(db, body, send, isCancelled);
    else if (action === "research-account") await researchAccount(db, body, send, isCancelled);
    else if (action === "discover-accounts") await discoverAccounts(db, body, send, isCancelled);
    else if (action === "find-people") await findPeople(db, body, send, isCancelled);
    else if (action === "research-interests") await researchInterests(db, body, send, isCancelled);
    else if (action === "generate-gifts") await generateGifts(db, body, send, isCancelled);
    else if (action === "source-gift") await sourceGift(db, body, send, isCancelled);
    else if (action === "write-outreach") await writeOutreach(db, body, send, isCancelled);
    else if (action === "weird") await explainWeird(db, body, send, isCancelled);
    else throw new AppError("Unknown research action.", "VALIDATION", false);
    send({ type: "result", action });
    send({ type: "done" });
  } catch (error) {
    const app = error instanceof AppError ? error : new AppError(error instanceof Error ? error.message : "Research failed.", "PROVIDER");
    send({ type: "error", message: app.message, code: app.code, recoverable: app.recoverable });
    send({ type: "done" });
  }
}

async function analyzeProduct(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const input = {
    id: text(body, "profileId") || createId("product"),
    companyName: text(body, "companyName"),
    website: text(body, "website"),
    productName: text(body, "productName"),
    description: text(body, "description"),
    contractValue: num(body, "contractValue", 0),
    currency: text(body, "currency") || settings.currency,
    geography: text(body, "geography"),
    industries: text(body, "industries").split(",").map((item) => item.trim()).filter(Boolean),
    companySize: text(body, "companySize"),
    giftBudget: num(body, "giftBudget", 150),
    additionalContext: text(body, "additionalContext"),
  };
  if (!input.companyName && !input.website) throw new AppError("Enter a company name or website.", "VALIDATION");

  if (settings.mode === "demo") {
    send({ type: "step", id: "sample", label: "Loading the simulated RelayOps profile", status: "active" });
    stop(isCancelled);
    if (!isRelayInput(input) && input.companyName) {
      throw new AppError("Demo mode only includes RelayOps. It will not invent another company. Switch to Live mode to analyze a real website.", "EMPTY");
    }
    const saved = persistProfile(db, input, relayIntelligence, true);
    rememberSource(db, saved.id, demoSources[0], true);
    send({ type: "step", id: "sample", label: "Loaded simulated product intelligence", status: "complete", detail: "Marked simulated", sourceCount: 1 });
    logActivity(db, { type: "product", message: "Loaded the simulated RelayOps product profile.", entityType: "product", entityId: saved.id });
    return;
  }

  const sources: SearchHit[] = [];
  const supplied = [input.description, input.additionalContext].filter(Boolean).join("\n");
  if (supplied) {
    sources.push({ id: "user-input", title: "Information you provided", url: "", excerpt: supplied.slice(0, 1200), publishedAt: null, query: "user" });
  }

  if (settings.mode === "live") {
    if (!process.env.TAVILY_API_KEY) {
      throw new AppError("TAVILY_API_KEY is missing. Live research was not replaced with sample data.", "CONFIG");
    }
    send({ type: "step", id: "search", label: "Searching public information about the business", status: "active" });
    stop(isCancelled);
    const hits = await tavilySearch(db, productQuery(input), input.id);
    sources.push(...hits);
    send({ type: "step", id: "search", label: "Public search finished", status: "complete", sourceCount: hits.length });
  } else {
    send({ type: "step", id: "assisted", label: "Assisted mode is using only what you typed", status: "complete" });
    if (!supplied) throw new AppError("Assisted mode needs a product description. It does not search the web.", "VALIDATION");
  }

  if (sources.length === 0) {
    throw new AppError("No public sources were retrieved. Add a description or try again. Nothing was invented.", "EMPTY");
  }

  send({ type: "step", id: "read", label: "Understanding your product", status: "active" });
  stop(isCancelled);
  const intelligence = await runProductAnalyst(db, { ...input, context: input.additionalContext, sources });
  const saved = persistProfile(db, input, intelligence, false);
  replaceSources(db, { productProfileId: saved.id }, sources.map((source) => ({
    ...source,
    prospectId: null,
    accountId: null,
    productProfileId: saved.id,
    isSimulated: false,
    identityMatch: "not_applicable" as const,
  })));
  send({ type: "step", id: "read", label: "Product intelligence is ready for your edits", status: "complete", sourceCount: sources.length });
  logActivity(db, { type: "product", message: `Analyzed ${saved.companyName} in ${settings.mode} mode.`, entityType: "product", entityId: saved.id });
}

function persistProfile(db: DB, input: {
  id: string;
  companyName: string;
  website: string;
  productName: string;
  description: string;
  contractValue: number;
  currency: string;
  geography: string;
  industries: string[];
  companySize: string;
  giftBudget: number;
  additionalContext: string;
}, intelligence: ProductProfile["intelligence"], isDemo: boolean) {
  return saveProfile(db, {
    id: input.id,
    companyName: input.companyName || "RelayOps",
    website: input.website || "https://relayops.example",
    productName: input.productName || input.companyName || "RelayOps",
    description: input.description,
    contractValue: input.contractValue || null,
    currency: input.currency,
    geography: input.geography,
    industries: input.industries,
    companySize: input.companySize,
    giftBudget: input.giftBudget,
    additionalContext: input.additionalContext,
    intelligence,
    status: "draft",
    isDemo,
  });
}

function rememberSource(db: DB, profileId: string, source: { id: string; title: string; url: string; excerpt: string; query: string }, simulated: boolean) {
  addSource(db, {
    id: `${source.id}-${profileId}`,
    prospectId: null,
    accountId: null,
    productProfileId: profileId,
    title: source.title,
    url: source.url,
    excerpt: source.excerpt,
    publishedAt: null,
    isSimulated: simulated,
    query: source.query,
    identityMatch: "not_applicable",
  });
}

async function researchAccount(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const name = text(body, "name");
  const website = text(body, "website");
  const location = text(body, "location");
  const context = text(body, "context");
  if (!name && !website) throw new AppError("Enter a company name or website.", "VALIDATION");
  const profile = getApprovedProfile(db);

  if (settings.mode === "demo") {
    send({ type: "step", id: "sample", label: "Checking the simulated account library", status: "active" });
    if (!isNorthlineInput({ name, website })) {
      throw new AppError("Demo mode will not invent a company. Load Northline Logistics or switch to Live mode.", "EMPTY");
    }
    saveKnownNorthline(db, profile?.id ?? null, context);
    send({ type: "step", id: "sample", label: "Loaded simulated Northline Logistics", status: "complete", detail: "Simulated source", sourceCount: 1 });
    return;
  }

  const sources: SearchHit[] = [];
  if (context) {
    sources.push({ id: "user-input", title: "Information you provided", url: "", excerpt: context.slice(0, 1200), publishedAt: null, query: "user" });
  }
  if (settings.mode === "live") {
    if (!process.env.TAVILY_API_KEY) throw new AppError("TAVILY_API_KEY is missing. No fictional account was created.", "CONFIG");
    send({ type: "step", id: "search", label: "Searching public information about the account", status: "active" });
    stop(isCancelled);
    const hits = await tavilySearch(db, accountQuery({ name, website, location }));
    sources.push(...hits);
    send({ type: "step", id: "search", label: "Account search finished", status: "complete", sourceCount: hits.length });
  } else if (!context) {
    throw new AppError("Assisted mode needs your notes about the account. It does not search the web.", "VALIDATION");
  }

  send({ type: "step", id: "read", label: "Reading public evidence", status: "active" });
  stop(isCancelled);
  const companies = sources.some((source) => source.id !== "user-input") || settings.mode === "assisted"
    ? await runAccountResearcher(db, {
        instructions: `Research this specific company. Name: ${name}. Website: ${website}. Location: ${location}.`,
        productSummary: profile?.intelligence?.summary ?? profile?.description ?? "",
        sources,
      })
    : [];
  const company = companies[0];
  const id = createId("account");
  saveAccount(db, {
    id,
    productProfileId: profile?.id ?? null,
    name: company?.name || name || "Unknown",
    website: company?.website || website,
    location,
    industry: company?.industry || "Unknown",
    headquarters: company?.headquarters || location || "Unknown",
    estimatedSize: company?.estimatedSize || "Unknown",
    description: company?.description || "Unknown",
    developments: company?.developments || [],
    whyFit: company?.whyFit || "Unknown — not enough public evidence.",
    buyingTriggers: company?.buyingTriggers || [],
    context,
    pipelineStage: "account_identified",
    isDemo: false,
  });
  replaceSources(db, { accountId: id }, sources.map((source) => ({
    ...source,
    prospectId: null,
    accountId: id,
    productProfileId: profile?.id ?? null,
    isSimulated: false,
    identityMatch: "not_applicable" as const,
  })));
  send({ type: "step", id: "read", label: company ? "Account brief is ready" : "No supported company facts were found", status: "complete", sourceCount: sources.length });
  logActivity(db, { type: "account", message: `Researched ${name || website}.`, entityType: "account", entityId: id });
}

function saveKnownNorthline(db: DB, profileId: string | null, context: string) {
  saveAccount(db, {
    id: "demo-account-northline",
    productProfileId: profileId,
    name: "Northline Logistics",
    website: "https://northline.example",
    location: "Toronto, Canada",
    industry: "Logistics",
    headquarters: "Toronto, Canada",
    estimatedSize: "350 employees",
    description: "A fictional Toronto distribution company with three facilities. Every fact in this account is simulated.",
    developments: ["Operating three distribution facilities."],
    whyFit: "Three sites and manual reporting match the sample product. This is simulated.",
    buyingTriggers: ["Multi-site fulfillment"],
    context,
    pipelineStage: "account_identified",
    isDemo: true,
  });
  addSource(db, {
    id: `src-northline-about-${Date.now()}`,
    prospectId: null,
    accountId: "demo-account-northline",
    productProfileId: profileId,
    title: "Northline Logistics company profile (simulated)",
    url: "demo://northline/about",
    excerpt: "Northline Logistics is a Toronto distribution company with 350 employees and three facilities.",
    publishedAt: null,
    isSimulated: true,
    query: "demo sample",
    identityMatch: "not_applicable",
  });
  logActivity(db, { type: "account", message: "Loaded simulated Northline Logistics.", entityType: "account", entityId: "demo-account-northline" });
}

async function discoverAccounts(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const industry = text(body, "industry");
  const geography = text(body, "geography");
  const companySize = text(body, "companySize");
  const characteristics = text(body, "characteristics");
  const profile = getApprovedProfile(db);
  if (settings.mode === "demo") {
    send({ type: "step", id: "sample", label: "Demo mode does not invent companies", status: "active" });
    const blob = `${industry} ${characteristics}`.toLowerCase();
    if (blob && !/logist|distribut|warehouse|3pl|supply/.test(blob)) {
      throw new AppError("No sample account matches that search. Demo mode will not invent companies.", "EMPTY");
    }
    saveKnownNorthline(db, profile?.id ?? null, characteristics);
    send({ type: "step", id: "sample", label: "Showing the one simulated logistics account", status: "complete", sourceCount: 1 });
    return;
  }
  if (settings.mode !== "live") {
    throw new AppError("Account discovery needs Live mode and Tavily. Assisted mode does not search the web.", "VALIDATION");
  }
  send({ type: "step", id: "search", label: "Searching for relevant companies", status: "active" });
  stop(isCancelled);
  const hits = await tavilySearch(db, discoverQuery({ industry, geography, companySize, characteristics }));
  send({ type: "step", id: "search", label: "Search finished", status: "complete", sourceCount: hits.length });
  if (hits.length === 0) throw new AppError("No public results came back. Nothing was invented.", "EMPTY");
  send({ type: "step", id: "read", label: "Extracting companies named in the results", status: "active" });
  const companies = await runAccountResearcher(db, {
    instructions: `Suggest up to five real companies from the sources for ${companySize} ${industry} in ${geography}. Characteristics: ${characteristics}`,
    productSummary: profile?.intelligence?.summary ?? "",
    sources: hits,
  });
  if (companies.length === 0) throw new AppError("The results did not name a company we can support. Nothing was invented.", "EMPTY");
  for (const company of companies) {
    const id = createId("account");
    saveAccount(db, {
      id,
      productProfileId: profile?.id ?? null,
      name: company.name,
      website: company.website || "",
      location: geography,
      industry: company.industry || industry || "Unknown",
      headquarters: company.headquarters,
      estimatedSize: company.estimatedSize,
      description: company.description,
      developments: company.developments,
      whyFit: company.whyFit,
      buyingTriggers: company.buyingTriggers,
      context: characteristics,
      pipelineStage: "account_identified",
      isDemo: false,
    });
    const cited = hits.filter((hit) => company.sourceIds.includes(hit.id));
    replaceSources(db, { accountId: id }, cited.map((source) => ({
      ...source,
      prospectId: null,
      accountId: id,
      productProfileId: profile?.id ?? null,
      isSimulated: false,
      identityMatch: "not_applicable" as const,
    })));
  }
  send({ type: "step", id: "read", label: `Prepared ${companies.length} supported accounts`, status: "complete", sourceCount: hits.length });
}

async function findPeople(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const account = getAccount(db, text(body, "accountId"));
  if (!account) throw new AppError("Choose an account first.", "VALIDATION");
  const profile = account.productProfileId ? getProfile(db, account.productProfileId) : getApprovedProfile(db);
  const titles = profile?.intelligence?.decisionMakerTitles ?? [];

  if (settings.mode === "demo") {
    send({ type: "step", id: "sample", label: "Loading simulated decision-makers", status: "active" });
    if (!account.isDemo && !isNorthlineInput(account)) {
      throw new AppError("Demo mode has decision-makers only for Northline Logistics.", "EMPTY");
    }
    persistDemoPeople(db, account.id);
    send({ type: "step", id: "sample", label: "Ranked the simulated leadership list", status: "complete", detail: "One similar name was held for review", sourceCount: 4 });
    send({ type: "step", id: "wait", label: "Waiting for your approval", status: "pending" });
    return;
  }

  const notes = text(body, "notes");
  const sources: SearchHit[] = [];
  if (notes) {
    sources.push({ id: "user-input", title: "Notes you provided", url: "", excerpt: notes.slice(0, 1500), publishedAt: null, query: "user" });
  }
  if (settings.mode === "live") {
    if (!process.env.TAVILY_API_KEY) throw new AppError("TAVILY_API_KEY is missing. No names were invented.", "CONFIG");
    const queries = decisionMakerQueries(account.name, titles);
    send({ type: "step", id: "search", label: "Searching leadership information", status: "active" });
    let count = 0;
    for (const query of queries) {
      stop(isCancelled);
      const hits = await tavilySearch(db, query, account.id);
      sources.push(...hits);
      count += hits.length;
    }
    send({ type: "step", id: "search", label: "Leadership search finished", status: "complete", sourceCount: count });
  } else if (!notes) {
    throw new AppError("Assisted mode needs names and titles you already know. It will not invent people.", "VALIDATION");
  }

  send({ type: "step", id: "rank", label: "Checking current titles and ranking buyers", status: "active" });
  stop(isCancelled);
  const found = await runDecisionMakerFinder(db, {
    company: account.name,
    productSummary: profile?.intelligence?.summary ?? profile?.description ?? "",
    titles,
    sources,
    manualNotes: notes,
  });
  for (const person of found.people) {
    const id = createId("prospect");
    saveProspect(db, {
      id,
      accountId: account.id,
      name: person.name,
      title: person.title,
      department: person.department,
      seniority: person.seniority,
      buyerRole: person.buyerRole,
      location: person.location || account.headquarters,
      buyerFit: person.buyerFit,
      evidenceConfidence: person.identityStatus === "verified" ? "medium" : "low",
      recommendedFirstContact: person.identityStatus === "verified" && person.recommendedFirstContact,
      whyThisPerson: person.whyThisPerson,
      whyNow: person.whyNow,
      purchasingRole: person.purchasingRole,
      painPoints: person.painPoints,
      uncertainties: person.uncertainties,
      approvalStatus: "discovered",
      researchStatus: "not_started",
      identityStatus: person.identityStatus,
      pipelineStage: "decision_maker_identified",
      archived: false,
      actualSpend: null,
      outcomeNote: "",
      isDemo: false,
    });
    for (const source of sources.filter((item) => person.sourceIds.includes(item.id))) {
      addSource(db, {
        ...source,
        id: `${source.id}-${id}`,
        prospectId: id,
        accountId: account.id,
        productProfileId: profile?.id ?? null,
        isSimulated: false,
        identityMatch: person.identityStatus,
      });
    }
  }
  const verified = found.people.filter((person) => person.identityStatus === "verified").length;
  send({
    type: "step",
    id: "rank",
    label: verified ? "Decision-makers are ready for your review" : "No verified person was named in the sources",
    status: "complete",
    detail: found.idealTitles.length ? `Ideal titles: ${found.idealTitles.join(", ")}` : undefined,
    sourceCount: sources.length,
  });
  send({ type: "step", id: "wait", label: "Waiting for your approval", status: "pending" });
  logActivity(db, { type: "people", message: `Decision-maker research for ${account.name} found ${verified} verified people.`, entityType: "account", entityId: account.id });
}

function ensureDemoInterests(db: DB, prospectId: string) {
  if (listInterests(db, prospectId).length > 0) return;
  for (const interest of demoInterests) {
    saveInterest(db, {
      id: interest.id,
      prospectId,
      name: interest.name,
      category: interest.category,
      description: interest.description,
      evidenceSummary: interest.evidenceSummary,
      signalCount: interest.signalCount,
      evidenceStrength: interest.confidence,
      confidence: interest.confidence,
      identityMatch: interest.identityMatch,
      giftingSuitability: interest.suitability,
      approvalStatus: "pending",
      isDemo: true,
      evidence: interest.sourceIds.map((sourceId, index) => ({
        id: `${interest.id}-ev-${index}`,
        sourceId,
        excerpt: demoSources.find((source) => source.id === sourceId)?.excerpt ?? "",
        independent: true,
      })),
    });
  }
}

function persistDemoPeople(db: DB, accountId: string) {
  for (const person of [...demoPeople, ambiguousPerson]) {
    saveProspect(db, {
      id: person.id,
      accountId,
      name: person.name,
      title: person.title,
      department: person.department,
      seniority: person.seniority,
      buyerRole: person.buyerRole,
      location: person.location,
      buyerFit: person.buyerFit,
      evidenceConfidence: person.evidenceConfidence,
      recommendedFirstContact: person.recommendedFirstContact,
      whyThisPerson: person.whyThisPerson,
      whyNow: person.whyNow,
      purchasingRole: person.purchasingRole,
      painPoints: person.painPoints,
      uncertainties: person.uncertainties,
      approvalStatus: person.id === "demo-prospect-michael" ? "approved" : "discovered",
      researchStatus: person.id === "demo-prospect-michael" ? "complete" : "not_started",
      identityStatus: person.identityStatus,
      pipelineStage: person.id === "demo-prospect-michael" ? "interests_researched" : "decision_maker_identified",
      archived: false,
      actualSpend: null,
      outcomeNote: "",
      isDemo: true,
    });
  }
}

async function researchInterests(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const prospect = getProspect(db, text(body, "prospectId"));
  if (!prospect) throw new AppError("That prospect no longer exists.", "VALIDATION");
  if (body.approve === true) {
    saveProspect(db, { ...prospect, approvalStatus: "approved", pipelineStage: "prospect_approved", updatedAt: prospect.updatedAt });
  }
  const fresh = getProspect(db, prospect.id)!;
  assertProspectApproved(fresh);
  const account = getAccount(db, fresh.accountId);

  if (settings.mode === "demo") {
    send({ type: "step", id: "sample", label: "Loading simulated public interests", status: "active" });
    if (fresh.id !== DEMO_MICHAEL_ID) {
      throw new AppError("The sample only includes interest research for Michael Chen. Add interests manually for anyone else. No interests were invented.", "EMPTY");
    }
    ensureDemoInterests(db, fresh.id);
    saveProspect(db, { ...getProspect(db, fresh.id)!, researchStatus: "complete", pipelineStage: "interests_researched" });
    send({ type: "step", id: "sample", label: "Simulated interests are ready for approval", status: "complete", detail: "Formula 1 is a weak repost", sourceCount: 4 });
    send({ type: "step", id: "wait", label: "Waiting for you to approve interests", status: "pending" });
    return;
  }

  const notes = text(body, "notes");
  const sources: SearchHit[] = listSources(db, { prospectId: fresh.id }).map((source) => ({
    id: source.id,
    title: source.title,
    url: source.url,
    excerpt: source.excerpt,
    publishedAt: source.publishedAt,
    query: source.query,
  }));
  if (notes) {
    sources.push({ id: createId("src"), title: "Public text you supplied", url: text(body, "sourceUrl"), excerpt: notes.slice(0, 1500), publishedAt: null, query: "user" });
  }
  if (settings.mode === "live") {
    if (!process.env.TAVILY_API_KEY) throw new AppError("TAVILY_API_KEY is missing. No interests were invented.", "CONFIG");
    send({ type: "step", id: "search", label: "Researching publicly shared interests", status: "active" });
    let count = 0;
    for (const query of interestQueries(fresh.name, account?.name ?? "")) {
      stop(isCancelled);
      const hits = await tavilySearch(db, query, fresh.id);
      sources.push(...hits);
      count += hits.length;
    }
    send({ type: "step", id: "search", label: "Interest search finished", status: "complete", sourceCount: count });
  } else if (!notes) {
    throw new AppError("Assisted mode needs a public excerpt or profile note you paste in. It will not browse.", "VALIDATION");
  }

  send({ type: "step", id: "evidence", label: "Checking identity and supporting evidence", status: "active" });
  stop(isCancelled);
  const evaluated = await runInterestResearcher(db, {
    name: fresh.name,
    title: fresh.title,
    company: account?.name ?? "",
    notes,
    sources,
  });
  clearProspectResearch(db, fresh.id);
  replaceSources(
    db,
    { prospectId: fresh.id },
    sources.map((source) => ({
      ...source,
      prospectId: fresh.id,
      accountId: fresh.accountId,
      productProfileId: null,
      isSimulated: false,
      identityMatch: evaluated.uncertain.includes(source.id) ? ("uncertain" as const) : ("verified" as const),
    })),
  );
  evaluated.interests.forEach((interest, index) => {
    const id = createId("interest");
    saveInterest(db, {
      id,
      prospectId: fresh.id,
      name: interest.name,
      category: interest.category,
      description: interest.description,
      evidenceSummary: interest.evidenceSummary,
      signalCount: interest.signalCount,
      evidenceStrength: interest.confidence,
      confidence: interest.confidence,
      identityMatch: "verified",
      giftingSuitability: interest.giftingSuitability as "suitable" | "review" | "unsuitable",
      approvalStatus: "pending",
      isDemo: false,
      evidence: interest.sourceIds.map((sourceId, evidenceIndex) => ({
        id: `${id}-${evidenceIndex}`,
        sourceId,
        excerpt: interest.excerpts[evidenceIndex] ?? "",
        independent: true,
      })),
    });
    void index;
  });
  saveProspect(db, { ...getProspect(db, fresh.id)!, researchStatus: "complete", pipelineStage: "interests_researched" });
  send({
    type: "step",
    id: "evidence",
    label: evaluated.interests.length ? "Interests are ready for your approval" : "No sufficiently supported interest was found",
    status: "complete",
    detail: evaluated.uncertain.length ? `${evaluated.uncertain.length} sources were held back as uncertain identity matches.` : undefined,
    sourceCount: sources.length,
  });
  send({ type: "step", id: "wait", label: "Waiting for you to approve interests", status: "pending" });
}

async function generateGifts(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const prospect = getProspect(db, text(body, "prospectId"));
  if (!prospect) throw new AppError("Choose a prospect first.", "VALIDATION");
  assertProspectApproved(prospect);
  const interests = assertUsableInterests(listInterests(db, prospect.id));
  const budget = num(body, "budget", settings.currency === "CAD" ? 150 : 150);
  const currency = text(body, "currency") || settings.currency;
  const policy = (text(body, "policy") || settings.giftingPolicy) as "unknown" | "allowed" | "prohibited";
  const physical = (text(body, "physical") || "either") as "physical" | "digital" | "either";
  const excluded = text(body, "excluded").split(",").map((item) => item.trim()).filter(Boolean);
  const engine = text(body, "engine");
  const useLocal = settings.mode === "demo" || engine === "local";

  send({ type: "step", id: "ideas", label: useLocal ? "Building concepts from local templates" : "Developing creative concepts", status: "active" });
  stop(isCancelled);

  let concepts: Array<Omit<GiftConcept, "createdAt" | "updatedAt">> = [];
  let removed: string[] = [];
  if (useLocal) {
    const built = buildGiftConcepts({
      prospectId: prospect.id,
      prospectName: prospect.name,
      initials: initials(prospect.name),
      interests: interests.map((interest) => ({ id: interest.id, name: interest.name, confidence: interest.confidence })),
      budget,
      currency,
      policy,
      excluded,
      physical,
      isDemo: settings.mode === "demo",
      idFor: (key) => createId(`gift-${key}`),
    });
    concepts = built.concepts;
    removed = built.removed;
  } else {
    const creative = await runCreativeDirector(db, {
      name: prospect.name,
      title: prospect.title,
      company: getAccount(db, prospect.accountId)?.name ?? "",
      interests: interests.map((interest) => ({ name: interest.name, confidence: interest.confidence, summary: interest.evidenceSummary })),
      budget,
      currency,
      policy,
      country: text(body, "country") || settings.deliveryCountry,
      creativity: text(body, "creativity") || "thoughtful",
      physical,
      tone: text(body, "register") || "professional",
      excluded: excluded.join(", "),
      instructions: text(body, "instructions"),
    });
    const mapped = mapCreativeConcepts({ creative: creative.concepts, prospect, interests, budget, currency, policy, isDemo: false });
    concepts = mapped.concepts;
    removed = mapped.removed;
  }

  if (concepts.length === 0) {
    throw new AppError(removed[0] ?? "No concept fit the budget, policy, and approved interests.", "EMPTY");
  }
  replaceActiveGifts(db, prospect.id, concepts);
  saveProspect(db, { ...getProspect(db, prospect.id)!, pipelineStage: "gift_shortlisted" });
  send({
    type: "step",
    id: "ideas",
    label: `Prepared ${concepts.length} concepts`,
    status: "complete",
    detail: removed.slice(0, 2).join(" "),
  });
  logActivity(db, { type: "gifts", message: `Prepared ${concepts.length} gift concepts for ${prospect.name}.`, entityType: "prospect", entityId: prospect.id });
}

function mapCreativeConcepts(input: {
  creative: Array<{
    name: string;
    description: string;
    interestName: string;
    personalization: string;
    why: string;
    costMin: number;
    costMax: number;
    customization: string;
    sourcingQuery: string;
    previewType: GiftConcept["previewType"];
    originality: number;
    base: "comfortable" | "review_recommended" | "too_personal";
    awkwardness: string;
    weird: string;
    note: string;
    freeAlternative: string;
    riskFlags: string[];
    slot: string;
    physical: boolean;
  }>;
  prospect: { id: string; name: string };
  interests: Array<{ id: string; name: string; confidence: "high" | "medium" | "low" }>;
  budget: number;
  currency: string;
  policy: "unknown" | "allowed" | "prohibited";
  isDemo: boolean;
}) {
  const removed: string[] = [];
  const concepts: Array<Omit<GiftConcept, "createdAt" | "updatedAt">> = [];
  for (const concept of input.creative) {
    const interest = input.interests.find((item) => item.name.toLowerCase() === concept.interestName.toLowerCase()) ?? (concept.slot === "free" ? input.interests[0] : undefined);
    if (!interest) {
      removed.push(`${concept.name} did not match an approved interest.`);
      continue;
    }
    const appropriateness = assessAppropriateness({
      base: concept.base,
      confidence: interest.confidence,
      costMin: concept.costMin,
      budget: input.budget,
      policy: input.policy,
      sensitive: false,
    });
    if (!passesHardRules({ appropriateness, costMin: concept.costMin, budget: input.budget, policy: input.policy })) {
      removed.push(`${concept.name} was removed by budget or policy rules.`);
      continue;
    }
    const thoughtfulness = scoreThoughtfulness({
      confidence: interest.confidence,
      tiedToApprovedInterest: true,
      originality: concept.originality,
      appropriateness,
      costMin: concept.costMin,
      costMax: concept.costMax,
      budget: input.budget,
    });
    concepts.push({
      id: createId("gift"),
      prospectId: input.prospect.id,
      templateKey: concept.slot,
      name: concept.name,
      description: concept.description,
      interestId: interest.id,
      interestName: interest.name,
      personalization: concept.personalization,
      whyResonates: concept.why,
      costMin: concept.costMin,
      costMax: concept.costMax,
      currency: input.currency,
      customization: concept.customization,
      sourcingQuery: concept.sourcingQuery,
      thoughtfulness,
      appropriateness,
      awkwardness: concept.awkwardness,
      riskFlags: input.policy === "unknown" && concept.costMin > 0 ? ["Verify the gifting policy before anything is purchased.", ...concept.riskFlags] : concept.riskFlags,
      note: concept.note,
      freeAlternative: concept.freeAlternative,
      weirdExplanation: concept.weird,
      previewType: concept.previewType,
      previewConfig: {
        surname: surnameOf(input.prospect.name),
        number: "22",
        primary: "#245745",
        secondary: "#F4F1EA",
        title: interest.name,
        subtitle: "Concept preview",
        initials: initials(input.prospect.name),
      },
      slot: concept.slot,
      shortlisted: false,
      rejected: false,
      selected: false,
      active: true,
      isDemo: input.isDemo,
    });
  }
  void GIFT_TEMPLATES;
  return { concepts: concepts.slice(0, 6), removed };
}

async function sourceGift(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const gift = getGift(db, text(body, "conceptId"));
  if (!gift) throw new AppError("Choose a concept first.", "VALIDATION");
  send({ type: "step", id: "shop", label: "Looking for purchasing options", status: "active" });
  stop(isCancelled);
  const query = gift.sourcingQuery || sourcingQuery({
    concept: gift.name,
    country: text(body, "country") || settings.deliveryCountry,
    budget: num(body, "budget", gift.costMax),
    currency: gift.currency,
    customization: gift.customization,
  });
  const live = settings.mode === "live" && Boolean(gift.sourcingQuery);
  const vendors = await findVendorOptions(db, { query, conceptId: gift.id, currency: gift.currency, country: settings.deliveryCountry, live });
  replaceVendors(db, gift.id, vendors);
  send({ type: "step", id: "shop", label: vendors.some((vendor) => vendor.kind === "listing") ? "Listing links are ready" : "Showing search links. Prices were not verified.", status: "complete", sourceCount: vendors.length });
}

async function writeOutreach(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const prospect = getProspect(db, text(body, "prospectId"));
  if (!prospect) throw new AppError("Choose a prospect first.", "VALIDATION");
  const conceptId = text(body, "conceptId");
  const gift = conceptId ? getGift(db, conceptId) : null;
  const giftFree = body.giftFree === true || !gift;
  const format = (text(body, "format") || "email") as "note" | "email" | "linkedin" | "permission";
  const tone = (text(body, "tone") || "professional") as "casual" | "professional" | "warm" | "founder" | "direct";
  const profile = getApprovedProfile(db);
  const interest = gift ? listInterests(db, prospect.id).find((item) => item.id === gift.interestId) : null;
  send({ type: "step", id: "write", label: "Writing outreach for you to edit", status: "active" });
  stop(isCancelled);
  let variants: string[] = [];
  if (settings.mode === "demo" || !process.env.GROQ_API_KEY) {
    if (settings.mode !== "demo" && !process.env.GROQ_API_KEY) {
      throw new AppError("GROQ_API_KEY is missing, so a live message was not generated. Switch to Demo mode or add the key.", "CONFIG");
    }
    variants = renderOutreach({
      format,
      tone,
      name: prospect.name,
      company: getAccount(db, prospect.accountId)?.name ?? "",
      sender: settings.userName,
      product: profile?.productName ?? "the product",
      interest: interest?.name ?? null,
      evidence: interest?.evidenceSummary ?? null,
      gift: gift?.name ?? null,
      giftFree,
    }).variants;
  } else {
    variants = await runOutreachWriter(db, {
      format,
      tone,
      name: prospect.name,
      company: getAccount(db, prospect.accountId)?.name ?? "",
      sender: settings.userName,
      product: profile?.productName ?? "the product",
      interest: interest?.name ?? "",
      evidence: interest?.evidenceSummary ?? "",
      gift: gift?.name ?? "",
      giftFree,
    });
    if (variants.length < 3) {
      const local = renderOutreach({
        format,
        tone,
        name: prospect.name,
        company: getAccount(db, prospect.accountId)?.name ?? "",
        sender: settings.userName,
        product: profile?.productName ?? "the product",
        interest: interest?.name ?? null,
        evidence: interest?.evidenceSummary ?? null,
        gift: gift?.name ?? null,
        giftFree,
      }).variants;
      variants = [...variants, ...local].slice(0, 3);
    }
  }
  const id = text(body, "draftId") || createId("draft");
  saveDraft(db, {
    id,
    prospectId: prospect.id,
    conceptId: gift?.id ?? null,
    format,
    tone,
    body: variants[0] ?? "",
    variants,
    giftFree,
  });
  send({ type: "step", id: "write", label: "Three drafts are ready to edit", status: "complete" });
  void nowIso;
  void listProfiles;
  void listGifts;
  void asHits;
}

async function explainWeird(db: DB, body: Record<string, unknown>, send: Send, isCancelled: () => boolean) {
  guard(db);
  const settings = getSettings(db);
  const gift = getGift(db, text(body, "conceptId"));
  if (!gift) throw new AppError("Choose a concept first.", "VALIDATION");
  send({ type: "step", id: "weird", label: "Considering how this could feel", status: "active" });
  stop(isCancelled);
  let explanation = gift.weirdExplanation;
  if (settings.mode !== "demo" && process.env.GROQ_API_KEY) {
    explanation = await polishWeird(db, {
      verdict: gift.appropriateness,
      localExplanation: gift.weirdExplanation,
      gift: gift.name,
      interest: gift.interestName,
      alternative: gift.freeAlternative,
    });
  }
  send({ type: "step", id: "weird", label: explanation, status: "complete" });
}
