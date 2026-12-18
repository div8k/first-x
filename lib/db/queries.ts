import { eq, gte } from "drizzle-orm";
import type { DB } from "@/lib/db/index";
import * as schema from "@/lib/db/schema";
import { createId, nowIso, startOfTodayIso } from "@/lib/utils";
import type {
  ActivityEntry,
  Approval,
  ApprovalChecks,
  GiftConcept,
  Interest,
  OutreachDraft,
  PipelineStage,
  ProductIntelligence,
  ProductProfile,
  Prospect,
  ResearchSource,
  Settings,
  TargetAccount,
  VendorOption,
} from "@/types/domain";

function pack(value: unknown) {
  return JSON.stringify(value);
}

function unpack<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function getSettings(db: DB): Settings {
  const row = db.select().from(schema.settings).all()[0];
  if (!row) throw new Error("Settings were not initialized.");
  return {
    id: row.id,
    mode: row.mode === "assisted" ? "assisted" : "live",
    groqModel: row.groqModel,
    requestCap: row.requestCap,
    currency: row.currency,
    deliveryCountry: row.deliveryCountry,
    giftingPolicy: row.giftingPolicy as Settings["giftingPolicy"],
    userName: row.userName,
    userRole: row.userRole,
    simulateFailure: row.simulateFailure,
    updatedAt: row.updatedAt,
  };
}

export function updateSettings(db: DB, patch: Partial<Omit<Settings, "id">>) {
  const current = getSettings(db);
  db.update(schema.settings)
    .set({
      mode: patch.mode ?? current.mode,
      groqModel: patch.groqModel ?? current.groqModel,
      requestCap: patch.requestCap ?? current.requestCap,
      currency: patch.currency ?? current.currency,
      deliveryCountry: patch.deliveryCountry ?? current.deliveryCountry,
      giftingPolicy: patch.giftingPolicy ?? current.giftingPolicy,
      userName: patch.userName ?? current.userName,
      userRole: patch.userRole ?? current.userRole,
      simulateFailure: patch.simulateFailure ?? current.simulateFailure,
      updatedAt: nowIso(),
    })
    .where(eq(schema.settings.id, 1))
    .run();
  return getSettings(db);
}

export function consumeSimulatedFailure(db: DB) {
  const settings = getSettings(db);
  if (!settings.simulateFailure) return false;
  updateSettings(db, { simulateFailure: false });
  return true;
}

export function logActivity(db: DB, entry: { type: string; message: string; entityType: string; entityId?: string | null }) {
  db.insert(schema.activityLogs)
    .values({
      id: createId("act"),
      type: entry.type,
      message: entry.message,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      createdAt: nowIso(),
    })
    .run();
}

