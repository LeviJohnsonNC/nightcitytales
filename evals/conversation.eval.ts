// Opt in with a fresh private log. The same authenticated reader requests are
// used without a campaign session. Never pass expected labels to the provider.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { generateObject } from "ai";
import { beforeAll, describe, it, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES, getVendor, battlefieldFor } from "@/engine";
import { observationPreview, socialPosition } from "@/engine/socialAttempt";
import { reachableTiles, tileOf } from "@/engine/grid";
import { interventionPreview } from "@/engine/intervention";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { reviewOffice } from "@/features/play/__tests__/reviewOffice";
import { fieldReview } from "@/features/play/fieldReview";
import { needsInterpretation, readOpenIdea } from "@/features/play/sceneIdea";
import { SceneInput, proposalRequest } from "@/features/gm/sceneIdea";
import { pitchInput, pitchRequest } from "@/features/gm/pitchIdea";
import { reviewPitch, type PitchReview } from "@/engine/pitchReview";
import type { ScenePlan } from "@/engine/scenePlan";
import { createOpenAIProvider, textModelFor } from "@/lib/openai.server";
import { paced } from "./pacing";
import { conversations, validation } from "./conversationCases";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: read }));
const dest = process.env["CONVERSATION_LOG"];
const recording = process.env["CONVERSATION_REPLAY"];
const voice = { cool: 7, persuasion: 4, acting: 4 };
const perception = { emp: 6, humanPerception: 4 };
const office = sceneReviewEncounter(reviewOffice());
const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
office.origin = garage.origin = { version: 1 };

describe.skipIf(!dest)("review through real controls", () => {
  let model: ReturnType<ReturnType<typeof createOpenAIProvider>>;
  const log = (data: object) => appendFileSync(dest!, JSON.stringify(data) + "\n");
  // Replay responds only with the model's edit, never with a stored score.
  const savedReadings = new Map<string, unknown>();
  function savedReading(input: string) {
    if (!savedReadings.has(input)) throw Error("Missing recorded input");
    return savedReadings.get(input);
  }
  beforeAll(() => {
    const key = process.env["OPENAI_API_KEY"];
    if (!dest) throw Error("Missing destination");
    if (recording !== undefined) {
      for (const line of readFileSync(recording, "utf8").trim().split("\n")) {
        const { input, reading, object } = JSON.parse(line);
        if (!reading && !object) continue;
        if (savedReadings.has(input)) throw Error("Duplicate recorded input");
        savedReadings.set(input, reading ?? object);
      }
    } else {
      if (!key) throw Error("Missing live configuration");
      model = createOpenAIProvider(key, "review")(textModelFor("gm"));
    }
    writeFileSync(dest, "", { mode: 0o600, flag: "wx" });
    read.mockImplementation(async ({ data }) => {
      const parsed = SceneInput.parse(data);
      if (recording !== undefined)
        return proposalRequest(parsed).schema.parse(savedReading(parsed.input));
      await paced();
      const { object } = await generateObject({
        model,
        ...proposalRequest(parsed),
        abortSignal: AbortSignal.timeout(15000),
      });
      log({ input: data.input, reading: object });
      return object;
    });
  });
  it.concurrent.for(process.env["CONVERSATION_SET"] === "validation" ? validation : conversations)(
    "$id",
    async ({ id, turns }, { expect }) => {
      const setting = id.startsWith("O") ? "office" : "scene";
      const live = setting === "office" ? office : garage;
      const saved = structuredClone(live);
      let prior: ScenePlan | undefined,
        pitch: PitchReview | undefined,
        previousWords: string | undefined;
      for (const [index, [input, expected]] of turns.entries()) {
        let actual: string | undefined;
        if (id.startsWith("M")) {
          const vendor = getVendor("street@o3");
          const data = pitchInput.parse({
            input,
            seller: vendor.keeper!.name,
            counter: vendor.label,
            previous: pitch?.draft,
          });
          if (recording === undefined) await paced();
          const request = pitchRequest(data);
          const object =
            recording !== undefined
              ? request.schema.parse(savedReading(input))
              : (
                  await generateObject({
                    model,
                    ...request,
                    abortSignal: AbortSignal.timeout(15000),
                  })
                ).object;
          pitch = reviewPitch(input, object, pitch?.draft);
          actual = pitch?.reason ? "-" : (pitch?.draft.approach ?? undefined);
          log({ id, index, input, expected, actual, object, pitch });
        } else {
          if (setting === "office" && !needsInterpretation(input, live, prior)) {
            log({ id, index, input, expected, actual: "other reader" });
          } else {
            const reply = await readOpenIdea(live, input, prior, {
              setting,
              ...(previousWords && { previousWords }),
            });
            prior = reply.field!;
            const result = fieldReview(live, voice, prior);
            const choice = result.social;
            const field = { ...live, arena: battlefieldFor(live) };
            const check =
              choice &&
              ("kind" in choice
                ? observationPreview(field, perception, choice)
                : interventionPreview(field, voice, choice));
            // Access is a separate measurement. These starting boards have
            // the player's full Move and no spent actions or injuries.
            let move;
            if (choice && check?.reason) {
              const actor = live.data[check.actor.id]!;
              const reach = reachableTiles({
                arena: field.arena,
                cover: field.cover,
                from: tileOf(field.arena, actor.position),
                allowance: actor.move,
                occupied: live.state.order
                  .filter((id) => id !== check.actor.id)
                  .map((id) => live.data[id]!.position),
              });
              move = socialPosition(field, reach, { perception, voice }, choice, prior.conditions);
            }
            if (
              reply.via !== "fallback" &&
              !(
                result.delay ||
                result.appeal ||
                result.protection ||
                result.relay ||
                result.options.length ||
                result.intel
              )
            ) {
              if (!choice) actual = "-";
              else if (check) {
                const ids = "kind" in choice ? choice.ids : [choice.targetId];
                const targets = ids.map((i) => live.state.combatants[i]!.name);
                actual =
                  ("kind" in choice ? choice.kind : "bargain") +
                  " " +
                  (ids.length === 2 ? "group" : targets.join(","));
              }
            }
            log({
              id,
              index,
              input,
              expected,
              actual,
              via: reply.via,
              prior,
              choice,
              access: check?.reason,
              move,
              explanation: result.explanation,
            });
          }
          previousWords = input;
        }
        expect.soft(actual, id + " turn " + index).toBe(expected);
        expect(live).toEqual(saved);
      }
    },
  );
});
