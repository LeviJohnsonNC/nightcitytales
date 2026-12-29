/** Every paid call goes through here. A reply is kept under a hash of its
 * request, so a run that stops can be started again without paying twice, and
 * nothing is sent once the ceiling could be crossed. */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const OUT = process.env["OUT"] ?? "evals/results/oneGm";
const CEILING = Number(process.env["CEILING_USD"] ?? 5);
/** More than any one call here has cost. Held back so the last call can't cross. */
const ROOM = 0.15;
const ledger = join(OUT, "spend.jsonl");
type Row = { usd: number; label: string; model: string; in: number; cached: number; out: number };

export const rows = (): Row[] =>
  existsSync(ledger)
    ? readFileSync(ledger, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((x) => JSON.parse(x) as Row)
    : [];
export const spent = () => rows().reduce((n, r) => n + r.usd, 0);

let label = "";
export const labelled = (x: string) => (label = x);

export type Offline = (body: { messages: { role: string; content: string }[] }) => unknown;

/** Direct GPT-5.6 Sol replies have token counts, no dollar figure. Reserve
 * enough even treating each UTF-8 byte as a token, then charge all reported
 * input as 30-minute cache writes (no read discount) and the full output.
 * https://developers.openai.com/api/docs/models/gpt-5.6-sol */
export function meteredFetch(offline?: Offline, directSol = false): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const body = String(init?.body);
    if (offline) {
      const content = JSON.stringify(offline(JSON.parse(body)));
      return Response.json({
        id: "offline",
        model: "offline",
        choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }],
        usage: { prompt_tokens: Math.round(body.length / 4), completion_tokens: 1 },
      });
    }
    mkdirSync(join(OUT, "calls"), { recursive: true });
    const kept = join(
      OUT,
      "calls",
      createHash("sha256").update(body).digest("hex").slice(0, 24) + ".json",
    );
    if (existsSync(kept))
      return new Response(readFileSync(kept, "utf8"), {
        headers: { "content-type": "application/json" },
      });
    const room = directSol ? (Buffer.byteLength(body) + 5000) * 6.25e-6 + 2000 * 30e-6 : ROOM;
    if (directSol) {
      const request = JSON.parse(body);
      if (request.model !== "gpt-5.6-sol" || request.max_completion_tokens !== 2000)
        throw new Error("Unexpected model or completion limit for the direct meter.");
    }
    if (!Number.isFinite(CEILING) || spent() + room > CEILING)
      throw new Error("SPEND CEILING: stopped at $" + spent());
    // A timeout may have happened after the provider started work. Hold
    // the full allowance until there is a response with measured usage.
    const reserve = () => {
      if (directSol)
        appendFileSync(
          ledger,
          JSON.stringify({
            usd: room,
            label,
            model: "unverified",
            in: 0,
            cached: 0,
            out: 0,
          }) + "\n",
        );
    };
    const res = await fetch(url, init).catch((error) => {
      reserve();
      throw error;
    });
    const text = await res.text().catch((error) => {
      reserve();
      throw error;
    });
    if (res.ok) {
      const reply = JSON.parse(text) as {
        model?: string;
        choices?: { message?: { content?: string } }[];
        usage?: {
          cost?: number;
          prompt_tokens?: number;
          completion_tokens?: number;
          prompt_tokens_details?: { cached_tokens?: number };
        };
      };
      const u = reply.usage;
      const row: Row = {
        // An unpriced reply is charged at the most a call is allowed to be.
        usd:
          directSol && u?.prompt_tokens && u.completion_tokens
            ? u.prompt_tokens * 6.25e-6 + u.completion_tokens * 30e-6
            : (u?.cost ?? room),
        label,
        model: reply.model ?? "?",
        in: u?.prompt_tokens ?? 0,
        cached: u?.prompt_tokens_details?.cached_tokens ?? 0,
        out: u?.completion_tokens ?? 0,
      };
      appendFileSync(ledger, JSON.stringify(row) + "\n");
      if (reply.choices?.[0]?.message?.content) writeFileSync(kept, text);
    }
    return new Response(text, {
      status: res.status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}
