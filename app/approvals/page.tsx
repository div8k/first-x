import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/lib/db/index";
import { getAccount, latestApprovalForProspect, listProspects } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading approvals…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const db = getDb();
  const rows = listProspects(db).filter((prospect) => !prospect.archived && prospect.approvalStatus === "approved");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-4xl tracking-tight">Approvals</h1>
      <p className="mt-2 text-muted">Approval means the plan is ready for you to execute. First X does not send, buy, or contact anyone.</p>
      {rows.length === 0 ? <p className="mt-8 text-sm text-muted">Nothing is waiting. Approve a prospect to start a plan.</p> : (
        <ul className="mt-6 divide-y divide-line rounded-[12px] border border-line bg-card">
          {rows.map((prospect) => {
            const approval = latestApprovalForProspect(db, prospect.id);
            return (
              <li key={prospect.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{prospect.name}</p>
                  <p className="text-xs text-muted">{getAccount(db, prospect.accountId)?.name} · {approval?.status ?? prospect.pipelineStage.replaceAll("_", " ")}</p>
                </div>
                <Link className="text-accent" href={`/approvals/${prospect.id}`}>Review</Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
