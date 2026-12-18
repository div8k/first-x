import { finalizeBuyerFit } from "@/lib/scoring/buyer-fit";
import type { BuyerFit, ProductIntelligence } from "@/types/domain";

export const DEMO_PRODUCT_ID = "demo-product-relayops";
export const DEMO_ACCOUNT_ID = "demo-account-northline";
export const DEMO_MICHAEL_ID = "demo-prospect-michael";
export const DEMO_SARAH_ID = "demo-prospect-sarah";
export const DEMO_DANIEL_ID = "demo-prospect-daniel";
export const DEMO_RACHEL_ID = "demo-prospect-rachel";
export const DEMO_AMBIGUOUS_ID = "demo-prospect-michael-other";

export const relayIntelligence: ProductIntelligence = {
  summary:
    "RelayOps is warehouse operations software for distribution businesses. It tightens picking routes, replaces manual shift reporting, and surfaces fulfillment bottlenecks.",
  valueProposition:
    "Give operations leaders a live view of where time is lost on the floor, without a year-long systems replacement.",
  problemsSolved: [
    "Inefficient picking routes",
    "Manual reporting after every shift",
    "Fulfillment bottlenecks that stay invisible until a customer complains",
  ],
  idealCustomerProfile:
    "A mid-sized logistics or distribution company with more than one facility and an operations leader who still stitches performance together from spreadsheets.",
  targetIndustries: ["Logistics", "Distribution", "3PL", "Wholesale"],
  departments: ["Operations", "Supply chain", "Warehouse"],
  decisionMakerTitles: [
    "VP of Operations",
    "Director of Supply Chain",
    "Head of Fulfillment",
    "Director of Warehouse Operations",
  ],
  seniorityLevels: ["Director", "Vice President"],
  economicBuyers: ["VP of Operations", "Chief Financial Officer"],
  champions: ["Director of Supply Chain", "Warehouse operations manager"],
  endUsers: ["Warehouse supervisors", "Fulfillment analysts"],
  objections: [
    "We already have a WMS",
    "Another dashboard will not get used",
    "Integration will take too long",
  ],
  buyingTriggers: [
    "A new facility coming online",
    "Missed ship windows",
    "Leadership asking for labor efficiency",
  ],
  disqualifiers: [
    "Single-site businesses under 50 people",
    "Companies with no warehouse operation",
    "Teams looking for a full WMS replacement this quarter",
  ],
  sourceIds: ["src-relay-site"],
};

export function fit(parts: {
  functional: [number, string];
  responsibility: [number, string];
  authority: [number, string, "verified" | "inferred"];
  initiatives: [number, string];
  first: [number, string];
}): BuyerFit {
  return finalizeBuyerFit({
    functionalRelevance: { score: parts.functional[0], max: 30, explanation: parts.functional[1] },
    responsibility: { score: parts.responsibility[0], max: 25, explanation: parts.responsibility[1] },
    purchasingAuthority: {
      score: parts.authority[0],
      max: 20,
      explanation: parts.authority[1],
      basis: parts.authority[2],
    },
    initiativeEvidence: { score: parts.initiatives[0], max: 15, explanation: parts.initiatives[1] },
    firstContact: { score: parts.first[0], max: 10, explanation: parts.first[1] },
  });
}

