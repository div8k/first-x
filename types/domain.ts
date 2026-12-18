export const MODES = ["live", "assisted", "demo"] as const;
export type Mode = (typeof MODES)[number];

export const PIPELINE = [
  { id: "account_identified", label: "Account identified" },
  { id: "decision_maker_identified", label: "Decision-maker identified" },
  { id: "prospect_approved", label: "Prospect approved" },
  { id: "interests_researched", label: "Interests researched" },
  { id: "gift_shortlisted", label: "Gift shortlisted" },
  { id: "awaiting_approval", label: "Awaiting approval" },
  { id: "approved", label: "Approved" },
  { id: "outreach_completed", label: "Outreach completed" },
  { id: "conversation_booked", label: "First conversation booked" },
  { id: "closed", label: "Closed or declined" },
] as const;

export type PipelineStage = (typeof PIPELINE)[number]["id"];

export type Confidence = "high" | "medium" | "low";
export type IdentityStatus = "verified" | "uncertain" | "manual";
export type BuyerRole =
  | "economic_buyer"
  | "champion"
  | "end_user"
  | "influencer"
  | "approachable_contact"
  | "unknown";

export type GiftingPolicy = "unknown" | "allowed" | "prohibited";
export type Appropriateness =
  | "comfortable"
  | "review_recommended"
  | "too_personal"
  | "policy_restricted"
  | "insufficient_evidence";

export type PreviewType =
  | "jersey"
  | "framed"
  | "coffee"
  | "golf"
  | "vinyl"
  | "notebook"
  | "running"
  | "circuit"
  | "giftbox";

export type ScorePart = {
  score: number;
  max: number;
  explanation: string;
  basis?: "verified" | "inferred";
};

export type BuyerFit = {
  functionalRelevance: ScorePart;
  responsibility: ScorePart;
  purchasingAuthority: ScorePart;
  initiativeEvidence: ScorePart;
  firstContact: ScorePart;
  total: number;
};

export type ProductIntelligence = {
  summary: string;
  valueProposition: string;
  problemsSolved: string[];
  idealCustomerProfile: string;
  targetIndustries: string[];
  departments: string[];
  decisionMakerTitles: string[];
  seniorityLevels: string[];
  economicBuyers: string[];
  champions: string[];
  endUsers: string[];
  objections: string[];
  buyingTriggers: string[];
  disqualifiers: string[];
  sourceIds: string[];
};

export type ProductProfile = {
  id: string;
  companyName: string;
  website: string;
  productName: string;
  description: string;
  contractValue: number | null;
  currency: string;
  geography: string;
  industries: string[];
  companySize: string;
  giftBudget: number;
  additionalContext: string;
  intelligence: ProductIntelligence | null;
  status: "draft" | "approved";
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AccountSource = {
  id: string;
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string | null;
  retrievedAt: string;
  isSimulated: boolean;
  query: string;
  identityMatch: IdentityStatus | "not_applicable";
};

export type TargetAccount = {
  id: string;
  productProfileId: string | null;
  name: string;
  website: string;
  location: string;
  industry: string;
  headquarters: string;
  estimatedSize: string;
  description: string;
  developments: string[];
  whyFit: string;
  buyingTriggers: string[];
  context: string;
  pipelineStage: PipelineStage;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Prospect = {
  id: string;
  accountId: string;
  name: string;
  title: string;
  department: string;
  seniority: string;
  buyerRole: BuyerRole;
  location: string;
  buyerFit: BuyerFit;
  evidenceConfidence: Confidence;
  recommendedFirstContact: boolean;
  whyThisPerson: string;
  whyNow: string;
  purchasingRole: string;
  painPoints: string[];
  uncertainties: string[];
  approvalStatus: "discovered" | "approved" | "rejected";
  researchStatus: "not_started" | "in_progress" | "complete" | "failed";
  identityStatus: IdentityStatus;
  pipelineStage: PipelineStage;
  archived: boolean;
  actualSpend: number | null;
  outcomeNote: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ResearchSource = AccountSource & {
  prospectId: string | null;
  accountId: string | null;
  productProfileId: string | null;
};

export type Interest = {
  id: string;
  prospectId: string;
  name: string;
  category: string;
  description: string;
  evidenceSummary: string;
  signalCount: number;
  evidenceStrength: Confidence;
  confidence: Confidence;
  identityMatch: IdentityStatus;
  giftingSuitability: "suitable" | "review" | "unsuitable";
  approvalStatus: "pending" | "approved" | "rejected";
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  evidence: Array<{
    id: string;
    sourceId: string;
    excerpt: string;
    independent: boolean;
    source?: ResearchSource;
  }>;
};

export type Thoughtfulness = {
  evidenceQuality: number;
  personalRelevance: number;
  originality: number;
  professionalAppropriateness: number;
  budgetEfficiency: number;
  total: number;
};

export type GiftConcept = {
  id: string;
  prospectId: string;
  templateKey: string;
  name: string;
  description: string;
  interestId: string | null;
  interestName: string;
  personalization: string;
  whyResonates: string;
  costMin: number;
  costMax: number;
  currency: string;
  customization: string;
  sourcingQuery: string;
  thoughtfulness: Thoughtfulness;
  appropriateness: Appropriateness;
  awkwardness: string;
  riskFlags: string[];
  note: string;
  freeAlternative: string;
  weirdExplanation: string;
  previewType: PreviewType;
  previewConfig: PreviewConfig;
  slot: string;
  shortlisted: boolean;
  rejected: boolean;
  selected: boolean;
  active: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PreviewConfig = {
  surname: string;
  number: string;
  primary: string;
  secondary: string;
  title: string;
  subtitle: string;
  initials: string;
};

export type VendorOption = {
  id: string;
  conceptId: string;
  title: string;
  merchant: string;
  url: string;
  priceLabel: string;
  currency: string;
  customization: string;
  shipping: string;
  retrievedAt: string;
  estimated: boolean;
  kind: "listing" | "search_link";
};

export type OutreachFormat = "note" | "email" | "linkedin" | "permission";
export type OutreachTone = "casual" | "professional" | "warm" | "founder" | "direct";

export type OutreachDraft = {
  id: string;
  prospectId: string;
  conceptId: string | null;
  format: OutreachFormat;
  tone: OutreachTone;
  body: string;
  variants: string[];
  giftFree: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ApprovalChecks = {
  identity: boolean;
  personalization: boolean;
  budget: boolean;
  policy: boolean;
  message: boolean;
  delivery: boolean;
};

export type Approval = {
  id: string;
  prospectId: string;
  conceptId: string | null;
  draftId: string | null;
  checks: ApprovalChecks;
  status: "pending" | "approved" | "rejected" | "later";
  concerns: string[];
  giftingPolicy: GiftingPolicy;
  createdAt: string;
  updatedAt: string;
};

export type ActivityEntry = {
  id: string;
  type: string;
  message: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
};

export type Settings = {
  id: number;
  mode: Mode;
  groqModel: string;
  requestCap: number;
  currency: string;
  deliveryCountry: string;
  giftingPolicy: GiftingPolicy;
  userName: string;
  userRole: string;
  simulateFailure: boolean;
  updatedAt: string;
};

export type ProviderStatus = {
  groq: boolean;
  tavily: boolean;
  model: string;
};

export type StepStatus = "active" | "complete" | "failed" | "pending";

export type StreamEvent =
  | { type: "step"; id: string; label: string; status: StepStatus; detail?: string; sourceCount?: number }
  | { type: "result"; action: string }
  | { type: "error"; message: string; code: string; recoverable: boolean }
  | { type: "done" };
