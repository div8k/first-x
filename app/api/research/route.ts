import { getDb } from "@/lib/db/index";
import { ndjson } from "@/lib/http/ndjson";
import { runResearch } from "@/lib/workflow/run";
import type { StreamEvent } from "@/types/domain";

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  const db = getDb();
  return ndjson(async (send, isCancelled) => {
    await runResearch(db, body, send as (event: StreamEvent) => void, isCancelled);
  });
}
