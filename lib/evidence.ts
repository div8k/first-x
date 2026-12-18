import { canonicalUrl } from "@/lib/utils";
import type { Confidence, IdentityStatus } from "@/types/domain";

export type EvidenceHit = {
  id: string;
  title: string;
  url: string;
  excerpt: string;
  publishedAt?: string | null;
};

export function keepKnownSourceIds(cited: string[], known: { id: string }[]) {
  const ids = new Set(known.map((source) => source.id));
  return cited.filter((id) => ids.has(id));
}

export function dedupeHits<T extends { url: string; excerpt: string; title?: string }>(hits: T[]) {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const hit of hits) {
    const key = canonicalUrl(hit.url) || `${hit.title ?? ""}:${hit.excerpt.slice(0, 120)}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(hit);
  }
  return unique;
}

export function confidenceFromSignals(input: {
  explicitFirstPerson: boolean;
  independentSignals: number;
  weakOnly: boolean;
}): Confidence {
  if (input.weakOnly && input.independentSignals < 2 && !input.explicitFirstPerson) return "low";
  if (input.explicitFirstPerson || input.independentSignals >= 2) return "high";
  if (input.independentSignals === 1) return "medium";
  return "low";
}

export function matchIdentity(input: {
  personName: string;
  employer: string;
  title: string;
  excerpt: string;
  sourceTitle: string;
}): IdentityStatus {
  const blob = `${input.sourceTitle} ${input.excerpt}`.toLowerCase();
  const parts = input.personName.toLowerCase().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.at(-1) ?? "";
  const hasName = Boolean(first && last && blob.includes(first) && blob.includes(last));
  const employerToken = input.employer.toLowerCase().split(/\s+/).find((part) => part.length > 3) ?? "";
  const hasEmployer = employerToken ? blob.includes(employerToken) : false;
  const titleToken = input.title.toLowerCase().split(/\s+/).find((part) => part.length > 3) ?? "";
  const hasRole = titleToken ? blob.includes(titleToken) : false;
  if (hasName && (hasEmployer || hasRole)) return "verified";
  return "uncertain";
}

export function assertNoInventedUrls(text: string, allowed: string[]) {
  const urls = text.match(/https?:\/\/[^\s)]+/g) ?? [];
  const allow = new Set(allowed.map((url) => canonicalUrl(url)));
  return urls.filter((url) => !allow.has(canonicalUrl(url.replace(/[.,]$/, ""))));
}
