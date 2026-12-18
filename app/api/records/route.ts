import { getDb } from "@/lib/db/index";
import {
  deleteProfile,
  deleteProspect,
  getGift,
  getProfile,
  getProspect,
  getSettings,
  latestApprovalForProspect,
  listDrafts,
  listInterests,
  logActivity,
  saveApproval,
  saveDraft,
  saveInterest,
  saveProfile,
  saveProspect,
  setInterestStatus,
  updateGift,
  updateSettings,
  wipeAll,
} from "@/lib/db/queries";
import { AppError } from "@/lib/errors";
import { checkProviderKeys } from "@/lib/mode";
import { heuristicBuyerFit } from "@/lib/scoring/buyer-fit";
import { createId } from "@/lib/utils";
import { missingChecks } from "@/lib/workflow/gates";
import type { ApprovalChecks, GiftingPolicy, OutreachFormat, OutreachTone, PipelineStage, PreviewConfig } from "@/types/domain";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const db = getDb();
    const action = str(body, "action");

    if (action === "save-settings") {
      const settings = updateSettings(db, {
        mode: str(body, "mode") === "assisted" ? "assisted" : str(body, "mode") === "live" ? "live" : undefined,
        groqModel: str(body, "groqModel") || undefined,
        requestCap: typeof body.requestCap === "number" ? body.requestCap : undefined,
        currency: str(body, "currency") || undefined,
        deliveryCountry: str(body, "deliveryCountry") || undefined,
        giftingPolicy: (str(body, "giftingPolicy") || undefined) as GiftingPolicy | undefined,
        userName: str(body, "userName") || undefined,
        userRole: str(body, "userRole") || undefined,
        simulateFailure: typeof body.simulateFailure === "boolean" ? body.simulateFailure : undefined,
      });
      return json({ ok: true, settings });
    }

    if (action === "check-keys") {
      const providers = await checkProviderKeys();
      return json({ ok: true, providers });
    }
    if (action === "load-demo" || action === "reset-demo") {
      throw new AppError("This workspace does not include sample companies or people.", "VALIDATION", false);
    }
    if (action === "wipe") {
      wipeAll(db);
      logActivity(db, { type: "settings", message: "Deleted all local research.", entityType: "settings" });
      return json({ ok: true });
    }

    if (action === "save-product" || action === "approve-product") {
      const id = str(body, "id") || createId("product");
      const existing = getProfile(db, id);
      const profile = saveProfile(db, {
        id,
        companyName: str(body, "companyName") || existing?.companyName || "",
        website: str(body, "website") || existing?.website || "",
        productName: str(body, "productName") || existing?.productName || "",
        description: str(body, "description") || existing?.description || "",
        contractValue: typeof body.contractValue === "number" ? body.contractValue : existing?.contractValue ?? null,
        currency: str(body, "currency") || existing?.currency || "CAD",
        geography: str(body, "geography") || existing?.geography || "",
        industries: Array.isArray(body.industries) ? (body.industries as string[]) : existing?.industries ?? [],
        companySize: str(body, "companySize") || existing?.companySize || "",
        giftBudget: typeof body.giftBudget === "number" ? body.giftBudget : existing?.giftBudget ?? 150,
        additionalContext: str(body, "additionalContext") || existing?.additionalContext || "",
        intelligence:
          body.intelligence && typeof body.intelligence === "object"
            ? (body.intelligence as NonNullable<typeof profile>["intelligence"])
            : existing?.intelligence ?? null,
        status: action === "approve-product" ? "approved" : existing?.status ?? "draft",
        isDemo: existing?.isDemo ?? false,
      });
      if (action === "approve-product") {
        logActivity(db, { type: "product", message: `Confirmed the sales strategy for ${profile.companyName}.`, entityType: "product", entityId: id });
      }
      return json({ ok: true, id });
    }

    if (action === "delete-product") {
      deleteProfile(db, str(body, "id"));
      return json({ ok: true });
    }

    if (action === "add-prospect") {
      const accountId = str(body, "accountId");
      const name = str(body, "name");
      const title = str(body, "title");
      if (!accountId || !name || !title) throw new AppError("Name, title, and account are required.", "VALIDATION");
      const departments = Array.isArray(body.departments) ? (body.departments as string[]) : [];
      const fit = heuristicBuyerFit({ title, department: str(body, "department"), productDepartments: departments });
      const id = createId("prospect");
      saveProspect(db, {
        id,
        accountId,
        name,
        title,
        department: str(body, "department") || "Unknown",
        seniority: str(body, "seniority") || "Unknown",
        buyerRole: "unknown",
        location: str(body, "location") || "Unknown",
        buyerFit: fit,
        evidenceConfidence: "low",
        recommendedFirstContact: false,
        whyThisPerson: "Added manually by the account executive.",
        whyNow: str(body, "whyNow") || "Timing was supplied by the account executive.",
        purchasingRole: "Not verified. Added manually.",
        painPoints: [],
        uncertainties: ["This profile was entered by hand and has not been verified against a public source."],
        approvalStatus: "discovered",
        researchStatus: "not_started",
        identityStatus: "manual",
        pipelineStage: "decision_maker_identified",
        archived: false,
        actualSpend: null,
        outcomeNote: "",
        isDemo: false,
      });
      logActivity(db, { type: "prospect", message: `Added ${name} manually.`, entityType: "prospect", entityId: id });
      return json({ ok: true, id });
    }

    if (action === "update-prospect" || action === "approve-prospect" || action === "archive-prospect" || action === "set-stage" || action === "spend") {
      const prospect = getProspect(db, str(body, "id"));
      if (!prospect) throw new AppError("Prospect not found.", "VALIDATION");
      const next = {
        ...prospect,
        name: str(body, "name") || prospect.name,
        title: str(body, "title") || prospect.title,
        department: str(body, "department") || prospect.department,
        seniority: str(body, "seniority") || prospect.seniority,
        location: str(body, "location") || prospect.location,
        whyThisPerson: str(body, "whyThisPerson") || prospect.whyThisPerson,
        whyNow: str(body, "whyNow") || prospect.whyNow,
        purchasingRole: str(body, "purchasingRole") || prospect.purchasingRole,
        outcomeNote: str(body, "outcomeNote") || prospect.outcomeNote,
      };
      if (action === "approve-prospect") {
        next.approvalStatus = "approved";
        next.pipelineStage = "prospect_approved";
        if (next.identityStatus === "uncertain") next.identityStatus = "manual";
      }
      if (action === "archive-prospect") next.archived = body.archived !== false;
      if (action === "set-stage") next.pipelineStage = str(body, "stage") as PipelineStage;
      if (action === "spend") next.actualSpend = typeof body.actualSpend === "number" ? body.actualSpend : null;
      saveProspect(db, next);
      if (action === "approve-prospect") {
        logActivity(db, { type: "prospect", message: `Approved ${next.name} for interest research.`, entityType: "prospect", entityId: next.id });
      }
      return json({ ok: true });
    }

    if (action === "delete-prospect") {
      deleteProspect(db, str(body, "id"));
      return json({ ok: true });
    }

    if (action === "set-interest") {
      setInterestStatus(db, str(body, "id"), str(body, "status") as "pending" | "approved" | "rejected");
      return json({ ok: true });
    }

    if (action === "add-interest") {
      const prospectId = str(body, "prospectId");
      const name = str(body, "name");
      if (!prospectId || !name) throw new AppError("An interest needs a name.", "VALIDATION");
      const prospect = getProspect(db, prospectId);
      if (!prospect || prospect.approvalStatus !== "approved") {
        throw new AppError("Approve the prospect before adding interests.", "APPROVAL");
      }
      const id = createId("interest");
      saveInterest(db, {
        id,
        prospectId,
        name,
        category: str(body, "category") || "General",
        description: str(body, "description") || "Added by the account executive from knowledge they already have.",
        evidenceSummary: str(body, "evidence") || "Supplied by the account executive. Not independently verified in this workspace.",
        signalCount: 1,
        evidenceStrength: "medium",
        confidence: "medium",
        identityMatch: "manual",
        giftingSuitability: "suitable",
        approvalStatus: "approved",
        isDemo: false,
        evidence: [],
      });
      return json({ ok: true, id });
    }

    if (action === "update-interest") {
      const interests = listInterests(db, str(body, "prospectId"));
      const current = interests.find((item) => item.id === str(body, "id"));
      if (!current) throw new AppError("Interest not found.", "VALIDATION");
      saveInterest(db, {
        ...current,
        name: str(body, "name") || current.name,
        category: str(body, "category") || current.category,
        description: str(body, "description") || current.description,
        evidenceSummary: str(body, "evidenceSummary") || current.evidenceSummary,
        evidence: current.evidence.map((item) => ({
          id: item.id,
          sourceId: item.sourceId,
          excerpt: item.excerpt,
          independent: item.independent,
        })),
      });
      return json({ ok: true });
    }

    if (action === "update-gift") {
      const preview = body.previewConfig && typeof body.previewConfig === "object" ? (body.previewConfig as PreviewConfig) : undefined;
      updateGift(db, str(body, "id"), {
        shortlisted: typeof body.shortlisted === "boolean" ? body.shortlisted : undefined,
        rejected: typeof body.rejected === "boolean" ? body.rejected : undefined,
        selected: typeof body.selected === "boolean" ? body.selected : undefined,
        previewConfig: preview,
      });
      if (body.selected === true) {
        const gift = getGift(db, str(body, "id"));
        const prospect = gift ? getProspect(db, gift.prospectId) : null;
        if (prospect) saveProspect(db, { ...prospect, pipelineStage: "gift_shortlisted" });
      }
      return json({ ok: true });
    }

    if (action === "save-draft") {
      const id = str(body, "id") || createId("draft");
      saveDraft(db, {
        id,
        prospectId: str(body, "prospectId"),
        conceptId: str(body, "conceptId") || null,
        format: (str(body, "format") || "email") as OutreachFormat,
        tone: (str(body, "tone") || "professional") as OutreachTone,
        body: str(body, "body"),
        variants: Array.isArray(body.variants) ? (body.variants as string[]) : [str(body, "body")],
        giftFree: body.giftFree === true,
      });
      return json({ ok: true, id });
    }

    if (action === "approve-plan" || action === "reject-plan" || action === "save-later") {
      const prospect = getProspect(db, str(body, "prospectId"));
      if (!prospect) throw new AppError("Prospect not found.", "VALIDATION");
      const concept = str(body, "conceptId") ? getGift(db, str(body, "conceptId")) : null;
      const checks = (body.checks ?? {}) as ApprovalChecks;
      const status = action === "approve-plan" ? "approved" : action === "reject-plan" ? "rejected" : "later";
      if (status === "approved") {
        const missing = missingChecks(concept, {
          identity: Boolean(checks.identity),
          personalization: Boolean(checks.personalization),
          budget: Boolean(checks.budget),
          policy: Boolean(checks.policy),
          message: Boolean(checks.message),
          delivery: Boolean(checks.delivery),
        });
        if (missing.length) {
          throw new AppError(`Confirm the remaining checks before approval: ${missing.join(", ")}.`, "APPROVAL");
        }
      }
      const drafts = listDrafts(db, prospect.id);
      const draft = drafts.find((item) => item.id === str(body, "draftId")) ?? drafts[0] ?? null;
      const settings = getSettings(db);
      const concerns = Array.isArray(body.concerns) ? (body.concerns as string[]) : [];
      const id = str(body, "id") || latestApprovalForProspect(db, prospect.id)?.id || createId("approval");
      saveApproval(db, {
        id,
        prospectId: prospect.id,
        conceptId: concept?.id ?? null,
        draftId: draft?.id ?? null,
        checks,
        status,
        concerns,
        giftingPolicy: (str(body, "policy") || settings.giftingPolicy) as GiftingPolicy,
      });
      if (status === "approved") {
        saveProspect(db, { ...prospect, pipelineStage: "approved" });
        logActivity(db, { type: "approval", message: `Approved an outreach plan for ${prospect.name}. Nothing was sent or purchased.`, entityType: "prospect", entityId: prospect.id });
      } else if (status === "later") {
        saveProspect(db, { ...prospect, pipelineStage: "awaiting_approval" });
      }
      return json({ ok: true, id });
    }

    throw new AppError("Unknown action.", "VALIDATION", false);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    const code = error instanceof AppError ? error.code : "PROVIDER";
    return json({ ok: false, error: { message, code } }, 400);
  }
}

function str(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === "string" ? value.trim() : "";
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}
