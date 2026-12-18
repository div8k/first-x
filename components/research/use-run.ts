"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { StreamEvent } from "@/types/domain";

export type Step = Extract<StreamEvent, { type: "step" }>;

export function useRun() {
  const router = useRouter();
  const [steps, setSteps] = useState<Step[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function run(payload: Record<string, unknown>) {
    setRunning(true);
    setError(null);
    setSteps([]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!response.body) throw new Error("The research request did not return a stream.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let failed = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "step") {
            setSteps((current) => {
              const index = current.findIndex((step) => step.id === event.id);
              if (index === -1) return [...current, event];
              const next = [...current];
              next[index] = event;
              return next;
            });
          }
          if (event.type === "error") failed = event.message;
        }
      }
      if (failed) setError(failed);
      router.refresh();
    } catch (caught) {
      if (controller.signal.aborted) setError("Cancelled.");
      else setError(caught instanceof Error ? caught.message : "Request failed");
    } finally {
      setRunning(false);
    }
  }

  return {
    steps,
    running,
    error,
    run,
    cancel: () => abortRef.current?.abort(),
  };
}

export async function mutate(action: string, payload: Record<string, unknown> = {}) {
  const response = await fetch("/api/records", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = (await response.json()) as {
    ok: boolean;
    error?: { message: string };
    id?: string;
    providers?: { groq: string; tavily: string };
  };
  if (!response.ok || !data.ok) throw new Error(data.error?.message || "Request failed");
  return data;
}
