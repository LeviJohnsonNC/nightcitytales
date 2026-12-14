import { interpretDispatch } from "@/features/play/dispatchIdea";
import type { DispatchIdea } from "@/engine/dispatchIntent";
import { useState, useLayoutEffect } from "react";
import { DispatchDialog } from "@/features/play/combatBoard/DispatchDialog";
import { dispatchIntent } from "@/engine/dispatchIntent";
import type { CombatBundle } from "@/features/play/combatOps";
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

function OfficePreview() {
  const [answer, setAnswer] = useState<DispatchIdea>();
  const [history, setHistory] = useState<string[]>([]);
  const [idea, setIdea] = useState(
    "I pass the file to Luz and ask her to carry it to Reception or staff.",
  );
  const intent = answer ?? dispatchIntent(idea, "Luz");
  if (!intent || intent === "interpret") throw new Error("Preview expected");
  const officeLive = structuredClone(live);
  delete officeLive.data["player"]!.dispatch;
  officeLive.state.round = 1;
  officeLive.data["player"]!.position = office.pickup[0]!;
  const bundle = {
    encounter: officeLive,
    campaign: { role_state: {} },
    character: {
      character: { name: "Red", role: "solo" },
      stats: { cool: 5, int: 5, tech: 5, move: 6, luck: 5, emp: 5, dex: 6 },
      skills: [],
      gear: [],
    },
    vitals: { hp_current: 40, hp_max: 40, wound_state: "none", luck_current: 5 },
    inventory: [],
    events: [],
    cyberware: [],
  } as unknown as CombatBundle;
  const reject = () => {
    throw new Error("A preview cannot commit");
  };
  return (
    <DispatchDialog
      key={idea}
      busy={false}
      remaining={5}
      bundle={bundle}
      sheet={{
        id: live.id,
        edit: 0,
        version: 0,
        intent,
        idea,
        history,
        stale: false,
        pinned: false,
        retry: undefined,
        close: () => {},
        pin: reject,
        confirm: reject,
        reply: async (text, selected, followUp = []) => {
          const next = await interpretDispatch(text, "Luz", [], {
            idea,
            intent,
            ...(selected ? { selected } : {}),
            followUp,
          });
          if (!next) throw new Error("Expected a draft");
          setAnswer(next);
          setHistory([...history, idea]);
          setIdea(text);
        },
        revise: async (text) => {
          setHistory([...history, idea]);
          setAnswer((await interpretDispatch(text, "Luz")) ?? undefined);
          setIdea(text);
        },
      }}
    />
  );
}

export function SceneReview() {
  const playback = useCombatPlayback("fixture", live);
  const { locked, ready, lastFrame } = playback;
  useLayoutEffect(() => {
    if (!locked) ready();
  }, [locked, lastFrame, ready]);
  if (location.hash === "#preview") return <OfficePreview />;
  return (
    <>
      <button
        hidden={playback.playing}
        style={{ position: "fixed", left: 2, top: 2, zIndex: 100 }}
        onClick={() => {
          playback.begin();
          play();
        }}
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
