import type { Mission } from "../mission";

/** Used by the battlefield launcher to exercise the regular Job and combat flow. */
export const BATTLEFIELD_PLAYTEST: Mission = {
  id: "battlefield-playtest",
  title: "Battlefield Playtest",
  source: "Night City Tales playtest",
  startBeatId: "battlefield",
  beats: [
    {
      id: "battlefield",
      type: "climax",
      title: "On the battlefield",
      encounter: true,
      gmBrief:
        "This is a standalone encounter. Use the arena and participants in the live battlefield. " +
        "Perception can notice something in the surroundings. Tactics can assess how the opposition might respond to a plan. " +
        "Follow the player's named Skill when it fits their approach. If another Skill fits better, explain the difference before offering that check.",
      exits: [{ to: "field_report", label: "Leave the battlefield" }],
    },
    {
      id: "field_report",
      type: "resolution",
      title: "After the fight",
      gmBrief: "Describe the outcome of the encounter recorded in the Journal.",
      exits: [],
    },
  ],
};
