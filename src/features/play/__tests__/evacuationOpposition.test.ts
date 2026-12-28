import { afterEach, expect, it, vi } from "vitest";
import {
  LAST_CALL_SITES,
  seededRng,
  startEncounter,
  arenaFor,
  battlefieldFor,
  type LastCallSite,
  type Combatant,
} from "@/engine";
import { composeEvacuation } from "@/engine/__tests__/oldEvacuationScene";
import {
  LAST_CALL_ENFORCER as enforcer,
  LAST_CALL_LOOKOUT as lookout,
  observeCrewMove,
  reportSighting,
  pickupRace,
  interceptStep,
} from "@/engine/evacuationOpposition";
import { type EncounterCombatant, type SaveEncounterPayload } from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { combatantDataOf, hostileCombatant } from "../encounterModel";
import { crewOpposition, crewRoute, crewPreview } from "../crewRoute";
import { pickupForecast } from "../pickupForecast";
import { runNpcTurns } from "../combatFlow";
import type { CombatFrame } from "../combatPlayback";

const io = vi.hoisted(() => ({
  save: vi.fn<(payload: SaveEncounterPayload) => Promise<void>>().mockResolvedValue(undefined),
  publish: vi.fn<(id: string, frames: CombatFrame[]) => void>(),
}));
vi.mock("@/lib/backend", async (original) => ({
  ...(await original<object>()),
  saveEncounter: io.save,
}));
vi.mock("../combatPlayback", () => ({ publishCombatFrames: io.publish }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function fight(site: LastCallSite, seed: number): LiveEncounter {
  const scene = composeEvacuation("shift" + seed, "north_heywood", site);
  const arena = scene.layout.arena;
  const red = hostileCombatant(
    { key: "player", name: "Red", profile: "street_thug" },
    "p",
    arena.playerStart,
  );
  const actors: Combatant[] = [
    {
      ...red.combatant,
      isPlayer: true,
      side: "friendly",
      ref: 7,
      hp: 40,
      hpMax: 40,
      seriouslyWoundedThreshold: 20,
    },
  ];
  const data: LiveEncounter["data"] = { p: red.data };
  for (const a of scene.actors) {
    const built = hostileCombatant(
      { key: a.id, name: a.name, profile: "street_thug" },
      a.id,
      a.position,
      undefined,
      a.profile ?? undefined,
    );
    actors.push({ ...built.combatant, side: a.side });
    data[a.id] = built.data;
  }
  return {
    id: "fight",
    version: 1,
    arena: arena.key,
    layout: scene.layout,
    origin: { version: 1 },
    sceneContext: scene.context!,
    state: { ...startEncounter(actors, seededRng(seed + 1)), requiresExtraction: true },
    cover: {},
    data,
  };
}

const advance = (live: LiveEncounter, from: "current" | "next" = "next") =>
  runNpcTurns("c", "evacuate", live, from);
const remaining = (live: LiveEncounter) =>
  Object.values(live.state.combatants).filter((a) => a.side === "neutral" && !a.defeated);

function readRow(id: string, data: unknown) {
  return combatantDataOf({
    id,
    is_player: id === "p",
    data: JSON.parse(JSON.stringify(data)),
  } as EncounterCombatant);
}

it("sees two continuous steps, never a glimpse or two glimpses separated by a screen", () => {
  const arena = {
    ...arenaFor("open_ground"),
    cover: [
      {
        id: "panel",
        label: "Panel",
        material: "wood",
        thickness: "thin" as const,
        rect: { x: 4, y: 4, width: 2, height: 2 },
      },
    ],
  };
  const layout = fight(LAST_CALL_SITES[0], 0).sceneContext!.evacuation!;
  layout.exits[0]!.squares = [{ x: 1, y: 9 }];
  layout.exits[1]!.squares = [{ x: 13, y: 9 }];
  const path = [1, 3, 5, 7, 9].map((x) => ({ x, y: 9 }));
  const input = { arena, layout, path, lookout: { x: 5, y: 1 }, cover: { panel: 100 } };
  expect(observeCrewMove({ ...input, path: path.slice(0, 2) })).toBeNull();
  expect(observeCrewMove({ ...input, cover: {} })).toBeNull();
  expect(observeCrewMove(input)).toBe("secondary");
  expect(observeCrewMove({ ...input, path: [...path].reverse() })).toBe("primary");
});

it("forecasts initiative at the threatened pickup before promising an escape", () => {
  const state = { order: ["kit", "p", "ren", enforcer], activeIndex: 1 };
  expect(pickupRace(state, enforcer, "kit", true)).toBe("enforcer first");
  expect(pickupRace(state, enforcer, "ren", true)).toBe("can beat them");
  expect(pickupRace(state, enforcer, "ren", false)).toBe("at risk");
});

it("runs as two legal Moves and abandons an unreachable pickup", () => {
  const arena = arenaFor("open_ground");
  const layout = fight(LAST_CALL_SITES[0], 0).sceneContext!.evacuation!;
  const goal = { x: 9, y: 9 };
  layout.exits[0]!.squares = [goal];
  const input = {
    arena,
    layout,
    cover: {},
    from: { x: 1, y: 1 },
    occupied: [],
    allowance: 2,
    crewRemaining: true,
    otherOpen: true,
    order: { target: "primary", phase: "warned", source: "lookout" } as const,
  };
  // Two 1.5-square diagonals. The 0.5 left from one Move cannot carry to the next.
  expect(interceptStep(input)?.path).toEqual([input.from, { x: 3, y: 3 }, { x: 5, y: 5 }]);
  expect(interceptStep({ ...input, occupied: [goal] })).toMatchObject({
    path: [input.from],
    order: { phase: "spent" },
  });
  expect(
    interceptStep({ ...input, from: goal, order: { ...input.order, source: "decoy" } }),
  ).toMatchObject({ path: [goal], order: { phase: "spent" } });
});

it("saves the sighting, gives a response across initiative wrap and does not hear private redirection", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.21);
  const live = fight(LAST_CALL_SITES[3], 3);
  live.state.order = [enforcer, "p", ...remaining(live).map((a) => a.id), lookout];
  live.state.activeIndex = 1;
  live.data[lookout] = readRow(lookout, { ...live.data[lookout], evacuationSighting: "primary" });
  const layout = live.sceneContext!.evacuation!;
  live.data[enforcer]!.position = layout.exits[0]!.squares[0]!;
  live.data[enforcer]!.move = 0;
  io.save.mockRejectedValueOnce(new Error("save refused"));
  await expect(advance(live)).rejects.toThrow("save refused");
  expect(live.data[enforcer]!.intercept).toBeUndefined();
  expect(io.publish).not.toHaveBeenCalled();
  const { live: warned } = await advance(live);
  expect(warned.state.round).toBe(2);
  const frames = io.publish.mock.calls[0]![1];
  expect(frames.some((f) => f.actorId === lookout && f.radio)).toBe(true);
  expect(frames.find((f) => f.actorId === enforcer)?.live.data[enforcer]?.intercept?.phase).toBe(
    "queued",
  );
  const saved = io.save.mock.calls.at(-1)![0];
  for (const { id, data } of saved.combatants) warned.data[id] = readRow(id, data);
  expect(crewOpposition(warned)).toMatchObject({
    phase: "warned",
    source: "lookout",
    target: "primary",
  });
  expect(crewPreview(warned, "primary").plans.some((p) => p?.race)).toBe(true);
  expect(pickupForecast(warned)).toBe("In reach next turn");
  expect(crewPreview(warned, "secondary").plans.some((p) => p?.race)).toBe(false);
  warned.data["p"]!.evacuationSignal = "secondary";
  const { live: held } = await advance(warned);
  expect(crewOpposition(held)).toMatchObject({ phase: "contesting", target: "primary" });
  expect(pickupForecast(held)).toBeNull();
  expect(crewPreview(held, "primary").plans.every((x) => !x)).toBe(true);
  const split = crewPreview(held, "split").plans.filter(Boolean);
  expect(split.length).toBeGreaterThan(0);
  expect(split.every((x) => x?.label === layout.exits[1]!.label)).toBe(true);
  held.state.combatants[enforcer]!.hp = 0;
  expect(crewOpposition(held)).toBeNull();
  expect(crewPreview(held, "primary").plans.some(Boolean)).toBe(true);
});

