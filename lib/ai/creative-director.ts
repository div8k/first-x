import { completeJson } from "@/lib/ai/groq";
import { creativeSystem } from "@/lib/ai/prompts";
import { conceptSchema } from "@/lib/ai/schemas";
import type { DB } from "@/lib/db/index";

export async function runCreativeDirector(db: DB, input: {
  name: string;
  title: string;
  company: string;
  interests: Array<{ name: string; confidence: string; summary: string }>;
  budget: number;
  currency: string;
  policy: string;
  country: string;
  creativity: string;
  physical: string;
  tone: string;
  excluded: string;
  instructions: string;
}) {
  return completeJson(db, {
    system: creativeSystem,
    schema: conceptSchema,
    operation: "creative-director",
    temperature: 0.7,
    user: `Prospect: ${input.name}, ${input.title} at ${input.company}
Approved interests:
${input.interests.map((interest) => `- ${interest.name} (${interest.confidence}): ${interest.summary}`).join("\n")}
Budget maximum: ${input.budget} ${input.currency}
Delivery country: ${input.country}
Gifting policy: ${input.policy}
Creativity: ${input.creativity}
Format: ${input.physical}
Register: ${input.tone}
Excluded: ${input.excluded || "None"}
Instructions: ${input.instructions || "None"}

Return JSON with a concepts array.`,
  });
}
