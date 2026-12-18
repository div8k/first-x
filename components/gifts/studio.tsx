"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ConceptPreview } from "@/components/gifts/previews";
import { Timeline } from "@/components/research/timeline";
import { mutate, useRun } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { renderOutreach, shortenDraft } from "@/lib/outreach/render";
import { costLabel, money } from "@/lib/utils";
import type { GiftConcept, Interest, OutreachDraft, OutreachFormat, OutreachTone, PreviewConfig, Prospect, TargetAccount, VendorOption } from "@/types/domain";

const tones: OutreachTone[] = ["professional", "warm", "casual", "founder", "direct"];
const formats: Array<{ id: OutreachFormat; label: string }> = [
  { id: "note", label: "Handwritten note" },
  { id: "email", label: "Cold email" },
  { id: "linkedin", label: "LinkedIn message" },
  { id: "permission", label: "Permission to send" },
];

export function GiftStudio({
  prospect,
  account,
  interests,
  gifts,
  vendors,
  drafts,
  defaults,
}: {
  prospect: Prospect;
  account: TargetAccount | null;
  interests: Interest[];
  gifts: GiftConcept[];
  vendors: Record<string, VendorOption[]>;
  drafts: OutreachDraft[];
  defaults: { currency: string; country: string; policy: "unknown" | "allowed" | "prohibited"; budget: number; sender: string; product: string; mode: string };
}) {
  const router = useRouter();
  const research = useRun();
  const [budget, setBudget] = useState(defaults.budget);
  const [currency, setCurrency] = useState(defaults.currency);
  const [country, setCountry] = useState(defaults.country);
  const [policy, setPolicy] = useState(defaults.policy);
  const [creativity, setCreativity] = useState("thoughtful");
  const [physical, setPhysical] = useState("either");
  const [register, setRegister] = useState("professional");
  const [excluded, setExcluded] = useState("");
  const [instructions, setInstructions] = useState("");
  const [compare, setCompare] = useState<string[]>([]);
  const [open, setOpen] = useState<GiftConcept | null>(null);
  const [customId, setCustomId] = useState<string | null>(null);
  const [weird, setWeird] = useState<string | null>(null);
  const [format, setFormat] = useState<OutreachFormat>("note");
  const [tone, setTone] = useState<OutreachTone>("warm");
  const [giftFree, setGiftFree] = useState(false);
  const [body, setBody] = useState(drafts[0]?.body ?? "");
  const [variants, setVariants] = useState<string[]>(drafts[0]?.variants ?? []);

  const visible = useMemo(() => {
    const rejected = new Set(interests.filter((interest) => interest.approvalStatus === "rejected").map((interest) => interest.id));
    return gifts
      .filter((gift) => gift.costMin <= budget && (!gift.interestId || !rejected.has(gift.interestId)))
      .slice()
      .sort((a, b) => Number(b.previewType === "jersey") - Number(a.previewType === "jersey"));
  }, [gifts, budget, interests]);
  const hidden = gifts.length - visible.length;
  const selected = gifts.find((gift) => gift.selected) ?? null;
  const custom = gifts.find((gift) => gift.id === customId) ?? null;

  async function generate(engine?: "local") {
    await research.run({
      action: "generate-gifts",
      prospectId: prospect.id,
      budget,
      currency,
      policy,
      country,
      creativity,
      physical,
      register,
      excluded,
      instructions,
      engine,
    });
  }

  function localPreview(toneValue: OutreachTone, formatValue: OutreachFormat, free: boolean) {
    const interest = interests.find((item) => item.id === selected?.interestId);
    const rendered = renderOutreach({
      format: formatValue,
      tone: toneValue,
      name: prospect.name,
      company: account?.name ?? "",
      sender: defaults.sender,
      product: defaults.product,
      interest: interest?.name ?? null,
      evidence: interest?.evidenceSummary ?? null,
      gift: selected?.name ?? null,
      giftFree: free,
    });
    setVariants(rendered.variants);
    setBody(rendered.variants[0] ?? "");
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-sm text-muted">{account?.name} · {prospect.name}</p>
      <h1 className="mt-1 font-serif text-4xl tracking-tight">What would make them remember you?</h1>
      <p className="mt-2 max-w-2xl text-muted">Concepts use only approved interests with medium or high confidence. Estimates are not merchant prices. Previews are original concept art.</p>
      {defaults.mode === "demo" ? <Badge tone="warning" className="mt-3">Demo concepts are simulated</Badge> : null}
      {policy === "unknown" ? <p className="mt-3 text-sm text-warning">Gifting policy is unknown. Verify it before anything is purchased or sent.</p> : null}
      {policy === "prohibited" ? <p className="mt-3 text-sm">This policy allows only zero-cost gestures.</p> : null}

      <div className="mt-6 grid gap-4 rounded-[14px] border border-line bg-card p-4 md:grid-cols-3">
        <div className="md:col-span-3">
          <div className="flex justify-between text-sm"><Label>Maximum budget</Label><span>{money(budget, currency)}</span></div>
          <Slider data-testid="budget-slider" min={0} max={500} step={5} value={[budget]} onValueChange={(value) => setBudget(value[0] ?? 0)} />
        </div>
        <Select aria-label="Currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
          {["CAD", "USD", "EUR", "GBP"].map((item) => <option key={item}>{item}</option>)}
        </Select>
        <Input aria-label="Delivery country" value={country} onChange={(event) => setCountry(event.target.value)} />
        <Select aria-label="Gifting policy" value={policy} onChange={(event) => setPolicy(event.target.value as typeof policy)}>
          <option value="unknown">Policy unknown</option>
          <option value="allowed">Gifts allowed</option>
          <option value="prohibited">Gifts prohibited</option>
        </Select>
        <Select aria-label="Creativity" value={creativity} onChange={(event) => setCreativity(event.target.value)}>
          {["Understated", "Thoughtful", "Unexpected", "Highly personalized"].map((item) => <option key={item} value={item.toLowerCase()}>{item}</option>)}
        </Select>
        <Select aria-label="Physical or digital" value={physical} onChange={(event) => setPhysical(event.target.value)}>
          <option value="either">Physical or digital</option>
          <option value="physical">Physical</option>
          <option value="digital">Digital</option>
        </Select>
        <Select aria-label="Register" value={register} onChange={(event) => setRegister(event.target.value)}>
          <option value="professional">Professional</option>
          <option value="playful">Playful</option>
        </Select>
        <Input className="md:col-span-2" aria-label="Excluded categories" placeholder="Excluded categories" value={excluded} onChange={(event) => setExcluded(event.target.value)} />
        <Textarea className="md:col-span-3" aria-label="Instructions" placeholder="Additional instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        <div className="flex flex-wrap gap-2 md:col-span-3">
          <Button data-testid="generate-gifts" disabled={research.running} onClick={() => generate()}>Generate personalized ideas</Button>
          <Button variant="secondary" disabled={research.running} onClick={() => generate("local")}>Use local templates</Button>
          {research.running ? <Button variant="secondary" onClick={research.cancel}>Cancel</Button> : null}
        </div>
      </div>
      <div className="mt-4"><Timeline steps={research.steps} />{research.error ? <p className="mt-3 text-sm text-danger" role="alert">{research.error}</p> : null}</div>
      {hidden > 0 ? <p className="mt-3 text-sm text-muted">{hidden} concept{hidden === 1 ? "" : "s"} hidden because they exceed the budget or use a rejected interest.</p> : null}

      {visible.length === 0 ? (
        <div className="mt-8 rounded-[14px] border border-dashed border-line bg-card px-6 py-12 text-center">
          <p className="font-serif text-2xl">Nothing to show yet</p>
          <p className="mt-2 text-sm text-muted">Approve a medium or high confidence interest, then generate. Rejected interests will not come back.</p>
          <Button className="mt-4" asChild variant="secondary"><Link href={`/prospects/${prospect.id}`}>Review interests</Link></Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {visible.map((gift, index) => (
            <motion.article
              key={gift.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.04 }}
              className={`flex flex-col rounded-[14px] border bg-card p-4 ${gift.previewType === "jersey" ? "md:col-span-2" : ""} ${gift.selected ? "border-accent" : "border-line"}`}
              data-testid={`gift-${gift.templateKey}`}
            >
              <ConceptPreview type={gift.previewType} config={gift.previewConfig} large={gift.previewType === "jersey"} />
              <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted">{gift.interestName}</p>
                  <h2 className="font-serif text-2xl tracking-tight">{gift.name}</h2>
                </div>
                <Badge tone={gift.appropriateness === "comfortable" ? "accent" : "warning"}>{gift.thoughtfulness.total}</Badge>
              </div>
              <p className="mt-2 max-w-xl text-sm text-muted">{gift.description}</p>
              <p className="mt-3 text-sm">{costLabel(gift.costMin, gift.costMax, gift.currency)} <span className="text-muted">estimate</span></p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => saveGift(gift.id, { selected: true })}>{gift.selected ? "Selected" : "Select"}</Button>
                <Button size="sm" variant="secondary" onClick={() => setCustomId(gift.id)}>Customize</Button>
                <Button size="sm" variant="ghost" onClick={() => setOpen(gift)}>Details</Button>
                <Button size="sm" variant="ghost" onClick={() => toggle(gift.id)}>{compare.includes(gift.id) ? "Comparing" : "Compare"}</Button>
                <Button size="sm" variant="ghost" onClick={() => saveGift(gift.id, { shortlisted: !gift.shortlisted })}>{gift.shortlisted ? "Shortlisted" : "Shortlist"}</Button>
                <Button size="sm" variant="ghost" onClick={() => source(gift.id)}>Find purchasing options</Button>
                <Button size="sm" variant="ghost" onClick={() => saveGift(gift.id, { rejected: true })}>Reject</Button>
              </div>
              {(vendors[gift.id] ?? []).length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {vendors[gift.id].map((vendor) => (
                    <li key={vendor.id}>
                      <a className="text-accent" href={vendor.url} target="_blank" rel="noreferrer">{vendor.title}</a>
                      <p className="text-muted">{vendor.merchant} · {vendor.priceLabel} · {vendor.kind === "search_link" ? "Search link, not a verified product" : "Retrieved from search"} · {vendor.shipping}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </motion.article>
          ))}
        </div>
      )}

      {compare.length > 1 ? (
        <section className="mt-6 overflow-x-auto rounded-[12px] border border-line bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted"><tr>{["Concept", "Evidence", "Relevance", "Originality", "Appropriateness", "Budget", "Total"].map((heading) => <th key={heading} className="px-3 py-3 font-medium">{heading}</th>)}</tr></thead>
            <tbody>
              {visible.filter((gift) => compare.includes(gift.id)).map((gift) => (
                <tr key={gift.id} className="border-t border-line">
                  <td className="px-3 py-3">{gift.name}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.evidenceQuality}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.personalRelevance}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.originality}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.professionalAppropriateness}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.budgetEfficiency}</td>
                  <td className="px-3 py-3">{gift.thoughtfulness.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="font-serif text-3xl">The note that goes with it</h2>
        <p className="mt-1 text-sm text-muted">You can send the conversation without a gift.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {formats.map((item) => (
            <Button key={item.id} variant={format === item.id ? "primary" : "secondary"} onClick={() => { setFormat(item.id); localPreview(tone, item.id, giftFree); }}>{item.label}</Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {tones.map((item) => (
            <Button key={item} size="sm" variant={tone === item ? "primary" : "secondary"} onClick={() => { setTone(item); localPreview(item, format, giftFree); }}>{item}</Button>
          ))}
          <Button size="sm" variant={giftFree ? "primary" : "secondary"} onClick={() => { setGiftFree(true); localPreview(tone, format, true); }}>Gift-free</Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={research.running} onClick={() => research.run({ action: "write-outreach", prospectId: prospect.id, conceptId: giftFree ? "" : selected?.id ?? "", format, tone, giftFree })}>Regenerate</Button>
          <Button variant="secondary" onClick={() => setBody(shortenDraft(body, format))}>Shorten</Button>
          <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(body); toast.success("Copied"); }}>Copy</Button>
          <Button variant="secondary" onClick={() => download(body, `${prospect.name}-outreach.txt`)}>Export as text</Button>
          <Button variant="secondary" onClick={async () => { await mutate("save-draft", { prospectId: prospect.id, conceptId: selected?.id ?? "", format, tone, body, variants, giftFree }); toast.success("Draft saved"); }}>Save draft</Button>
        </div>
        <Textarea className="mt-3 min-h-40" aria-label="Outreach draft" value={body} onChange={(event) => setBody(event.target.value)} />
        {variants.length > 1 ? (
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {variants.map((variant, index) => (
              <button key={index} className="rounded-[10px] border border-line bg-card p-3 text-left text-xs" onClick={() => setBody(variant)}>Variant {index + 1}</button>
            ))}
          </div>
        ) : null}
        <Button className="mt-4" asChild><Link href={`/approvals/${prospect.id}`}>Send to approval</Link></Button>
      </section>

      <Dialog open={Boolean(open)} onOpenChange={(value) => { if (!value) setOpen(null); }}>
        {open ? (
          <DialogContent title={open.name}>
            <ConceptPreview type={open.previewType} config={open.previewConfig} />
            <p className="mt-3 text-sm">{open.whyResonates}</p>
            <p className="mt-2 text-sm text-muted">{open.personalization}</p>
            <p className="mt-2 text-sm">Suggested note: {open.note}</p>
            <p className="mt-2 text-sm text-muted">Free alternative: {open.freeAlternative}</p>
            <ul className="mt-2 list-disc pl-4 text-sm text-muted">{open.riskFlags.map((flag) => <li key={flag}>{flag}</li>)}</ul>
            <Button className="mt-4" variant="secondary" onClick={() => feel(open)}>Would this feel weird?</Button>
            {weird ? <p className="mt-3 text-sm">{weird}</p> : null}
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={Boolean(custom)} onOpenChange={(value) => { if (!value) setCustomId(null); }}>
        {custom ? (
          <DialogContent title="Customize concept">
            <PreviewEditor config={custom.previewConfig} jersey={custom.previewType === "jersey"} previewType={custom.previewType} onSave={async (previewConfig) => {
              await mutate("update-gift", { id: custom.id, previewConfig });
              toast.success("Preview updated");
              router.refresh();
            }} />
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );

  function toggle(id: string) {
    setCompare((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-3));
  }

  async function saveGift(id: string, patch: Record<string, unknown>) {
    try {
      await mutate("update-gift", { id, ...patch });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update");
    }
  }

  async function source(id: string) {
    await research.run({ action: "source-gift", conceptId: id, budget, country });
  }

  async function feel(gift: GiftConcept) {
    setWeird(gift.weirdExplanation);
    await research.run({ action: "weird", conceptId: gift.id });
    setWeird(gift.weirdExplanation);
  }
}

function PreviewEditor({ config, jersey, previewType, onSave }: { config: PreviewConfig; jersey: boolean; previewType: GiftConcept["previewType"]; onSave: (config: PreviewConfig) => Promise<void> }) {
  const [draft, setDraft] = useState(config);
  return (
    <form className="mt-4 grid gap-3" onSubmit={(event) => { event.preventDefault(); void onSave(draft); }}>
      <ConceptPreview type={previewType} config={draft} />
      {jersey ? (
        <>
          <Label htmlFor="surname">Surname</Label>
          <Input id="surname" data-testid="jersey-surname" value={draft.surname} onChange={(event) => setDraft({ ...draft, surname: event.target.value.toUpperCase() })} />
          <Label htmlFor="number">Jersey number</Label>
          <Input id="number" data-testid="jersey-number" value={draft.number} onChange={(event) => setDraft({ ...draft, number: event.target.value })} />
        </>
      ) : (
        <>
          <Label htmlFor="title">Caption</Label>
          <Input id="title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </>
      )}
      <Label htmlFor="primary">Primary color</Label>
      <Input id="primary" type="color" value={draft.primary} onChange={(event) => setDraft({ ...draft, primary: event.target.value })} />
      <Label htmlFor="secondary">Secondary color</Label>
      <Input id="secondary" type="color" value={draft.secondary} onChange={(event) => setDraft({ ...draft, secondary: event.target.value })} />
      <Button type="submit">Save customization</Button>
    </form>
  );
}

function download(text: string, filename: string) {
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
