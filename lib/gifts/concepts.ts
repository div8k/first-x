import { assessAppropriateness, passesHardRules } from "@/lib/scoring/appropriateness";
import { scoreThoughtfulness } from "@/lib/scoring/thoughtfulness";
import type { Confidence, GiftingPolicy, GiftConcept, PreviewConfig } from "@/types/domain";
import { GIFT_TEMPLATES, templateMatches, type GiftSlot, type GiftTemplate } from "@/lib/gifts/templates";

export type GiftInterest = {
  id: string;
  name: string;
  confidence: Confidence;
};

const SLOT_ORDER: GiftSlot[] = ["safe", "personal", "creative", "experience", "value", "free"];

export function buildGiftConcepts(input: {
  prospectId: string;
  prospectName: string;
  initials: string;
  interests: GiftInterest[];
  budget: number;
  currency: string;
  policy: GiftingPolicy;
  excluded: string[];
  physical: "physical" | "digital" | "either";
  isDemo: boolean;
  idFor: (key: string) => string;
}): { concepts: Array<Omit<GiftConcept, "createdAt" | "updatedAt">>; removed: string[] } {
  const removed: string[] = [];
  const excluded = input.excluded.map((item) => item.toLowerCase());
  const ranked = [...input.interests].sort((a, b) => rank(b.confidence) - rank(a.confidence));
  const top = ranked[0];

  const candidates: Array<{ template: GiftTemplate; interest: GiftInterest | null }> = [];
  for (const template of GIFT_TEMPLATES) {
    if (template.interestKeys.includes("general")) {
      candidates.push({ template, interest: top ?? null });
      continue;
    }
    const interest = ranked.find((item) => templateMatches(template, item.name));
    if (interest) candidates.push({ template, interest });
  }

  const filtered = candidates.filter(({ template, interest }) => {
    const blob = `${template.name} ${template.description} ${interest?.name ?? ""}`.toLowerCase();
    if (excluded.some((item) => item && blob.includes(item))) {
      removed.push(`${template.name} is in an excluded category.`);
      return false;
    }
    if (input.physical === "digital" && template.physical) return false;
    if (input.physical === "physical" && !template.physical && template.costMax > 0) return false;
    const confidence = interest?.confidence ?? "medium";
    const appropriateness = assessAppropriateness({
      base: template.base,
      confidence,
      costMin: template.costMin,
      budget: input.budget,
      policy: input.policy,
      sensitive: false,
    });
    const allowed = passesHardRules({
      appropriateness,
      costMin: template.costMin,
      budget: input.budget,
      policy: input.policy,
    });
    if (!allowed) {
      if (template.costMin > input.budget) removed.push(`${template.name} exceeds the ${input.budget} budget.`);
      else if (input.policy === "prohibited") removed.push(`${template.name} is blocked by the gifting policy.`);
      else removed.push(`${template.name} was held back by the appropriateness rules.`);
    }
    return allowed;
  });

  const chosen: typeof filtered = [];
  for (const slot of SLOT_ORDER) {
    const match = filtered.find((item) => item.template.slot === slot && !chosen.includes(item));
    if (match) chosen.push(match);
  }
  for (const item of filtered) {
    if (chosen.length >= 6) break;
    if (!chosen.includes(item)) chosen.push(item);
  }

  const concepts = chosen.slice(0, 6).map(({ template, interest }) => {
    const confidence = interest?.confidence ?? "high";
    const appropriateness = assessAppropriateness({
      base: template.base,
      confidence: template.interestKeys.includes("general") ? "high" : confidence,
      costMin: template.costMin,
      budget: input.budget,
      policy: input.policy,
      sensitive: false,
    });
    const surname = input.prospectName.split(/\s+/).at(-1)?.toUpperCase() ?? "";
    const preview = defaultPreview(template, surname, input.initials, interest?.name ?? "a public milestone");
    const thoughtfulness = scoreThoughtfulness({
      confidence: template.interestKeys.includes("general") ? "high" : confidence,
      tiedToApprovedInterest: true,
      originality: template.originality,
      appropriateness,
      costMin: template.costMin,
      costMax: template.costMax,
      budget: input.budget,
    });
    const risks = [...template.riskFlags];
    if (input.policy === "unknown" && template.costMin > 0) {
      risks.unshift("Gifting policy is unknown. Verify it before anything is purchased or sent.");
    }
    return {
      id: input.idFor(template.key),
      prospectId: input.prospectId,
      templateKey: template.key,
      name: template.name,
      description: template.description,
      interestId: interest?.id ?? null,
      interestName: interest?.name ?? "Approved public milestone",
      personalization: template.personalization,
      whyResonates: template.why,
      costMin: template.costMin,
      costMax: template.costMax,
      currency: input.currency,
      customization: template.customization,
      sourcingQuery: template.sourcingQuery,
      thoughtfulness,
      appropriateness,
      awkwardness: template.awkwardness,
      riskFlags: risks,
      note: template.note,
      freeAlternative: template.freeAlternative,
      weirdExplanation: template.weird,
      previewType: template.previewType,
      previewConfig: preview,
      slot: template.slot,
      shortlisted: false,
      rejected: false,
      selected: false,
      active: true,
      isDemo: input.isDemo,
    };
  });

  return { concepts, removed };
}

function rank(confidence: Confidence) {
  if (confidence === "high") return 3;
  if (confidence === "medium") return 2;
  return 1;
}

function defaultPreview(template: GiftTemplate, surname: string, initials: string, interest: string): PreviewConfig {
  return {
    surname: template.previewType === "jersey" ? surname : "",
    number: template.previewType === "jersey" ? "22" : "",
    primary: template.previewType === "jersey" ? "#245745" : "#1F3A2E",
    secondary: "#F4F1EA",
    title: template.previewType === "jersey" ? surname : interest,
    subtitle: "Concept preview",
    initials,
  };
}

export function explainWeird(templateKey: string, fallback: string) {
  return GIFT_TEMPLATES.find((template) => template.key === templateKey)?.weird ?? fallback;
}
