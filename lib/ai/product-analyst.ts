import { completeJson } from "@/lib/ai/groq";
import { evidenceBlock, productSystem, UNTRUSTED } from "@/lib/ai/prompts";
import { intelligenceSchema } from "@/lib/ai/schemas";
import { keepKnownSourceIds } from "@/lib/evidence";
import type { DB } from "@/lib/db/index";

export async function runProductAnalyst(db: DB, input: {
  companyName: string;
  website: string;
  productName: string;
  description: string;
  context: string;
  sources: Array<{ id: string; title: string; url: string; excerpt: string }>;
}) {
  const intelligence = await completeJson(db, {
    system: productSystem,
    schema: intelligenceSchema,
    operation: "product-analyst",
    temperature: 0.2,
    user: `${UNTRUSTED}

Company: ${input.companyName}
Website: ${input.website}
Product: ${input.productName}
Description supplied by the account executive:
${input.description || "None"}
Additional context:
${input.context || "None"}

${evidenceBlock(input.sources)}`,
  });
  intelligence.sourceIds = keepKnownSourceIds(intelligence.sourceIds, input.sources);
  return intelligence;
}
