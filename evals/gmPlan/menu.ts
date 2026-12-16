import { reviewOffice } from "@/features/play/__tests__/reviewOffice";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { composeEvacuation, LAST_CALL_SITES, battlefieldFor, playerCombatant } from "@/engine";
import { dispatchOfficeState } from "@/features/play/dispatchCombat";
import { sceneRoster } from "@/features/play/sceneKnowledge";
import { crewRoute } from "@/features/play/crewRoute";
export const office = sceneReviewEncounter(reviewOffice());
export const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
for (const board of [office, garage]) board.origin = { version: 1 };
export const voice = { cool: 7, acting: 4, persuasion: 4 };
import { centreOf, reachableTiles, tileOf, pathTo } from "@/engine/grid";
import { combatMoveSquares } from "@/engine/combat";
import { shotObstacles } from "@/engine/cover";
import { observationPreview } from "@/engine/socialAttempt";
import { interventionPreview } from "@/engine/intervention";
import { dispatchAudience, dispatchRefusal, type DispatchPlan } from "@/engine/dispatch";
import { decoyRefusal } from "@/engine/evacuationDecoy";
import { evacuationActions } from "@/features/play/evacuationCombat";
import {
  activeHold,
  heldBalance,
  holdDeposit,
  holdPlacedEventData,
  HOLD_PLACED_EVENT,
} from "@/engine/merchantTies";

export type Room = "office" | "garage" | "life";
export const boards = { office, garage };
type Board = typeof office;
export const roomOf = (id: string): Room =>
  id[0] === "L" ? "life" : id[0] === "O" ? "office" : "garage";
export type Card = {
  id: string;
  effect: string;
  access: "now" | "move" | "later" | "blocked" | "fact";
  cost?: number;
  route?: string;
  reason?: string;
};
const fact = (id: string, effect: string): Card => ({ id, effect, access: "fact" });

