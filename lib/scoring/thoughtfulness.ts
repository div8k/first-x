import { clamp } from "@/lib/utils";
import type { Appropriateness, Confidence, Thoughtfulness } from "@/types/domain";

const EVIDENCE: Record<Confidence, number> = { high: 25, medium: 16, low: 6 };

export function scoreThoughtfulness(input: {
  confidence: Confidence;
  tiedToApprovedInterest: boolean;
  originality: number;
  appropriateness: Appropriateness;
  costMin: number;
  costMax: number;
  budget: number;
}): Thoughtfulness {
  const evidenceQuality = input.tiedToApprovedInterest ? EVIDENCE[input.confidence] : 4;
  const personalRelevance = input.tiedToApprovedInterest ? (input.confidence === "low" ? 12 : 25) : 5;
  const originality = clamp(Math.round(input.originality), 0, 20);
  const professionalAppropriateness =
    input.appropriateness === "comfortable"
      ? 20
      : input.appropriateness === "review_recommended"
        ? 12
        : input.appropriateness === "insufficient_evidence"
          ? 6
          : input.appropriateness === "too_personal"
            ? 4
            : 0;
  let budgetEfficiency = 4;
  if (input.costMax <= 0) budgetEfficiency = 10;
  else if (input.costMin > input.budget) budgetEfficiency = 0;
  else if (input.costMax <= input.budget) budgetEfficiency = 10;
  else if (input.costMin <= input.budget) budgetEfficiency = 6;

  const total =
    evidenceQuality + personalRelevance + originality + professionalAppropriateness + budgetEfficiency;
  return {
    evidenceQuality,
    personalRelevance,
    originality,
    professionalAppropriateness,
    budgetEfficiency,
    total,
  };
}
