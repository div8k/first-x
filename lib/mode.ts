import type { Mode } from "@/types/domain";

export function resolveInitialMode(env: { demo?: string; groq?: boolean; tavily?: boolean }): Mode {
  if (env.demo === "true") return "demo";
  if (env.demo === "false") return "live";
  if (env.groq && env.tavily) return "live";
  if (env.groq) return "assisted";
  return "demo";
}

export function readInitialMode(): Mode {
  return resolveInitialMode({
    demo: process.env.DEMO_MODE,
    groq: Boolean(process.env.GROQ_API_KEY),
    tavily: Boolean(process.env.TAVILY_API_KEY),
  });
}

export function providerStatus() {
  return {
    groq: Boolean(process.env.GROQ_API_KEY),
    tavily: Boolean(process.env.TAVILY_API_KEY),
    model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
  };
}

export function assertModeCapability(mode: Mode, needs: { groq?: boolean; tavily?: boolean }) {
  const status = providerStatus();
  if (mode === "demo") return;
  if (needs.groq && !status.groq) {
    throw new Error("GROQ_API_KEY is missing. Add it to .env.local or switch to Demo mode. Live results were not replaced with sample data.");
  }
  if (mode === "live" && needs.tavily && !status.tavily) {
    throw new Error("TAVILY_API_KEY is missing. Add it to .env.local, switch to Assisted mode, or use Demo mode. No fictional research was substituted.");
  }
}