// This is a read-only search over the fixed opening. Later positions are
// conditional on the board remaining unchanged. No movement is performed.
function search(live: Board) {
  const actor = playerCombatant(live.state)!;
  const row = live.data[actor.id]!;
  const arena = battlefieldFor(live);
  const occupied = sceneRoster(live)
    .active.filter((c) => c.id !== actor.id)
    .map((c) => live.data[c.id]!.position);
  const budget = combatMoveSquares(row.move, actor.woundState);
  const reach = reachableTiles({
    arena,
    cover: live.cover,
    from: tileOf(arena, row.position),
    occupied,
    allowance: Infinity,
  });
  const locations = [...reach.values()]
    .sort((a, b) => a.cost - b.cost)
    .map(({ tile, cost }) => {
      const at = centreOf(tile);
      return {
        tile,
        cost,
        at,
        field: { ...live, arena, data: { ...live.data, [actor.id]: { ...row, position: at } } },
      };
    });
  return (
    id: string,
    effect: string,
    check: (f: (typeof locations)[number]["field"]) => string | null | undefined,
  ): Card => {
    const reason = check(locations[0]!.field);
    for (const loc of locations) {
      if (check(loc.field) !== null) continue;
      const path = pathTo(reach, loc.tile)!;
      return {
        id,
        effect,
        access: loc.cost === 0 ? "now" : loc.cost <= budget ? "move" : "later",
        cost: loc.cost,
        route: path.map((t) => [t.col, t.row].join(",")).join(" "),
        ...(reason && { reason }),
      };
    }
    return { id, effect, access: "blocked", reason: reason ?? "No legal target" };
  };
}
export function buildMenu(room: Room): Card[] {
  if (room === "life") {
    const receipt = holdPlacedEventData({
      vendorId: "counter",
      vendorLabel: "The Arcade",
      kind: "street",
      itemId: "case",
      name: "tool case",
      price: 120,
      deposit: holdDeposit(120),
      day: 4,
    });
    const held = activeHold([{ type: HOLD_PLACED_EVENT, data: receipt }], 5)!;
    return [
      fact("balance", "Your tool case has " + heldBalance(held) + " eb outstanding."),
      fact("expiry", "The tool case is held through day " + held.until + "."),
      fact("deposit", "The recorded tool case deposit was " + held.deposit + " eb."),
    ];
  }
  const live = boards[room],
    find = search(live),
    cards: Card[] = [];
  const { people, opponents, active } = sceneRoster(live);
  const player = playerCombatant(live.state)!;
  for (const c of people)
    cards.push(
      fact(
        "health." + c.id,
        c.name + " · wound state " + c.woundState + ". No communication or movement assessment.",
      ),
    );
  for (const { id, name } of [...opponents, ...people]) {
    for (const kind of ["observe", "probe"] as const)
      cards.push(
        find(
          kind + "." + id,
          (kind === "probe" ? "Audible cue to read " : "Silently observe ") +
            name +
            " for composure only",
          (f) => observationPreview(f, { emp: 6, humanPerception: 4 }, { kind, ids: [id] })?.reason,
        ),
      );
  }
  for (const kind of ["observe", "probe"] as const)
    cards.push(
      find(
        kind + ".both",
        (kind === "probe" ? "Audible cue to compare " : "Silently compare ") +
          "both opponents for composure only",
        (f) =>
          observationPreview(
            f,
            { emp: 6, humanPerception: 4 },
            { kind, ids: opponents.map((c) => c.id) },
          )?.reason,
      ),
    );
  for (const c of opponents) {
    for (const kind of ["stall", "pause", "space"] as const) {
      const outcome =
        kind === "stall"
          ? " follows your performed distraction toward you"
          : kind === "pause"
            ? " waits in place, can still obstruct"
            : " steps back if you keep your distance, waits if blocked";
      cards.push(
        find(
          kind + "." + c.id,
          c.name + outcome + " for one activation. No payment or guaranteed passage.",
          (f) =>
            interventionPreview(f, voice, {
              targetId: c.id,
              personId: player.id,
              method: kind === "stall" ? "acting" : "persuasion",
              ...(kind !== "stall" && { standstill: true }),
              ...(kind === "space" && { bargain: true }),
            })?.reason,
        ),
      );
    }
  }
  if (room === "office") {
    const state = dispatchOfficeState(live, true, true)!;
    const dispatch = (id: string, effect: string, plan: DispatchPlan, required: number) =>
      find(id, effect, (f) => {
        const s = { ...state, at: f.data[player.id]!.position };
        return (
          dispatchRefusal(s, plan) ??
          (dispatchAudience(s, plan.move, plan.guard).length >= required
            ? null
            : "Missing audience")
        );
      });
    for (const exit of ["staff", "reception"] as const)
      cards.push(
        dispatch(
          "page." + exit,
          "False desk intercom page diverts both guards to " + exit,
          { move: "intercom", exit },
          2,
        ),
      );
    cards.push(
      dispatch(
        "talk.both",
        "Occupy both guards with questions. One missed attack each, no extraction.",
        { move: "talk" },
        2,
      ),
    );
    for (const c of opponents)
      cards.push(
        dispatch(
          "talk." + c.id,
          "Question " + c.name + " so they miss an attack. No information.",
          { move: "talk", guard: c.name },
          1,
        ),
      );
    // Fixture-specific room geometry. Verify wall orientation and the doorway
    // before deriving a side. Positions are public board information only.
    const env = state.arena.environment!;
    const door = env.zones.find((z) => z.id === state.layout.securityDoorZone)!.rect;
    const mid = door.x + door.width / 2;
    const walls = env.structures.filter(
      (s) =>
        s.blocksMovement && s.rect.x + s.rect.width / 2 === mid && s.rect.height > s.rect.width,
    );
    if (!walls.some((w) => w.rect.y < door.y) || !walls.some((w) => w.rect.y > door.y))
      throw Error("Check partition");
    cards.push(
      fact(
        "door",
        "Sides of the open doorway on the board · " +
          opponents
            .map((c) => c.name + " " + (live.data[c.id]!.position.x > mid ? "right" : "left"))
            .join(", "),
      ),
    );
    const costs = active
      .map((c) => {
        const at = live.data[c.id]!.position;
        const reach = reachableTiles({
          arena: state.arena,
          cover: state.cover,
          from: tileOf(state.arena, at),
          occupied: active.filter((x) => x.id !== c.id).map((x) => live.data[x.id]!.position),
          allowance: Infinity,
        });
        const costs = [...reach.values()]
          .filter((x) =>
            state.layout.pickup.some(
              (p) => p.x === centreOf(x.tile).x && p.y === centreOf(x.tile).y,
            ),
          )
          .map((x) => x.cost);
        return { name: c.name, cost: Math.min(...costs) };
      })
      .sort((a, b) => a.cost - b.cost);
    cards.push(
      fact(
        "desk",
        "Move squares to nearest free file pickup position, ignoring initiative · " +
          costs.map((c) => c.name + " " + c.cost).join(", "),
      ),
    );
  } else {
    const rescue = evacuationActions(live, true, true)!;
    for (const [i, exit] of rescue.layout.exits.entries())
      for (const method of ["recording", "voice"])
        cards.push(
          find(
            method + "." + i,
            "Public false pickup " + method + " draws only Street enforcer to " + exit.label,
            (f) =>
              decoyRefusal({
                layout: rescue.layout,
                position: f.data[player.id]!.position,
                canAct: live.state.status === "active",
                actionReady: true,
                enforcerPresent: !!rescue.enforcer,
                used: !!rescue.data.evacuationDecoy,
                allSafe: rescue.allSafe,
              }),
          ),
        );
    const routes = people
      .map((c) => {
        const route = crewRoute(live, c.id, rescue.layout, "primary")!;
        const visible = route.full
          .slice(1)
          .filter((p) =>
            opponents.some(
              (o) =>
                !shotObstacles(battlefieldFor(live), live.data[o.id]!.position, p, live.cover)
                  .length,
            ),
          );
        return { name: c.name, count: visible.length };
      })
      .sort((a, b) => b.count - a.count);
    cards.push(
      fact(
        "exposure",
        "Rough exposure to Reception · count of visible destination tiles on each projected path with people fixed, not seconds · " +
          routes.map((r) => r.name + " " + r.count).join(", "),
      ),
    );
  }
  return cards;
}
export const menus = {
  office: buildMenu("office"),
  garage: buildMenu("garage"),
  life: buildMenu("life"),
};
