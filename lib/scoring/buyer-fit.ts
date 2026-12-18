import { clamp } from "@/lib/utils";
import type { BuyerFit, ScorePart } from "@/types/domain";

export const BUYER_FIT_MAX = {
  functionalRelevance: 30,
  responsibility: 25,
  purchasingAuthority: 20,
  initiativeEvidence: 15,
  firstContact: 10,
} as const;

function part(score: number, max: number, explanation: string, basis?: ScorePart["basis"]): ScorePart {
  return { score: clamp(Math.round(score), 0, max), max, explanation, basis };
}

export function totalBuyerFit(fit: Omit<BuyerFit, "total">) {
  return (
    fit.functionalRelevance.score +
    fit.responsibility.score +
    fit.purchasingAuthority.score +
    fit.initiativeEvidence.score +
    fit.firstContact.score
  );
}

export function finalizeBuyerFit(fit: Omit<BuyerFit, "total">): BuyerFit {
  const normalized: Omit<BuyerFit, "total"> = {
    functionalRelevance: part(
      fit.functionalRelevance.score,
      BUYER_FIT_MAX.functionalRelevance,
      fit.functionalRelevance.explanation,
      fit.functionalRelevance.basis,
    ),
    responsibility: part(
      fit.responsibility.score,
      BUYER_FIT_MAX.responsibility,
      fit.responsibility.explanation,
      fit.responsibility.basis,
    ),
    purchasingAuthority: part(
      fit.purchasingAuthority.score,
      BUYER_FIT_MAX.purchasingAuthority,
      fit.purchasingAuthority.explanation,
      fit.purchasingAuthority.basis ?? "inferred",
    ),
    initiativeEvidence: part(
      fit.initiativeEvidence.score,
      BUYER_FIT_MAX.initiativeEvidence,
      fit.initiativeEvidence.explanation,
      fit.initiativeEvidence.basis,
    ),
    firstContact: part(
      fit.firstContact.score,
      BUYER_FIT_MAX.firstContact,
      fit.firstContact.explanation,
      fit.firstContact.basis,
    ),
  };
  return { ...normalized, total: totalBuyerFit(normalized) };
}

export function heuristicBuyerFit(input: {
  title: string;
  department: string;
  productDepartments: string[];
}): BuyerFit {
  const title = input.title.toLowerCase();
  const department = input.department.toLowerCase();
  const relevant = input.productDepartments.some((item) => {
    const needle = item.toLowerCase();
    return department.includes(needle) || title.includes(needle) || needle.includes(department);
  });
  const senior = /(chief|ceo|cfo|coo|cto|vp|vice president|director|head|svp)/.test(title);
  const finance = /(cfo|finance|procurement|purchasing)/.test(title);
  const functional = relevant ? (senior ? 28 : 22) : finance ? 12 : 8;
  const responsibility = relevant && senior ? 22 : relevant ? 16 : senior ? 10 : 6;
  const authority = finance ? 18 : /(chief|ceo|vp|vice president)/.test(title) ? 16 : senior ? 10 : 4;
  const initiatives = 6;
  const first = relevant && !/(chief executive|ceo|cfo)/.test(title) ? 8 : relevant ? 6 : 4;

  return finalizeBuyerFit({
    functionalRelevance: {
      score: functional,
      max: 30,
      explanation: relevant
        ? "The title sits in a department the product strategy names as relevant."
        : "The title is outside the departments named in the approved product strategy.",
      basis: "inferred",
    },
    responsibility: {
      score: responsibility,
      max: 25,
      explanation: senior
        ? "Seniority suggests they manage the work, which is inferred from the title rather than a verified job description."
        : "The title does not show department-level responsibility.",
      basis: "inferred",
    },
    purchasingAuthority: {
      score: authority,
      max: 20,
      explanation: finance
        ? "Finance or procurement titles often control budget. This is inferred, not a verified signing authority."
        : "Purchasing authority is inferred from seniority and has not been verified.",
      basis: "inferred",
    },
    initiativeEvidence: {
      score: initiatives,
      max: 15,
      explanation: "No public initiative was attached to this manual profile.",
      basis: "inferred",
    },
    firstContact: {
      score: first,
      max: 10,
      explanation: relevant
        ? "Close enough to the problem to be a reasonable first conversation."
        : "A weaker first conversation because the problem likely sits elsewhere.",
    },
  });
}
