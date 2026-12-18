import { Suspense } from "react";
import { connection } from "next/server";
import { ProspectList } from "@/components/prospects/list";
import { getDb } from "@/lib/db/index";
import { listAccounts, listProspects } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading prospects…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const db = getDb();
  return <ProspectList prospects={listProspects(db)} accounts={listAccounts(db)} />;
}
