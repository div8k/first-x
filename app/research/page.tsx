import { Suspense } from "react";
import { connection } from "next/server";
import { ResearchStudio } from "@/components/research/studio";
import { getDb } from "@/lib/db/index";
import { getApprovedProfile, getSettings, listAccounts, listProspects } from "@/lib/db/queries";

export default function Page({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading research…</p>}>
      <Loader searchParams={searchParams} />
    </Suspense>
  );
}

async function Loader({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  await connection();
  const params = await searchParams;
  const db = getDb();
  return (
    <ResearchStudio
      accounts={listAccounts(db)}
      prospects={listProspects(db)}
      profile={getApprovedProfile(db)}
      mode={getSettings(db).mode}
      initialAccountId={params.account}
    />
  );
}
