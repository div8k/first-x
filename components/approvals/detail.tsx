"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConceptPreview } from "@/components/gifts/previews";
import { mutate } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/field";
import { costLabel } from "@/lib/utils";
import type { ApprovalChecks, GiftConcept, Interest, OutreachDraft, Prospect, ResearchSource, TargetAccount, VendorOption } from "@/types/domain";

const empty: ApprovalChecks = { identity: false, personalization: false, budget: false, policy: false, message: false, delivery: false };

export function ApprovalDetail({
  prospect,
  account,
  interests,
  gift,
  draft,
  sources,
  vendors,
  concerns,
  policy,
  checks,
  status,
}: {
  prospect: Prospect;
  account: TargetAccount | null;
  interests: Interest[];
  gift: GiftConcept | null;
  draft: OutreachDraft | null;
  sources: ResearchSource[];
  vendors: VendorOption[];
  concerns: string[];
  policy: string;
  checks: ApprovalChecks | null;
  status: string | null;
}) {
  const router = useRouter();
  const [box, setBox] = useState<ApprovalChecks>(checks ?? empty);
  const [spend, setSpend] = useState(prospect.actualSpend?.toString() ?? "");
  const paid = Boolean(gift && gift.costMin > 0);
  const approvedInterests = interests.filter((interest) => interest.approvalStatus === "approved");

  function set(key: keyof ApprovalChecks, value: boolean) {
    setBox((current) => ({ ...current, [key]: value }));
  }

  async function decide(action: "approve-plan" | "reject-plan" | "save-later") {
    try {
      await mutate(action, {
        prospectId: prospect.id,
        conceptId: gift?.id ?? "",
        draftId: draft?.id ?? "",
        checks: box,
        policy,
        concerns,
      });
      toast.success(action === "approve-plan" ? "Plan approved for you to execute" : "Saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-muted">Approval centre</p>
      <h1 className="font-serif text-4xl tracking-tight">{prospect.name}</h1>
      <p className="mt-1 text-muted">{prospect.title} · {account?.name}</p>
      {status ? <Badge className="mt-3" tone={status === "approved" ? "accent" : "warning"}>{status}</Badge> : null}
      <section className="mt-6 space-y-3 text-sm">
        <p><span className="text-muted">Reason for targeting. </span>{prospect.whyThisPerson}</p>
        <p><span className="text-muted">Approved interests. </span>{approvedInterests.map((interest) => interest.name).join(", ") || "None"}</p>
        <p className="text-muted">{approvedInterests.map((interest) => interest.evidenceSummary).join(" ")}</p>
      </section>
      {gift ? (
        <section className="mt-6 rounded-[14px] border border-line bg-card p-4">
          <ConceptPreview type={gift.previewType} config={gift.previewConfig} />
          <h2 className="mt-3 font-medium">{gift.name}</h2>
          <p className="text-sm text-muted">Estimated {costLabel(gift.costMin, gift.costMax, gift.currency)}. This is not a merchant price.</p>
          <p className="mt-2 text-sm">{gift.appropriateness.replaceAll("_", " ")}</p>
          {vendors[0] ? <a className="mt-2 inline-block text-sm text-accent" href={vendors[0].url} target="_blank" rel="noreferrer">{vendors[0].title}</a> : <p className="mt-2 text-sm text-muted">No purchasing link yet.</p>}
        </section>
      ) : <p className="mt-6 text-sm text-muted">No concept selected. You can still approve a gift-free note.</p>}
      <section className="mt-6">
        <h2 className="text-sm font-medium">Draft message</h2>
        <p className="mt-2 whitespace-pre-wrap rounded-[12px] border border-line bg-card p-4 text-sm">{draft?.body || "No draft saved yet."}</p>
      </section>
      <section className="mt-6 text-sm">
        <p>Gifting policy: {policy}.</p>
        <h2 className="mt-3 font-medium">Outstanding concerns</h2>
        <ul className="mt-2 list-disc pl-4 text-muted">
          {(concerns.length ? concerns : ["Confirm identity against the sources before you send anything."]).map((item) => <li key={item}>{item}</li>)}
          {sources.some((source) => source.isSimulated) ? <li>Sources on this record are simulated.</li> : null}
        </ul>
      </section>
      <fieldset className="mt-8 space-y-3 rounded-[14px] border border-accent/25 bg-accent-soft px-5 py-4">
        <legend className="px-1 text-sm font-medium text-accent">Your approval</legend>
        <Check label="I have verified the prospect's identity." checked={box.identity} onChange={(value) => set("identity", value)} />
        <Check label="I have reviewed the message." checked={box.message} onChange={(value) => set("message", value)} />
        {gift ? <Check label="The personalization is appropriate." checked={box.personalization} onChange={(value) => set("personalization", value)} /> : null}
        {paid ? <Check label="The gift is within budget." checked={box.budget} onChange={(value) => set("budget", value)} /> : null}
        {paid ? <Check label="The recipient's gifting policy permits this action." checked={box.policy} onChange={(value) => set("policy", value)} /> : null}
        {paid ? <Check label="Delivery arrangements will be recipient-confirmed." checked={box.delivery} onChange={(value) => set("delivery", value)} /> : null}
      </fieldset>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={() => decide("approve-plan")}>Approve plan</Button>
        <Button variant="secondary" asChild><Link href={`/gift-studio/${prospect.id}`}>Request new ideas</Link></Button>
        <Button variant="secondary" asChild><Link href={`/prospects/${prospect.id}`}>Edit research</Link></Button>
        <Button variant="secondary" onClick={() => decide("reject-plan")}>Reject</Button>
        <Button variant="secondary" onClick={() => decide("save-later")}>Save for later</Button>
        <Button variant="secondary" asChild><Link href={`/brief/${prospect.id}`}>Export outreach brief</Link></Button>
      </div>
      <form
        className="mt-6 flex flex-wrap items-end gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          await mutate("spend", { id: prospect.id, actualSpend: spend === "" ? null : Number(spend) });
          toast.success("Actual spend recorded");
          router.refresh();
        }}
      >
        <label className="text-sm">
          Actual spend, if you have already purchased
          <Input className="mt-1" inputMode="decimal" value={spend} onChange={(event) => setSpend(event.target.value)} />
        </label>
        <Button type="submit" variant="secondary">Record spend</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            await mutate("set-stage", { id: prospect.id, stage: "conversation_booked" });
            toast.success("Marked as a booked conversation");
            router.refresh();
          }}
        >
          Mark first conversation booked
        </Button>
      </form>
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
      <span>{label}</span>
    </label>
  );
}
