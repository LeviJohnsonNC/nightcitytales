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

export function meteredFetch(offline?: Offline): typeof fetch {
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
    if (spent() + ROOM > CEILING) throw new Error("SPEND CEILING: stopped at $" + spent());
    const res = await fetch(url, init);
    const text = await res.text();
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
        usd: u?.cost ?? ROOM,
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
