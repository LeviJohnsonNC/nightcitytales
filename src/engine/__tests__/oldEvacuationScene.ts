/**
 * Test only. Nothing offers these jobs any more, but the old board can still finish a fight that
 * was saved on one, so its tests build that fight here.
 */
import { composeAdventureScene } from "../adventureScene";
import { bindEvacuation, onSquare } from "../evacuation";
import { centreOf, reachableTiles, tileOf } from "../grid";
import { LAST_CALL_CREW, type LastCallSite } from "../missions/lastCall";
import { rectContains, type Point } from "../battlefield";
import { readSceneManifest } from "../persistentScene";

/** Spread the shift through different parts of the venue. Never spawn a person
 * on the player, on a doorway, at extraction or on the console. */
export function composeEvacuation(identity: string, locationKey: string, site: LastCallSite) {
  const scene = composeAdventureScene({
    identity,
    locationKey,
    name: site.name,
    facts: {
      locationType: site.recipe,
      label: site.name,
      crowd: "none",
      entities: LAST_CALL_CREW.map((person) => ({ ...person, role: "worker" })),
      objects: [{ id: "relay", kind: site.fixture, label: site.station }],
      entrances: [],
      relationships: [],
    },
    enemies: [
      { key: "raider_one", name: "Street enforcer", profile: "street_thug" },
      { key: "raider_two", name: "Night lookout", profile: "street_thug" },
    ],
  })!;
  const arena = scene.layout.arena;
  const layout = bindEvacuation(arena, scene.context!.objects);
  scene.context!.evacuation = layout;
  const zones = arena.environment!.zones;
  const avoid = [arena.playerStart, ...layout.controls, ...layout.exits.flatMap((e) => e.squares)];
  const choices = [
    ...reachableTiles({
      arena,
      cover: {},
      from: tileOf(arena, arena.playerStart),
      occupied: [],
      allowance: Infinity,
    }).values(),
  ]
    .map(({ tile }) => centreOf(tile))
    .filter(
      (p) =>
        !onSquare(avoid, p) && !zones.some((z) => z.kind === "doorway" && rectContains(z.rect, p)),
    );
  const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const taken = [arena.playerStart];
  for (const actor of [...scene.actors].reverse()) {
    const rank = (p: Point) =>
      Math.min(...taken.map((t) => distance(t, p))) * 2 +
      Math.min(...layout.exits.flatMap((e) => e.squares).map((t) => distance(t, p))) -
      distance(p, actor.position);
    const pos = choices.filter((p) => !onSquare(taken, p)).sort((a, b) => rank(b) - rank(a))[0];
    if (!pos) throw new Error("No safe starting square for " + actor.name);
    actor.position = pos;
    taken.push(pos);
  }
  arena.hostileSlots = scene.actors.filter((a) => a.side === "hostile").map((a) => a.position);
  scene.narration = site.call;
  return readSceneManifest({ version: 1, scene });
}
