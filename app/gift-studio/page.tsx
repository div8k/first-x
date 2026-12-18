import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/lib/db/index";
import { getAccount, listProspects } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading gift studio…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const db = getDb();
  const prospects = listProspects(db).filter((prospect) => prospect.approvalStatus === "approved" && !prospect.archived);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-4xl tracking-tight">Gift Studio</h1>
      <p className="mt-2 text-muted">Choose one approved prospect. Concepts are not generated for everyone at once.</p>
      {prospects.length === 0 ? (
        <p className="mt-8 text-sm text-muted">Approve a prospect before opening the studio.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-[12px] border border-line bg-card">
          {prospects.map((prospect) => (
            <li key={prospect.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>{prospect.name} · {getAccount(db, prospect.accountId)?.name}</span>
              <Link className="text-accent" href={`/gift-studio/${prospect.id}`}>Open</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
