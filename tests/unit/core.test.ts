import { describe, expect, it } from "vitest";
import { buildGiftConcepts } from "@/lib/gifts/concepts";
import { dedupeHits, keepKnownSourceIds, matchIdentity } from "@/lib/evidence";
import { renderOutreach, shortenDraft } from "@/lib/outreach/render";
import { resolveInitialMode } from "@/lib/mode";
import { passesHardRules, usableInterest } from "@/lib/scoring/appropriateness";
import { totalBuyerFit } from "@/lib/scoring/buyer-fit";
import { missingChecks } from "@/lib/workflow/gates";
import { wordCount } from "@/lib/utils";

describe("buyer fit", () => {
  it("adds the five scored parts", () => {
    const piece = (score: number, max: number) => ({ score, max, explanation: "Supported by a source." });
    const fit = {
      functionalRelevance: piece(30, 30),
      responsibility: piece(20, 25),
      purchasingAuthority: piece(10, 20),
      initiativeEvidence: piece(10, 15),
      firstContact: piece(8, 10),
    };
    expect(totalBuyerFit(fit)).toBe(78);
  });
});

describe("mode", () => {
  it("uses live research when both keys exist and assisted when only Groq exists", () => {
    expect(resolveInitialMode({ groq: true, tavily: true })).toBe("live");
    expect(resolveInitialMode({ groq: true, tavily: false })).toBe("assisted");
    expect(resolveInitialMode({ groq: false, tavily: false })).toBe("live");
  });
});

describe("gifts", () => {
  const interests = [
    { id: "hockey", name: "Toronto Maple Leafs", confidence: "high" as const },
    { id: "run", name: "Running", confidence: "high" as const },
    { id: "coffee", name: "Specialty coffee", confidence: "medium" as const },
  ];

  it("changes the set when the budget changes", () => {
    const rich = buildGiftConcepts(base(500, interests));
    const tight = buildGiftConcepts(base(40, interests));
    expect(rich.concepts.some((concept) => concept.templateKey === "jersey")).toBe(true);
    expect(tight.concepts.some((concept) => concept.templateKey === "jersey")).toBe(false);
    expect(tight.concepts.every((concept) => concept.costMin <= 40)).toBe(true);
  });

  it("drops rejected interests because they are not passed in", () => {
    const withoutRunning = interests.filter((interest) => interest.id !== "run");
    const concepts = buildGiftConcepts(base(500, withoutRunning)).concepts;
    expect(concepts.some((concept) => concept.interestName === "Running")).toBe(false);
    expect(concepts.some((concept) => /formula|circuit/i.test(concept.name))).toBe(false);
  });

  it("keeps only a free gesture when gifts are prohibited", () => {
    const concepts = buildGiftConcepts({ ...base(500, interests), policy: "prohibited" }).concepts;
    expect(concepts.every((concept) => concept.costMax === 0)).toBe(true);
  });
});

describe("evidence and outreach", () => {
  it("drops invented source ids and duplicate urls", () => {
    expect(keepKnownSourceIds(["a", "made-up"], [{ id: "a" }])).toEqual(["a"]);
    const unique = dedupeHits([
      { url: "https://Example.com/a/", excerpt: "one" },
      { url: "https://example.com/a", excerpt: "copy" },
      { url: "https://example.com/b", excerpt: "two" },
    ]);
    expect(unique).toHaveLength(2);
  });

  it("does not merge a similar name at another employer", () => {
    expect(matchIdentity({
      personName: "Alex Rivera",
      employer: "Harbor Freight Systems",
      title: "VP of Operations",
      sourceTitle: "Meetup",
      excerpt: "Alex Rivera, a software engineer in Vancouver, spoke at a meetup.",
    })).toBe("uncertain");
  });

  it("keeps notes and emails inside the word limits", () => {
    const note = renderOutreach({
      format: "note",
      tone: "warm",
      name: "Alex Rivera",
      company: "Harbor Freight Systems",
      sender: "Avery",
      product: "Floorboard",
      interest: "Running",
      evidence: "He publicly finished the Toronto Waterfront Marathon.",
      gift: "Framed marathon route illustration",
      giftFree: false,
    });
    expect(wordCount(note.body)).toBeLessThanOrEqual(50);
    const email = renderOutreach({ ...note, format: "email", tone: "professional", giftFree: false, interest: "Running", evidence: "He publicly finished the Toronto Waterfront Marathon.", gift: "Framed marathon route illustration", name: "Alex Rivera", company: "Harbor Freight Systems", sender: "Avery", product: "Floorboard" });
    expect(wordCount(email.body)).toBeLessThanOrEqual(100);
    const longEmail = Array.from({ length: 90 }, () => "word").join(" ");
    expect(wordCount(shortenDraft(longEmail, "email"))).toBeLessThan(90);
  });

  it("requires gift checks only for paid concepts", () => {
    expect(missingChecks({ costMin: 80 }, { identity: true, message: true, personalization: false, budget: false, policy: false, delivery: false })).toContain("budget");
    expect(missingChecks(null, { identity: true, message: true, personalization: false, budget: false, policy: false, delivery: false })).toEqual([]);
  });

  it("blocks weak or rejected interests", () => {
    expect(usableInterest({ approvalStatus: "rejected", confidence: "high", giftingSuitability: "suitable", name: "Running", category: "Sports" })).toBe(false);
    expect(usableInterest({ approvalStatus: "approved", confidence: "low", giftingSuitability: "suitable", name: "Formula 1", category: "Sports" })).toBe(false);
    expect(passesHardRules({ appropriateness: "policy_restricted", costMin: 20, budget: 10, policy: "allowed" })).toBe(false);
  });
});

function base(budget: number, interests: Array<{ id: string; name: string; confidence: "high" | "medium" | "low" }>) {
  return {
    prospectId: "p",
    prospectName: "Alex Rivera",
    initials: "MC",
    interests,
    budget,
    currency: "CAD",
    policy: "allowed" as const,
    excluded: [],
    physical: "either" as const,
    isDemo: true,
    idFor: (key: string) => key,
  };
}