export const demoPeople = [
  {
    id: DEMO_MICHAEL_ID,
    name: "Michael Chen",
    title: "VP of Operations",
    department: "Operations",
    seniority: "Vice President",
    buyerRole: "champion" as const,
    location: "Toronto, Canada",
    evidenceConfidence: "high" as const,
    recommendedFirstContact: true,
    identityStatus: "verified" as const,
    whyThisPerson:
      "Operations owns the picking, reporting, and bottleneck problems RelayOps is built for. Michael is senior enough to sponsor a conversation and close enough to the floor to care.",
    whyNow:
      "Northline is running three facilities. Public sample material describes pressure on fulfillment performance, which is when an operations leader looks for a tighter view of the floor.",
    purchasingRole:
      "Likely internal champion and a strong influence on an operations purchase. Budget signature is inferred, not verified.",
    painPoints: [
      "Picking routes that waste walking time",
      "Manual reporting after shifts",
      "Bottlenecks that show up late",
    ],
    uncertainties: [
      "Whether he holds final signature on a CAD $40,000 contract",
      "Which WMS Northline already uses",
    ],
    buyerFit: fit({
      functional: [30, "Operations is the department that lives with picking delays and manual reporting."],
      responsibility: [25, "A VP of Operations is accountable for warehouse performance across the facilities."],
      authority: [18, "Likely influences a CAD $40,000 operations purchase. Signing authority is inferred from title, not verified.", "inferred"],
      initiatives: [14, "Sample research ties him to fulfillment performance and facility operations."],
      first: [9, "Senior enough to matter and close enough to the problem for a first meeting."],
    }),
  },
  {
    id: DEMO_SARAH_ID,
    name: "Sarah Williams",
    title: "Director of Supply Chain",
    department: "Supply chain",
    seniority: "Director",
    buyerRole: "end_user" as const,
    location: "Toronto, Canada",
    evidenceConfidence: "high" as const,
    recommendedFirstContact: false,
    identityStatus: "verified" as const,
    whyThisPerson: "She runs the supply chain work the product improves, and a director is often the most practical first conversation.",
    whyNow: "A director living in daily fulfillment issues can validate the problem before a VP is asked for time.",
    purchasingRole: "Operator and likely internal champion. Unlikely to be the sole economic buyer.",
    painPoints: ["Inventory flowing through three sites", "Unclear handoffs between facilities"],
    uncertainties: ["How much budget she controls directly"],
    buyerFit: fit({
      functional: [28, "Supply chain leadership sits on the same fulfillment problems as operations."],
      responsibility: [24, "A director manages the function day to day."],
      authority: [15, "May sponsor a project. Final purchasing authority is inferred and probably shared.", "inferred"],
      initiatives: [12, "Role is directly tied to distribution performance in the sample account."],
      first: [10, "Approachable operator and a strong alternate first contact."],
    }),
  },
  {
    id: DEMO_DANIEL_ID,
    name: "Daniel Brooks",
    title: "Chief Financial Officer",
    department: "Finance",
    seniority: "C-level",
    buyerRole: "economic_buyer" as const,
    location: "Toronto, Canada",
    evidenceConfidence: "medium" as const,
    recommendedFirstContact: false,
    identityStatus: "verified" as const,
    whyThisPerson: "He is the clearest economic buyer. He is a weaker first conversation because the pain is not in finance.",
    whyNow: "A CAD $40,000 contract will eventually need a finance conversation, after operations confirms the problem.",
    purchasingRole: "Economic buyer. Purchasing authority is supported by the CFO title.",
    painPoints: ["Labor cost without a clear operational cause"],
    uncertainties: ["Whether he delegates software under this amount"],
    buyerFit: fit({
      functional: [18, "Finance feels the cost, but does not run the warehouse floor."],
      responsibility: [16, "He is responsible for spend, not for picking routes."],
      authority: [20, "CFO title is verified purchasing authority for a contract of this size.", "verified"],
      initiatives: [12, "Cost discipline is part of the role. No operations program was verified."],
      first: [8, "Better as a later conversation once an operator sponsors the problem."],
    }),
  },
  {
    id: DEMO_RACHEL_ID,
    name: "Rachel Morgan",
    title: "Head of IT",
    department: "IT",
    seniority: "Head",
    buyerRole: "influencer" as const,
    location: "Toronto, Canada",
    evidenceConfidence: "medium" as const,
    recommendedFirstContact: false,
    identityStatus: "verified" as const,
    whyThisPerson: "IT will be asked about integration, but IT does not own the warehouse problem.",
    whyNow: "Useful after an operator agrees the workflow is real.",
    purchasingRole: "Technical influencer. Not the economic buyer.",
    painPoints: ["Another tool that needs integration"],
    uncertainties: ["Who selects warehouse software today"],
    buyerFit: fit({
      functional: [20, "IT may own systems, but the pain sits in warehouse operations."],
      responsibility: [12, "She is responsible for technology, not fulfillment performance."],
      authority: [14, "Can block a purchase on security or integration grounds. Budget ownership is inferred.", "inferred"],
      initiatives: [14, "A systems leader is relevant once the workflow is sponsored."],
      first: [8, "A first meeting with IT usually starts with integration, not the operator's problem."],
    }),
  },
];

export const ambiguousPerson = {
  id: DEMO_AMBIGUOUS_ID,
  name: "Michael Chen",
  title: "Software engineer",
  department: "Engineering",
  seniority: "Individual contributor",
  buyerRole: "unknown" as const,
  location: "Vancouver, Canada",
  evidenceConfidence: "low" as const,
  recommendedFirstContact: false,
  identityStatus: "uncertain" as const,
  whyThisPerson: "The name matches, but the employer and role do not. Excluded from recommendations.",
  whyNow: "Not applicable.",
  purchasingRole: "None identified.",
  painPoints: [],
  uncertainties: ["This is a different Michael Chen. Do not merge him with the Northline executive."],
  buyerFit: fit({
    functional: [4, "Engineering at another company is not the buying center."],
    responsibility: [2, "No responsibility for Northline operations was found."],
    authority: [0, "No purchasing authority at Northline.", "inferred"],
    initiatives: [0, "No relevant initiative."],
    first: [0, "Not a first contact for this account."],
  }),
};

