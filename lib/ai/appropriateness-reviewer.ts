import { completeJson } from "@/lib/ai/groq";
import { weirdSchema } from "@/lib/ai/schemas";
import { weirdSystem } from "@/lib/ai/prompts";
import type { DB } from "@/lib/db/index";
import type { Appropriateness } from "@/types/domain";

export async function polishWeird(db: DB, input: {
  verdict: Appropriateness;
  localExplanation: string;
  gift: string;
  interest: string;
  alternative: string;
}) {
  try {
    const result = await completeJson(db, {
      system: weirdSystem,
      schema: weirdSchema,
      operation: "appropriateness-reviewer",
      temperature: 0.4,
      user: `Verdict (do not change): ${input.verdict}
Gift: ${input.gift}
Interest: ${input.interest}
Local explanation to preserve: ${input.localExplanation}
Quieter alternative: ${input.alternative}`,
    });
    return `${result.explanation} ${result.alternative}`.trim();
  } catch {
    return input.localExplanation;
  }
}
