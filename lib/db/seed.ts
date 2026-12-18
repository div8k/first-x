import type { DB } from "@/lib/db/index";
import {
  DEMO_ACCOUNT_ID,
  DEMO_MICHAEL_ID,
  DEMO_PRODUCT_ID,
  ambiguousPerson,
  demoInterests,
  demoPeople,
  demoSources,
  relayIntelligence,
} from "@/lib/demo/fixtures";
import { logActivity, saveAccount, saveInterest, saveProfile, saveProspect, wipeAll } from "@/lib/db/queries";
import * as schema from "@/lib/db/schema";
import { nowIso } from "@/lib/utils";
import { eq } from "drizzle-orm";

export function seedDemo(db: DB) {
  const stamp = nowIso();
  wipeAll(db);
  saveProfile(db, {
    id: DEMO_PRODUCT_ID,
    companyName: "RelayOps",
    website: "https://relayops.example",
    productName: "RelayOps",
    description:
      "AI-powered warehouse operations software that helps distribution businesses optimize picking routes, reduce manual reporting, and identify fulfillment bottlenecks.",
    contractValue: 40000,
    currency: "CAD",
    geography: "Canada",
    industries: ["Logistics", "Distribution"],
    companySize: "Mid-market",
    giftBudget: 150,
    additionalContext: "Sample seller used for the First X demonstration. Not a live company.",
    intelligence: relayIntelligence,
    status: "approved",
    isDemo: true,
  });

  saveAccount(db, {
    id: DEMO_ACCOUNT_ID,
    productProfileId: DEMO_PRODUCT_ID,
    name: "Northline Logistics",
    website: "https://northline.example",
    location: "Toronto, Canada",
    industry: "Logistics",
    headquarters: "Toronto, Canada",
    estimatedSize: "350 employees",
    description: "A fictional Toronto distribution company with three facilities. Every fact in this account is simulated.",
    developments: ["Operating three distribution facilities.", "Public sample notes describe pressure on fulfillment performance."],
    whyFit: "Three sites and a manual reporting habit match the problems RelayOps is designed around. This reason is part of the sample, not live research.",
    buyingTriggers: ["Multi-site fulfillment", "Manual shift reporting"],
    context: "Sample account",
    pipelineStage: "decision_maker_identified",
    isDemo: true,
  });

  for (const source of demoSources) {
    db.insert(schema.researchSources)
      .values({
        id: source.id,
        prospectId: source.id.startsWith("src-michael") || source.id.startsWith("src-leaf") || ["src-marathon", "src-coffee", "src-f1", "src-ambiguous"].includes(source.id)
          ? source.id === "src-ambiguous"
            ? ambiguousPerson.id
            : DEMO_MICHAEL_ID
          : null,
        accountId: source.id === "src-northline-about" ? DEMO_ACCOUNT_ID : null,
        productProfileId: source.id === "src-relay-site" ? DEMO_PRODUCT_ID : null,
        title: source.title,
        url: source.url,
        excerpt: source.excerpt,
        publishedAt: null,
        retrievedAt: stamp,
        isSimulated: true,
        query: source.query,
        identityMatch: source.id === "src-ambiguous" ? "uncertain" : "verified",
      })
      .run();
  }

  const people = [...demoPeople, ambiguousPerson];
  for (const person of people) {
    const approved = person.id === DEMO_MICHAEL_ID;
    saveProspect(db, {
      id: person.id,
      accountId: DEMO_ACCOUNT_ID,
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
      approvalStatus: approved ? "approved" : "discovered",
      researchStatus: approved ? "complete" : "not_started",
      identityStatus: person.identityStatus,
      pipelineStage: approved ? "interests_researched" : person.identityStatus === "uncertain" ? "decision_maker_identified" : "decision_maker_identified",
      archived: false,
      actualSpend: null,
      outcomeNote: "",
      isDemo: true,
    });
  }

  for (const interest of demoInterests) {
    saveInterest(db, {
      id: interest.id,
      prospectId: DEMO_MICHAEL_ID,
      name: interest.name,
      category: interest.category,
      description: interest.description,
      evidenceSummary: interest.evidenceSummary,
      signalCount: interest.signalCount,
      evidenceStrength: interest.confidence,
      confidence: interest.confidence,
      identityMatch: interest.identityMatch,
      giftingSuitability: interest.suitability,
      approvalStatus: interest.approvalStatus,
      isDemo: true,
      evidence: interest.sourceIds.map((sourceId, index) => ({
        id: `${interest.id}-ev-${index}`,
        sourceId,
        excerpt: demoSources.find((source) => source.id === sourceId)?.excerpt ?? "",
        independent: true,
      })),
    });
  }

  logActivity(db, {
    type: "demo",
    message: "Loaded the simulated Northline Logistics sample. None of these sources are live web results.",
    entityType: "account",
    entityId: DEMO_ACCOUNT_ID,
  });
}

export function seedDemoIfEmpty(db: DB) {
  const existing = db.select().from(schema.productProfiles).all();
  if (existing.length === 0) seedDemo(db);
}

export function loadSample(db: DB) {
  seedDemo(db);
  db.update(schema.settings)
    .set({ mode: "demo", updatedAt: nowIso() })
    .where(eq(schema.settings.id, 1))
    .run();
}

export function resetDemo(db: DB) {
  loadSample(db);
  logActivity(db, {
    type: "demo",
    message: "Reset the sample account.",
    entityType: "account",
    entityId: DEMO_ACCOUNT_ID,
  });
}
