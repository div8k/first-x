import "server-only";
import Groq from "groq-sdk";
import type { DB } from "@/lib/db/index";
import { countUsageToday, getSettings, recordUsage } from "@/lib/db/queries";
import { AppError } from "@/lib/errors";
import { envKey } from "@/lib/mode";

function client() {
  const apiKey = envKey("GROQ_API_KEY");
  if (!apiKey) {
    throw new AppError("GROQ_API_KEY is missing. Add it to .env.local and restart the dev server.", "CONFIG");
  }
  return new Groq({ apiKey });
}

function publicError(message: string) {
  return message.replace(/gsk_[A-Za-z0-9]+/g, "a Groq key").replace(/tvly-[A-Za-z0-9-]+/g, "a Tavily key");
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

export async function completeJson<T>(db: DB, input: {
  system: string;
  user: string;
  schema: { parse: (data: unknown) => T };
  temperature?: number;
  operation: string;
}): Promise<T> {
  const settings = getSettings(db);
  if (countUsageToday(db) >= settings.requestCap) {
    throw new AppError(
      `Daily API cap of ${settings.requestCap} is reached. Raise it in Settings or wait until tomorrow.`,
      "RATE_LIMIT",
    );
  }
  const model = settings.groqModel || envKey("GROQ_MODEL") || "llama-3.3-70b-versatile";
  const groq = client();

  const ask = async (user: string) => {
    try {
      const completion = await groq.chat.completions.create(
        {
          model,
          temperature: input.temperature ?? 0.2,
          messages: [
            { role: "system", content: input.system },
            { role: "user", content: user },
          ],
          response_format: { type: "json_object" },
        },
        { timeout: 25000 },
      );
      recordUsage(db, { provider: "groq", operation: input.operation, success: true, statusCode: 200 });
      return completion.choices[0]?.message?.content ?? "";
    } catch (error) {
      const message = publicError(error instanceof Error ? error.message : "Groq request failed");
      const status = /429/.test(message) ? 429 : /401|invalid api key|invalid_api_key/i.test(message) ? 401 : /model/i.test(message) ? 404 : 500;
      recordUsage(db, { provider: "groq", operation: input.operation, success: false, statusCode: status });
      if (status === 401) {
        throw new AppError("Groq rejected this API key. Create a new key, put it in .env.local, and restart the dev server.", "CONFIG");
      }
      if (status === 429) {
        throw new AppError("Groq rate-limited this request. Wait a moment and retry. It will not retry forever.", "RATE_LIMIT");
      }
      if (/model|not found|decommissioned/i.test(message)) {
        throw new AppError(
          `The model "${model}" is unavailable. Choose another model in Settings. llama-3.3-70b-versatile is the default.`,
          "CONFIG",
        );
      }
      throw new AppError(message, "PROVIDER");
    }
  };

  const first = await ask(input.user);
  try {
    return input.schema.parse(extractJson(first));
  } catch (error) {
    const issue = error instanceof Error ? error.message : "Invalid JSON";
    const second = await ask(
      `${input.user}\n\nThe previous JSON failed validation: ${issue.slice(0, 800)}\nPrevious response:\n${first.slice(0, 2000)}\nReturn corrected JSON only.`,
    );
    try {
      return input.schema.parse(extractJson(second));
    } catch (retryError) {
      const detail = retryError instanceof Error ? retryError.message : "Invalid JSON";
      throw new AppError(`The model returned data that could not be used. ${detail.slice(0, 240)}`, "VALIDATION");
    }
  }
}