it("a new sighting can redirect an established hold once, only after a fresh warning", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.21);
  const live = fight(LAST_CALL_SITES[1], 3);
  live.state.order = ["p", lookout, enforcer, ...remaining(live).map((a) => a.id)];
  live.state.activeIndex = 0;
  const order = { target: "primary", phase: "contesting", source: "lookout" } as const;
  const guard = live.data[enforcer]!;
  guard.position = live.sceneContext!.evacuation!.exits[0]!.squares[0]!;
  guard.intercept = order;
  expect(reportSighting(order, null)).toBeNull();
  expect(reportSighting(order, "primary")).toBeNull();
  expect(reportSighting({ ...order, phase: "warned" }, "secondary")).toBeNull();
  // No new signal. A course change has been observed on a crew turn.
  live.data[lookout]!.evacuationSighting = "secondary";
  const { live: next } = await advance(live);
  expect(next.data[enforcer]!.position).toEqual(guard.position);
  const saved = readRow(enforcer, next.data[enforcer]).intercept!;
  expect(saved).toEqual({ ...order, target: "secondary", phase: "warned", revised: true });
  expect(reportSighting({ ...saved, phase: "contesting" }, "primary")).toBeNull();
  expect(next.data[lookout]?.evacuationSighting).toBeUndefined();
});