export const demoSources = [
  {
    id: "src-relay-site",
    title: "RelayOps product overview (simulated)",
    url: "demo://relayops/product",
    excerpt: "RelayOps helps distribution teams optimize picking routes, reduce manual reporting, and find fulfillment bottlenecks.",
    query: "demo sample",
  },
  {
    id: "src-northline-about",
    title: "Northline Logistics company profile (simulated)",
    url: "demo://northline/about",
    excerpt: "Northline Logistics is a Toronto distribution company with 350 employees and three facilities.",
    query: "demo sample",
  },
  {
    id: "src-michael-role",
    title: "Northline operations leadership note (simulated)",
    url: "demo://northline/leadership/michael-chen",
    excerpt: "Michael Chen, VP of Operations at Northline Logistics, oversees fulfillment across the Toronto network.",
    query: "demo sample",
  },
  {
    id: "src-marathon",
    title: "Michael Chen on the Toronto Waterfront Marathon (simulated)",
    url: "demo://sources/michael-chen-marathon",
    excerpt: "Michael Chen wrote that he finished the Toronto Waterfront Marathon and thanked the volunteers.",
    query: "demo sample",
  },
  {
    id: "src-leafs-1",
    title: "Michael Chen on the Toronto Maple Leafs (simulated)",
    url: "demo://sources/michael-chen-leafs-1",
    excerpt: "Michael Chen posted that he would be watching the Maple Leafs and that Toronto hockey nights are a ritual.",
    query: "demo sample",
  },
  {
    id: "src-leafs-2",
    title: "Second public note on the Maple Leafs (simulated)",
    url: "demo://sources/michael-chen-leafs-2",
    excerpt: "In a later post, Michael Chen called the Maple Leafs his team and talked about going to a game.",
    query: "demo sample",
  },
  {
    id: "src-coffee",
    title: "Operations podcast mention (simulated)",
    url: "demo://sources/michael-chen-coffee",
    excerpt: "On a logistics podcast, Michael Chen mentioned starting warehouse walkthroughs after a specialty coffee.",
    query: "demo sample",
  },
  {
    id: "src-f1",
    title: "Single Formula 1 repost (simulated)",
    url: "demo://sources/michael-chen-f1",
    excerpt: "Michael Chen reposted one Formula 1 highlight. He did not add his own comment.",
    query: "demo sample",
  },
  {
    id: "src-ambiguous",
    title: "Unrelated Michael Chen (simulated)",
    url: "demo://sources/michael-chen-vancouver",
    excerpt: "A different Michael Chen, a software engineer in Vancouver, spoke at a meetup. No link to Northline Logistics.",
    query: "demo sample",
  },
];

export const demoInterests = [
  {
    id: "demo-interest-leafs",
    name: "Toronto Maple Leafs",
    category: "Sports",
    description: "Public support for the Toronto Maple Leafs.",
    evidenceSummary: "Two separate simulated posts in his own words about following the team.",
    signalCount: 2,
    confidence: "high" as const,
    identityMatch: "verified" as const,
    suitability: "suitable" as const,
    approvalStatus: "pending" as const,
    sourceIds: ["src-leafs-1", "src-leafs-2"],
  },
  {
    id: "demo-interest-running",
    name: "Running",
    category: "Sports",
    description: "Distance running, including a publicly shared marathon finish.",
    evidenceSummary: "He publicly celebrated finishing the Toronto Waterfront Marathon.",
    signalCount: 1,
    confidence: "high" as const,
    identityMatch: "verified" as const,
    suitability: "suitable" as const,
    approvalStatus: "pending" as const,
    sourceIds: ["src-marathon"],
  },
  {
    id: "demo-interest-coffee",
    name: "Specialty coffee",
    category: "Food",
    description: "An interest in specialty coffee mentioned in a long-form interview.",
    evidenceSummary: "One podcast mention of specialty coffee before warehouse walkthroughs.",
    signalCount: 1,
    confidence: "medium" as const,
    identityMatch: "verified" as const,
    suitability: "suitable" as const,
    approvalStatus: "pending" as const,
    sourceIds: ["src-coffee"],
  },
  {
    id: "demo-interest-f1",
    name: "Formula 1",
    category: "Sports",
    description: "A single repost of a Formula 1 highlight.",
    evidenceSummary: "One repost, with no first-person comment. Too weak to personalize a gift.",
    signalCount: 1,
    confidence: "low" as const,
    identityMatch: "verified" as const,
    suitability: "review" as const,
    approvalStatus: "pending" as const,
    sourceIds: ["src-f1"],
  },
];

export function isRelayInput(input: { companyName?: string; website?: string; productName?: string }) {
  const blob = `${input.companyName ?? ""} ${input.website ?? ""} ${input.productName ?? ""}`.toLowerCase();
  return blob.includes("relayops") || blob.includes("relay ops");
}

export function isNorthlineInput(input: { name?: string; website?: string }) {
  const blob = `${input.name ?? ""} ${input.website ?? ""}`.toLowerCase();
  return blob.includes("northline");
}
