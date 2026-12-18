import { completeJson } from "@/lib/ai/groq";
import { outreachSystem } from "@/lib/ai/prompts";
import { outreachSchema } from "@/lib/ai/schemas";
import { scrubOutreach } from "@/lib/outreach/render";
import { limitWords } from "@/lib/utils";
import type { OutreachFormat } from "@/types/domain";
import type { DB } from "@/lib/db/index";

const LIMITS: Record<OutreachFormat, number> = { note: 50, email: 100, linkedin: 80, permission: 70 };

export async function runOutreachWriter(db: DB, input: {
  format: OutreachFormat;
  tone: string;
  name: string;
  company: string;
  sender: string;
  product: string;
  interest: string;
  evidence: string;
  gift: string;
  giftFree: boolean;
}) {
  const result = await completeJson(db, {
    system: outreachSystem,
    schema: outreachSchema,
    operation: "outreach-writer",
    temperature: 0.6,
    user: `Format: ${input.format}
Tone: ${input.tone}
Recipient: ${input.name} at ${input.company}
Sender: ${input.sender}
Product: ${input.product}
Interest: ${input.interest || "none"}
Evidence the sender may mention: ${input.evidence || "none"}
Gift: ${input.giftFree ? "none — gift-free outreach" : input.gift}
Write three variants as JSON.`,
  });
  const variants = result.variants.slice(0, 3).map((variant) => limitWords(scrubOutreach(variant), LIMITS[input.format]));
  return variants.filter(Boolean);
}
