// Private CLI for free play with the production interpreter and resolver.
// This uses a disposable file for storage. Test authentication and RPCs separately.
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  renameSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { advanceClock } from "@/engine/clock";
import { eveningModel } from "@/features/life/evening/model.server";
import {
  eveningSession,
  resolveEvening,
  type Pending,
  type EveningSave,
} from "@/features/life/evening/session";
import { charge } from "./budget";

type Game = { save: EveningSave; pending?: Pending; turns: number };
const root = process.env["E"];
if (!root) throw Error("Set E to a private directory");
const dir = root + "/live";
mkdirSync(dir, { recursive: true, mode: 0o700 });
async function turn(id: string, location: string, text: string, opening = false) {
  if (!/^[A-Za-z0-9-]+$/.test(id) || !text.trim() || text.length > 800)
    throw Error("Invalid input");
  const file = dir + "/" + id + ".json";
  if (opening && existsSync(file)) throw Error("Already observed");
  const g: Game = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {
        save: {
          location,
          day: 3,
          minute: 1080,
          cash: 500,
          revision: 0,
          seq: 0,
          state: null,
          requestId: null,
        },
        turns: 0,
      };
  const s = g.save;
  if (s.location !== location) throw Error("Wrong location");
  const observations: { stage: string; ms: number; tokens: number }[] = [];
  let error: string | null = null;
  if (text !== "show") {
    const gm = eveningModel(
      process.env["OPENAI_API_KEY"],
      async (stage) => charge(id + "-" + (g.turns + 1) + "-" + stage),
      (stage, ms, tokens) => observations.push({ stage, ms, tokens }),
    );
    const started = Date.now();
    if (text === "cancel") delete g.pending;
    else {
      if (text === "confirm" && !g.pending?.confirm) throw Error("No choice to confirm");
      try {
        const out = await resolveEvening(
          s,
          gm,
          text === "confirm"
            ? { approve: g.pending! }
            : { text, ...(g.pending ? { prior: g.pending } : {}) },
        );
        if ("pending" in out) g.pending = out.pending;
        else {
          delete g.pending;
          g.save = {
            ...s,
            ...advanceClock({ day: s.day, minute: s.minute }, out.minutes),
            cash: s.cash - out.cost,
            seq: s.seq + 1,
            revision: s.revision + 1,
            state: out.state,
          };
        }
      } catch (err) {
        error =
          err instanceof Error && /^OpenAI|^The GM|^Evening evaluation budget/.test(err.message)
            ? err.message
            : "Unresolved provider or parser error";
      }
    }
    g.turns++;
    appendFileSync(
      dir + "/" + id + ".jsonl",
      JSON.stringify({
        id,
        turn: g.turns,
        text,
        observations,
        latency: Date.now() - started,
        error,
        game: g,
        provenance: gm.provenance(),
      }) + "\n",
      { mode: 0o600 },
    );
    writeFileSync(file + ".tmp", JSON.stringify(g), { mode: 0o600 });
    renameSync(file + ".tmp", file);
  }
  const { view } = eveningSession(g.save);
  console.log(
    JSON.stringify({
      id,
      turn: g.turns,
      venue: view.venue,
      area: view.area,
      room: view.description,
      people: view.people,
      cash: g.save.cash,
      minute: g.save.minute,
      held: view.held,
      last: view.history.at(-1),
      pending: g.pending?.draft.feedback,
      button: g.pending?.confirm,
      error,
    }),
  );
  return !error;
}
async function main() {
  const [id, loc, text] = process.argv.slice(2);
  if (id === "batch") {
    const cases = JSON.parse(readFileSync(root + "/blind/goals.json", "utf8")) as {
      id: string;
      location: string;
      text: string;
    }[];
    const queue = cases.filter((q) => !existsSync(dir + "/" + q.id + ".json"));
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (queue.length) {
          const r = queue.shift()!;
          if (!(await turn(r.id, r.location, r.text, true))) return;
        }
      }),
    );
  } else if (id && loc && text) await turn(id, loc, text);
  else throw Error("Expected session id, venue and message");
}
void main();
