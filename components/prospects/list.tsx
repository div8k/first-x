"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { mutate } from "@/components/research/use-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { Prospect, TargetAccount } from "@/types/domain";

export function ProspectList({ prospects, accounts }: { prospects: Prospect[]; accounts: TargetAccount[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const rows = useMemo(() => {
    const names = new Map(accounts.map((account) => [account.id, account.name]));
    return prospects
      .filter((prospect) => (archived ? prospect.archived : !prospect.archived))
      .filter((prospect) => `${prospect.name} ${prospect.title} ${names.get(prospect.accountId) ?? ""}`.toLowerCase().includes(query.toLowerCase()))
      .map((prospect) => ({ prospect, company: names.get(prospect.accountId) ?? "Unknown" }));
  }, [prospects, accounts, archived, query]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">Prospects</h1>
          <p className="mt-2 text-muted">People you have chosen to learn about. Uncertain identities stay out of the recommended list.</p>
        </div>
        <Button asChild><Link href="/research">Find my first conversation</Link></Button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search prospects" className="max-w-xs" />
        <Button variant="secondary" onClick={() => setArchived((value) => !value)}>{archived ? "Showing archived" : "Show archived"}</Button>
      </div>
      {rows.length === 0 ? <p className="mt-8 text-sm text-muted">No prospects match. Research an account or load the sample.</p> : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[12px] border border-line bg-card">
          {rows.map(({ prospect, company }) => (
            <li key={prospect.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <Link href={`/prospects/${prospect.id}`} className="font-medium hover:text-accent">{prospect.name}</Link>
                <p className="text-xs text-muted">{prospect.title} · {company} · {prospect.buyerFit.total}/100</p>
              </div>
              <div className="flex items-center gap-2">
                {prospect.isDemo ? <Badge tone="warning">Simulated</Badge> : null}
                <Badge>{prospect.pipelineStage.replaceAll("_", " ")}</Badge>
                <Button size="sm" variant="danger" onClick={async () => { await mutate("delete-prospect", { id: prospect.id }); toast.success("Research deleted"); router.refresh(); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
