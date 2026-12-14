import { playerCombatant, type Point } from "@/engine";
import {
  alibiThrough,
  caughtStory,
  dispatchOpening,
  dispatchExitLabel,
  type DispatchMove,
} from "@/engine/dispatch";
import { dispatchDoubt, dispatchStandDown, pendingDispatchDiversion } from "@/engine/dispatchTurns";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { landmarkCenter } from "./combatBoard/landmarkModel";
import type { PlaybackFrame } from "./combatPlayback";

export type DispatchFile = "original" | "sleeve" | "empty";
export type DispatchCues = NonNullable<ReturnType<typeof dispatchCues>>;
type Lure = {
  move: "lead" | "bluff" | "noise" | "intercom" | "reinforcements";
  at: Point;
  label: string;
};

/** Read the same audience and response flags as the guard's next turn.
 * A decoy at the exit never replaces the real file on its carrier. */
export function dispatchCues(live: LiveEncounter, playback?: PlaybackFrame | null) {
  const context = live.sceneContext;
  const layout = context?.evidence;
  if (!layout) return null;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!player || !data) return null;
  const state = data.dispatch;
  const actors = Object.values(live.state.combatants);
  const dispatcher = actors.find(
    (a) => a.side === "neutral" && live.data[a.id]?.key === "dispatcher",
  );
  const carrier = state?.handoff?.success ? dispatcher : data.evidenceTakenRound ? player : null;
  const files = new Map<string, DispatchFile>();
  const diverted = new Map<string, Lure>();
  const attention = new Map<string, string>();
  const opening = dispatchOpening(state, live.state.round);
  let standingDown: string | undefined;
  // The saved move already includes its response. Let the last guard
  // follow the signal until the end of that move, then clear it.
  const answering =
    (playback?.kind === "move" || playback?.beat?.kind === "divert") &&
    playback.radio &&
    playback.animate !== false &&
    playback.live.id === live.id &&
    playback.actorId;
  if (carrier && !state?.escaped && playback?.beat?.kind !== "recover")
    files.set(carrier.id, state?.conceal?.success ? "sleeve" : "original");
  for (const guard of actors) {
    if (guard.side !== "hostile" || guard.defeated) continue;
    const responded = live.data[guard.id]?.dispatchResponded;
    if (dispatchStandDown(state, guard.id, responded)) standingDown = guard.id;
    const alibi = alibiThrough(state, live.state.round, guard.id);
    if (state?.sign?.success)
      attention.set(
        guard.id,
        responded?.includes("sign") ? "Knows you signed" : "Checking the register",
      );
    else if (
      state?.rift?.success &&
      state.rift.observers.includes(guard.id) &&
      !responded?.includes("rift")
    )
      attention.set(guard.id, "Distrusts partner");
    else if (dispatchDoubt(state, guard.id, responded))
      attention.set(guard.id, "Morale check pending");
    else if (opening?.guards.includes(guard.id))
      attention.set(guard.id, "Distracted through R" + opening.through);
    else if (alibi) attention.set(guard.id, "Watching you through R" + alibi);
    else if (state && caughtStory(state, guard.id)) attention.set(guard.id, "Caught your lie");
    const lure = pendingDispatchDiversion(
      state,
      guard.id,
      answering === guard.id ? responded?.slice(0, -1) : responded,
    );
    if (!lure) continue;
    const exitLabel = lure.exit && dispatchExitLabel(lure.exit);
    const exit = layout.exits.find((e) => e.label === exitLabel);
    diverted.set(guard.id, {
      move: lure.move,
      at: exit ? exit.squares[0]! : lure.at,
      label: exit ? exit.label : "the noise",
    });
    if (lure.move === "bluff" && !files.has(player.id)) files.set(player.id, "empty");
  }
  const desk = context.objects.find((o) => o.id === "desk");
  const areas = live.layout?.arena.cover
    ?.filter((c) => desk?.coverIds.includes(c.id))
    .map((c) => c.rect);
  return {
    arena: live.layout?.arena,
    files,
    diverted,
    standingDown,
    attention,
    blackout: state?.blackout?.success === true,
    closed: data.officeSecurityDoorClosed === true,
    desk: areas?.length ? landmarkCenter({ areas }) : null,
    sleeved: !state?.handoff?.success && !data.evidenceTakenRound && !!state?.conceal?.success,
    door: layout.securityDoorZone,
  };
}

/** Give each guard their own line. Use the frozen audience so a departure
 * or refresh cannot change the speaker. No guard knows the private plan. */
export function dispatchReply(move: DispatchMove, post: string, second: boolean) {
  switch (move) {
    case "lead":
      return `You stay. I’ll check ${post}.`;
    case "rift":
      return "Hold on. What else haven’t you told me?";
    case "alibi":
      return second ? "Leave the clerk. Watch the visitor." : "You’re the one I want to talk to.";
    case "sign":
      return second ? "I’m checking that signature." : "Got a name. Pull the register.";
    case "report":
      return second
        ? "Tell them you got the wrong address!"
        : "Who’s on the other end of that call?";
    case "talk":
      return second
        ? "Wait, slow down. Start from the top."
        : "You picked a hell of a time to ask.";
    case "scatter":
      return second ? "Watch your feet. They’re everywhere." : "Hey! Those were in order!";
    case "reinforcements":
      return second
        ? `Covering ${post}. How many are coming?`
        : `More of them? I’ll check ${post}.`;
    case "bluff":
      return second ? `I’m on it. ${post}.` : `The folder! Check ${post}!`;
    case "intercom":
      return second ? `Copy. Moving to ${post}.` : `Heard the page. Checking ${post}.`;
    case "noise":
      return second ? "I heard it too." : "What was that? I’ll check it out.";
    default:
      return null;
  }
}
