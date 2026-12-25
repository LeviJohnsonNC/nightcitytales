/** The fight as the screen holds it: the engine's answer, the telling of it, and what the
 * player is pointing at meanwhile. Nothing here is saved anywhere. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { seededRng } from "@/engine";
import {
  act,
  gunIn,
  refusal,
  standing,
  startSkirmish,
  waysOf,
  youIn,
  type CharacterId,
  type RoleWay,
  type SetupId,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
  type Way,
} from "@/engine/skirmish";
import { gearOf, type Gear, type GearId } from "./skirmishGear";
import {
  gearAction,
  lookAt,
  sameTile,
  shots,
  usualWay,
  wayOn,
  type Mode,
  type Pointing,
} from "./skirmishModel";
import { SkirmishSound } from "./sound/skirmishSound";
import { Director } from "./stage/director";
import { wordsFor } from "./skirmishWords";

const calmly = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Turning = {
  id: string;
  tenths: number;
  need: number;
  roll: number | null;
  grade?: string | undefined;
  mine: boolean;
};
export type Controller = ReturnType<typeof useSkirmish>;

/** Nothing in particular, with the gun in hand used the way it is meant to be. */
const idle = (state: Skirmish): Pointing => ({
  mode: "move",
  tile: null,
  person: null,
  way: usualWay(state),
  how: null,
});

