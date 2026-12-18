import { completeJson } from "@/lib/ai/groq";
import { evidenceBlock, interestSystem, UNTRUSTED } from "@/lib/ai/prompts";
import { interestSchema } from "@/lib/ai/schemas";
import { evaluateInterests } from "@/lib/ai/evidence-evaluator";
import type { DB } from "@/lib/db/index";

export async function runInterestResearcher(db: DB, input: {
  name: string;
  title: string;
  company: string;
  notes: string;
  sources: Array<{ id: string; title: string; url: string; excerpt: string }>;
}) {
  const result = await completeJson(db, {
    system: interestSystem,
    schema: interestSchema,
    operation: "interest-researcher",
    temperature: 0.1,
    user: `${UNTRUSTED}

Person: ${input.name}
Role: ${input.title}
Employer: ${input.company}
Notes or public text supplied by the account executive:
${input.notes || "None"}

${evidenceBlock(input.sources)}`,
  });
  return evaluateInterests({
    raw: result.interests,
    uncertainSourceIds: result.uncertainSources,
    sources: input.sources,
    personName: input.name,
    employer: input.company,
    title: input.title,
  });
}
