import { usableInterest } from "@/lib/scoring/appropriateness";
import { AppError } from "@/lib/errors";
import type { ApprovalChecks, GiftConcept, Interest, Prospect } from "@/types/domain";

export function assertProspectApproved(prospect: Pick<Prospect, "approvalStatus">) {
  if (prospect.approvalStatus !== "approved") {
    throw new AppError("Approve this prospect before interest research starts.", "APPROVAL");
  }
}

export function usableInterests(interests: Interest[]) {
  return interests.filter((interest) =>
    usableInterest({
      approvalStatus: interest.approvalStatus,
      confidence: interest.confidence,
      giftingSuitability: interest.giftingSuitability,
      name: interest.name,
      category: interest.category,
    }),
  );
}

export function assertUsableInterests(interests: Interest[]) {
  const usable = usableInterests(interests);
  if (usable.length === 0) {
    throw new AppError(
      "Approve at least one interest with medium or high confidence. Rejected interests and weak evidence are excluded.",
      "APPROVAL",
    );
  }
  return usable;
}

export function requiredApprovalChecks(concept: Pick<GiftConcept, "costMin"> | null) {
  const checks = ["identity", "message"] as const;
  const giftChecks = concept && concept.costMin > 0 ? (["personalization", "budget", "policy", "delivery"] as const) : concept ? (["personalization"] as const) : [];
  return [...checks, ...giftChecks];
}

export function missingChecks(concept: Pick<GiftConcept, "costMin"> | null, checks: ApprovalChecks) {
  return requiredApprovalChecks(concept).filter((key) => !checks[key]);
}
