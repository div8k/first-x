import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { GiftStudio } from "@/components/gifts/studio";
import { getDb } from "@/lib/db/index";
import { getSettings, listDrafts, listGifts, listInterests, listVendors, loadProspectBundle } from "@/lib/db/queries";

export default function Page({ params }: { params: Promise<{ prospectId: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading concepts…</p>}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: { params: Promise<{ prospectId: string }> }) {
  await connection();
  const { prospectId } = await params;
  const db = getDb();
  const bundle = loadProspectBundle(db, prospectId);
  if (!bundle?.account && !bundle?.prospect) notFound();
  if (!bundle) notFound();
  const settings = getSettings(db);
  const gifts = listGifts(db, prospectId).filter((gift) => gift.active && !gift.rejected);
  const vendors: Record<string, ReturnType<typeof listVendors>> = {};
  for (const gift of gifts) vendors[gift.id] = listVendors(db, gift.id);
  return (
    <GiftStudio
      prospect={bundle.prospect}
      account={bundle.account}
      interests={listInterests(db, prospectId)}
      gifts={gifts}
      vendors={vendors}
      drafts={listDrafts(db, prospectId)}
      defaults={{
        currency: settings.currency,
        country: settings.deliveryCountry,
        policy: settings.giftingPolicy,
        budget: bundle.profile?.giftBudget ?? 150,
        sender: settings.userName,
        product: bundle.profile?.productName ?? "the product",
        mode: settings.mode,
      }}
    />
  );
}
