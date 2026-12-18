import { Check, Loader2 } from "lucide-react";
import type { Step } from "@/components/research/use-run";

export function Timeline({ steps }: { steps: Step[] }) {
  const waiting = steps.some((step) => step.status === "pending");
  const active = steps.some((step) => step.status === "active");
  if (!waiting && !active) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <ol
        className={`pointer-events-auto w-full max-w-xl space-y-2 rounded-[14px] border bg-card/95 p-3 shadow-[0_8px_30px_rgba(21,21,21,0.06)] backdrop-blur ${waiting ? "border-accent" : "border-line"}`}
        aria-live="polite"
      >
        {waiting ? <li className="px-1 text-xs font-medium tracking-wide text-accent">Waiting for you</li> : null}
        {steps.map((step) => (
          <li key={step.id} className="flex gap-3">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
              {step.status === "complete" ? <Check className="h-4 w-4 text-accent" /> : null}
              {step.status === "active" ? <Loader2 className="h-4 w-4 animate-spin text-accent" /> : null}
              {step.status === "pending" ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
              {step.status === "failed" ? <span className="h-2 w-2 rounded-full bg-danger" /> : null}
            </span>
            <div className="min-w-0">
              <p className="text-sm leading-5">{step.label}</p>
              {step.detail ? <p className="text-xs text-muted">{step.detail}</p> : null}
              {typeof step.sourceCount === "number" ? <p className="text-xs text-muted">{step.sourceCount} sources</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