export function useSkirmish(
  { setup, who, seed }: { setup: SetupId; who: CharacterId; seed: number },
  sound: SkirmishSound,
) {
  const layer = useRef<HTMLDivElement>(null);
  const [rng, setRng] = useState(() => seededRng(seed));
  const [state, setState] = useState<Skirmish>(() => startSkirmish(setup, rng, who));
  const [director] = useState(() => new Director(state, () => layer.current, sound, calmly));
  const told = useSyncExternalStore(
    director.onTold,
    () => director.told,
    () => director.told,
  );
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<Pointing>(() => idle(state));
  const [die, setDie] = useState<Turning | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [no, setNo] = useState<{ text: string; key: number } | null>(null);
  const working = useRef(false);
  const current = useRef(state);

  useEffect(() => {
    director.chance = setDie;
    return () => {
      director.chance = null;
    };
  }, [director]);

  /** Somebody else is going to have this fight, and nothing has happened in it yet. */
  const cast = useRef(who);
  useEffect(() => {
    if (cast.current === who) return;
    cast.current = who;
    const dice = seededRng(seed);
    const next = startSkirmish(setup, dice, who);
    current.current = next;
    setRng(() => dice);
    setState(next);
    setAt(idle(next));
    void director.recast(next);
  }, [director, who, setup, seed]);

  const act_ = useCallback(
    async (action: SkirmishAction) => {
      if (working.current) return;
      const why = refusal(current.current, action);
      if (why) {
        sound.play(action.kind === "shoot" ? "empty" : "tick");
        setNo({ text: why, key: Date.now() });
        return;
      }
      working.current = true;
      setBusy(true);
      setNo(null);
      setAt((was) => ({ ...was, mode: "move", tile: null, person: null }));
      let next: SkirmishAction | null = action;
      while (next) {
        const result: { state: Skirmish; events: SkirmishEvent[] } = act(
          current.current,
          next,
          rng,
        );
        current.current = result.state;
        setState(result.state);
        setLog((lines) => [...lines, ...wordsFor(result.events, result.state)].slice(-60));
        await director.play(result.events, result.state);
        // With nothing left to spend, the turn is over: nobody has to say so.
        next =
          !result.state.outcome && next.kind !== "end" && result.state.actions < 1
            ? { kind: "end" }
            : null;
      }
      setAt((was) => (action.kind === "swap" ? { ...was, way: usualWay(current.current) } : was));
      working.current = false;
      setBusy(false);
    },
    [director, rng, sound],
  );

  const gear = useMemo(
    (): Record<GearId, Gear> => ({ chrome: gearOf(state, "chrome"), role: gearOf(state, "role") }),
    [state],
  );
  /** Whatever is out and waiting to be pointed at something. */
  const using = at.mode === "chrome" || at.mode === "role" ? gear[at.mode] : null;
  const look = useMemo(() => (state.outcome ? null : lookAt(state, at, using)), [state, at, using]);
  const targets = useMemo(() => (state.outcome ? [] : shots(state, at.way)), [state, at.way]);
  useEffect(() => director.show(busy || !look ? null : look.view), [director, look, busy]);
  const eyed = at.mode === "aim" || using?.needs === "person" ? at.person : null;
  useEffect(() => {
    if (!busy) director.aim(eyed);
  }, [director, eyed, busy]);

  // The music lets itself in as things go wrong.
  useEffect(() => {
    const you = youIn(told);
    const near = standing(told, "them").some(
      (f) => Math.abs(f.tile.col - you.tile.col) + Math.abs(f.tile.row - you.tile.row) <= 4,
    );
    const hurt = 1 - you.hp / you.hpMax;
    sound.mood(
      told.outcome ? 0.1 : Math.min(1, 0.22 + hurt * 0.55 + (near ? 0.18 : 0) + (busy ? 0.16 : 0)),
    );
    sound.heart(!told.outcome && you.hp > 0 && you.hp <= you.hpMax * 0.3);
  }, [told, busy, sound]);

  const point = useCallback((change: Partial<Pointing>) => {
    setAt((was) => {
      const now = { ...was, ...change };
      return was.mode === now.mode &&
        was.person === now.person &&
        was.way === now.way &&
        was.how === now.how &&
        sameTile(was.tile, now.tile)
        ? was
        : now;
    });
  }, []);
  const say = useCallback((text: string) => setNo({ text, key: Date.now() }), []);
  const setMode = useCallback(
    (mode: Mode, person: string | null = null) => point({ mode, person, tile: null }),
    [point],
  );
  const aimAt = useCallback(
    (id: string | null) => (id ? setMode("aim", id) : setMode("move")),
    [setMode],
  );
  /** The next one along who could be shot at, or whatever else is being pointed at them. */
  const nextTarget = useCallback(
    (by: 1 | -1) => {
      const ids =
        using?.needs === "person"
          ? using.can
              .filter((a) => (a.kind === "role" ? (a.how ?? null) : null) === at.how)
              .flatMap((a) => a.targetId ?? [])
          : targets.filter((t) => t.odds).map((t) => t.foe.id);
      if (!ids.length) return using ? undefined : say("Nobody in sight from here.");
      const i = at.person ? ids.indexOf(at.person) : by > 0 ? -1 : 0;
      // Whoever the pointer is already on comes first.
      const id = at.mode === "move" && i >= 0 ? ids[i]! : ids[(i + by + ids.length) % ids.length]!;
      if (using) point({ person: id });
      else aimAt(id);
    },
    [targets, at, aimAt, using, point, say],
  );
  /** Which of the things a Role can do, and whoever it could be done to. */
  const choose = useCallback(
    (how: RoleWay) => {
      const all = gear.role.can.filter((a) => a.kind === "role" && a.how === how);
      const same = all.find((a) => a.targetId === at.person) ?? all[0];
      if (same) point({ how, person: same.targetId ?? null });
    },
    [gear, at.person, point],
  );
  /** Another way of doing it: of shooting at whoever is being aimed at, that there are rounds
   * for, or of whatever it is their Role does. */
  const nextWay = useCallback(
    (by: 1 | -1) => {
      if (at.mode === "role" && at.how) {
        const can = gear.role.can.flatMap((a) => (a.kind === "role" ? (a.how ?? []) : []));
        const ways = gear.role.ways.filter((how) => can.includes(how));
        return choose(ways[(ways.indexOf(at.how) + by + ways.length) % ways.length]!);
      }
      if (at.mode !== "aim" || !at.person) return;
      const targetId = at.person;
      const ways = waysOf(gunIn(youIn(state))).filter(
        (how) => !refusal(state, { kind: "shoot", targetId, how }),
      );
      const now = ways.indexOf(wayOn(state, state.fighters[targetId]!, at.way));
      if (ways.length) point({ way: ways[(now + by + ways.length) % ways.length]! });
    },
    [at, state, point, gear, choose],
  );
  /** The chrome or the Role move: done there and then, or got ready to be pointed. */
  const pick = useCallback(
    (id: GearId) => {
      const it = gear[id];
      if (at.mode === id) return setMode("move");
      if (it.why) return say(it.why);
      const [first] = it.can;
      if (it.needs === "nothing") return void act_(first!);
      point({
        mode: id,
        tile: null,
        person: it.needs === "person" ? (first!.targetId ?? null) : null,
        how: first!.kind === "role" ? (first!.how ?? null) : null,
      });
    },
    [gear, at.mode, setMode, say, act_, point],
  );
  /** Do what is being pointed. */
  const go = useCallback(
    (where: Partial<Pointing> = {}) => {
      if (!using) return;
      const now = { ...at, ...where };
      const action = gearAction(using, now);
      if (action) return void act_(action);
      say(
        refusal(current.current, {
          kind: using.id,
          ...(now.person && { targetId: now.person }),
          ...(now.tile && { at: now.tile }),
          ...(using.id === "role" && now.how && { how: now.how }),
        } as SkirmishAction) ?? "Not there.",
      );
    },
    [using, at, act_, say],
  );
  const shoot = useCallback(
    (targetId: string) => {
      const { fighters } = current.current;
      const how = wayOn(current.current, fighters[targetId]!, at.way);
      void act_({ kind: "shoot", targetId, how });
    },
    [act_, at.way],
  );
  return {
    layer,
    director,
    state,
    told,
    busy,
    at,
    die,
    log,
    no,
    look,
    targets,
    gear,
    using,
    act: act_,
    shoot,
    pick,
    choose,
    go,
    nextWay,
    setWay: (way: Way) => point({ way }),
    point,
    setMode,
    aimAt,
    nextTarget,
    refuse: (action: SkirmishAction) => refusal(state, action),
    say,
  };
}
