import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ApprovalDetail } from "@/components/approvals/detail";
import { getDb } from "@/lib/db/index";
import { getGift, getSettings, latestApprovalForProspect, listDrafts, listGifts, listInterests, listSources, listVendors, loadProspectBundle } from "@/lib/db/queries";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading approval…</p>}>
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
  const selected = listGifts(db, id).find((gift) => gift.selected) ?? null;
  const approval = latestApprovalForProspect(db, id);
  const gift = approval?.conceptId ? getGift(db, approval.conceptId) : selected;
  const drafts = listDrafts(db, id);
  const draft = drafts.find((item) => item.id === approval?.draftId) ?? drafts[0] ?? null;
  const settings = getSettings(db);
  const concerns = [
    ...(gift?.riskFlags ?? []),
    ...bundle.prospect.uncertainties,
  ];
  return (
    <ApprovalDetail
      prospect={bundle.prospect}
      account={bundle.account}
      interests={listInterests(db, id)}
      gift={gift}
      draft={draft}
      sources={listSources(db, { prospectId: id })}
      vendors={gift ? listVendors(db, gift.id) : []}
      concerns={concerns}
      policy={approval?.giftingPolicy ?? settings.giftingPolicy}
      checks={approval?.checks ?? null}
      status={approval?.status ?? null}
    />
  );
}
