import { composeLifeFight, getPlace } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { readReviewQuery } from "@/features/dev/sceneReviewQuery";
import { CombatBoard } from "@/features/play/CombatBoard";
import { publishCombatFrames, type CombatFrame } from "@/features/play/combatPlayback";
import { useCombatPlayback } from "@/features/play/useCombatPlayback";

// A fight in Life on the shipping board, one action at a time, with nothing rolled or saved.
const query = readReviewQuery(location.search);
const at = query.at!;
const live = sceneReviewEncounter(
  composeLifeFight({
    id: "show",
    locationKey: at,
    name: getPlace(at)!.name,
    where: query.fight!.where,
    fight: { ...query.fight!.fight, ...(query.outside && { ground: query.outside }) },
    hour: "night",
  }),
  false,
  at,
);
const foes = live.state.order.filter((id) => live.state.combatants[id]!.side === "hostile");
const [foe, other = foe] = foes as [string, string?];
const attack = (actorId: string, targetId: string, melee = false, down = false): CombatFrame => {
  const after = structuredClone(live);
  if (down) Object.assign(after.state.combatants[targetId]!, { hp: 0, defeated: true });
  return {
    live: after,
    kind: "attack",
    actorId,
    targetId,
    attackStyle: melee ? "melee" : "ranged",
    hit: true,
    impact: "8 through",
    text: "An attack",
  };
};
const from = live.data[foe]!.position;
const shows: Record<string, CombatFrame[]> = {
  "They shoot": [attack(foe, "player")],
  "They miss": [{ ...attack(foe, "player"), hit: false, impact: "MISS" }],
  "They swing": [attack(other!, "player", true)],
  "You shoot": [attack("player", foe, false, true)],
  "They run": [
    {
      live,
      kind: "move",
      actorId: foe,
      path: [from, { x: from.x - 6, y: from.y }],
      text: "They run",
    },
  ],
};

export function SceneReview() {
  const playback = useCombatPlayback("show", live);
  return (
    <>
      <div style={{ position: "fixed", left: 2, top: 2, zIndex: 100 }}>
        {Object.entries(shows).map(([name, frames]) => (
          <button
            key={name}
            disabled={playback.playing}
            onClick={() => {
              playback.begin();
              publishCombatFrames("show", frames);
            }}
          >
            {name}
          </button>
        ))}
      </div>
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