it("an abandoned pickup is not guarded indefinitely", () => {
  const live = fight(LAST_CALL_SITES[1], 3);
  const layout = live.sceneContext!.evacuation!;
  const arena = battlefieldFor(live);
  const from = layout.exits[0]!.squares[0]!;
  const step = (waits: number) =>
    interceptStep({
      arena,
      layout,
      cover: {},
      from,
      occupied: [],
      allowance: 5,
      crewRemaining: true,
      otherOpen: true,
      order: readRow(enforcer, {
        key: enforcer,
        intercept: { target: "primary", source: "lookout", phase: "contesting", waits },
      }).intercept!,
    })!;
  expect(step(0).order.waits).toBe(1);
  expect(step(1).order.waits).toBe(2);
  expect(step(2).order.phase).toBe("spent");
});

it("a false lead overrides pending evidence, costs the enforcer one turn and never holds", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.21);
  const live = fight(LAST_CALL_SITES[1], 3);
  live.state.order = ["p", lookout, enforcer, ...remaining(live).map((a) => a.id)];
  live.state.activeIndex = 0;
  const intercept = { target: "secondary", phase: "warned", source: "decoy" };
  live.data[enforcer] = readRow(enforcer, { ...live.data[enforcer], intercept });
  live.data["p"] = readRow("p", {
    ...live.data["p"],
    evacuationSignal: "primary",
    evacuationDecoy: { target: "secondary", success: true },
  });
  live.data[lookout]!.evacuationSighting = "primary";
  const { live: after } = await advance(live);
  const turns = io.publish.mock.calls[0]![1].filter(
    (f) => f.actorId === enforcer && f.kind !== "turn",
  );
  expect(turns).toHaveLength(1);
  expect(turns[0]).toMatchObject({ radio: true, text: expect.stringContaining("false lead") });
  expect(after.data["p"]).toMatchObject({
    evacuationSignal: "primary",
    evacuationDecoy: { target: "secondary", success: true },
  });
  expect(crewOpposition(after)).toMatchObject({ ...intercept, phase: "spent" });
  expect(crewOpposition((await advance(after)).live)).toMatchObject({
    ...intercept,
    phase: "spent",
  });
  expect(
    readRow(enforcer, { key: enforcer, intercept: { ...intercept, phase: "contesting" } })
      .intercept,
  ).toBeUndefined();
  expect(
    readRow("p", { evacuationDecoy: { target: "split", success: true } }).evacuationDecoy,
  ).toBeUndefined();
});

