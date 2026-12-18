"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Timeline } from "@/components/research/timeline";
import { mutate, useRun } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import type { ProductIntelligence, ProductProfile } from "@/types/domain";

const schema = z.object({
  companyName: z.string().min(1, "Enter a company name or use the website field and we will keep the name you type."),
  website: z.string().optional(),
  productName: z.string().optional(),
  description: z.string().optional(),
  contractValue: z.coerce.number().nonnegative().optional(),
  currency: z.string().min(1),
  geography: z.string().optional(),
  industries: z.string().optional(),
  companySize: z.string().optional(),
  giftBudget: z.coerce.number().min(0).max(500),
  additionalContext: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const fields: Array<{ key: keyof ProductIntelligence; label: string; list?: boolean }> = [
  { key: "summary", label: "Product summary" },
  { key: "valueProposition", label: "Primary value proposition" },
  { key: "problemsSolved", label: "Business problems solved", list: true },
  { key: "idealCustomerProfile", label: "Ideal customer profile" },
  { key: "targetIndustries", label: "Target industries", list: true },
  { key: "departments", label: "Relevant departments", list: true },
  { key: "decisionMakerTitles", label: "Likely decision-maker titles", list: true },
  { key: "seniorityLevels", label: "Recommended seniority", list: true },
  { key: "economicBuyers", label: "Economic buyers", list: true },
  { key: "champions", label: "Internal champions", list: true },
  { key: "endUsers", label: "End users", list: true },
  { key: "objections", label: "Potential objections", list: true },
  { key: "buyingTriggers", label: "Buying triggers", list: true },
  { key: "disqualifiers", label: "Disqualifying characteristics", list: true },
];

export function ProductStudio({ profiles, mode }: { profiles: ProductProfile[]; mode: string }) {
  const router = useRouter();
  const research = useRun();
  const [activeId, setActiveId] = useState(profiles[0]?.id ?? "");
  const active = profiles.find((profile) => profile.id === activeId) ?? null;
  const activeKey = `${active?.id ?? "new"}:${active?.updatedAt ?? ""}`;
  const [syncedKey, setSyncedKey] = useState(activeKey);
  const [intelligence, setIntelligence] = useState<ProductIntelligence | null>(active?.intelligence ?? null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: valuesFrom(active),
  });
  if (syncedKey !== activeKey) {
    setSyncedKey(activeKey);
    setIntelligence(active?.intelligence ?? null);
    form.reset(valuesFrom(active));
  }

  async function analyze(values: FormValues) {
    await research.run({
      action: "analyze-product",
      profileId: active?.id,
      ...values,
      industries: values.industries ?? "",
    });
    router.refresh();
  }

  async function save(status: "save-product" | "approve-product") {
    const values = form.getValues();
    try {
      await mutate(status, {
        id: active?.id,
        ...values,
        industries: (values.industries ?? "").split(",").map((item) => item.trim()).filter(Boolean),
        intelligence,
      });
      toast.success(status === "approve-product" ? "Sales strategy confirmed" : "Profile saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[220px_1fr]">
      <aside>
        <h1 className="font-serif text-3xl tracking-tight">What are you selling?</h1>
        <div className="mt-4 space-y-2">
          {profiles.map((profile) => (
            <button key={profile.id} onClick={() => setActiveId(profile.id)} className={`block w-full rounded-[10px] border px-3 py-2 text-left text-sm ${profile.id === active?.id ? "border-accent bg-accent-soft" : "border-line bg-card"}`}>
              <span className="block font-medium">{profile.companyName}</span>
              <span className="text-xs text-muted">{profile.status === "approved" ? "Strategy confirmed" : "Draft"}{profile.isDemo ? " · Simulated" : ""}</span>
            </button>
          ))}
          <Button variant="secondary" className="w-full" onClick={() => { setActiveId(""); form.reset(valuesFrom(null)); setIntelligence(null); }}>New profile</Button>
        </div>
      </aside>
      <div>
        <p className="text-sm text-muted">{mode === "demo" ? "Demo mode will only load the RelayOps sample." : mode === "assisted" ? "Assisted mode uses what you type and does not search the web." : "Live mode searches the public web, then asks you to correct the result."}</p>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(analyze)}>
          <Field name="companyName" label="Company name" form={form} />
          <Field name="website" label="Company website" form={form} />
          <Field name="productName" label="Product name" form={form} />
          <Field name="contractValue" label="Typical contract value" form={form} type="number" />
          <Field name="currency" label="Currency" form={form} />
          <Field name="geography" label="Target geography" form={form} />
          <Field name="industries" label="Preferred industries" form={form} />
          <Field name="companySize" label="Company size" form={form} />
          <Field name="giftBudget" label="Gift budget per prospect" form={form} type="number" />
          <div className="sm:col-span-2">
            <Label htmlFor="description">Short product description</Label>
            <Textarea id="description" {...form.register("description")} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="additionalContext">Optional additional context</Label>
            <Textarea id="additionalContext" {...form.register("additionalContext")} />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={research.running}>{research.running ? "Analyzing…" : "Analyze my business"}</Button>
            <Button type="button" variant="secondary" onClick={() => save("save-product")}>Save draft</Button>
          </div>
          {form.formState.errors.companyName ? <p className="text-sm text-danger">{form.formState.errors.companyName.message}</p> : null}
        </form>
        <div className="mt-4">
          <Timeline steps={research.steps} />
          {research.error ? <p className="mt-3 text-sm text-danger" role="alert">{research.error}</p> : null}
        </div>
        {intelligence ? (
          <section className="mt-8 space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-2xl">Product intelligence</h2>
              {active?.isDemo ? <Badge tone="warning">Simulated</Badge> : <Badge tone="accent">Editable</Badge>}
            </div>
            {fields.map((field) => (
              <div key={field.key}>
                <Label htmlFor={field.key}>{field.label}</Label>
                <Textarea
                  id={field.key}
                  value={field.list ? ((intelligence[field.key] as string[]) ?? []).join("\n") : String(intelligence[field.key] ?? "")}
                  onChange={(event) => {
                    const value = field.list ? event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) : event.target.value;
                    setIntelligence({ ...intelligence, [field.key]: value });
                  }}
                />
              </div>
            ))}
            <Button onClick={() => save("approve-product")}>Confirm my sales strategy</Button>
          </section>
        ) : (
          <p className="mt-8 text-sm text-muted">Analyze the business, or enter RelayOps in demo mode. Every assumption stays editable before you confirm it.</p>
        )}
      </div>
    </div>
  );
}

function valuesFrom(profile: ProductProfile | null): FormValues {
  return {
    companyName: profile?.companyName ?? "",
    website: profile?.website ?? "",
    productName: profile?.productName ?? "",
    description: profile?.description ?? "",
    contractValue: profile?.contractValue ?? undefined,
    currency: profile?.currency ?? "CAD",
    geography: profile?.geography ?? "",
    industries: profile?.industries.join(", ") ?? "",
    companySize: profile?.companySize ?? "",
    giftBudget: profile?.giftBudget ?? 150,
    additionalContext: profile?.additionalContext ?? "",
  };
}

function Field({ name, label, form, type }: { name: keyof FormValues; label: string; form: ReturnType<typeof useForm<FormValues>>; type?: string }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} type={type} {...form.register(name)} />
    </div>
  );
}
