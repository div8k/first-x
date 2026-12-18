"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Timeline } from "@/components/research/timeline";
import { mutate, useRun } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/field";
import { BUYER_FIT_MAX } from "@/lib/scoring/buyer-fit";
import type { ProductProfile, Prospect, TargetAccount } from "@/types/domain";

export function ResearchStudio({
  accounts,
  prospects,
  profile,
  mode,
  initialAccountId,
}: {
  accounts: TargetAccount[];
  prospects: Prospect[];
  profile: ProductProfile | null;
  mode: string;
  initialAccountId?: string;
}) {
  const router = useRouter();
  const research = useRun();
  const [accountId, setAccountId] = useState(initialAccountId || accounts[0]?.id || "");
  const [openId, setOpenId] = useState<string | null>(null);
  const [method, setMethod] = useState<"specific" | "discover">("specific");
  const account = accounts.find((item) => item.id === accountId) ?? accounts[0] ?? null;
  const people = useMemo(
    () => prospects.filter((prospect) => prospect.accountId === account?.id).sort((a, b) => b.buyerFit.total - a.buyerFit.total),
    [prospects, account?.id],
  );
  const verified = people.filter((person) => person.identityStatus !== "uncertain");
  const uncertain = people.filter((person) => person.identityStatus === "uncertain");
  const selected = people.find((person) => person.id === openId) ?? null;

  async function sample() {
    try {
      await mutate("load-demo");
      toast.success("Sample account loaded. Mode is now Demo.");
      router.push("/prospects/demo-prospect-michael");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load the sample");
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">Who do you want your first conversation with?</h1>
          <p className="mt-2 max-w-2xl text-muted">Start with one company. Decision-makers are ranked for the problem you sell, not by who has the largest title.</p>
        </div>
        <Button variant="secondary" data-testid="sample-account" onClick={sample}>Try a sample account</Button>
      </div>
      {!profile || profile.status !== "approved" ? (
        <p className="mt-4 rounded-[12px] border border-line bg-card px-4 py-3 text-sm">Confirm a sales strategy in <Link className="text-accent" href="/product">My Product</Link> before you rely on buyer fit. You can still research an account.</p>
      ) : null}
      <p className="mt-4 text-sm text-muted">{mode === "demo" ? "Demo mode uses the Northline Logistics sample and labels every source as simulated." : mode === "assisted" ? "Assisted mode will not search the web. Paste what you already know." : "Live mode uses Tavily and Groq. Missing facts stay Unknown."}</p>

      <div className="mt-6 flex gap-2">
        <Button variant={method === "specific" ? "primary" : "secondary"} onClick={() => setMethod("specific")}>Specific account</Button>
        <Button variant={method === "discover" ? "primary" : "secondary"} onClick={() => setMethod("discover")}>Discover accounts</Button>
      </div>

      {method === "specific" ? (
        <form
          className="mt-4 grid gap-4 rounded-[14px] border border-line bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void research.run({
              action: "research-account",
              name: String(data.get("name") ?? ""),
              website: String(data.get("website") ?? ""),
              location: String(data.get("location") ?? ""),
              context: String(data.get("context") ?? ""),
            });
          }}
        >
          <div>
            <Label htmlFor="name">Target company name</Label>
            <Input id="name" name="name" placeholder="Northline Logistics" />
          </div>
          <div>
            <Label htmlFor="website">Company website</Label>
            <Input id="website" name="website" placeholder="https://" />
          </div>
          <div>
            <Label htmlFor="location">Optional location</Label>
            <Input id="location" name="location" />
          </div>
          <div>
            <Label htmlFor="context">Optional context</Label>
            <Input id="context" name="context" />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <Button type="submit" disabled={research.running}>Research this account</Button>
            {research.running ? <Button type="button" variant="secondary" onClick={research.cancel}>Cancel</Button> : null}
          </div>
        </form>
      ) : (
        <form
          className="mt-4 grid gap-4 rounded-[14px] border border-line bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void research.run({
              action: "discover-accounts",
              industry: String(data.get("industry") ?? ""),
              geography: String(data.get("geography") ?? ""),
              companySize: String(data.get("companySize") ?? ""),
              characteristics: String(data.get("characteristics") ?? ""),
            });
          }}
        >
          <div><Label htmlFor="industry">Industry</Label><Input id="industry" name="industry" /></div>
          <div><Label htmlFor="geography">Geography</Label><Input id="geography" name="geography" /></div>
          <div><Label htmlFor="companySize">Company size</Label><Input id="companySize" name="companySize" /></div>
          <div><Label htmlFor="characteristics">Target customer characteristics</Label><Input id="characteristics" name="characteristics" /></div>
          <Button type="submit" disabled={research.running}>Recommend companies</Button>
        </form>
      )}

      <div className="mt-4"><Timeline steps={research.steps} />{research.error ? <p className="mt-3 text-sm text-danger" role="alert">{research.error}</p> : null}</div>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Accounts</h2>
        {accounts.length === 0 ? <p className="mt-2 text-sm text-muted">No accounts yet. A search that returns nothing stays empty.</p> : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {accounts.map((item) => (
              <button key={item.id} onClick={() => setAccountId(item.id)} className={`rounded-[12px] border p-4 text-left ${item.id === account?.id ? "border-accent bg-accent-soft" : "border-line bg-card"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{item.name}</p>
                  {item.isDemo ? <Badge tone="warning">Simulated</Badge> : null}
                </div>
                <p className="text-xs text-muted">{item.website || "Website unknown"} · {item.headquarters}</p>
                <p className="mt-2 text-sm">{item.description}</p>
                <p className="mt-2 text-xs text-muted">Why it may fit: {item.whyFit}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {account ? (
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl">{account.name}</h2>
            <Button
              data-testid="find-people"
              disabled={research.running}
              onClick={() => research.run({ action: "find-people", accountId: account.id })}
            >
              Find decision-makers
            </Button>
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-muted">Industry</dt><dd>{account.industry}</dd></div>
            <div><dt className="text-muted">Headquarters</dt><dd>{account.headquarters}</dd></div>
            <div><dt className="text-muted">Estimated size</dt><dd>{account.estimatedSize}</dd></div>
          </dl>
          {verified.length === 0 ? (
            <div className="mt-4 rounded-[12px] border border-dashed border-line bg-card p-4 text-sm">
              <p>No verified person yet. Ideal titles from your strategy: {(profile?.intelligence?.decisionMakerTitles ?? ["VP Operations", "Director of Supply Chain"]).join(", ")}.</p>
              <ManualAdd accountId={account.id} departments={profile?.intelligence?.departments ?? []} />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-[12px] border border-line bg-card">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    {["Name", "Position", "Department", "Seniority", "Buyer role", "Fit", "Evidence", "First contact"].map((heading) => (
                      <th key={heading} className="px-3 py-3 font-medium">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {verified.map((person) => (
                    <tr key={person.id} className="cursor-pointer border-t border-line hover:bg-canvas" onClick={() => setOpenId(person.id)} data-testid={`prospect-${person.id}`}>
                      <td className="px-3 py-3 font-medium">{person.name}</td>
                      <td className="px-3 py-3">{person.title}</td>
                      <td className="px-3 py-3">{person.department}</td>
                      <td className="px-3 py-3">{person.seniority}</td>
                      <td className="px-3 py-3">{person.buyerRole.replaceAll("_", " ")}</td>
                      <td className="px-3 py-3">{person.buyerFit.total}/100</td>
                      <td className="px-3 py-3">{person.evidenceConfidence}</td>
                      <td className="px-3 py-3">{person.recommendedFirstContact ? "Recommended" : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {uncertain.length > 0 ? (
            <div className="mt-4 rounded-[12px] border border-warning/40 bg-warning-soft p-4">
              <h3 className="text-sm font-medium">Needs review — similar names, not recommended</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {uncertain.map((person) => (
                  <li key={person.id}>
                    <button className="text-left" onClick={() => setOpenId(person.id)}>{person.name} · {person.title} · {person.location}</button>
                    <p className="text-xs text-muted">{person.uncertainties[0]}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <ManualAdd accountId={account.id} departments={profile?.intelligence?.departments ?? []} />
        </section>
      ) : null}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setOpenId(null); }}>
        {selected ? (
          <DialogContent side="right" title={selected.name}>
            <p className="text-sm text-muted">{selected.title} · {selected.location}</p>
            {selected.isDemo ? <Badge tone="warning" className="mt-2">Simulated</Badge> : null}
            <p className="mt-4 text-sm"><span className="text-muted">Why this person. </span>{selected.whyThisPerson}</p>
            <p className="mt-2 text-sm"><span className="text-muted">Why now. </span>{selected.whyNow}</p>
            <p className="mt-2 text-sm"><span className="text-muted">Purchasing role. </span>{selected.purchasingRole}</p>
            <ScoreLines prospect={selected} />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={async () => {
                  await research.run({ action: "research-interests", prospectId: selected.id, approve: true });
                  router.push(`/prospects/${selected.id}`);
                }}
                disabled={research.running || selected.identityStatus === "uncertain"}
              >
                Approve prospect and research interests
              </Button>
              {selected.identityStatus === "uncertain" ? (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await mutate("approve-prospect", { id: selected.id });
                    toast.success("Marked as a manual identity confirmation");
                    router.refresh();
                  }}
                >
                  This is the right person
                </Button>
              ) : null}
              <Button variant="secondary" asChild><Link href={`/prospects/${selected.id}`}>Open profile</Link></Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

function ScoreLines({ prospect }: { prospect: Prospect }) {
  const parts = [
    ["Functional relevance", prospect.buyerFit.functionalRelevance, BUYER_FIT_MAX.functionalRelevance],
    ["Responsibility for the problem", prospect.buyerFit.responsibility, BUYER_FIT_MAX.responsibility],
    ["Likely purchasing authority", prospect.buyerFit.purchasingAuthority, BUYER_FIT_MAX.purchasingAuthority],
    ["Evidence of initiatives", prospect.buyerFit.initiativeEvidence, BUYER_FIT_MAX.initiativeEvidence],
    ["Suitability as a first contact", prospect.buyerFit.firstContact, BUYER_FIT_MAX.firstContact],
  ] as const;
  return (
    <ul className="mt-4 space-y-2">
      {parts.map(([label, part, max]) => (
        <li key={label}>
          <div className="flex justify-between text-xs"><span>{label}</span><span>{part.score}/{max}{part.basis ? ` · ${part.basis}` : ""}</span></div>
          <div className="mt-1 h-1 rounded-full bg-line"><div className="h-1 rounded-full bg-accent" style={{ width: `${(part.score / max) * 100}%` }} /></div>
          <p className="mt-1 text-xs text-muted">{part.explanation}</p>
        </li>
      ))}
    </ul>
  );
}

function ManualAdd({ accountId, departments }: { accountId: string; departments: string[] }) {
  const router = useRouter();
  return (
    <form
      className="mt-4 grid gap-3 rounded-[12px] border border-line bg-card p-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        try {
          await mutate("add-prospect", {
            accountId,
            name: String(data.get("name") ?? ""),
            title: String(data.get("title") ?? ""),
            department: String(data.get("department") ?? ""),
            location: String(data.get("location") ?? ""),
            departments,
          });
          toast.success("Prospect added");
          event.currentTarget.reset();
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not add");
        }
      }}
    >
      <p className="sm:col-span-2 text-sm font-medium">Add someone manually</p>
      <Input name="name" aria-label="Name" placeholder="Name" required />
      <Input name="title" aria-label="Title" placeholder="Title" required />
      <Input name="department" aria-label="Department" placeholder="Department" />
      <Input name="location" aria-label="Location" placeholder="Location" />
      <Button type="submit" variant="secondary">Add prospect</Button>
    </form>
  );
}
