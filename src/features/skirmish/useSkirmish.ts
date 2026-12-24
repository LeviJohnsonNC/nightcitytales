/** The fight as the screen holds it: the engine's answer, the telling of it, and what the
 * player is pointing at meanwhile. Nothing here is saved anywhere. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { seededRng } from "@/engine";
import {
  act,
  clubFloor,
  refusal,
  standing,
  startSkirmish,
  youIn,
  type SetupId,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "@/engine/skirmish";
import { lookAt, sameTile, shots, type Mode, type Pointing } from "./skirmishModel";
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

export function useSkirmish(setup: SetupId, seed: number, sound: SkirmishSound) {
  const layer = useRef<HTMLDivElement>(null);
  const [rng] = useState(() => seededRng(seed));
  const [state, setState] = useState<Skirmish>(() => startSkirmish(clubFloor(), setup, rng));
  const [director] = useState(() => new Director(state, () => layer.current, sound, calmly));
  const told = useSyncExternalStore(
    director.onTold,
    () => director.told,
    () => director.told,
  );
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<Pointing>({ mode: "move", tile: null, person: null });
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
      setAt({ mode: "move", tile: null, person: null });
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
      working.current = false;
      setBusy(false);
    },
    [director, rng, sound],
  );

  const look = useMemo(() => (state.outcome ? null : lookAt(state, at)), [state, at]);
  const targets = useMemo(() => (state.outcome ? [] : shots(state)), [state]);
  useEffect(() => director.show(busy || !look ? null : look.view), [director, look, busy]);
  useEffect(() => {
    if (!busy) director.aim(at.mode === "aim" ? at.person : null);
  }, [director, at.mode, at.person, busy]);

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
      return was.mode === now.mode && was.person === now.person && sameTile(was.tile, now.tile)
        ? was
        : now;
    });
  }, []);
  const setMode = useCallback(
    (mode: Mode, person: string | null = null) => point({ mode, person, tile: null }),
    [point],
  );
  const aimAt = useCallback(
    (id: string | null) => (id ? setMode("aim", id) : setMode("move")),
    [setMode],
  );
  /** The next one along who could be shot at. */
  const nextTarget = useCallback(
    (by: 1 | -1) => {
      const ids = targets.filter((t) => t.odds).map((t) => t.foe.id);
      if (!ids.length) return setNo({ text: "Nobody in sight from here.", key: Date.now() });
      const i = at.mode === "aim" ? ids.indexOf(at.person ?? "") : by > 0 ? -1 : 0;
      aimAt(ids[(i + by + ids.length) % ids.length]!);
    },
    [targets, at, aimAt],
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
    act: act_,
    point,
    setMode,
    aimAt,
    nextTarget,
    refuse: (action: SkirmishAction) => refusal(state, action),
    say: (text: string) => setNo({ text, key: Date.now() }),
  };
}
