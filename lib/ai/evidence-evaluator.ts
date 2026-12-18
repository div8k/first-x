import { confidenceFromSignals, dedupeHits, keepKnownSourceIds, matchIdentity } from "@/lib/evidence";
import { isSensitiveInterest } from "@/lib/scoring/appropriateness";
import type { Confidence, IdentityStatus } from "@/types/domain";
import type { z } from "zod";
import type { interestSchema } from "@/lib/ai/schemas";

type RawInterest = z.infer<typeof interestSchema>["interests"][number];

export function evaluateInterests(input: {
  raw: RawInterest[];
  uncertainSourceIds: string[];
  sources: Array<{ id: string; title: string; url: string; excerpt: string }>;
  personName: string;
  employer: string;
  title: string;
}) {
  const blocked = new Set(input.uncertainSourceIds);
  const interests = [];
  const uncertain: string[] = [];

  for (const item of input.raw) {
    const sourceIds = keepKnownSourceIds(item.sourceIds, input.sources).filter((id) => !blocked.has(id));
    const cited = dedupeHits(input.sources.filter((source) => sourceIds.includes(source.id)));
    if (cited.length === 0) continue;
    const identity = cited.every((source) =>
      matchIdentity({
        personName: input.personName,
        employer: input.employer,
        title: input.title,
        excerpt: source.excerpt,
        sourceTitle: source.title,
      }) === "verified",
    );
    if (!identity) {
      uncertain.push(...cited.map((source) => source.id));
      continue;
    }
    if (isSensitiveInterest(item.name, item.category)) continue;
    const confidence: Confidence = confidenceFromSignals({
      explicitFirstPerson: item.explicitFirstPerson,
      independentSignals: cited.length,
      weakOnly: Boolean(item.weakOnly),
    });
    const suitability = item.giftingSuitability === "unsuitable" ? "unsuitable" : confidence === "low" ? "review" : item.giftingSuitability;
    interests.push({
      name: item.name,
      category: item.category,
      description: item.description,
      evidenceSummary: item.evidenceSummary,
      signalCount: cited.length,
      confidence,
      identityMatch: "verified" as IdentityStatus,
      giftingSuitability: suitability === "unsuitable" ? "unsuitable" : suitability,
      sourceIds: cited.map((source) => source.id),
      excerpts: cited.map((source) => source.excerpt),
    });
  }

  return { interests, uncertain: [...new Set(uncertain)] };
}
