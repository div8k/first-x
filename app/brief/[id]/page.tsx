import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/brief/print-button";
import { ConceptPreview } from "@/components/gifts/previews";
import { getDb } from "@/lib/db/index";
import { getGift, getSettings, latestApprovalForProspect, listDrafts, listGifts, listInterests, loadProspectBundle } from "@/lib/db/queries";
import { costLabel } from "@/lib/utils";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm">Preparing brief…</p>}>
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
  const approval = latestApprovalForProspect(db, id);
  const gift = (approval?.conceptId ? getGift(db, approval.conceptId) : null) ?? listGifts(db, id).find((item) => item.selected) ?? null;
  const draft = listDrafts(db, id).find((item) => item.id === approval?.draftId) ?? listDrafts(db, id)[0] ?? null;
  const interests = listInterests(db, id).filter((interest) => interest.approvalStatus === "approved");
  const settings = getSettings(db);
  return (
    <article className="print-sheet mx-auto max-w-3xl px-8 py-10">
      <p className="text-xs uppercase tracking-[0.16em] text-muted">First X outreach brief</p>
      <h1 className="mt-2 font-serif text-4xl">{bundle.prospect.name}</h1>
      <p className="text-muted">{bundle.prospect.title} · {bundle.account?.name} · {bundle.prospect.location}</p>
      <p className="mt-2 text-sm">{approval?.status === "approved" ? "Approved for human execution." : "Draft — not yet approved."} Nothing in this brief has been sent or purchased.</p>
      {bundle.prospect.isDemo ? <p className="mt-2 text-sm">Simulated sample. Do not treat these sources as live research.</p> : null}
      <h2 className="mt-8 text-sm font-medium">Why this conversation</h2>
      <p className="mt-2 text-sm">{bundle.prospect.whyThisPerson}</p>
      <h2 className="mt-6 text-sm font-medium">Approved interests</h2>
      <ul className="mt-2 list-disc pl-5 text-sm">{interests.map((interest) => <li key={interest.id}>{interest.name} — {interest.confidence}. {interest.evidenceSummary}</li>)}</ul>
      {gift ? (
        <section className="mt-6">
          <h2 className="text-sm font-medium">Selected concept</h2>
          <div className="mt-3 max-w-sm"><ConceptPreview type={gift.previewType} config={gift.previewConfig} /></div>
          <p className="mt-2 text-sm">{gift.name}. Estimated {costLabel(gift.costMin, gift.costMax, gift.currency)}. Concept preview, not a product photo.</p>
          <p className="mt-2 text-sm">{gift.note}</p>
        </section>
      ) : null}
      <h2 className="mt-6 text-sm font-medium">Message</h2>
      <p className="mt-2 whitespace-pre-wrap text-sm">{draft?.body ?? "No message saved."}</p>
      <p className="mt-8 text-xs text-muted">Prepared for {settings.userName}, {settings.userRole}. Gifting policy: {approval?.giftingPolicy ?? settings.giftingPolicy}.</p>
      <PrintButton />
    </article>
  );
}
