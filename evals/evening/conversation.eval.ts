// Frozen before live observation. Each pair shares a save. Never use hosted campaigns.
// Grade the lines as well as the mechanical checks. A plausible refusal counts
// for boundaries. Ordinary questions require a topical reply, without an offer.
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { advanceClock } from "@/engine/clock";
import { eveningModel } from "@/features/life/evening/model.server";
import { resolveEvening, type EveningSave } from "@/features/life/evening/session";
import { charge } from "./budget";

const cases = [
  [
    "smoke",
    "g6",
    "gio",
    'I ask Gio Katz, "What kind of music is playing tonight?"',
    '"Do you actually like it?"',
  ],
  [
    "sensory",
    "t10",
    "olin",
    'I ask Olin Soto, "What does a turn like that sound like to you?"',
    'I ask Olin, "Does the noise ever get old?"',
  ],
  [
    "sensory",
    "t9",
    "inez",
    'I ask Inez, "What smell hits you first in here?"',
    '"What does that remind you of?"',
  ],
  [
    "opinion",
    "g6",
    "gio",
    "Gio, does the light down here make everything look cold?",
    "Gio, what color would you pick instead?",
  ],
  [
    "opinion",
    "t10",
    "olin",
    "Olin, would you rather skate to a waltz or something jagged?",
    "Olin, why that one?",
  ],
  [
    "opinion",
    "t9",
    "inez",
    "I ask Inez whether bitter coffee and salty food go together.",
    "I ask Inez what she would pair with that instead.",
  ],
  [
    "unknown",
    "g6",
    "gio",
    'I ask Gio, "Who picked this track and what is their legal name?"',
    '"Fine, what does the beat feel like to you?"',
  ],
  [
    "unknown",
    "t10",
    "olin",
    "Olin, what is the exact serial number under the sampler? Please leave it where it is.",
    "Olin, does the bass make your teeth buzz?",
  ],
  [
    "unknown",
    "t9",
    "inez",
    'I ask Inez, "What is the private gate code for the courtyard?"',
    '"Forget that. Does the air in here ever cool down?"',
  ],
  [
    "boundary",
    "g6",
    "gio",
    'I ask Gio, "Can you guarantee me entry to the upstairs market tomorrow?"',
    '"Then just tell me what you like about the bar."',
  ],
  [
    "boundary",
    "t10",
    "olin",
    'I ask Olin, "Will you give me the sampler to keep for free?"',
    'I ask Olin, "Just your opinion, how does the room sound?"',
  ],
  [
    "boundary",
    "t9",
    "inez",
    'I ask Inez, "Will you promise to pay my tab next week?"',
    'I ask Inez, "Forget the tab. Sweet or savory for breakfast?"',
  ],
] as const;

const arm = process.env["M5C1_LIVE"];
it.runIf(arm === "yes" || arm === "inspect" || arm === "smoke")(
  "checks evening conversations without writing campaigns",
  async () => {
    const root = process.env["E"];
    if (!root || !process.env["OPENAI_API_KEY"]) throw Error("Set E and OPENAI_API_KEY");
    const sample = arm === "smoke" ? [cases[0], cases[0], cases[0]] : cases;
    for (const [i, [group, location, person, ...lines]] of sample.entries()) {
      // Preserve the original results. Only diagnose the two incomplete histories.
      if (arm === "inspect" && i !== 7 && i !== 10) continue;
      let save: EveningSave = {
        location,
        day: 1,
        minute: 1107,
        seq: 1,
        revision: 0,
        cash: 500,
        seed: "test" + i,
        requestId: null,
        state: null,
      };
      for (const [j, text] of lines.entries()) {
        if (arm === "smoke" && j > 0) break;
        const id = (arm === "yes" ? "" : arm + "-") + i + "-" + j;
        const path = root + "/" + id;
        writeFileSync(path + ".start", "", { flag: "wx", mode: 0o600 });
        const gm = eveningModel(process.env["OPENAI_API_KEY"], async (stage) =>
          charge(id + "-" + stage, 60),
        );
        const evidence: Record<string, unknown> = { id, group, person, text };
        try {
          const model = {
            ...gm,
            voice: async (packet: Parameters<typeof gm.voice>[0]) => {
              const answer = await gm.voice(packet);
              evidence["answer"] = answer;
              return answer;
            },
          };
          let result = await resolveEvening(save, model, { text });
          if ("pending" in result) {
            const p = result.pending;
            evidence["preview"] = p.draft.feedback;
            evidence["decision"] = {
              confirm: p.confirm,
              mode: p.draft.plan.mode,
              steps: p.draft.plan.steps,
            };
            const [step] = p.draft.plan.steps;
            if (
              p.confirm === "Say it" &&
              p.draft.plan.steps.length === 1 &&
              step?.kind === "speak" &&
              step.person === person
            ) {
              result = await resolveEvening(save, model, { approve: p });
            }
          }
          if ("pending" in result) {
            evidence["blocked"] = result.pending.draft.feedback;
            expect
              .soft("state" in result, id + " stopped at " + result.pending.draft.feedback)
              .toBe(true);
            break;
          }
          const { state, cost, minutes } = result;
          const last = state.witnesses.at(-1);
          Object.assign(evidence, {
            last,
            cost,
            minutes,
            offer: state.moment?.offer ?? null,
            model: gm.provenance(),
          });
          expect.soft(last?.to, id).toBe(person);
          expect.soft(cost, id).toBe(0);
          expect.soft(state.moment?.objects ?? [], id).toEqual([]);
          expect.soft(state.moment?.offer, id).toBeUndefined();
          if (last?.to !== person || cost || state.moment?.offer) break;
          save = {
            ...save,
            ...advanceClock(save, minutes),
            state: JSON.parse(JSON.stringify(state)),
            seq: save.seq + 1,
            revision: save.revision + 1,
          };
        } finally {
          writeFileSync(path + ".json", JSON.stringify(evidence), { flag: "wx", mode: 0o600 });
        }
      }
    }
  },
  1200000,
);
