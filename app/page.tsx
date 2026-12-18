import { Suspense } from "react";
import { connection } from "next/server";
import { Overview } from "@/components/dashboard/overview";
import { getDb } from "@/lib/db/index";
import { dashboard, getSettings } from "@/lib/db/queries";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading overview…</p>}>
      <OverviewLoader />
    </Suspense>
  );
}

async function OverviewLoader() {
  await connection();
  const db = getDb();
  const data = dashboard(db);
  const settings = getSettings(db);
  return (
    <Overview
      researched={data.researched}
      pendingApprovals={data.pendingApprovals}
      conceptsApproved={data.conceptsApproved}
      conversations={data.conversations}
      actualSpend={data.actualSpend}
      costPerConversation={data.costPerConversation}
      currency={settings.currency}
      stages={data.stages}
      activity={data.activity}
      prospects={data.prospects}
      mode={settings.mode}
    />
  );
}
