import type { Mission } from "../mission";

export const GARAGE_BEAT = "service_bay";
export const GARAGE_PLAYTEST_LAYOUT = "garage_playtest_layout";
const objective = { key: "escape_with_mechanic", text: "Get the mechanic and the vehicle out" };

export const GARAGE_HOLDOUT: Mission = {
  id: "garage_holdout",
  title: "Garage Holdout",
  source: "Night City Tales",
  reward: { eurobucksPerHead: 500, notes: "Payable when you and the mechanic get out in the car." },
  offer: {
    brokerName: "Your fixer",
    brokerKey: "fixer",
    brokerLine: "Work from your fixer.",
    patronName: "Inez Calder",
    patronOrg: "Independent mechanic",
    district: "North Heywood",
    districtKey: "north_heywood",
    opposition: "Two raiders trying to seize the garage.",
    pitch:
      "Inez needs time to get her car running. Keep the raiders away from her bay and leave with her when the engine turns over.",
    ask: "Keep the repair bay clear, then get out with Inez.",
  },
  startBeatId: GARAGE_BEAT,
  beats: [
    {
      id: GARAGE_BEAT,
      type: "climax",
      title: "Hold the repair bay",
      playerBrief:
        "Inez needs three clear rounds to start the car. If a raider ends a round in the marked repair bay, progress stalls. A lookout watches a connector and will move toward the car when the engine starts. Get to a marked boarding square and leave with Inez.",
      gmBrief: "The saved encounter determines repair progress and who leaves the garage.",
      encounter: true,
      objectives: [objective],
      exits: [
        {
          to: "escaped",
          label: "Report the escape",
          requires: ["garage_escaped"],
          completes: [objective.key],
        },
        {
          to: "withdrew",
          label: "Report the withdrawal",
          requires: ["garage_withdrew"],
          fails: [objective.key],
        },
        {
          to: "defeated",
          label: "Report the loss",
          requires: ["garage_defeated"],
          fails: [objective.key],
        },
      ],
    },
    {
      id: "escaped",
      type: "resolution",
      title: "Out with Inez",
      gmBrief: "Inez drives out with you.",
      exits: [],
    },
    {
      id: "withdrew",
      type: "resolution",
      title: "Left the garage",
      gmBrief: "You leave without Inez.",
      exits: [],
    },
    {
      id: "defeated",
      type: "resolution",
      title: "The bay was overrun",
      gmBrief: "The garage job is lost.",
      exits: [],
    },
  ],
};
