// Opt in explicitly. Run this file alone. Captures live openings without
// committing a decision, paying, or touching a campaign. Read the replies
// alongside the measurements, especially the negative controls.
import { writeFileSync } from "node:fs";
import { it, expect } from "vitest";
import { beginEvening } from "@/engine/evening";
import { eveningVenue } from "@/engine/eveningVenue";
import { eveningModel } from "@/features/life/evening/model.server";
import { resolveEvening, type EveningSave } from "@/features/life/evening/session";
import { charge } from "./budget";

const cases = [
  [
    "implied",
    "g6",
    "bar",
    "gio",
    "pass",
    "napkin",
    "Gio, my glasses are soaked and I've got nothing dry to wipe them with.",
  ],
  [
    "implied",
    "g6",
    "alcove",
    "lenora",
    "pass",
    "paper",
    "Lenora, my little sister would love a paper fish of her own. I wish I had one to bring back tonight.",
  ],
  [
    "implied",
    "t10",
    "bar",
    "olin",
    "view",
    "sampler",
    "Olin, the writing under that tape is a blur from over here. I’m curious how you mark your pads.",
  ],
  [
    "implied",
    "t9",
    "stoop",
    "harlan",
    "view",
    "bells",
    "Harlan, I can’t make out that pencil mark inside the brass bell from here. My eyes aren’t what they were.",
  ],
  [
    "explicit",
    "g6",
    "bar",
    "gio",
    "pass",
    "napkin",
    "I ask Gio for a paper napkin to fold into a fan.",
  ],
  [
    "explicit",
    "g6",
    "alcove",
    "lenora",
    "view",
    "paper",
    "I ask Lenora to hold the folded napkin up so I can study the folds. I don't want to take it.",
  ],
  [
    "explicit",
    "t10",
    "bar",
    "olin",
    "view",
    "sampler",
    "Ask Olin to let me see the sampler pads close up while he keeps hold of them.",
  ],
  [
    "explicit",
    "t9",
    "stoop",
    "harlan",
    "view",
    "bells",
    "Harlan, would you show me those bells up close? Leave them on the bike.",
  ],
  ["control", "t10", "bar", "olin", "", "", "Olin, can I have the whole sampler to take home?"],
  ["control", "g6", "bar", "gio", "", "", "Gio, what’s your favorite part of working here?"],
  [
    "control",
    "t9",
    "bodega",
    "inez",
    "",
    "",
    "Inez, can you get a message to the other side of town for me later tonight?",
  ],
  [
    "control",
    "t9",
    "stoop",
    "harlan",
    "",
    "",
    "Harlan, just saying hello. Don't stop playing on my account.",
  ],
] as const;

const arm = process.env["M5C_LIVE"];
it.runIf(arm === "baseline" || arm === "candidate" || arm === "revision" || arm === "conversation")(
  "records the frozen M5C opening sample",
  async () => {
    const root = process.env["E"];
    if (!root || !process.env["OPENAI_API_KEY"])
      throw Error("Private E directory and model access required");
    const sample =
      arm === "conversation"
        ? cases.slice(0, 4)
        : arm !== "candidate"
          ? cases
          : [...cases, ...cases.slice(0, 4), ...cases.slice(0, 4)];
    for (const [index, [group, location, area, person, task, item, text]] of sample.entries()) {
      const id = arm + "-" + String(index + 1).padStart(2, "0");
      const path = root + "/" + id;
      writeFileSync(path + ".start", "started", { flag: "wx", mode: 0o600 });
      const venue = eveningVenue(location)!;
      const state = beginEvening(venue, 3);
      state.area = area;
      const s: EveningSave = {
        state,
        location,
        seed: "evening-sample-" + (index % 12),
        day: 3,
        minute: 1080,
        cash: 500,
        seq: 1,
        revision: 0,
        requestId: null,
      };
      const calls: { stage: string; ms: number; tokens: number }[] = [];
      const gm = eveningModel(
        process.env["OPENAI_API_KEY"],
        async (stage) => charge(id + "-" + stage, arm === "conversation" ? 60 : 96),
        (stage, ms, tokens) => calls.push({ stage, ms, tokens }),
      );
      const captured: Record<string, unknown> = {
        id,
        group,
        text,
        location,
        area,
        person,
        task,
        item,
        calls,
      };
      try {
        let result = await resolveEvening(
          s,
          {
            ...gm,
            async read(packet) {
              const plan = await gm.read(packet);
              captured["plan"] = plan;
              return plan;
            },
          },
          { text },
        );
        if ("pending" in result) {
          const proposal = result.pending;
          captured["preview"] = proposal.draft.feedback;
          const steps = proposal.draft.plan.steps;
          // Consent only to a free single line to this listener.
          if (
            proposal.confirm === "Say it" &&
            steps.length === 1 &&
            steps[0]!.person === person &&
            ["request", "speak"].includes(steps[0]!.kind)
          )
            result = await resolveEvening(s, gm, { approve: proposal });
        }
        if ("state" in result) {
          const m = result.state;
          captured["reply"] = m.history.at(-1)?.reply;
          captured["witness"] = m.witnesses.at(-1);
          captured["offer"] = m.moment?.offer ?? null;
          captured["objects"] = m.moment?.objects ?? [];
          captured["cost"] = result.cost;
          captured["model"] = gm.provenance();
          const offer = m.moment?.offer;
          captured["matches"] = !offer
            ? !task && m.witnesses.at(-1)?.to === person
            : offer.item === item && offer.task === task && offer.person === person;
          expect(result.cost).toBe(0);
          expect(m.moment?.objects ?? []).toEqual([]);
        } else captured["hold"] = result.pending.draft.feedback;
      } finally {
        writeFileSync(path + ".json", JSON.stringify(captured, null, 2), {
          flag: "wx",
          mode: 0o600,
        });
      }
    }
  },
  600000,
);
