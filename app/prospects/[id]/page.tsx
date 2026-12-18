import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ProspectProfile } from "@/components/prospects/profile";
import { getDb } from "@/lib/db/index";
import { listProspects, loadProspectBundle } from "@/lib/db/queries";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading profile…</p>}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const db = getDb();
  const bundle = loadProspectBundle(db, id);
  if (!bundle) notFound();
  const siblings = listProspects(db).filter((prospect) => prospect.accountId === bundle.prospect.accountId);
  return (
    <ProspectProfile
      prospect={bundle.prospect}
      account={bundle.account}
      profile={bundle.profile}
      sources={bundle.sources}
      interests={bundle.interests}
      gifts={bundle.gifts}
      siblings={siblings}
    />
  );
}
