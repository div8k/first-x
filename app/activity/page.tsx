import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/lib/db/index";
import { listActivity } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading activity…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const entries = listActivity(getDb());
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-4xl tracking-tight">Activity</h1>
      <p className="mt-2 text-muted">A record of what this workspace actually did.</p>
      {entries.length === 0 ? <p className="mt-8 text-sm text-muted">No activity yet.</p> : (
        <ol className="mt-6 space-y-2">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-[12px] border border-line bg-card px-4 py-3 text-sm">
              <p>{entry.message}</p>
              <time className="text-xs text-muted">{new Date(entry.createdAt).toLocaleString()}</time>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