export function listActivity(db: DB, entityId?: string): ActivityEntry[] {
  const rows = entityId
    ? db.select().from(schema.activityLogs).where(eq(schema.activityLogs.entityId, entityId)).all()
    : db.select().from(schema.activityLogs).all();
  return rows
    .map((row) => ({
      id: row.id,
      type: row.type,
      message: row.message,
      entityType: row.entityType,
      entityId: row.entityId,
      createdAt: row.createdAt,
    }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function mapProfile(row: typeof schema.productProfiles.$inferSelect): ProductProfile {
  return {
    id: row.id,
    companyName: row.companyName,
    website: row.website,
    productName: row.productName,
    description: row.description,
    contractValue: row.contractValue,
    currency: row.currency,
    geography: row.geography,
    industries: unpack<string[]>(row.industries, []),
    companySize: row.companySize,
    giftBudget: row.giftBudget,
    additionalContext: row.additionalContext,
    intelligence: unpack<ProductIntelligence | null>(row.intelligence, null),
    status: row.status as ProductProfile["status"],
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listProfiles(db: DB) {
  return db.select().from(schema.productProfiles).all().map(mapProfile);
}

export function getProfile(db: DB, id: string) {
  const row = db.select().from(schema.productProfiles).where(eq(schema.productProfiles.id, id)).all()[0];
  return row ? mapProfile(row) : null;
}

export function getApprovedProfile(db: DB) {
  return listProfiles(db).find((profile) => profile.status === "approved") ?? listProfiles(db)[0] ?? null;
}

export type ProfileInput = Omit<ProductProfile, "createdAt" | "updatedAt" | "intelligence" | "status" | "isDemo"> & {
  intelligence?: ProductIntelligence | null;
  status?: ProductProfile["status"];
  isDemo?: boolean;
};

export function saveProfile(db: DB, input: ProfileInput) {
  const existing = getProfile(db, input.id);
  const stamp = nowIso();
  const values = {
    companyName: input.companyName,
    website: input.website,
    productName: input.productName,
    description: input.description,
    contractValue: input.contractValue,
    currency: input.currency,
    geography: input.geography,
    industries: pack(input.industries),
    companySize: input.companySize,
    giftBudget: input.giftBudget,
    additionalContext: input.additionalContext,
    intelligence: input.intelligence ? pack(input.intelligence) : existing?.intelligence ? pack(existing.intelligence) : null,
    status: input.status ?? existing?.status ?? "draft",
    isDemo: input.isDemo ?? existing?.isDemo ?? false,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.productProfiles).set(values).where(eq(schema.productProfiles.id, input.id)).run();
  } else {
    db.insert(schema.productProfiles)
      .values({ ...values, id: input.id, createdAt: stamp, intelligence: input.intelligence ? pack(input.intelligence) : null })
      .run();
  }
  return getProfile(db, input.id)!;
}

export function deleteProfile(db: DB, id: string) {
  db.delete(schema.productProfiles).where(eq(schema.productProfiles.id, id)).run();
  logActivity(db, { type: "product", message: "Deleted a product profile.", entityType: "product", entityId: id });
}

function mapAccount(row: typeof schema.targetAccounts.$inferSelect): TargetAccount {
  return {
    id: row.id,
    productProfileId: row.productProfileId,
    name: row.name,
    website: row.website,
    location: row.location,
    industry: row.industry,
    headquarters: row.headquarters,
    estimatedSize: row.estimatedSize,
    description: row.description,
    developments: unpack(row.developments, [] as string[]),
    whyFit: row.whyFit,
    buyingTriggers: unpack(row.buyingTriggers, [] as string[]),
    context: row.context,
    pipelineStage: row.pipelineStage as PipelineStage,
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listAccounts(db: DB) {
  return db.select().from(schema.targetAccounts).all().map(mapAccount);
}

export function getAccount(db: DB, id: string) {
  const row = db.select().from(schema.targetAccounts).where(eq(schema.targetAccounts.id, id)).all()[0];
  return row ? mapAccount(row) : null;
}

export function saveAccount(db: DB, input: Omit<TargetAccount, "createdAt" | "updatedAt">) {
  const existing = getAccount(db, input.id);
  const stamp = nowIso();
  const values = {
    productProfileId: input.productProfileId,
    name: input.name,
    website: input.website,
    location: input.location,
    industry: input.industry,
    headquarters: input.headquarters,
    estimatedSize: input.estimatedSize,
    description: input.description,
    developments: pack(input.developments),
    whyFit: input.whyFit,
    buyingTriggers: pack(input.buyingTriggers),
    context: input.context,
    pipelineStage: input.pipelineStage,
    isDemo: input.isDemo,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.targetAccounts).set(values).where(eq(schema.targetAccounts.id, input.id)).run();
  } else {
    db.insert(schema.targetAccounts).values({ ...values, id: input.id, createdAt: stamp }).run();
  }
  return getAccount(db, input.id)!;
}

function mapProspect(row: typeof schema.prospects.$inferSelect): Prospect {
  return {
    id: row.id,
    accountId: row.accountId,
    name: row.name,
    title: row.title,
    department: row.department,
    seniority: row.seniority,
    buyerRole: row.buyerRole as Prospect["buyerRole"],
    location: row.location,
    buyerFit: unpack(row.buyerFit, {
      functionalRelevance: { score: 0, max: 30, explanation: "" },
      responsibility: { score: 0, max: 25, explanation: "" },
      purchasingAuthority: { score: 0, max: 20, explanation: "" },
      initiativeEvidence: { score: 0, max: 15, explanation: "" },
      firstContact: { score: 0, max: 10, explanation: "" },
      total: 0,
    }),
    evidenceConfidence: row.evidenceConfidence as Prospect["evidenceConfidence"],
    recommendedFirstContact: row.recommendedFirstContact,
    whyThisPerson: row.whyThisPerson,
    whyNow: row.whyNow,
    purchasingRole: row.purchasingRole,
    painPoints: unpack(row.painPoints, [] as string[]),
    uncertainties: unpack(row.uncertainties, [] as string[]),
    approvalStatus: row.approvalStatus as Prospect["approvalStatus"],
    researchStatus: row.researchStatus as Prospect["researchStatus"],
    identityStatus: row.identityStatus as Prospect["identityStatus"],
    pipelineStage: row.pipelineStage as PipelineStage,
    archived: row.archived,
    actualSpend: row.actualSpend,
    outcomeNote: row.outcomeNote,
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listProspects(db: DB) {
  return db.select().from(schema.prospects).all().map(mapProspect);
}

export function getProspect(db: DB, id: string) {
  const row = db.select().from(schema.prospects).where(eq(schema.prospects.id, id)).all()[0];
  return row ? mapProspect(row) : null;
}

export function saveProspect(db: DB, input: Omit<Prospect, "createdAt" | "updatedAt"> | Prospect) {
  const existing = getProspect(db, input.id);
  const stamp = nowIso();
  const values = {
    accountId: input.accountId,
    name: input.name,
    title: input.title,
    department: input.department,
    seniority: input.seniority,
    buyerRole: input.buyerRole,
    location: input.location,
    buyerFit: pack(input.buyerFit),
    evidenceConfidence: input.evidenceConfidence,
    recommendedFirstContact: input.recommendedFirstContact,
    whyThisPerson: input.whyThisPerson,
    whyNow: input.whyNow,
    purchasingRole: input.purchasingRole,
    painPoints: pack(input.painPoints),
    uncertainties: pack(input.uncertainties),
    approvalStatus: input.approvalStatus,
    researchStatus: input.researchStatus,
    identityStatus: input.identityStatus,
    pipelineStage: input.pipelineStage,
    archived: input.archived,
    actualSpend: input.actualSpend,
    outcomeNote: input.outcomeNote,
    isDemo: input.isDemo,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.prospects).set(values).where(eq(schema.prospects.id, input.id)).run();
  } else {
    db.insert(schema.prospects).values({ ...values, id: input.id, createdAt: stamp }).run();
  }
  return getProspect(db, input.id)!;
}

export function deleteProspect(db: DB, id: string) {
  const prospect = getProspect(db, id);
  if (!prospect) return;
  const concepts = db.select().from(schema.giftConcepts).where(eq(schema.giftConcepts.prospectId, id)).all();
  for (const concept of concepts) {
    db.delete(schema.vendorOptions).where(eq(schema.vendorOptions.conceptId, concept.id)).run();
  }
  db.delete(schema.giftConcepts).where(eq(schema.giftConcepts.prospectId, id)).run();
  db.delete(schema.outreachDrafts).where(eq(schema.outreachDrafts.prospectId, id)).run();
  db.delete(schema.approvals).where(eq(schema.approvals.prospectId, id)).run();
  const rows = db.select().from(schema.interests).where(eq(schema.interests.prospectId, id)).all();
  for (const interest of rows) {
    db.delete(schema.interestEvidence).where(eq(schema.interestEvidence.interestId, interest.id)).run();
  }
  db.delete(schema.interests).where(eq(schema.interests.prospectId, id)).run();
  db.delete(schema.researchSources).where(eq(schema.researchSources.prospectId, id)).run();
  db.delete(schema.researchCache).where(eq(schema.researchCache.entityId, id)).run();
  db.delete(schema.prospects).where(eq(schema.prospects.id, id)).run();
  logActivity(db, {
    type: "prospect",
    message: `Deleted research for ${prospect.name}, including cached personal research.`,
    entityType: "prospect",
    entityId: id,
  });
}

function mapSource(row: typeof schema.researchSources.$inferSelect): ResearchSource {
  return {
    id: row.id,
    prospectId: row.prospectId,
    accountId: row.accountId,
    productProfileId: row.productProfileId,
    title: row.title,
    url: row.url,
    excerpt: row.excerpt,
    publishedAt: row.publishedAt,
    retrievedAt: row.retrievedAt,
    isSimulated: row.isSimulated,
    query: row.query,
    identityMatch: row.identityMatch as ResearchSource["identityMatch"],
  };
}

export function listSources(db: DB, filter?: { prospectId?: string; accountId?: string; productProfileId?: string }) {
  let rows = db.select().from(schema.researchSources).all();
  if (filter?.prospectId) rows = rows.filter((row) => row.prospectId === filter.prospectId);
  if (filter?.accountId) rows = rows.filter((row) => row.accountId === filter.accountId);
  if (filter?.productProfileId) rows = rows.filter((row) => row.productProfileId === filter.productProfileId);
  return rows.map(mapSource);
}

export function replaceSources(
  db: DB,
  filter: { prospectId?: string; accountId?: string; productProfileId?: string },
  sources: Array<Omit<ResearchSource, "retrievedAt"> & { retrievedAt?: string }>,
) {
  const existing = listSources(db, filter);
  for (const source of existing) {
    db.delete(schema.researchSources).where(eq(schema.researchSources.id, source.id)).run();
  }
  for (const source of sources) {
    db.insert(schema.researchSources)
      .values({
        id: source.id,
        prospectId: source.prospectId,
        accountId: source.accountId,
        productProfileId: source.productProfileId,
        title: source.title,
        url: source.url,
        excerpt: source.excerpt,
        publishedAt: source.publishedAt,
        retrievedAt: source.retrievedAt ?? nowIso(),
        isSimulated: source.isSimulated,
        query: source.query,
        identityMatch: source.identityMatch,
      })
      .run();
  }
}

export function addSource(db: DB, source: Omit<ResearchSource, "retrievedAt"> & { retrievedAt?: string }) {
  db.insert(schema.researchSources)
    .values({
      ...source,
      retrievedAt: source.retrievedAt ?? nowIso(),
    })
    .run();
}

function mapInterest(row: typeof schema.interests.$inferSelect): Omit<Interest, "evidence"> {
  return {
    id: row.id,
    prospectId: row.prospectId,
    name: row.name,
    category: row.category,
    description: row.description,
    evidenceSummary: row.evidenceSummary,
    signalCount: row.signalCount,
    evidenceStrength: row.evidenceStrength as Interest["evidenceStrength"],
    confidence: row.confidence as Interest["confidence"],
    identityMatch: row.identityMatch as Interest["identityMatch"],
    giftingSuitability: row.giftingSuitability as Interest["giftingSuitability"],
    approvalStatus: row.approvalStatus as Interest["approvalStatus"],
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listInterests(db: DB, prospectId: string): Interest[] {
  const rows = db.select().from(schema.interests).where(eq(schema.interests.prospectId, prospectId)).all();
  const evidenceRows = db.select().from(schema.interestEvidence).all();
  const sources = listSources(db, { prospectId });
  return rows.map((row) => ({
    ...mapInterest(row),
    evidence: evidenceRows
      .filter((item) => item.interestId === row.id)
      .map((item) => ({
        id: item.id,
        sourceId: item.sourceId,
        excerpt: item.excerpt,
        independent: item.independent,
        source: sources.find((source) => source.id === item.sourceId),
      })),
  }));
}

export function saveInterest(
  db: DB,
  input: Omit<Interest, "createdAt" | "updatedAt" | "evidence"> & {
    evidence?: Array<{ id: string; sourceId: string; excerpt: string; independent: boolean }>;
  },
) {
  const existing = db.select().from(schema.interests).where(eq(schema.interests.id, input.id)).all()[0];
  const stamp = nowIso();
  const values = {
    prospectId: input.prospectId,
    name: input.name,
    category: input.category,
    description: input.description,
    evidenceSummary: input.evidenceSummary,
    signalCount: input.signalCount,
    evidenceStrength: input.evidenceStrength,
    confidence: input.confidence,
    identityMatch: input.identityMatch,
    giftingSuitability: input.giftingSuitability,
    approvalStatus: input.approvalStatus,
    isDemo: input.isDemo,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.interests).set(values).where(eq(schema.interests.id, input.id)).run();
  } else {
    db.insert(schema.interests).values({ ...values, id: input.id, createdAt: stamp }).run();
  }
  if (input.evidence) {
    db.delete(schema.interestEvidence).where(eq(schema.interestEvidence.interestId, input.id)).run();
    for (const item of input.evidence) {
      db.insert(schema.interestEvidence)
        .values({ ...item, interestId: input.id })
        .run();
    }
  }
}

export function setInterestStatus(db: DB, id: string, status: Interest["approvalStatus"]) {
  db.update(schema.interests)
    .set({ approvalStatus: status, updatedAt: nowIso() })
    .where(eq(schema.interests.id, id))
    .run();
}

export function clearProspectResearch(db: DB, prospectId: string) {
  const rows = db.select().from(schema.interests).where(eq(schema.interests.prospectId, prospectId)).all();
  for (const interest of rows) {
    db.delete(schema.interestEvidence).where(eq(schema.interestEvidence.interestId, interest.id)).run();
  }
  db.delete(schema.interests).where(eq(schema.interests.prospectId, prospectId)).run();
}

function mapGift(row: typeof schema.giftConcepts.$inferSelect): GiftConcept {
  return {
    id: row.id,
    prospectId: row.prospectId,
    templateKey: row.templateKey,
    name: row.name,
    description: row.description,
    interestId: row.interestId,
    interestName: row.interestName,
    personalization: row.personalization,
    whyResonates: row.whyResonates,
    costMin: row.costMin,
    costMax: row.costMax,
    currency: row.currency,
    customization: row.customization,
    sourcingQuery: row.sourcingQuery,
    thoughtfulness: unpack(row.thoughtfulness, {
      evidenceQuality: 0,
      personalRelevance: 0,
      originality: 0,
      professionalAppropriateness: 0,
      budgetEfficiency: 0,
      total: 0,
    }),
    appropriateness: row.appropriateness as GiftConcept["appropriateness"],
    awkwardness: row.awkwardness,
    riskFlags: unpack(row.riskFlags, [] as string[]),
    note: row.note,
    freeAlternative: row.freeAlternative,
    weirdExplanation: row.weirdExplanation,
    previewType: row.previewType as GiftConcept["previewType"],
    previewConfig: unpack(row.previewConfig, {
      surname: "",
      number: "",
      primary: "#245745",
      secondary: "#F4F1EA",
      title: "",
      subtitle: "Concept preview",
      initials: "",
    }),
    slot: row.slot,
    shortlisted: row.shortlisted,
    rejected: row.rejected,
    selected: row.selected,
    active: row.active,
    isDemo: row.isDemo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listGifts(db: DB, prospectId: string) {
  return db
    .select()
    .from(schema.giftConcepts)
    .where(eq(schema.giftConcepts.prospectId, prospectId))
    .all()
    .map(mapGift);
}

export function getGift(db: DB, id: string) {
  const row = db.select().from(schema.giftConcepts).where(eq(schema.giftConcepts.id, id)).all()[0];
  return row ? mapGift(row) : null;
}

export function replaceActiveGifts(db: DB, prospectId: string, concepts: Array<Omit<GiftConcept, "createdAt" | "updatedAt">>) {
  const existing = listGifts(db, prospectId);
  for (const gift of existing) {
    if (gift.shortlisted) {
      db.update(schema.giftConcepts).set({ active: false, updatedAt: nowIso() }).where(eq(schema.giftConcepts.id, gift.id)).run();
    } else {
      db.delete(schema.vendorOptions).where(eq(schema.vendorOptions.conceptId, gift.id)).run();
      db.delete(schema.giftConcepts).where(eq(schema.giftConcepts.id, gift.id)).run();
    }
  }
  const stamp = nowIso();
  for (const concept of concepts) {
    db.insert(schema.giftConcepts)
      .values({
        ...concept,
        thoughtfulness: pack(concept.thoughtfulness),
        riskFlags: pack(concept.riskFlags),
        previewConfig: pack(concept.previewConfig),
        createdAt: stamp,
        updatedAt: stamp,
      })
      .run();
  }
}

export function updateGift(db: DB, id: string, patch: Partial<Pick<GiftConcept, "shortlisted" | "rejected" | "selected" | "previewConfig" | "active">>) {
  const current = getGift(db, id);
  if (!current) return null;
  if (patch.selected) {
    const siblings = listGifts(db, current.prospectId);
    for (const sibling of siblings) {
      if (sibling.id !== id && sibling.selected) {
        db.update(schema.giftConcepts).set({ selected: false }).where(eq(schema.giftConcepts.id, sibling.id)).run();
      }
    }
  }
  db.update(schema.giftConcepts)
    .set({
      shortlisted: patch.shortlisted ?? current.shortlisted,
      rejected: patch.rejected ?? current.rejected,
      selected: patch.selected ?? current.selected,
      active: patch.active ?? current.active,
      previewConfig: pack(patch.previewConfig ?? current.previewConfig),
      updatedAt: nowIso(),
    })
    .where(eq(schema.giftConcepts.id, id))
    .run();
  return getGift(db, id);
}

export function listVendors(db: DB, conceptId: string): VendorOption[] {
  return db
    .select()
    .from(schema.vendorOptions)
    .where(eq(schema.vendorOptions.conceptId, conceptId))
    .all()
    .map((row) => ({
      id: row.id,
      conceptId: row.conceptId,
      title: row.title,
      merchant: row.merchant,
      url: row.url,
      priceLabel: row.priceLabel,
      currency: row.currency,
      customization: row.customization,
      shipping: row.shipping,
      retrievedAt: row.retrievedAt,
      estimated: row.estimated,
      kind: row.kind as VendorOption["kind"],
    }));
}

export function replaceVendors(db: DB, conceptId: string, vendors: Array<Omit<VendorOption, "retrievedAt"> & { retrievedAt?: string }>) {
  db.delete(schema.vendorOptions).where(eq(schema.vendorOptions.conceptId, conceptId)).run();
  for (const vendor of vendors) {
    db.insert(schema.vendorOptions)
      .values({ ...vendor, retrievedAt: vendor.retrievedAt ?? nowIso() })
      .run();
  }
}

function mapDraft(row: typeof schema.outreachDrafts.$inferSelect): OutreachDraft {
  return {
    id: row.id,
    prospectId: row.prospectId,
    conceptId: row.conceptId,
    format: row.format as OutreachDraft["format"],
    tone: row.tone as OutreachDraft["tone"],
    body: row.body,
    variants: unpack(row.variants, [] as string[]),
    giftFree: row.giftFree,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listDrafts(db: DB, prospectId: string) {
  return db.select().from(schema.outreachDrafts).where(eq(schema.outreachDrafts.prospectId, prospectId)).all().map(mapDraft);
}

export function saveDraft(db: DB, input: Omit<OutreachDraft, "createdAt" | "updatedAt">) {
  const existing = db.select().from(schema.outreachDrafts).where(eq(schema.outreachDrafts.id, input.id)).all()[0];
  const stamp = nowIso();
  const values = {
    prospectId: input.prospectId,
    conceptId: input.conceptId,
    format: input.format,
    tone: input.tone,
    body: input.body,
    variants: pack(input.variants),
    giftFree: input.giftFree,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.outreachDrafts).set(values).where(eq(schema.outreachDrafts.id, input.id)).run();
  } else {
    db.insert(schema.outreachDrafts).values({ ...values, id: input.id, createdAt: stamp }).run();
  }
  return mapDraft(db.select().from(schema.outreachDrafts).where(eq(schema.outreachDrafts.id, input.id)).all()[0]);
}

function mapApproval(row: typeof schema.approvals.$inferSelect): Approval {
  return {
    id: row.id,
    prospectId: row.prospectId,
    conceptId: row.conceptId,
    draftId: row.draftId,
    checks: unpack<ApprovalChecks>(row.checks, {
      identity: false,
      personalization: false,
      budget: false,
      policy: false,
      message: false,
      delivery: false,
    }),
    status: row.status as Approval["status"],
    concerns: unpack(row.concerns, [] as string[]),
    giftingPolicy: row.giftingPolicy as Approval["giftingPolicy"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listApprovals(db: DB) {
  return db.select().from(schema.approvals).all().map(mapApproval);
}

export function getApproval(db: DB, id: string) {
  const row = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).all()[0];
  return row ? mapApproval(row) : null;
}

export function latestApprovalForProspect(db: DB, prospectId: string) {
  return listApprovals(db)
    .filter((approval) => approval.prospectId === prospectId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0] ?? null;
}

export function saveApproval(db: DB, input: Omit<Approval, "createdAt" | "updatedAt">) {
  const existing = getApproval(db, input.id);
  const stamp = nowIso();
  const values = {
    prospectId: input.prospectId,
    conceptId: input.conceptId,
    draftId: input.draftId,
    checks: pack(input.checks),
    status: input.status,
    concerns: pack(input.concerns),
    giftingPolicy: input.giftingPolicy,
    updatedAt: stamp,
  };
  if (existing) {
    db.update(schema.approvals).set(values).where(eq(schema.approvals.id, input.id)).run();
  } else {
    db.insert(schema.approvals).values({ ...values, id: input.id, createdAt: stamp }).run();
  }
  return getApproval(db, input.id)!;
}

export function countUsageToday(db: DB) {
  const rows = db
    .select()
    .from(schema.apiUsage)
    .where(gte(schema.apiUsage.createdAt, startOfTodayIso()))
    .all();
  return rows.length;
}

export function recordUsage(db: DB, input: { provider: string; operation: string; success: boolean; statusCode?: number | null }) {
  db.insert(schema.apiUsage)
    .values({
      id: createId("use"),
      provider: input.provider,
      operation: input.operation,
      success: input.success,
      statusCode: input.statusCode ?? null,
      createdAt: nowIso(),
    })
    .run();
}

export function getCache(db: DB, cacheKey: string) {
  const row = db.select().from(schema.researchCache).where(eq(schema.researchCache.cacheKey, cacheKey)).all()[0];
  if (!row) return null;
  if (row.expiresAt < nowIso()) return null;
  return unpack<unknown>(row.response, null);
}

export function setCache(db: DB, input: { cacheKey: string; provider: string; query: string; response: unknown; entityId?: string | null }) {
  const createdAt = nowIso();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.insert(schema.researchCache)
    .values({
      cacheKey: input.cacheKey,
      provider: input.provider,
      query: input.query,
      response: pack(input.response),
      entityId: input.entityId ?? null,
      createdAt,
      expiresAt: expires,
    })
    .onConflictDoUpdate({
      target: schema.researchCache.cacheKey,
      set: { response: pack(input.response), createdAt, expiresAt: expires, query: input.query },
    })
    .run();
}

export function dashboard(db: DB) {
  const people = listProspects(db).filter((prospect) => !prospect.archived);
  const approvals = listApprovals(db);
  const spend = people.reduce((sum, prospect) => sum + (prospect.actualSpend ?? 0), 0);
  const booked = people.filter((prospect) => prospect.pipelineStage === "conversation_booked").length;
  const stages = people.reduce<Record<string, number>>((acc, prospect) => {
    acc[prospect.pipelineStage] = (acc[prospect.pipelineStage] ?? 0) + 1;
    return acc;
  }, {});
  return {
    researched: people.length,
    pendingApprovals: approvals.filter((item) => item.status === "pending" || item.status === "later").length,
    conceptsApproved: approvals.filter((item) => item.status === "approved").length,
    conversations: booked,
    actualSpend: spend,
    costPerConversation: booked > 0 ? Math.round(spend / booked) : null,
    stages,
    activity: listActivity(db).slice(0, 8),
    prospects: people,
  };
}

export function loadProspectBundle(db: DB, id: string) {
  const prospect = getProspect(db, id);
  if (!prospect) return null;
  const account = getAccount(db, prospect.accountId);
  const profile = account?.productProfileId ? getProfile(db, account.productProfileId) : getApprovedProfile(db);
  return {
    prospect,
    account,
    profile,
    sources: listSources(db, { prospectId: id }),
    interests: listInterests(db, id),
    gifts: listGifts(db, id).filter((gift) => gift.active && !gift.rejected),
    drafts: listDrafts(db, id),
    approval: latestApprovalForProspect(db, id),
    activity: listActivity(db, id),
  };
}

export function wipeAll(db: DB) {
  db.delete(schema.vendorOptions).run();
  db.delete(schema.giftConcepts).run();
  db.delete(schema.outreachDrafts).run();
  db.delete(schema.approvals).run();
  db.delete(schema.interestEvidence).run();
  db.delete(schema.interests).run();
  db.delete(schema.researchSources).run();
  db.delete(schema.prospects).run();
  db.delete(schema.targetAccounts).run();
  db.delete(schema.productProfiles).run();
  db.delete(schema.activityLogs).run();
  db.delete(schema.researchCache).run();
  db.delete(schema.apiUsage).run();
  db.delete(schema.researchRuns).run();
}