// Ordinary scene composition, initiative, turns, occupancy and morale. Only I/O
// is stubbed. Signals are set at player boundaries to isolate the tactical choice.
async function simulate(
  site: LastCallSite,
  seed: number,
  strategy: "wait" | "redirect" | "screen",
) {
  vi.spyOn(Math, "random").mockImplementation(seededRng(seed + 100));
  let live = (await advance(fight(site, seed), "current")).live;
  const layout = live.sceneContext!.evacuation!;
  const original = crewPreview(live, null);
  const alternate = crewPreview(
    live,
    original.selectedSignal === "primary" ? "secondary" : "primary",
  );
  const screened =
    strategy === "screen" &&
    original.plans.some((r) => r?.lookoutRisk) &&
    alternate.plans.every((r) => r && !r.lookoutRisk);
  const signal = screened ? alternate.selectedSignal : original.selectedSignal;
  live.data["p"]!.evacuationSignal = signal;
  let warned = false,
    held = false,
    redirected = false,
    stopped = false,
    correct = false;
  for (let n = 0; n < 15 && remaining(live).length && live.state.status === "active"; n++) {
    const result = await advance(live);
    live = result.live;
    const order = crewOpposition(live);
    if (order?.phase === "warned") {
      warned = true;
      correct = order.target === signal;
    }
    stopped ||= result.lines.some((l) =>
      /Holding here|Got another ride|Call the other car/.test(l),
    );
    if (order?.phase === "contesting") {
      expect(warned).toBe(true);
      held = true;
      const other = signal === "primary" ? "secondary" : "primary";
      const crew = remaining(live);
      if (
        strategy === "redirect" &&
        order.target === signal &&
        !redirected &&
        live.state.combatants["p"]!.hp > 0 &&
        crew.length &&
        crew.every((a) => crewRoute(live, a.id, layout, other))
      ) {
        live.data["p"]!.evacuationSignal = other;
        redirected = true;
      }
    }
    io.save.mockClear();
    io.publish.mockClear();
  }
  return {
    warned,
    correct,
    held,
    redirected,
    stopped,
    screened,
    cleared: remaining(live).length === 0,
  };
}

it.each(LAST_CALL_SITES)(
  "warns before holding at $name, then leaves a viable way out",
  async (site) => {
    const seed = { nightclub: 5, warehouse: 10, garage: 5, intersection: 14 }[site.recipe];
    const wait = await simulate(site, seed, "wait");
    const reroute = await simulate(site, seed, "redirect");
    expect(wait).toMatchObject({ warned: true, held: true, stopped: true });
    // The nightclub fallback is blocked, and the industrial sites hide
    // the crew long enough for the guard to leave. In the open market the
    // guard can still see them. Waiting alone won't solve that one.
    expect(wait.cleared).toBe(site.recipe !== "intersection");
    expect(reroute).toMatchObject({ redirected: site.recipe !== "nightclub", cleared: true });
  },
);

it("can avoid a real report by choosing the screened loading dock at Pier Nine", async () => {
  const warehouse = LAST_CALL_SITES[1];
  expect(await simulate(warehouse, 3, "wait")).toMatchObject({ warned: true });
  expect(await simulate(warehouse, 3, "screen")).toMatchObject({
    screened: true,
    warned: false,
    cleared: true,
  });
});

// Optional balance comparison. LAST_CALL_SWEEP=1 vitest run evacuationOpposition --silent=false
if (process.env["LAST_CALL_SWEEP"] === "1") {
  it.each(LAST_CALL_SITES)(
    "compares 32 openings at $name",
    async (site) => {
      for (const strategy of ["wait", "redirect", "screen"] as const) {
        const results: Awaited<ReturnType<typeof simulate>>[] = [];
        for (let seed = 0; seed < 32; seed++) results.push(await simulate(site, seed, strategy));
        const counts = Object.fromEntries(
          Object.keys(results[0]!).map((k) => [
            k,
            results.filter((r) => r[k as keyof typeof r]).length,
          ]),
        );
        console.info(site.name, strategy, counts);
        expect(results.every((r) => !r.redirected || r.cleared)).toBe(true);
      }
    },
    60000,
  );
}
it("separates the enforcer's initiative from actual reach and occupancy", () => {
  const live = fight(LAST_CALL_SITES[3], 3);
  live.state.order = ["p", enforcer, ...remaining(live).map((a) => a.id), lookout];
  live.state.activeIndex = 0;
  const guard = live.data[enforcer]!;
  guard.intercept = { source: "lookout", target: "primary", phase: "warned" };
  guard.move = 1;
  const before = structuredClone(live);
  expect(crewPreview(live, "primary").plans.some((p) => p?.race === "enforcer first")).toBe(true);
  expect(pickupForecast(live)).toBe("More than one turn away");
  expect(live).toEqual(before);
  guard.move = 0;
  expect(pickupForecast(live)).toBe("Route blocked now");
  guard.intercept.source = "decoy";
  expect(pickupForecast(live)).toBeNull();
});
