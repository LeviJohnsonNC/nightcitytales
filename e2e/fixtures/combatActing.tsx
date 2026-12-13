import { bindEvidence, composeAdventureScene, generateJob, getBeat } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { CombatBoard } from "@/features/play/CombatBoard";
import { useCombatPlayback } from "@/features/play/useCombatPlayback";
import { publishCombatFrames } from "@/features/play/combatPlayback";
import { dispatchGuardStep } from "@/engine/dispatchTurns";
import { dispatchReply } from "@/features/play/dispatchCues";

// The shipping queue, cinematic cuts and both renderers. This fixture publishes
// a response from a saved audience. It neither rolls nor saves any command.
const job = generateJob(37587);
const scene = composeAdventureScene({
  identity: "dispatch",
  locationKey: "reclamation_zone",
  name: "Inquiry",
  facts: getBeat(job, "climax").scene,
  enemies: job.force!.members.map(({ key, name, profile }) => ({
    key,
    name,
    profile: profile.key,
  })),
})!;
scene.context!.evidence = bindEvidence(scene.layout.arena, scene.context!);
const live = sceneReviewEncounter(scene);
live.origin = { version: 1, missionId: job.id };
const [other, id] = live.state.order.filter(
  (id) => live.state.combatants[id]!.side === "hostile",
) as [string, string];
const mover = live.data[id]!;
const player = live.data["player"]!;
const witness = live.data["dispatcher"]!;
const at = player.position;
player.dispatch = {
  handoff: { at, observers: [], round: 1, success: true, exit: "staff" },
  bluff: { at, observers: [id], round: 2, success: true, exit: "reception" },
};
live.state.round = 2;
const office = scene.context!.evidence;
const door = office.exits[0]!.squares[0]!;
const guard = live.state.combatants[id]!;
const speech = dispatchReply("bluff", "Reception", false)!;
function play() {
  const chase = structuredClone(live);
  const data = chase.data[id]!;
  const { path } = dispatchGuardStep({
    arena: scene.layout.arena,
    cover: live.cover,
    from: mover.position,
    runner: at,
    courier: witness.position,
    guardId: id,
    round: 2,
    key: id,
    roster: scene.context!.facts.entities,
    dispatch: player.dispatch,
    layout: office,
    carrying: false,
    seen: false,
    responded: undefined,
    occupied: [at, witness.position, live.data[other]!.position],
    allowance: 6,
  });
  data.position = path.at(-1)!;
  data.dispatchResponded = ["bluff"];
  const done = structuredClone(chase);
  for (const actor of [other, id]) {
    done.state.combatants[actor]!.defeated = true;
    done.data[actor]!.exitReason = "withdrawn";
  }
  done.state.status = "friendlies_won";
  publishCombatFrames("fixture", [
    {
      live: chase,
      kind: "move",
      path,
      actorId: id,
      radio: true,
      beat: { kind: "divert", label: "Diverted · Reception", face: door, speech },
      text: guard.name + " — “" + speech + "”",
    },
    {
      live: done,
      kind: "status",
      actorId: id,
      beat: { kind: "withdraw", label: "Breaking away" },
      text: guard.name + " withdraws from combat.",
    },
  ]);
}

export function SceneReview() {
  const playback = useCombatPlayback("fixture", live);
  return (
    <>
      <button
        hidden={playback.playing}
        style={{ position: "fixed", left: 2, top: 2, zIndex: 100 }}
        onClick={play}
        disabled={playback.playing}
      >
        Show response
      </button>
      <CombatBoard
        live={playback.frame?.live ?? live}
        capability={null}
        weaponId={null}
        onWeaponId={() => {}}
        playback={playback.frame}
        onSkipPlayback={playback.skip}
      />
    </>
  );
}
