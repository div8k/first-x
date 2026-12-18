import { Suspense } from "react";
import { connection } from "next/server";
import { ProductStudio } from "@/components/product/studio";
import { getDb } from "@/lib/db/index";
import { getSettings, listProfiles } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading product profiles…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const db = getDb();
  return <ProductStudio profiles={listProfiles(db)} mode={getSettings(db).mode} />;
}
