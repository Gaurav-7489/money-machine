import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { FALLBACK, HELP_SYSTEM, MODEL, aiConfigured, claude } from "@/lib/ai";
import { rateLimited } from "@/lib/rate-limit";

/**
 * POST { messages: [{ role, content }], me: { role, name, level } }
 *   -> streamed plain text: the help assistant's reply.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) })).min(1).max(30),
  me: z.object({ role: z.enum(["creator", "business"]), name: z.string().max(80), level: z.number().int().min(0).max(30) }).optional(),
});

export async function POST(req: Request) {
  if (!aiConfigured()) return new Response("The assistant isn't switched on yet. It needs an Anthropic API key on the server.", { status: 503 });
  if (rateLimited(req, "assistant", 60)) return new Response("You've asked a lot in the last hour. Please try again a bit later.", { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.messages[0]!.role !== "user") return new Response("Bad request", { status: 400 });
  const { messages, me } = parsed.data;
  // Last 20 turns, starting with the person.
  let history = messages.slice(-20);
  while (history[0]?.role !== "user") history = history.slice(1);

  const stream = claude().beta.messages.stream({
    model: MODEL,
    max_tokens: 4000,
    ...FALLBACK,
    output_config: { effort: "low" },
    system: [
      { type: "text", text: HELP_SYSTEM, cache_control: { type: "ephemeral" } },
      ...(me ? [{ type: "text" as const, text: `You're talking with ${me.name}, a ${me.role} account${me.level ? ` at badge Level ${me.level}` : " with no badge yet"}.` }] : []),
    ],
    messages: history,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") controller.enqueue(encoder.encode(event.delta.text));
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") controller.enqueue(encoder.encode("\n\nSorry, I can't help with that one."));
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) controller.enqueue(encoder.encode("\n\nI'm busy right now. Please try again in a minute."));
        else {
          console.error("assistant:", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
          controller.enqueue(encoder.encode("\n\nSomething went wrong. Please try again."));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
