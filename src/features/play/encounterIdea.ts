import { DISPATCH_MOVES } from "@/engine/dispatch";
import type { CombatBundle } from "./combatOps";
import { itemCapabilities } from "./capabilityModel";
import { dispatchOfficeState } from "./dispatchCombat";
import { interpretDispatch, type OfficeDraft } from "./dispatchIdea";
import { readOpenIdea, needsInterpretation } from "./sceneIdea";

// Share the actual routing decision with offline replay. An Office reply
// may switch readers while keeping the review from the previous turn.
export function reviewEncounterIdea(
  live: CombatBundle["encounter"] | undefined,
  input: string,
  witness: string,
  inventory: CombatBundle["inventory"],
  draft?: OfficeDraft,
) {
  const room = live && dispatchOfficeState(live, false, false);
  const prior = draft?.intent.field;
  // Selected Dispatch tactics have their own typed edits and assent.
  // A fresh creative proposal takes the same path in every room.
  if (live && (!room || ((!draft || prior) && needsInterpretation(input, live, prior)))) {
    return readOpenIdea(live, input, prior, {
      setting: room ? "office" : "scene",
      ...(draft?.idea && { previousWords: draft.idea }),
    });
  }
  return interpretDispatch(
    input,
    witness,
    itemCapabilities(inventory).map((item) => item.name),
    draft,
    room
      ? {
          listeners: room.guards.map((g) => g.name).slice(0, 6),
          dispatcherPresent: !!room.witness,
          custody: room.taken ? "player" : room.state.handoff?.success ? "dispatcher" : "desk",
          tried: DISPATCH_MOVES.filter((move) => !!room.state[move]),
        }
      : undefined,
  );
}
