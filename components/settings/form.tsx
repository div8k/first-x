"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { mutate } from "@/components/research/use-run";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import type { ProviderStatus, Settings } from "@/types/domain";

export function SettingsForm({ settings, status }: { settings: Settings; status: ProviderStatus }) {
  const router = useRouter();
  const [draft, setDraft] = useState(settings);

  async function save() {
    try {
      await mutate("save-settings", {
        mode: draft.mode,
        groqModel: draft.groqModel,
        requestCap: Number(draft.requestCap),
        currency: draft.currency,
        deliveryCountry: draft.deliveryCountry,
        giftingPolicy: draft.giftingPolicy,
        userName: draft.userName,
        userRole: draft.userRole,
      });
      toast.success("Settings saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-serif text-4xl tracking-tight">Settings</h1>
      <p className="mt-2 text-sm text-muted">Put keys in <span className="font-mono">.env.local</span>, then restart <span className="font-mono">npm run dev</span>. This screen never shows the key itself. Current model: {status.model}.</p>
      <div className="mt-6 grid gap-4">
        <div>
          <Label htmlFor="mode">Operating mode</Label>
          <Select id="mode" value={draft.mode} onChange={(event) => setDraft({ ...draft, mode: event.target.value as Settings["mode"] })}>
            <option value="live">Live — Groq and Tavily search the public web.</option>
            <option value="assisted">Assisted — Groq uses notes you supply. No web search.</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="model">Groq model</Label>
          <Input id="model" value={draft.groqModel} onChange={(event) => setDraft({ ...draft, groqModel: event.target.value })} list="models" />
          <datalist id="models">
            <option value="llama-3.3-70b-versatile" />
            <option value="llama-3.1-8b-instant" />
          </datalist>
        </div>
        <div>
          <Label htmlFor="cap">Daily API request cap</Label>
          <Input id="cap" type="number" min={1} value={draft.requestCap} onChange={(event) => setDraft({ ...draft, requestCap: Number(event.target.value) })} />
        </div>
        <div>
          <Label htmlFor="user">Your name</Label>
          <Input id="user" value={draft.userName} onChange={(event) => setDraft({ ...draft, userName: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="role">Role</Label>
          <Input id="role" value={draft.userRole} onChange={(event) => setDraft({ ...draft, userRole: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="country">Default delivery country</Label>
          <Input id="country" value={draft.deliveryCountry} onChange={(event) => setDraft({ ...draft, deliveryCountry: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="currency">Currency</Label>
          <Input id="currency" value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="policy">Default gifting policy</Label>
          <Select id="policy" value={draft.giftingPolicy} onChange={(event) => setDraft({ ...draft, giftingPolicy: event.target.value as Settings["giftingPolicy"] })}>
            <option value="unknown">Unknown — verify before sending</option>
            <option value="allowed">Allowed</option>
            <option value="prohibited">Prohibited</option>
          </Select>
        </div>
        <p className="text-sm text-muted">Groq {status.groq ? "key found" : "not set"}. Tavily {status.tavily ? "key found" : "not set"}.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save}>Save settings</Button>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                const providers = (await mutate("check-keys")).providers;
                if (!providers) return;
                const message = `Groq ${labelKey(providers.groq)}. Tavily ${labelKey(providers.tavily)}.`;
                if (providers.groq === "accepted" && providers.tavily === "accepted") toast.success(message);
                else toast.error(message);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Could not check the keys");
              }
            }}
          >
            Check keys
          </Button>
          <Button variant="danger" onClick={async () => { await mutate("wipe"); toast.success("Local research deleted"); router.refresh(); }}>Delete all local data</Button>
        </div>
      </div>
    </div>
  );
}

function labelKey(status: string) {
  if (status === "accepted") return "accepted the key";
  if (status === "rejected") return "rejected the key";
  if (status === "missing") return "has no key";
  return "could not be reached";
}
