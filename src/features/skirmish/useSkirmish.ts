/** The fight as the screen holds it: the engine's answer, the telling of it, and what the
 * player is pointing at meanwhile. Whoever started it is told what each turn came to, and
 * keeps it if it is worth keeping. */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { RNG } from "@/engine";
import {
  act,
  bagged,
  bleeding,
  gunIn,
  itemsIn,
  lend,
  mateReady,
  refusal,
  standing,
  swapIds,
  trueId,
  youIn,
  type ItemId,
  type MateAction,
  type RoleWay,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
  type Way,
  spent,
} from "@/engine/skirmish";
import { askFor, gearOf, itemGear, kitOf, type Gear, type GearId } from "./skirmishGear";
import {
  gearAction,
  gearShot,
  handy,
  inLoad,
  inThrow,
  loads,
  lookAt,
  luckOn,
  sameTile,
  shots,
  takesLuck,
  usualWay,
  wayOn,
  waysToTry,
  type Mode,
  type Pointing,
} from "./skirmishModel";
import { NOTHING_NEAR, rigged, rigsAt, type RigWay } from "./roomModel";
import { dockRain } from "./dockWeather";
import { isDiceSoundEnabled } from "@/features/dice/fx";
import { SkirmishSound } from "./sound/skirmishSound";
import { Director } from "./stage/director";
import { nameOf, partOf, type Casting } from "./skirmishCast";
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
  thing: null,
  way: usualWay(state),
  how: null,
  rig: null,
  what: null,
  item: null,
  round: null,
  luck: 0,
});

/** Which of the two of them the player is giving orders to. */
export type Lead = "you" | "mate";
/** The fight as whoever is being told what to do sees it. With one of them out of actions it is
 * the other's turn to be told. */
function seenBy(state: Skirmish, lead: Lead): Skirmish {
  const theirs = mateReady(state) && (lead === "mate" || spent(state));
  return theirs && !state.outcome ? lend(state) : state;
}

/** A fight as it is walked in on: how it stands, the dice, and who everybody is drawn as. */
export type Opening = { state: Skirmish; rng: RNG; cast?: Casting };
/** What one thing the player did came to. */
export type Turned = { state: Skirmish; events: SkirmishEvent[] };

