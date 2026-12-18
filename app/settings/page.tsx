import { Suspense } from "react";
import { connection } from "next/server";
import { SettingsForm } from "@/components/settings/form";
import { getDb } from "@/lib/db/index";
import { getSettings } from "@/lib/db/queries";
import { providerStatus } from "@/lib/mode";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading settings…</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  await connection();
  const db = getDb();
  return <SettingsForm settings={getSettings(db)} status={providerStatus()} />;
}
