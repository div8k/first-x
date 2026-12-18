import { firstNameOf, limitWords } from "@/lib/utils";
import type { OutreachFormat, OutreachTone } from "@/types/domain";

const LIMITS: Record<OutreachFormat, number> = {
  note: 50,
  email: 100,
  linkedin: 80,
  permission: 70,
};

export function renderOutreach(input: {
  format: OutreachFormat;
  tone: OutreachTone;
  name: string;
  company: string;
  sender: string;
  product: string;
  interest: string | null;
  evidence: string | null;
  gift: string | null;
  giftFree: boolean;
}) {
  const first = firstNameOf(input.name);
  const variants = [0, 1, 2].map((index) =>
    limitWords(variant(input, first, index), LIMITS[input.format]),
  );
  return { variants, body: variants[0] ?? "", limit: LIMITS[input.format] };
}

function voice(tone: OutreachTone, first: string) {
  if (tone === "casual") return { hi: `Hi ${first},`, sign: "Thanks" };
  if (tone === "warm") return { hi: `Hello ${first},`, sign: "With thanks" };
  if (tone === "founder") return { hi: `${first},`, sign: "I appreciate the time either way" };
  if (tone === "direct") return { hi: `${first} —`, sign: "Thank you" };
  return { hi: `Hello ${first},`, sign: "Regards" };
}

function variant(
  input: Parameters<typeof renderOutreach>[0],
  first: string,
  index: number,
): string {
  const { hi, sign } = voice(input.tone, first);
  const interest = input.interest;
  const evidence = input.evidence;
  const gift = input.giftFree ? null : input.gift;

  if (input.format === "permission" && gift && interest) {
    const lines = [
      `${hi} I saw your note about ${interest}. ${evidence ?? "Congratulations."} I had an idea for ${indefinite(gift)} and wanted to check whether you would be comfortable receiving it.`,
      `${hi} congratulations on ${interest}. I put together ${indefinite(gift)} and will only send it if that is welcome.`,
      `${hi} your public note on ${interest} stayed with me. May I send ${indefinite(gift)}? A no is completely fine.`,
    ];
    return lines[index] ?? lines[0];
  }

  if (input.format === "note") {
    if (gift && interest) {
      const lines = [
        `${first} — ${evidence ?? `your note on ${interest} stayed with me.`} I set aside ${indefinite(gift)} as a small gesture. Nothing expected in return.`,
        `${first}, congratulations on ${interest}. ${gift} felt like a fitting, quiet way to say so.`,
        `${first} — I kept this short. ${gift}, because of ${interest}. Please ignore it if the timing is wrong.`,
      ];
      return `${lines[index] ?? lines[0]} ${sign === "Regards" ? "" : ""}`.trim();
    }
    const lines = [
      `${first} — I have been learning how ${input.company} runs its operation and would value a short conversation. No deck attached.`,
      `${first}, I will keep this to one question: where does fulfillment slow down today? Happy to work around your calendar.`,
      `${first} — if a twenty-minute conversation is useful, I will make it concrete. If not, no follow-up from me.`,
    ];
    return lines[index] ?? lines[0];
  }

  if (input.format === "linkedin") {
    if (gift && interest) {
      return `${hi} ${evidence ?? `I noticed your public note on ${interest}.`} I had a small idea (${gift}) and wanted to ask before sending anything. I also work on ${input.product}. Open to a short conversation if it is relevant.`;
    }
    return `${hi} I work on ${input.product}. I had one specific question about how ${input.company} handles fulfillment bottlenecks. Worth a short conversation?`;
  }

  if (gift && interest) {
    const lines = [
      `${hi}\n\n${evidence ?? `I came across your public note on ${interest}.`} I had ${indefinite(gift)} in mind and wanted to ask before assuming it would be welcome.\n\nI work with operations teams on ${input.product}. If a short conversation would be useful, I would like that. If not, please ignore this.\n\n${sign},\n${input.sender}`,
      `${hi}\n\nCongratulations on ${interest}. I will not send ${gift} unless you say so.\n\nThe reason I wrote: ${input.company} looks like the kind of operation where ${input.product} might matter. Would a twenty-minute conversation be reasonable?\n\n${sign},\n${input.sender}`,
      `${hi}\n\nI will keep this brief. Your public note on ${interest} gave me a specific idea, and I would rather ask than ship ${gift}.\n\nSeparately, I would value your read on how ${input.company} sees fulfillment performance.\n\n${sign},\n${input.sender}`,
    ];
    return lines[index] ?? lines[0];
  }

  const lines = [
    `${hi}\n\nI will skip the long introduction. I work on ${input.product} and I think ${input.company} may be dealing with a problem we see often: time lost between the pick and the ship window.\n\nWould you be open to a short conversation to test that?\n\n${sign},\n${input.sender}`,
    `${hi}\n\nOne question for you. Where does ${input.company} still lose time on the floor that a system report does not explain?\n\nI ask because that is the problem ${input.product} is built around. Happy to keep it to twenty minutes.\n\n${sign},\n${input.sender}`,
    `${hi}\n\nI am not writing to send a sequence. I would like a first conversation about fulfillment bottlenecks at ${input.company}, and I will close the loop if it is not relevant.\n\n${sign},\n${input.sender}`,
  ];
  return lines[index] ?? lines[0];
}

function indefinite(gift: string) {
  const lower = gift.toLowerCase();
  const article = /^[aeiou]/.test(lower) ? "an" : "a";
  return `${article} ${lower}`;
}

export function shortenDraft(body: string, format: OutreachFormat) {
  return limitWords(body, Math.max(24, LIMITS[format] - 15));
}

const BANNED = /as an ai|i analyzed your social|our model|social media analysis|i noticed from stalking|chatgpt|groq/i;

export function scrubOutreach(body: string) {
  return body
    .split(/(?<=\.)\s+/)
    .filter((sentence) => !BANNED.test(sentence))
    .join(" ")
    .trim();
}
