import { expect, vi } from "vitest";
import { advanceClock } from "@/engine/clock";
import { eveningVenue } from "@/engine/eveningVenue";
import type { EveningStep } from "@/engine/evening";
import type { Roller } from "@/engine/eveningCheck";
import { planSchema } from "../reader";
import { sceneSchema, type Scene } from "../scene";
import {
  answerChoice,
  eveningSession,
  resolveEvening,
  type EveningGM,
  type EveningSave,
} from "../session";

type Packet = Parameters<EveningGM["write"]>[0];
export const step = (
  kind: EveningStep["kind"],
  change: Partial<EveningStep> = {},
): EveningStep => ({
  kind,
  person: "",
  area: "",
  item: "",
  quiet: false,
  ceiling: -1,
  quantity: 1,
  detail: "",
  task: "none",
  sense: "any",
  otherwise: "",
  focus: "",
  words: "",
  manner: null,
  requires: null,
  ...change,
});
export const says = (person: string, words: string, more: Partial<EveningStep> = {}) =>
  step("speak", { person, words, ...more });
export const scene = (passage: string, more: Partial<Scene> = {}): Scene =>
  sceneSchema.parse({ passage, offer: null, move: null, ...more });

/** A disposable campaign. The reading and the writing are scripted. Everything
 * between them, and the save, is what the game runs. */
/** A solo with a good line in them, unhurt. */
export const ROLLER: Roller = {
  name: "Vee",
  stats: { cool: 6, emp: 5 },
  skills: [
    { skillId: "persuasion", level: 4 },
    { skillId: "acting", level: 2 },
  ],
  wound: "none",
};

export function table(location = "t10", over: Partial<EveningSave> = {}) {
  const venue = structuredClone(eveningVenue(location)!);
  let save: EveningSave = {
    location,
    day: 2,
    minute: 1100,
    revision: 0,
    seq: 1,
    cash: 500,
    state: null,
    requestId: null,
    seed: "table",
    ...over,
  };
  let steps: EveningStep[] = [];
  let unclear = "";
  let fought = false;
  let roller = ROLLER;
  /** The faces the next d10s come up, in order. Fives after that. */
  let faces: number[] = [];
  const rng = () => ((faces.shift() ?? 5) - 0.5) / 10;
  const sheet = vi.fn(async () => roller);
  const dice = { roller: sheet, rng };
  const read = vi.fn<EveningGM["read"]>(async () => planSchema.parse({ steps, unclear }));
  const write = vi.fn<EveningGM["write"]>(async (p) =>
    scene(p.speaker ? "A shrug. “All right.”" : "The room gets on with it."),
  );
  const gm: EveningGM = { read, write, provenance: () => null };
  const commit = (r: Awaited<ReturnType<typeof resolveEvening>>) => {
    fought = !!r.fight;
    save = {
      ...save,
      ...advanceClock(save, r.minutes),
      cash: save.cash - r.cost,
      seq: save.seq + 1,
      revision: save.revision + 1,
      state: JSON.parse(JSON.stringify(r.state)),
    };
    const { reply } = r.state.history.at(-1)!;
    // Nothing the player reads may sound like a form.
    expect(reply).not.toMatch(/nothing committed|unresolved|review|confirm|proposal/i);
    const rolls = r.state.history.at(-1)!.rolls ?? [];
    return { reply, minutes: r.minutes, cost: r.cost, summary: r.summary, rolls };
  };
  return {
    venue,
    read,
    write,
    save: () => save,
    patch: (p: Partial<EveningSave>) => (save = { ...save, ...p }),
    fought: () => fought,
    session: () => eveningSession(save, venue),
    view: () => eveningSession(save, venue).view,
    tension: () => eveningSession(save, venue).memory.tension!,
    state: () => save.state as ReturnType<typeof eveningSession>["memory"],
    packet: (at = -1): Packet => write.mock.calls.at(at)![0],
    next: (passage: string, more: Partial<Scene> = {}) =>
      write.mockResolvedValueOnce(scene(passage, more)),
    ask: (what: string) => (unclear = what),
    press: async (accept: boolean) => commit(await answerChoice(save, gm, accept, venue, dice)),
    /** Load the next d10s, the player's first. */
    roll: (...next: number[]) => (faces = next),
    sheet,
    as: (r: Partial<Roller>) => (roller = { ...ROLLER, ...r }),
    async say(text: string, ...acts: EveningStep[]) {
      steps = acts;
      const r = commit(await resolveEvening(save, gm, text, venue, dice));
      unclear = "";
      return r;
    },
  };
}
export type Table = ReturnType<typeof table>;
