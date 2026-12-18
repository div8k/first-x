import { z } from "zod";

export const intelligenceSchema = z.object({
  summary: z.string().min(1),
  valueProposition: z.string().min(1),
  problemsSolved: z.array(z.string()).min(1),
  idealCustomerProfile: z.string().min(1),
  targetIndustries: z.array(z.string()),
  departments: z.array(z.string()),
  decisionMakerTitles: z.array(z.string()),
  seniorityLevels: z.array(z.string()),
  economicBuyers: z.array(z.string()),
  champions: z.array(z.string()),
  endUsers: z.array(z.string()),
  objections: z.array(z.string()),
  buyingTriggers: z.array(z.string()),
  disqualifiers: z.array(z.string()),
  sourceIds: z.array(z.string()),
});

export const accountSchema = z.object({
  companies: z
    .array(
      z.object({
        name: z.string(),
        website: z.string().optional().default(""),
        industry: z.string().optional().default("Unknown"),
        headquarters: z.string().optional().default("Unknown"),
        estimatedSize: z.string().optional().default("Unknown"),
        description: z.string().optional().default("Unknown"),
        developments: z.array(z.string()).optional().default([]),
        whyFit: z.string().optional().default("Unknown"),
        buyingTriggers: z.array(z.string()).optional().default([]),
        sourceIds: z.array(z.string()).optional().default([]),
      }),
    )
    .max(5),
});

export const peopleSchema = z.object({
  people: z.array(
    z.object({
      name: z.string(),
      title: z.string(),
      department: z.string().optional().default("Unknown"),
      seniority: z.string().optional().default("Unknown"),
      buyerRole: z
        .enum(["economic_buyer", "champion", "end_user", "influencer", "approachable_contact", "unknown"])
        .optional()
        .default("unknown"),
      location: z.string().optional().default("Unknown"),
      functionalRelevance: z.number(),
      functionalExplanation: z.string(),
      responsibility: z.number(),
      responsibilityExplanation: z.string(),
      purchasingAuthority: z.number(),
      authorityExplanation: z.string(),
      authorityBasis: z.enum(["verified", "inferred"]).optional().default("inferred"),
      initiativeEvidence: z.number(),
      initiativeExplanation: z.string(),
      firstContact: z.number(),
      firstContactExplanation: z.string(),
      whyThisPerson: z.string(),
      whyNow: z.string(),
      purchasingRole: z.string(),
      painPoints: z.array(z.string()).optional().default([]),
      uncertainties: z.array(z.string()).optional().default([]),
      sourceIds: z.array(z.string()),
      identityStatus: z.enum(["verified", "uncertain"]).optional().default("uncertain"),
      recommendedFirstContact: z.boolean().optional().default(false),
    }),
  ),
  idealTitles: z.array(z.string()).optional().default([]),
});

export const interestSchema = z.object({
  interests: z.array(
    z.object({
      name: z.string(),
      category: z.string(),
      description: z.string(),
      evidenceSummary: z.string(),
      explicitFirstPerson: z.boolean(),
      weakOnly: z.boolean().optional().default(false),
      sourceIds: z.array(z.string()),
      giftingSuitability: z.enum(["suitable", "review", "unsuitable"]).optional().default("review"),
    }),
  ),
  uncertainSources: z.array(z.string()).optional().default([]),
});

export const conceptSchema = z.object({
  concepts: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        interestName: z.string(),
        personalization: z.string(),
        why: z.string(),
        costMin: z.number(),
        costMax: z.number(),
        customization: z.string(),
        sourcingQuery: z.string(),
        previewType: z.enum(["jersey", "framed", "coffee", "golf", "vinyl", "notebook", "running", "circuit", "giftbox"]),
        originality: z.number(),
        base: z.enum(["comfortable", "review_recommended", "too_personal"]),
        awkwardness: z.string(),
        weird: z.string(),
        note: z.string(),
        freeAlternative: z.string(),
        riskFlags: z.array(z.string()).optional().default([]),
        slot: z.enum(["safe", "personal", "creative", "experience", "value", "free"]),
        physical: z.boolean(),
      }),
    )
    .max(6),
});

export const outreachSchema = z.object({
  variants: z.array(z.string()).min(1).max(3),
});

export const weirdSchema = z.object({
  explanation: z.string(),
  alternative: z.string(),
});