export function useSkirmish(
  open: () => Opening,
  sound: SkirmishSound,
  /** Told as soon as it is decided, before any of it has been seen. */
  onTurned?: (turned: Turned) => void,
) {
  const layer = useRef<HTMLDivElement>(null);
  const [first] = useState(open);
  const rng = useRef(first.rng);
  /** The fight as it is. */
  const [whole, setWhole] = useState<Skirmish>(first.state);
  const [lead, setLead] = useState<Lead>("you");
  /** The fight with whoever is being told what to do as `you`: everything that is offered,
   * worked out or pointed at is theirs. */
  const state = useMemo(() => seenBy(whole, lead), [whole, lead]);
  const [director] = useState(
    () => new Director(first.state, () => layer.current, sound, calmly, first.cast),
  );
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
  const current = useRef(whole);
  /** The round they were last told who they would be leaving behind. */
  const leaving = useRef(0);

  useEffect(() => {
    // Shots and melee already have a soundtrack. Put a single, quiet glass
    // contact on the first player impact, through the fight's own mute.
    let armed = false;
    director.chance = (next) => {
      if (next?.roll === null) armed = next.mine;
      else if (next) {
        if (armed && next.mine && isDiceSoundEnabled()) sound.play("glassLand", 0, 0.32);
        armed = false;
      }
      setDie(next);
    };
    return () => {
      director.chance = null;
    };
  }, [director, sound]);

  /** Somebody else is going to have this fight, and nothing has happened in it yet. */
  const recast = useCallback(
    (next: Opening) => {
      current.current = next.state;
      rng.current = next.rng;
      setWhole(next.state);
      setLead("you");
      setAt(idle(next.state));
      void director.recast(next.state);
    },
    [director],
  );
  const turned = useRef(onTurned);
  useLayoutEffect(() => {
    turned.current = onTurned;
  }, [onTurned]);

  const act_ = useCallback(
    async (does: SkirmishAction) => {
      if (working.current) return;
      const action: SkirmishAction =
        state.lent && does.kind !== "end" ? { kind: "mate", does: does as MateAction } : does;
      const why = refusal(current.current, action);
      if (why) {
        sound.play(does.kind === "shoot" ? "empty" : "tick");
        setNo({ text: why, key: Date.now() });
        return;
      }
      // Walking out on somebody is not something to do by accident.
      const left = does.kind === "leave" ? bleeding(current.current) : [];
      if (left.length && leaving.current !== current.current.round) {
        leaving.current = current.current.round;
        sound.play("heart");
        const who = left.map(nameOf).join(" and ");
        setNo({ text: `${who} will die in here if you go. Do it again to go.`, key: Date.now() });
        return;
      }
      working.current = true;
      setNo(null);
      // Getting another blade ready is part of making up their mind, and changes nothing else.
      if (does.kind !== "swap" || !does.to) {
        setBusy(true);
        setAt((was) => ({
          ...was,
          mode: "move",
          tile: null,
          person: null,
          thing: null,
          rig: null,
          luck: 0,
        }));
      }
      let next: SkirmishAction | null = action;
      while (next) {
        const result: Turned = act(current.current, next, rng.current);
        current.current = result.state;
        turned.current?.(result);
        setWhole(result.state);
        setLog((lines) => [...lines, ...wordsFor(result.events, result.state)].slice(-60));
        await director.play(result.events, result.state);
        // With nothing left to spend, the turn is over: nobody has to say so.
        next =
          !result.state.outcome &&
          next.kind !== "end" &&
          spent(result.state) &&
          !mateReady(result.state)
            ? { kind: "end" }
            : null;
      }
      // Whoever has something left to do is asked next, and a new turn starts with the player.
      const then = current.current;
      const to: Lead =
        action.kind === "mate" && then.round === whole.round && mateReady(then) ? "mate" : "you";
      setLead(to);
      const seen = seenBy(then, to);
      const same = does.kind !== "swap" && !!seen.lent === !!state.lent;
      setAt((was) => (same ? was : { ...was, way: usualWay(seen) }));
      working.current = false;
      setBusy(false);
    },
    [director, sound, state, whole],
  );
  /** Turn to the other one of them, if they have anything left to do. */
  const turnTo = useCallback(
    (to: Lead) => {
      const next = seenBy(current.current, to);
      if (working.current || !!next.lent === !!state.lent) return;
      sound.play("tick");
      setLead(to);
      setAt(idle(next));
    },
    [state, sound],
  );

  // They were caught flat-footed, or left before their turn was finished: it is not theirs.
  useEffect(() => {
    const now = current.current;
    if (!working.current && !now.outcome && spent(now) && !mateReady(now))
      void act_({ kind: "end" });
  }, [act_]);

  const gear = useMemo(
    () => new Map<GearId, Gear>(kitOf(state).map((id) => [id, gearOf(state, id)])),
    [state],
  );
  /** Whatever is out and waiting to be pointed at something. */
  const items = useMemo(() => itemsIn(state).map(({ id }) => itemGear(state, id)), [state]);
  const using =
    (at.mode === "item" ? items.find((i) => i.what === at.item) : gear.get(at.mode as GearId)) ??
    null;
  /** With everybody in it called what they are called on the board. */
  const look = useMemo(() => {
    if (state.outcome) return null;
    const seen = lookAt(state, at, using);
    return state.lent ? swapIds(seen, state.lent.id) : seen;
  }, [state, at, using]);
  const targets = useMemo(() => (state.outcome ? [] : shots(state, at.way)), [state, at.way]);
  /** Everything in the room worth a look from here, the best of it first. */
  const things = useMemo(() => (state.outcome ? [] : rigged(state)), [state]);
  useEffect(() => director.show(busy || !look ? null : look.view), [director, look, busy]);
  const eyed = at.mode === "aim" || using?.needs === "person" ? at.person : null;
  useEffect(() => {
    if (!busy) director.aim(eyed && trueId(state, eyed));
  }, [director, eyed, busy, state]);
  const commands = state.lent?.id ?? "you";
  useEffect(() => {
    if (!busy) director.follow(commands);
  }, [director, commands, busy]);
  const picked = at.mode === "thing" ? look?.rig : null;
  useEffect(() => {
    if (!busy) director.consider(picked?.id ?? null, picked?.people ?? []);
  }, [director, picked, busy]);

  const rain = dockRain(told);
  useEffect(() => sound.rain(rain), [rain, sound]);
  useEffect(() => () => sound.rain(0), [sound]);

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
      // Luck is put on one thing, and not on whatever comes after it.
      if (now.person !== was.person || now.mode !== was.mode) now.luck = change.luck ?? 0;
      return was.mode === now.mode &&
        was.person === now.person &&
        was.way === now.way &&
        was.how === now.how &&
        was.thing === now.thing &&
        was.rig === now.rig &&
        was.what === now.what &&
        was.item === now.item &&
        was.round === now.round &&
        was.luck === now.luck &&
        sameTile(was.tile, now.tile)
        ? was
        : now;
    });
  }, []);
  const say = useCallback((text: string) => setNo({ text, key: Date.now() }), []);
  const setMode = useCallback(
    (mode: Mode, person: string | null = null) =>
      point({ mode, person, tile: null, thing: null, rig: null }),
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
      const all = gear.get("role")!.can.filter((a) => a.kind === "role" && a.how === how);
      const same = all.find((a) => a.targetId === at.person) ?? all[0];
      if (same) point({ how, person: same.targetId ?? null });
    },
    [gear, at.person, point],
  );
  /** Something out of their pockets: got ready to be pointed, or shown. */
  const pickItem = useCallback(
    (what: ItemId) => {
      const it = items.find((i) => i.what === what);
      if (!it) return;
      if (it.why) return say(it.why);
      const ids = it.can.flatMap((a) => ("targetId" in a && a.targetId) || []);
      const chance = (id: string) => gearShot(state, state.fighters[id]!, it, null)?.tenths ?? 0;
      const person = ids.includes(at.person ?? "")
        ? at.person
        : ([...ids].sort((a, b) => chance(b) - chance(a))[0] ?? null);
      const tile = it.needs === "square" ? at.tile : null;
      point({ mode: "item", item: what, person, tile, thing: null, rig: null, how: null });
    },
    [items, state, at.person, at.tile, point, say],
  );
  /** Another way of doing it: of shooting at whoever is being aimed at, that there are rounds
   * for, or of whatever it is their Role does. */
  const nextWay = useCallback(
    (by: 1 | -1) => {
      if (at.mode === "role" && at.how) {
        const role = gear.get("role")!;
        const can = role.can.flatMap((a) => (a.kind === "role" ? (a.how ?? []) : []));
        const ways = role.ways.filter((how) => can.includes(how));
        return choose(ways[(ways.indexOf(at.how) + by + ways.length) % ways.length]!);
      }
      if (at.mode === "strike") {
        const { arms = [] } = state;
        const i = arms.findIndex((a) => a.blade === youIn(state).blade);
        const next = arms[(i + by + arms.length) % arms.length];
        return next && next !== arms[i] ? void act_({ kind: "swap", to: next.blade }) : undefined;
      }
      if (at.mode === "throw") {
        const kinds = bagged(state.grenades).map((g) => g.id);
        const i = kinds.indexOf(inThrow(state, at));
        return point({ what: kinds[(i + by + kinds.length) % kinds.length]! });
      }
      if (at.mode === "load") {
        const kinds = loads(state).flatMap((c) => (c.why ? [] : c.id));
        const i = kinds.indexOf(inLoad(state, at)!);
        return point({ round: kinds[(i + by + kinds.length) % kinds.length]! });
      }
      if (at.mode === "item") {
        const kinds = handy(state, items);
        const i = kinds.findIndex((k) => k.what === at.item);
        const next = kinds[(i + by + kinds.length) % kinds.length];
        return next && pickItem(next.what!);
      }
      if (at.mode === "thing") {
        const other = look?.rigs.find((r) => r.how !== look.rig?.how && !r.why);
        return other && point({ rig: other.how });
      }
      if (at.mode !== "aim" || !at.person) return;
      const targetId = at.person;
      const ways = waysToTry(state, state.fighters[targetId]!).filter(
        (how) => !refusal(state, { kind: "shoot", targetId, how }),
      );
      const now = ways.indexOf(wayOn(state, state.fighters[targetId]!, at.way));
      if (ways.length) point({ way: ways[(now + by + ways.length) % ways.length]! });
    },
    [at, state, point, gear, choose, look, act_, items, pickItem],
  );
  /** Fill it back up. With more than one kind to fill it with, they are asked which. */
  const reload = useCallback(() => {
    if (at.mode === "load") return setMode("move");
    const kinds = loads(state);
    if (kinds.length < 2 || kinds.every((c) => c.why)) return void act_({ kind: "reload" });
    setMode("load");
    point({ round: null });
  }, [at.mode, state, setMode, act_, point]);
  /** The chrome or the Role move: done there and then, or got ready to be pointed. */
  const pick = useCallback(
    (id: GearId, person: string | null = null) => {
      const it = gear.get(id);
      if (!it) return;
      if (at.mode === id) return setMode("move");
      if (it.why) return say(it.why);
      const [first] = it.can;
      if (it.needs === "nothing") return void act_(first!);
      point({
        mode: id,
        tile: null,
        person: it.needs === "person" ? (person ?? first!.targetId ?? null) : null,
        how: first!.kind === "role" ? (first!.how ?? null) : null,
      });
    },
    [gear, at.mode, setMode, say, act_, point],
  );
  /** What is in their pockets, with the first of it that would do any good. */
  const rummage = useCallback(() => {
    if (at.mode === "item") return setMode("move");
    const [first] = handy(state, items);
    if (first) pickItem(first.what!);
    else if (items[0]) say(items[0].why!);
  }, [at.mode, state, items, setMode, pickItem, say]);
  /** Do what is being pointed. */
  const go = useCallback(
    (where: Partial<Pointing> = {}) => {
      if (!using) return;
      const now = { ...at, ...where };
      const action = gearAction(using, now);
      if (action) {
        const luck = takesLuck(using) ? now.luck : 0;
        return void act_(luck ? ({ ...action, luck } as SkirmishAction) : action);
      }
      say(refusal(state, askFor(using, now)) ?? "Not there.");
    },
    [using, at, act_, say, state],
  );
  /** Get ready to do something with a thing, or do it if they are. */
  const workIt = useCallback(
    (id: string) => {
      const rigs = rigsAt(state, id);
      if (at.mode === "thing" && at.thing === id) {
        const how = at.rig ?? rigs.find((r) => !r.why)?.how;
        return how && void act_({ kind: how, coverId: id });
      }
      const can = rigs.find((r) => !r.why);
      if (can) return point({ mode: "thing", thing: id, rig: can.how, tile: null, person: null });
      if (rigs[0]) say(rigs[0].why!);
    },
    [at.mode, at.thing, at.rig, act_, point, say, state],
  );
  const nextThing = useCallback(
    (by: 1 | -1) => {
      if (!things.length) return say(NOTHING_NEAR);
      const i = things.findIndex((r) => r.id === at.thing);
      const next = things[i < 0 ? 0 : (i + by + things.length) % things.length]!;
      point({ mode: "thing", thing: next.id, rig: next.how, tile: null, person: null });
    },
    [things, at.thing, point, say],
  );
  const shoot = useCallback(
    (targetId: string) => {
      const how = wayOn(state, state.fighters[targetId]!, at.way);
      // Never more than does any good: another way of taking the shot may need less of it.
      const most = at.person === targetId ? (luckOn(state, at, null)?.most ?? 0) : 0;
      const luck = Math.min(at.luck, most);
      void act_({ kind: "shoot", targetId, how, ...(luck && { luck }) });
    },
    [act_, at, state],
  );
  /** One more point on it, or one less. Never more than there is, or than would do any good. */
  const press = useCallback(
    (by: 1 | -1) => {
      const chance = luckOn(state, at, using);
      if (!chance) return;
      if (by > 0 && !state.luck) return say("Your Luck has run out.");
      const luck = Math.max(0, Math.min(chance.most, at.luck + by));
      if (luck !== at.luck) sound.play("tick");
      point({ luck });
    },
    [state, at, using, point, say, sound],
  );
  /** Get ready to do whatever makes sense to somebody: shoot them, or go for them. */
  const engage = useCallback(
    (id: string) => {
      if (gunIn(youIn(state))) return aimAt(id);
      const why = refusal(state, { kind: "strike", targetId: id });
      if (why) say(why);
      else pick("strike", id);
    },
    [state, aimAt, pick, say],
  );
  return {
    layer,
    director,
    engage,
    recast,
    state,
    whole,
    turnTo,
    /** Who everybody is drawn as. */
    cast: first.cast ?? partOf,
    told,
    busy,
    at,
    die,
    log,
    no,
    look,
    targets,
    gear,
    items,
    pickItem,
    rummage,
    using,
    things,
    workIt,
    reload,
    nextThing,
    setRig: (rig: RigWay) => point({ rig }),
    act: act_,
    shoot,
    pick,
    choose,
    go,
    nextWay,
    press,
    setWay: (way: Way) => point({ way }),
    point,
    setMode,
    aimAt,
    nextTarget,
    refuse: (action: SkirmishAction) => refusal(state, action),
    say,
  };
}
