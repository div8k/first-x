import { completeJson } from "@/lib/ai/groq";
import { evidenceBlock, peopleSystem, UNTRUSTED } from "@/lib/ai/prompts";
import { peopleSchema } from "@/lib/ai/schemas";
import { finalizeBuyerFit } from "@/lib/scoring/buyer-fit";
import { keepKnownSourceIds, matchIdentity } from "@/lib/evidence";
import type { DB } from "@/lib/db/index";

export async function runDecisionMakerFinder(db: DB, input: {
  company: string;
  productSummary: string;
  titles: string[];
  sources: Array<{ id: string; title: string; url: string; excerpt: string }>;
  manualNotes: string;
}) {
  const result = await completeJson(db, {
    system: peopleSystem,
    schema: peopleSchema,
    operation: "decision-maker-finder",
    temperature: 0.1,
    user: `${UNTRUSTED}

Target company: ${input.company}
Relevant titles from the approved strategy: ${input.titles.join(", ") || "Unknown"}
Product:
${input.productSummary}

Notes supplied by the account executive:
${input.manualNotes || "None"}

${evidenceBlock(input.sources)}`,
  });

  const people = result.people.flatMap((person) => {
    const sourceIds = keepKnownSourceIds(person.sourceIds, input.sources);
    const cited = input.sources.filter((source) => sourceIds.includes(source.id));
    if (cited.length === 0 || !person.name.trim()) return [];
    const blob = cited.map((source) => `${source.title} ${source.excerpt}`).join(" ").toLowerCase();
    const last = person.name.toLowerCase().split(/\s+/).at(-1) ?? "";
    if (!last || !blob.includes(last)) return [];
    const identity = cited.every(
      (source) =>
        matchIdentity({
          personName: person.name,
          employer: input.company,
          title: person.title,
          excerpt: source.excerpt,
          sourceTitle: source.title,
        }) === "verified",
    )
      ? "verified"
      : "uncertain";
    const buyerFit = finalizeBuyerFit({
      functionalRelevance: { score: person.functionalRelevance, max: 30, explanation: person.functionalExplanation },
      responsibility: { score: person.responsibility, max: 25, explanation: person.responsibilityExplanation },
      purchasingAuthority: {
        score: person.purchasingAuthority,
        max: 20,
        explanation: person.authorityExplanation,
        basis: person.authorityBasis,
      },
      initiativeEvidence: { score: person.initiativeEvidence, max: 15, explanation: person.initiativeExplanation },
      firstContact: { score: person.firstContact, max: 10, explanation: person.firstContactExplanation },
    });
    return [{ ...person, sourceIds, identityStatus: identity as "verified" | "uncertain", buyerFit }];
  });

  people.sort((a, b) => b.buyerFit.total - a.buyerFit.total);
  return { people, idealTitles: result.idealTitles };
}
