import { toAppError } from "@/lib/errors";

export type Send = (event: unknown) => void;

export function ndjson(work: (send: Send, isCancelled: () => boolean) => Promise<void>) {
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send: Send = (event) => {
        if (cancelled) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await work(send, () => cancelled);
      } catch (error) {
        const app = toAppError(error);
        send({ type: "error", message: app.message, code: app.code, recoverable: app.recoverable });
        send({ type: "done" });
      } finally {
        try {
          controller.close();
        } catch {
          /* closed */
        }
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
