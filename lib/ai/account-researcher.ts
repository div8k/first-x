import { completeJson } from "@/lib/ai/groq";
import { accountSystem, evidenceBlock, UNTRUSTED } from "@/lib/ai/prompts";
import { accountSchema } from "@/lib/ai/schemas";
import { keepKnownSourceIds } from "@/lib/evidence";
import type { DB } from "@/lib/db/index";

export async function runAccountResearcher(db: DB, input: {
  instructions: string;
  productSummary: string;
  sources: Array<{ id: string; title: string; url: string; excerpt: string }>;
}) {
  const result = await completeJson(db, {
    system: accountSystem,
    schema: accountSchema,
    operation: "account-researcher",
    temperature: 0.1,
    user: `${UNTRUSTED}

${input.instructions}

Product context:
${input.productSummary || "No approved product profile yet."}

${evidenceBlock(input.sources)}`,
  });

  return result.companies
    .map((company) => ({ ...company, sourceIds: keepKnownSourceIds(company.sourceIds, input.sources) }))
    .filter((company) => {
      if (company.sourceIds.length === 0 || !company.name.trim()) return false;
      const blob = input.sources
        .filter((source) => company.sourceIds.includes(source.id))
        .map((source) => `${source.title} ${source.excerpt}`)
        .join(" ")
        .toLowerCase();
      return blob.includes(company.name.toLowerCase().slice(0, 12));
    })
    .slice(0, 5);
}
