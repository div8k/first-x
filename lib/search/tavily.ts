import "server-only";
import { createHash } from "crypto";
import { AppError } from "@/lib/errors";
import type { DB } from "@/lib/db/index";
import { countUsageToday, getCache, getSettings, recordUsage, setCache } from "@/lib/db/queries";
import { envKey } from "@/lib/mode";
import { createId } from "@/lib/utils";

export type SearchHit = {
  id: string;
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string | null;
  query: string;
};

const inflight = new Map<string, Promise<SearchHit[]>>();

function keyFor(query: string) {
  return createHash("sha256").update(`tavily:${query.toLowerCase().trim()}`).digest("hex");
}

export async function tavilySearch(db: DB, query: string, entityId?: string | null): Promise<SearchHit[]> {
  const cacheKey = keyFor(query);
  const cached = getCache(db, cacheKey);
  if (Array.isArray(cached)) return cached as SearchHit[];

  const existing = inflight.get(cacheKey);
  if (existing) return existing;

  const promise = fetchSearch(db, query, cacheKey, entityId).finally(() => inflight.delete(cacheKey));
  inflight.set(cacheKey, promise);
  return promise;
}

async function fetchSearch(db: DB, query: string, cacheKey: string, entityId?: string | null) {
  const apiKey = envKey("TAVILY_API_KEY");
  if (!apiKey) {
    throw new AppError("TAVILY_API_KEY is missing. Add it to .env.local and restart the dev server.", "CONFIG");
  }
  const settings = getSettings(db);
  if (countUsageToday(db) >= settings.requestCap) {
    throw new AppError(
      `Daily API cap of ${settings.requestCap} is reached. Raise it in Settings or wait until tomorrow.`,
      "RATE_LIMIT",
    );
  }

  let response: Response | null = null;
  let attempt = 0;
  while (attempt < 2) {
    attempt += 1;
    try {
      response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          query,
          search_depth: "basic",
          max_results: 5,
          include_answer: false,
        }),
        signal: AbortSignal.timeout(12000),
      });
    } catch (error) {
      recordUsage(db, { provider: "tavily", operation: "search", success: false, statusCode: 0 });
      throw new AppError(
        error instanceof Error ? `Search timed out or failed: ${error.message}` : "Search failed.",
        "PROVIDER",
      );
    }
    if (response.status === 429 && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      continue;
    }
    break;
  }

  if (!response) {
    throw new AppError("Search did not return a response.", "PROVIDER");
  }
  recordUsage(db, { provider: "tavily", operation: "search", success: response.ok, statusCode: response.status });
  if (response.status === 429) {
    throw new AppError(
      "Tavily rate-limited this search. Wait a moment and retry. First X will not keep retrying.",
      "RATE_LIMIT",
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new AppError("Tavily rejected this API key. Create a new key, put it in .env.local, and restart the dev server.", "CONFIG");
  }
  if (!response.ok) {
    throw new AppError(`Tavily returned ${response.status}. Check the API key and try again.`, "PROVIDER");
  }

  const payload = (await response.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string; published_date?: string }>;
  };
  const hits: SearchHit[] = (payload.results ?? [])
    .filter((result) => result.url && result.title)
    .slice(0, 5)
    .map((result) => ({
      id: createId("src"),
      title: result.title ?? "Untitled",
      url: result.url ?? "",
      excerpt: (result.content ?? "").replace(/\s+/g, " ").slice(0, 500),
      publishedAt: result.published_date ?? null,
      query,
    }));
  setCache(db, { cacheKey, provider: "tavily", query, response: hits, entityId });
  return hits;
}
