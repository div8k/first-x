import type { Appropriateness, Confidence, GiftingPolicy } from "@/types/domain";

const SENSITIVE =
  /\b(religion|religious|church|mosque|synagogue|politic|democrat|republican|liberal party|conservative party|diagnosis|cancer|pregnancy|pregnant|sexual|ethnicity|race|salary|divorce|home address)\b/i;

export function isSensitiveInterest(name: string, category: string) {
  return SENSITIVE.test(name) || SENSITIVE.test(category) || /^(religion|politics|health|family|finance)$/i.test(category);
}

export function usableInterest(input: {
  approvalStatus: string;
  confidence: Confidence;
  giftingSuitability: string;
  name: string;
  category: string;
}) {
  if (input.approvalStatus !== "approved") return false;
  if (input.giftingSuitability === "unsuitable") return false;
  if (isSensitiveInterest(input.name, input.category)) return false;
  return input.confidence === "high" || input.confidence === "medium";
}

export function assessAppropriateness(input: {
  base: "comfortable" | "review_recommended" | "too_personal";
  confidence: Confidence;
  costMin: number;
  budget: number;
  policy: GiftingPolicy;
  sensitive: boolean;
}): Appropriateness {
  if (input.sensitive) return "too_personal";
  if (input.policy === "prohibited" && input.costMin > 0) return "policy_restricted";
  if (input.confidence === "low") return "insufficient_evidence";
  if (input.costMin > input.budget) return "policy_restricted";
  if (input.base === "too_personal") return "too_personal";
  if (input.base === "review_recommended") return "review_recommended";
  if (input.policy === "unknown" && input.costMin > 0) return "review_recommended";
  return "comfortable";
}

export function passesHardRules(input: {
  appropriateness: Appropriateness;
  costMin: number;
  budget: number;
  policy: GiftingPolicy;
}) {
  if (input.policy === "prohibited" && input.costMin > 0) return false;
  if (input.costMin > input.budget) return false;
  if (input.appropriateness === "too_personal") return false;
  if (input.appropriateness === "policy_restricted") return false;
  if (input.appropriateness === "insufficient_evidence") return false;
  return true;
}
