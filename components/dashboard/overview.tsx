"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PipelineChart } from "@/components/dashboard/chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mutate } from "@/components/research/use-run";
import { PIPELINE, type PipelineStage, type Prospect } from "@/types/domain";

export function Overview({
  researched,
  pendingApprovals,
  conceptsApproved,
  conversations,
  actualSpend,
  costPerConversation,
  currency,
  stages,
  activity,
  prospects,
  mode,
}: {
  researched: number;
  pendingApprovals: number;
  conceptsApproved: number;
  conversations: number;
  actualSpend: number;
  costPerConversation: number | null;
  currency: string;
  stages: Record<string, number>;
  activity: Array<{ id: string; message: string; createdAt: string }>;
  prospects: Prospect[];
  mode: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const chart = PIPELINE.map((stage) => ({ label: stage.label, count: stages[stage.id] ?? 0 }));
  const next = suggest(prospects);

  async function loadSample() {
    setBusy("sample");
    try {
      await mutate("load-demo");
      toast.success("Sample account ready");
      router.push("/prospects/demo-prospect-michael");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load the sample");
    } finally {
      setBusy(null);
    }
  }

  async function setStage(id: string, stage: PipelineStage) {
    setBusy(id);
    try {
      await mutate("set-stage", { id, stage });
      toast.success("Outcome updated");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Overview</p>
          <h1 className="font-serif text-4xl tracking-tight">The work in front of you</h1>
          <p className="mt-2 max-w-xl text-muted">One prospect at a time. Counts below come from records in this workspace{mode === "demo" ? ", including the simulated sample." : "."}</p>
        </div>
        <Button asChild>
          <Link href="/research">Find my first conversation</Link>
        </Button>
      </div>

      {researched === 0 ? (
        <div className="mt-10 rounded-[14px] border border-dashed border-line bg-card px-8 py-16 text-center">
          <h2 className="font-serif text-3xl">No prospects yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">Start with the company you sell, then choose one account. Sample data stays out of Live mode until you ask for it.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button disabled={busy === "sample"} onClick={loadSample}>Try a sample account</Button>
            <Button asChild variant="secondary"><Link href="/product">What are you selling?</Link></Button>
          </div>
        </div>
      ) : (
        <>
          <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-line py-5 sm:grid-cols-3">
            <Stat label="Prospects researched" value={String(researched)} />
            <Stat label="Pending approvals" value={String(pendingApprovals)} />
            <Stat label="Concepts approved" value={String(conceptsApproved)} />
            <Stat label="Conversations booked" value={String(conversations)} />
            <Stat label="Actual spending" value={formatMoney(actualSpend, currency)} />
            <Stat label="Cost per conversation" value={costPerConversation === null ? "—" : formatMoney(costPerConversation, currency)} />
          </dl>
          {next ? (
            <div className="mt-6 rounded-[12px] border border-line bg-card px-4 py-3 text-sm">
              <span className="text-muted">Next action. </span>
              {next}
            </div>
          ) : null}
          <div className="mt-6 rounded-[14px] border border-line bg-card p-4">
            <h2 className="mb-2 text-sm font-medium">Pipeline</h2>
            <PipelineChart data={chart} />
          </div>
          <div className="mt-6 overflow-hidden rounded-[14px] border border-line bg-card">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Prospect</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Spend</th>
                </tr>
              </thead>
              <tbody>
                {prospects.map((prospect) => (
                  <tr key={prospect.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <Link href={`/prospects/${prospect.id}`} className="font-medium hover:text-accent">{prospect.name}</Link>
                      <p className="text-xs text-muted">{prospect.title}{prospect.isDemo ? " · Simulated" : ""}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Stage for ${prospect.name}`}
                        className="h-9 rounded-[8px] border border-line bg-card px-2"
                        value={prospect.pipelineStage}
                        disabled={busy === prospect.id}
                        onChange={(event) => setStage(prospect.id, event.target.value as PipelineStage)}
                      >
                        {PIPELINE.map((stage) => (
                          <option key={stage.id} value={stage.id}>{stage.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-muted">{prospect.actualSpend === null ? "Not recorded" : formatMoney(prospect.actualSpend, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-medium">Recent activity</h2>
        {activity.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing has happened yet.</p> : (
          <ul className="mt-3 space-y-2">
            {activity.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 rounded-[12px] border border-line bg-card px-4 py-3 text-sm">
                <span>{item.message}</span>
                <time className="shrink-0 text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        )}
        {mode === "demo" ? <Badge tone="warning" className="mt-4">Demo mode is showing simulated records</Badge> : null}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-serif text-3xl tracking-tight">{value}</dd>
    </div>
  );
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function suggest(prospects: Prospect[]) {
  const approved = prospects.find((prospect) => prospect.approvalStatus === "approved" && prospect.researchStatus !== "complete");
  if (approved) return <Link className="text-accent" href={`/prospects/${approved.id}`}>Research interests for {approved.name}</Link>;
  const researched = prospects.find((prospect) => prospect.pipelineStage === "interests_researched");
  if (researched) return <Link className="text-accent" href={`/prospects/${researched.id}`}>Approve interests for {researched.name}</Link>;
  const ready = prospects.find((prospect) => prospect.pipelineStage === "gift_shortlisted");
  if (ready) return <Link className="text-accent" href={`/gift-studio/${ready.id}`}>Review concepts for {ready.name}</Link>;
  const waiting = prospects.find((prospect) => prospect.approvalStatus === "discovered");
  if (waiting) return <Link className="text-accent" href="/research">Choose who to approve</Link>;
  return null;
}
