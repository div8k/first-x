"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Timeline } from "@/components/research/timeline";
import { mutate, useRun } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initials } from "@/lib/utils";
import type { GiftConcept, Interest, ProductProfile, Prospect, ResearchSource, TargetAccount } from "@/types/domain";

export function ProspectProfile({
  prospect,
  account,
  profile,
  sources,
  interests,
  gifts,
  siblings,
}: {
  prospect: Prospect;
  account: TargetAccount | null;
  profile: ProductProfile | null;
  sources: ResearchSource[];
  interests: Interest[];
  gifts: GiftConcept[];
  siblings: Prospect[];
}) {
  const router = useRouter();
  const research = useRun();
  const [notes, setNotes] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [evidence, setEvidence] = useState<Interest | null>(null);
  const tone = prospect.evidenceConfidence === "high" ? "accent" : prospect.evidenceConfidence === "medium" ? "warning" : "neutral";

  async function approveInterest(id: string, status: "approved" | "rejected") {
    try {
      await mutate("set-interest", { id, status });
      toast.success(status === "approved" ? "Interest approved" : "Interest rejected");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update");
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-accent-soft font-serif text-xl text-accent">{initials(prospect.name)}</div>
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted">{account?.name ?? "Unknown company"}</p>
            <h1 className="font-serif text-5xl leading-none tracking-tight">{prospect.name}</h1>
            <p className="mt-2 text-muted">{prospect.title} · {prospect.location}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone="accent">Buyer fit {prospect.buyerFit.total}/100</Badge>
              <Badge tone={tone}>{prospect.researchStatus.replaceAll("_", " ")}</Badge>
              <Badge>{sources.length} sources</Badge>
              {prospect.isDemo ? <Badge tone="warning">Simulated sample</Badge> : null}
              {prospect.identityStatus === "uncertain" ? <Badge tone="danger">Uncertain identity</Badge> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {prospect.approvalStatus !== "approved" ? (
            <Button onClick={async () => { await mutate("approve-prospect", { id: prospect.id }); toast.success("Prospect approved"); router.refresh(); }}>
              Approve prospect and research interests
            </Button>
          ) : (
            <Button asChild><Link href={`/gift-studio/${prospect.id}`}>Generate personalized ideas</Link></Button>
          )}
          <Button variant="danger" onClick={async () => { await mutate("delete-prospect", { id: prospect.id }); router.push("/prospects"); router.refresh(); }}>Delete research</Button>
        </div>
      </header>

      <Tabs defaultValue="overview" className="mt-8">
        <TabsList>
          {["Overview", "Professional background", "Interests", "Evidence", "Gift recommendations", "Activity"].map((tab) => (
            <TabsTrigger key={tab} value={tab.toLowerCase().split(" ")[0]}>{tab}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-2">
            <article className="rounded-[12px] border border-line bg-card p-4 text-sm">
              <h2 className="font-medium">Why this person</h2>
              <p className="mt-2 text-muted">{prospect.whyThisPerson}</p>
              <h2 className="mt-4 font-medium">Why now</h2>
              <p className="mt-2 text-muted">{prospect.whyNow}</p>
            </article>
            <article className="rounded-[12px] border border-line bg-card p-4 text-sm">
              <h2 className="font-medium">Possible role in purchasing</h2>
              <p className="mt-2 text-muted">{prospect.purchasingRole}</p>
              <h2 className="mt-4 font-medium">What remains uncertain</h2>
              <ul className="mt-2 list-disc pl-4 text-muted">{prospect.uncertainties.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          </div>
          <h2 className="mt-6 text-sm font-medium">Alternative contacts</h2>
          <ul className="mt-2 space-y-2">
            {siblings.filter((person) => person.id !== prospect.id && person.identityStatus !== "uncertain").map((person) => (
              <li key={person.id}><Link className="text-sm text-accent" href={`/prospects/${person.id}`}>{person.name} · {person.title} · {person.buyerFit.total}/100</Link></li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="professional">
          <form
            className="grid max-w-xl gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              await mutate("update-prospect", {
                id: prospect.id,
                name: String(data.get("name") ?? ""),
                title: String(data.get("title") ?? ""),
                department: String(data.get("department") ?? ""),
                seniority: String(data.get("seniority") ?? ""),
                location: String(data.get("location") ?? ""),
                whyThisPerson: String(data.get("why") ?? ""),
              });
              toast.success("Corrections saved");
              router.refresh();
            }}
          >
            <Label htmlFor="pname">Name</Label>
            <Input id="pname" name="name" defaultValue={prospect.name} />
            <Label htmlFor="ptitle">Current position</Label>
            <Input id="ptitle" name="title" defaultValue={prospect.title} />
            <Label htmlFor="pdept">Department</Label>
            <Input id="pdept" name="department" defaultValue={prospect.department} />
            <Label htmlFor="psen">Seniority</Label>
            <Input id="psen" name="seniority" defaultValue={prospect.seniority} />
            <Label htmlFor="ploc">Professional location</Label>
            <Input id="ploc" name="location" defaultValue={prospect.location} />
            <Label htmlFor="pwhy">Why this person</Label>
            <Textarea id="pwhy" name="why" defaultValue={prospect.whyThisPerson} />
            <Button type="submit" variant="secondary">Save corrections</Button>
          </form>
          <ul className="mt-4 list-disc pl-5 text-sm text-muted">{prospect.painPoints.map((item) => <li key={item}>{item}</li>)}</ul>
        </TabsContent>
        <TabsContent value="interests">
          {prospect.approvalStatus !== "approved" ? <p className="text-sm text-muted">Approve this prospect before interest research runs.</p> : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button disabled={research.running} onClick={() => research.run({ action: "research-interests", prospectId: prospect.id, notes, sourceUrl })}>
                  Research publicly shared interests
                </Button>
                {research.running ? <Button variant="secondary" onClick={research.cancel}>Cancel</Button> : null}
              </div>
              <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Paste a public post or biography. Do not paste private messages." />
              <Input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="Optional public profile URL" aria-label="Public profile URL" />
              <Timeline steps={research.steps} />
              {research.error ? <p className="text-sm text-danger">{research.error}</p> : null}
              <div className="grid gap-3 md:grid-cols-2">
                {interests.map((interest) => (
                  <article key={interest.id} className="rise rounded-[12px] border border-line bg-card p-4" data-testid={`interest-${interest.id}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-medium">{interest.name}</h3>
                      <Badge tone={interest.confidence === "high" ? "accent" : interest.confidence === "low" ? "warning" : "neutral"}>{interest.confidence}</Badge>
                    </div>
                    <p className="mt-1 text-xs uppercase tracking-wide text-muted">{interest.category}</p>
                    <p className="mt-2 text-sm text-muted">{interest.evidenceSummary}</p>
                    <p className="mt-2 text-xs text-muted">{interest.signalCount} independent signal{interest.signalCount === 1 ? "" : "s"} · {interest.approvalStatus}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => approveInterest(interest.id, "approved")}>Approve</Button>
                      <Button size="sm" variant="secondary" data-testid={`reject-${interest.id}`} onClick={() => approveInterest(interest.id, "rejected")}>Reject</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEvidence(interest)}>Evidence</Button>
                    </div>
                  </article>
                ))}
              </div>
              <AddInterest prospectId={prospect.id} />
              <Button asChild><Link href={`/gift-studio/${prospect.id}`}>Generate personalized ideas</Link></Button>
            </div>
          )}
        </TabsContent>
        <TabsContent value="evidence">
          <ul className="space-y-3">
            {sources.length === 0 ? <li className="text-sm text-muted">No sources yet.</li> : null}
            {sources.map((source) => (
              <li key={source.id} className="rounded-[12px] border border-line bg-card p-4 text-sm">
                <p className="font-medium">{source.title}</p>
                <p className="mt-1 text-muted">{source.excerpt}</p>
                {source.isSimulated || source.url.startsWith("demo://") ? <Badge tone="warning" className="mt-2">Simulated source</Badge> : source.url ? <a className="mt-2 inline-block text-accent" href={source.url} target="_blank" rel="noreferrer">{source.url}</a> : <p className="mt-2 text-xs text-muted">Provided by you</p>}
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="gift">
          {gifts.length === 0 ? <p className="text-sm text-muted">No active concepts yet.</p> : (
            <ul className="space-y-2 text-sm">{gifts.map((gift) => <li key={gift.id}><Link className="text-accent" href={`/gift-studio/${prospect.id}`}>{gift.name}</Link> · {gift.thoughtfulness.total}/100</li>)}</ul>
          )}
        </TabsContent>
        <TabsContent value="activity">
          <p className="text-sm text-muted">Stage: {prospect.pipelineStage.replaceAll("_", " ")}. Strategy: {profile?.productName ?? "Not confirmed"}.</p>
          <Button className="mt-4" variant="secondary" onClick={async () => { await mutate("archive-prospect", { id: prospect.id, archived: !prospect.archived }); router.refresh(); }}>{prospect.archived ? "Restore" : "Archive"}</Button>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(evidence)} onOpenChange={(open) => { if (!open) setEvidence(null); }}>
        {evidence ? (
          <DialogContent side="right" title={evidence.name}>
            <p className="text-sm">{evidence.description}</p>
            <ul className="mt-4 space-y-3">
              {evidence.evidence.map((item) => (
                <li key={item.id} className="text-sm">
                  <p>{item.excerpt}</p>
                  {item.source?.isSimulated ? <Badge tone="warning" className="mt-1">Simulated source</Badge> : item.source?.url ? <a className="text-accent" href={item.source.url} target="_blank" rel="noreferrer">Open source</a> : null}
                </li>
              ))}
            </ul>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

function AddInterest({ prospectId }: { prospectId: string }) {
  const router = useRouter();
  return (
    <form
      className="grid gap-2 rounded-[12px] border border-line bg-card p-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        try {
          await mutate("add-interest", {
            prospectId,
            name: String(data.get("name") ?? ""),
            category: String(data.get("category") ?? ""),
            evidence: String(data.get("evidence") ?? ""),
          });
          toast.success("Interest added from your knowledge");
          event.currentTarget.reset();
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not add");
        }
      }}
    >
      <p className="sm:col-span-2 text-sm font-medium">Add an interest you already know</p>
      <Input name="name" aria-label="Interest" placeholder="Interest" required />
      <Input name="category" aria-label="Category" placeholder="Category" />
      <Textarea name="evidence" className="sm:col-span-2" placeholder="What public evidence do you already have?" />
      <Button type="submit" variant="secondary">Add interest</Button>
    </form>
  );
}
