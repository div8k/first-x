import type { Mode } from "@/types/domain";

export function resolveInitialMode(env: { groq?: boolean; tavily?: boolean }): Mode {
  if (env.groq && !env.tavily) return "assisted";
  return "live";
}

export function envKey(name: "GROQ_API_KEY" | "TAVILY_API_KEY" | "GROQ_MODEL") {
  const value = process.env[name]?.trim();
  return value || undefined;
}

export function readInitialMode(): Mode {
  return resolveInitialMode({
    groq: Boolean(envKey("GROQ_API_KEY")),
    tavily: Boolean(envKey("TAVILY_API_KEY")),
  });
}

export function providerStatus() {
  return {
    groq: Boolean(envKey("GROQ_API_KEY")),
    tavily: Boolean(envKey("TAVILY_API_KEY")),
    model: envKey("GROQ_MODEL") || "llama-3.3-70b-versatile",
  };
}

export async function checkProviderKeys() {
  const groq = envKey("GROQ_API_KEY");
  const tavily = envKey("TAVILY_API_KEY");
  const [groqStatus, tavilyStatus] = await Promise.all([
    groq ? probeGroq(groq) : Promise.resolve("missing" as const),
    tavily ? probeTavily(tavily) : Promise.resolve("missing" as const),
  ]);
  return { groq: groqStatus, tavily: tavilyStatus };
}

async function probeGroq(apiKey: string): Promise<"accepted" | "rejected" | "unreachable"> {
  try {
    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401 || response.status === 403) return "rejected";
    return response.ok ? "accepted" : "unreachable";
  } catch {
    return "unreachable";
  }
}

async function probeTavily(apiKey: string): Promise<"accepted" | "rejected" | "unreachable"> {
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query: "example company",
        search_depth: "basic",
        max_results: 1,
        include_answer: false,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401 || response.status === 403) return "rejected";
    return response.ok ? "accepted" : "unreachable";
  } catch {
    return "unreachable";
  }
}

export function assertModeCapability(mode: Mode, needs: { groq?: boolean; tavily?: boolean }) {
  const status = providerStatus();
  if (needs.groq && !status.groq) {
    throw new Error("GROQ_API_KEY is missing. Add it to .env.local. Nothing was invented in its place.");
  }
  if (mode === "live" && needs.tavily && !status.tavily) {
    throw new Error("TAVILY_API_KEY is missing. Add it to .env.local, or switch to Assisted mode and paste what you already know.");
  }
}
