import type { DB } from "@/lib/db/index";
import { AppError } from "@/lib/errors";
import { tavilySearch } from "@/lib/search/tavily";
import { searchLink } from "@/lib/search/queries";
import { createId, nowIso } from "@/lib/utils";

const PRICE = /(?:CA\$|C\$|US\$|\$|€|£)\s?\d{1,4}(?:\.\d{2})?/;

export async function findVendorOptions(db: DB, input: {
  query: string;
  conceptId: string;
  currency: string;
  country: string;
  live: boolean;
}) {
  const retrievedAt = nowIso();
  if (!input.live || !input.query) {
    return fallback(input.query || `${input.country} gift`, input.conceptId, input.currency, retrievedAt);
  }
  try {
    const hits = await tavilySearch(db, input.query, input.conceptId);
    const options = hits.slice(0, 4).map((hit) => {
      const price = hit.excerpt.match(PRICE)?.[0] ?? null;
      return {
        id: createId("vendor"),
        conceptId: input.conceptId,
        title: hit.title,
        merchant: merchantFromUrl(hit.url),
        url: hit.url,
        priceLabel: price ?? "Check merchant",
        currency: input.currency,
        customization: "Not verified",
        shipping: /shipping/i.test(hit.excerpt) ? "Mentioned in the listing excerpt" : "Unknown",
        retrievedAt,
        estimated: false,
        kind: "listing" as const,
      };
    });
    if (options.length === 0) return fallback(input.query, input.conceptId, input.currency, retrievedAt);
    return options;
  } catch (error) {
    if (error instanceof AppError && (error.code === "RATE_LIMIT" || error.code === "CONFIG")) throw error;
    return fallback(input.query, input.conceptId, input.currency, retrievedAt);
  }
}

function fallback(query: string, conceptId: string, currency: string, retrievedAt: string) {
  const searches = [query, `${query} custom`, `${query} gift`].filter(Boolean).slice(0, 3);
  return searches.map((item) => ({
    id: createId("vendor"),
    conceptId,
    title: `Search for “${item}”`,
    merchant: "Web search",
    url: searchLink(item),
    priceLabel: "Check merchant",
    currency,
    customization: "Not verified",
    shipping: "Unknown",
    retrievedAt,
    estimated: false,
    kind: "search_link" as const,
  }));
}

function merchantFromUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Unknown merchant";
  }
}
