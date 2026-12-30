/** The board a fight is fought on, and everything over it: a bar along the bottom, a plate over
 * each head, and a card about whoever is being aimed at. */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { SceneGraphics } from "@/components/SceneGraphics";
import { Volume2, VolumeX } from "lucide-react";
import type { Point } from "@/engine";
import {
  dangerOn,
  gunIn,
  inBag,
  mateReady,
  moveCost,
  trueId,
  youIn,
  type Skirmish,
} from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { holdMusic, releaseMusic } from "@/features/music/musicDirector";
import { CourtyardLayer } from "@/features/play/courtyard/CourtyardLayer";
import { kitOf } from "./skirmishGear";
import {
  gearAction,
  inLoad,
  nearlyGone,
  roomOf,
  sameTile,
  throwAt,
  underfoot,
  wouldDo,
} from "./skirmishModel";
import { bossIn, goalLine, helpable } from "./goalWords";
import { nameOf } from "./skirmishCast";
import { keyOf, SkirmishHud, TargetCard } from "./SkirmishHud";
import { Mark } from "./SkirmishMark";
import { DieChip, Plates } from "./SkirmishPlates";
import { Things } from "./SkirmishThings";
import { SkirmishSound } from "./sound/skirmishSound";
import { useSkirmish, type Controller, type Opening, type Turned } from "./useSkirmish";
import "./skirmish.css";

export const remembered = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private storage is optional. */
  }
};

/** What it sounds like, for as long as the screen is up. */
export function useFightSound(covered = false) {
  const [sound] = useState(() => new SkirmishSound());
  const [muted, setMuted] = useState(() => remembered("combat-muted") === "true");
  useEffect(() => sound.mute(muted || covered), [sound, muted, covered]);
  useEffect(() => {
    if (muted) return;
    holdMusic("Neon Storm Front");
    return () => releaseMusic();
  }, [muted]);
  useEffect(() => () => sound.dispose(), [sound]);
  const button = (
    <>
      <SceneGraphics className="sk-icon" />
      <button
        type="button"
        className="sk-icon"
        aria-pressed={muted}
        aria-label={muted ? "Turn sound on" : "Turn sound off"}
        onClick={() => {
          if (muted && !covered) {
            // iOS needs the first unlock inside the actual unmute gesture.
            sound.mute(false);
            sound.unlock();
          }
          setMuted(!muted);
          keep("combat-muted", String(!muted));
        }}
      >
        {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
      </button>
    </>
  );
  return { sound, button };
}

/** The fight itself, whoever's it is: the room, everybody in it, and what the next decision
 * needs. It says what each turn came to, and whoever put it on screen does the rest. */
export function SkirmishFight({
  open,
  as = "",
  sound,
  started = true,
  loading,
  room: given,
  face,
  mateFace,
  notice,
  covered = false,
  corner,
  onTurned,
  children,
}: {
  open: () => Opening;
  /** Who it is being had as. Somebody else, and `open` is asked again. */
  as?: string;
  sound: SkirmishSound;
  started?: boolean;
  /** What to say until the room can be seen. */
  loading: ReactNode;
  /** The room, for a fight that is kept somewhere. */
  room?: LiveEncounter;
  /** The player's own, where there is a picture of them. */
  face?: ReactNode;
  /** And of whoever came with them. */
  mateFace?: ReactNode;
  /** Anything the player should know that is not about the fight. */
  notice?: ReactNode;
  covered?: boolean;
  corner?: (canInspect: boolean) => ReactNode;
  onTurned?: (turned: Turned) => void;
  /** What there is to read once it is over. */
  children: (state: Skirmish) => ReactNode;
}) {
  const game = useSkirmish(open, sound, onTurned);
  const cast = useRef(as);
  useEffect(() => {
    if (cast.current === as) return;
    cast.current = as;
    game.recast(open());
  });
  const { director, state, told, busy, layer } = game;
  const [ready, setReady] = useState(false);
  // Once the first frame has reached the screen, keep a still behind the file.
  // Recasting replaces told when those figures are ready. Give them a frame,
  // then leave the GPU to the live portrait until the player starts.
  const [backdrop, setBackdrop] = useState<typeof told>();
  useEffect(() => {
    if (started || !ready || covered) return;
    const frame = requestAnimationFrame(() => setBackdrop(told));
    return () => cancelAnimationFrame(frame);
  }, [started, ready, covered, told]);
  const [failed, setFailed] = useState(false);
  const [room] = useState(() => given ?? roomOf(state.arena, state.cover));
  const onFailure = useCallback(() => setFailed(true), []);
  const hud = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = hud.current;
    if (!bar) return;
    const measure = () => {
      director.hudHeight(bar.offsetHeight + 12);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(bar);
    return () => watch.disconnect();
  }, [director]);
  useEffect(() => () => director.dispose(), [director]);
  useKeys(game, started && ready && !told.outcome && !covered);
  const you = youIn(told);
  const over = !busy && !!state.outcome;
  return (
    <>
      <Board game={game} live={started && ready && !covered}>
        <CourtyardLayer
          paused={covered || (!started && ready && backdrop === told)}
          live={room}
          camera={{ x: 0, y: 0, zoom: 1 }}
          stage={director}
          cast={director.load}
          onReady={setReady}
          onFailure={onFailure}
        />
        <div
          className="sk-blood"
          aria-hidden
          data-low={you.hp <= you.hpMax * 0.3 || undefined}
          data-fast={told.boosted || undefined}
        />
        <div ref={layer} className="sk-over" aria-hidden />
        {ready && started && !over && (
          <>
            <Mark game={game} />
            <Things game={game} />
            <Plates game={game} />
            <DieChip game={game} />
            <Going game={game} />
          </>
        )}
      </Board>
      {!ready && !failed && (
        <p className="sk-loading" role="status">
          {loading}
        </p>
      )}
      {failed && (
        <p className="sk-loading" role="alert">
          The room could not be drawn on this machine. The fight needs WebGL.
        </p>
      )}
      {started && !over && <Banner game={game} notice={notice} />}
      {started && ready && !over && <Boss told={told} />}
      <div ref={hud} className="sk-hud" data-shown={(started && ready && !over) || undefined}>
        {started && ready && !over && <TargetCard game={game} />}
        {started && !failed && !over && (
          <SkirmishHud game={game} face={face} mateFace={mateFace} ready={ready} />
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {game.no?.text ?? (busy && director.theirs ? "Their turn." : (game.log.at(-1) ?? ""))}
      </p>
      {started && over && children(state)}
      {corner?.(started && ready && !busy && !state.outcome && state.actions > 0)}
    </>
  );
}

/** Whose turn it is, and what is about to come through the door. */
function Banner({
  game: { told, busy, director, no },
  notice,
}: {
  game: Controller;
  notice?: ReactNode;
}) {
  const theirs = busy && director.theirs;
  const next = told.waves?.[0];
  const coming =
    next?.warned && told.round >= next.warned ? Math.max(1, next.round - told.round) : 0;
  return (
    <div className="sk-top">
      <p className="sk-round" data-theirs={theirs || undefined}>
        <span>Round {told.round}</span>
        <strong>{theirs ? "Their turn" : "Your turn"}</strong>
      </p>
      <About told={told} />
      {coming > 0 && <p className="sk-coming">More of them in {coming}</p>}
      {notice}
      {no && (
        <p key={no.key} className="sk-no">
          {no.text}
        </p>
      )}
    </div>
  );
}

/** What this is about, and how much time there is for it. */
function About({ told }: { told: Skirmish }) {
  const line = goalLine(told);
  if (!line) return null;
  const { says, more, done, need, urgent, missed } = line;
  return (
    <div
      className="sk-about"
      data-kind={told.goal!.kind}
      data-urgent={urgent || undefined}
      data-missed={missed || undefined}
    >
      <strong>{says}</strong>
      {need !== undefined && (
        <span className="sk-about-pips" role="img" aria-label={`${done} of ${need}`}>
          {Array.from({ length: need }, (_, i) => (
            <i key={i} data-done={i < done! || undefined} />
          ))}
        </span>
      )}
      {more && <span>{more}</span>}
    </div>
  );
}
/** Somebody worth a fight to themselves gets the top of the screen to themselves too. */
function Boss({ told }: { told: Skirmish }) {
  const who = bossIn(told);
  if (!who) return null;
  const { bars, box } = who.boss!;
  const each = who.hpMax / bars;
  return (
    <div
      className="sk-boss"
      role="img"
      aria-label={`${nameOf(who)}: ${who.hp} of ${who.hpMax} HP${box ? `, and a box on their back that takes ${box} more` : ""}`}
    >
      <p>
        <strong>{nameOf(who)}</strong>
        {who.boss!.box !== undefined && (
          <span data-gone={!box || undefined}>
            {box ? "Box" : "Box gone"}
            {Array.from({ length: box ?? 0 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
        )}
      </p>
      <div>
        {Array.from({ length: bars }, (_, i) => {
          const full = Math.max(0, Math.min(1, (who.hp - each * i) / each)) * 100;
          return (
            <span key={i} className="sk-bar">
              <i className="sk-bar-late" style={{ width: `${full}%` }} />
              <i className="sk-bar-now" style={{ width: `${full}%` }} />
            </span>
          );
        })}
      </div>
      {!!box && (
        <p className="sk-boss-hint">
          {told.goal?.box
            ? "Get behind them and shoot the box, or put them down"
            : "The box on their back gets the others up. Shoot it from behind"}
        </p>
      )}
    </div>
  );
}

/** What going to the square under the pointer comes to. */
function Going({ game }: { game: Controller }) {
  const { look, busy, at, state, director, using, refuse } = game;
  const node = useRef<HTMLDivElement>(null);
  const tile = busy ? null : at.mode === "move" ? (look?.going?.tile ?? null) : at.tile;
  useEffect(() => {
    if (!tile) return;
    const place = () => {
      const p = director.camera.toScreen({ x: tile.col * 2 + 1, y: tile.row * 2 + 1 });
      const half = (node.current?.firstElementChild?.clientWidth ?? 0) / 2 + 10;
      const x = Math.max(half, Math.min(innerWidth - half, p.x));
      if (node.current) node.current.style.transform = `translate(${x}px, ${p.y}px)`;
    };
    place();
    return director.onFrame(place);
  }, [director, tile]);
  if (!tile || !look) return null;
  const { burns, doomed, hides, given } = look.going ?? {};
  const lines =
    at.mode !== "move"
      ? wouldDo(state, at, using)
      : look.going && [
          `${look.going.actions === 1 ? "1 action" : "2 actions"}`,
          look.going.cover === "full"
            ? "Full cover"
            : look.going.cover === "half"
              ? "Half cover"
              : "In the open",
        ];
  if (!lines) return null;
  const ready =
    at.mode === "move" ||
    (at.mode === "throw" ? !refuse(throwAt(state, at, tile)) : !!using && !!gearAction(using, at));
  return (
    <div
      ref={node}
      className="sk-going"
      data-open={
        look.going?.cover === "none" ||
        !!look.view.going?.open.length ||
        burns ||
        doomed ||
        given ||
        undefined
      }
    >
      <div>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
        {burns && <span className="sk-bad">Through the fire</span>}
        {doomed && <span className="sk-bad">About to blow up</span>}
        {!!look.view.going?.open.length && (
          <span className="sk-bad">Open to {look.view.going.open.length}</span>
        )}
        {given && <span className="sk-bad">They would see you</span>}
        {hides && <span className="sk-good">You could hide here</span>}
        {!!look.going?.finishes.length && state.actions > look.going.actions && (
          <span className="sk-good">Can finish them from here</span>
        )}
        {ready && <span className="sk-again">Tap again</span>}
      </div>
    </div>
  );
}

/** The floor: everything done to it with a mouse, a finger or a wheel. */
function Board({
  game,
  live,
  children,
}: {
  game: Controller;
  live: boolean;
  children: React.ReactNode;
}) {
  const { director, busy, at, look, act, point, engage, setMode, state, refuse } = game;
  const { using, go, shoot, workIt, turnTo } = game;
  /** Whoever that is to whoever is being told what to do. */
  const known = (id: string | null) => id && trueId(state, id);
  const placing = at.mode === "throw" || using?.needs === "square";
  /** There is a card up about somebody or something, and the pointer is on its way to it. */
  const picking =
    at.mode === "aim" ||
    at.mode === "thing" ||
    at.mode === "load" ||
    (at.mode === "item" && using?.needs === "nothing");
  const board = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; from: Point; last: Point; moved: boolean } | null>(null);
  const fingers = useRef(new Map<number, Point>());
  useWheel(board, director, live);
  const spot = (e: React.PointerEvent): Point => {
    const box = board.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  /** Somebody, or the plate over their head. */
  const under = (p: Point, e: React.PointerEvent, reach: number) =>
    known(
      (e.target as HTMLElement).closest?.<HTMLElement>(".sk-plate")?.dataset["id"] ??
        director.personAt(p, reach),
    );
  /** Something that would do something, or the tag over it: never in front of a square that
   * could be walked to. */
  const thingAt = (p: Point, e: React.PointerEvent) => {
    const tag = (e.target as HTMLElement).closest?.<HTMLElement>(".sk-tag")?.dataset["thing"];
    if (tag) return tag;
    const tile = director.tileAt(p);
    return tile && moveCost(state, tile) !== null ? null : director.thingAt(p);
  };
  const hover = (p: Point, e: React.PointerEvent) => {
    const person = under(p, e, 14);
    const tile = director.tileAt(p);
    if (picking || using?.needs === "person") return;
    if (placing) return point({ tile, person: null });
    const thing = person ? null : thingAt(p, e);
    point({ person, thing, tile: person || thing ? null : tile });
  };
  const choose = (p: Point, touch: boolean, e: React.PointerEvent) => {
    const person = known(director.personAt(p, touch ? 24 : 14));
    // Clicking on the other one of the two is turning to them.
    if (person && at.mode === "move" && person === (state.lent?.id ?? state.mate?.id))
      return turnTo(state.lent ? "you" : "mate");
    if (placing) {
      const tile = director.tileAt(p);
      if (!tile) return;
      if (touch && !sameTile(tile, at.tile)) return point({ tile });
      return at.mode === "throw" ? void act(throwAt(state, at, tile)) : go({ tile });
    }
    if (using) {
      if (!person || using.needs === "nothing") return setMode("move");
      return person === at.person ? go() : point({ person });
    }
    if (person) {
      const end = { kind: "takedown", targetId: person } as const;
      if (!touch && !refuse(end)) return void act(end);
      if (at.mode === "aim" && at.person === person) return shoot(person);
      return engage(person);
    }
    const thing = thingAt(p, e);
    if (thing) return workIt(thing);
    if (picking) return setMode("move");
    const tile = director.tileAt(p);
    if (!tile) return;
    // A finger cannot hover, so the first tap shows and the second goes.
    if (touch && !sameTile(tile, at.tile)) return point({ tile, person: null });
    if (look?.going || !touch) {
      const you = youIn(state).tile;
      if (!sameTile(tile, you)) void act({ kind: "move", to: tile });
    }
  };
  return (
    <div
      ref={board}
      className="sk-board"
      data-mode={live && !busy ? (at.mode === "move" ? "move" : "aim") : undefined}
      data-over={
        live && !busy
          ? look?.over
            ? (look.over.does ?? "nothing")
            : look?.rig
              ? look.rig.why
                ? "nothing"
                : "shoot"
              : undefined
          : undefined
      }
      onPointerDown={(e) => {
        if (!live) return;
        const p = spot(e);
        fingers.current.set(e.pointerId, p);
        board.current!.setPointerCapture(e.pointerId);
        if (busy) return void (director.hurried = true);
        press.current = { id: e.pointerId, from: p, last: p, moved: false };
      }}
      onPointerMove={(e) => {
        if (!live) return;
        const p = spot(e);
        if (fingers.current.size === 2 && fingers.current.has(e.pointerId)) {
          const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1];
          const was = fingers.current.get(e.pointerId)!;
          const apart = (a: Point) => Math.hypot(a.x - other.x, a.y - other.y) || 1;
          director.camera.zoom(apart(p) / apart(was), {
            x: (p.x + other.x) / 2,
            y: (p.y + other.y) / 2,
          });
          fingers.current.set(e.pointerId, p);
          press.current = null;
          return;
        }
        if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p);
        const held = press.current;
        if (held && held.id === e.pointerId) {
          if (!held.moved && Math.hypot(p.x - held.from.x, p.y - held.from.y) > 8)
            held.moved = true;
          if (held.moved) director.camera.pan(p.x - held.last.x, p.y - held.last.y);
          held.last = p;
        } else if (!busy && e.pointerType === "mouse") hover(p, e);
      }}
      onPointerUp={(e) => {
        fingers.current.delete(e.pointerId);
        director.hurried = false;
        const held = press.current;
        press.current = null;
        if (!held || held.moved || busy || !live) return;
        choose(spot(e), e.pointerType !== "mouse", e);
      }}
      onPointerCancel={(e) => {
        fingers.current.delete(e.pointerId);
        director.hurried = false;
        press.current = null;
      }}
      onPointerLeave={(e) => {
        if (press.current || e.pointerType !== "mouse") return;
        if (picking) return;
        point(
          using?.needs === "person" ? { tile: null } : { tile: null, person: null, thing: null },
        );
      }}
    >
      {children}
    </div>
  );
}
function useWheel(
  board: RefObject<HTMLDivElement | null>,
  director: Controller["director"],
  live: boolean,
) {
  useEffect(() => {
    const node = board.current;
    if (!node || !live) return;
    const turn = (e: WheelEvent) => {
      e.preventDefault();
      const box = node.getBoundingClientRect();
      director.camera.zoom(Math.exp(-e.deltaY * 0.0014), {
        x: e.clientX - box.left,
        y: e.clientY - box.top,
      });
    };
    node.addEventListener("wheel", turn, { passive: false });
    return () => node.removeEventListener("wheel", turn);
  }, [board, director, live]);
}

/** Everything can be done from the keys. */
function useKeys(game: Controller, live: boolean) {
  const latest = useRef(game);
  useLayoutEffect(() => {
    latest.current = game;
  }, [game]);
  useEffect(() => {
    if (!live) return;
    const down = (e: KeyboardEvent) => {
      const { busy, at, state, act, aimAt, nextTarget, setMode, point, director, look } =
        latest.current;
      const { items, rummage } = latest.current;
      const { using, pick, go, nextWay, shoot, nextThing, workIt, reload, press } = latest.current;
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as Element)?.closest?.('[role="dialog"]')
      )
        return;
      if (busy) {
        if (e.key === " ") {
          e.preventDefault();
          director.hurried = true;
        }
        return;
      }
      const key = e.key.toLowerCase();
      const onButton = (e.target as HTMLElement).closest?.("button, a, summary");
      if ((key === "enter" || key === " ") && onButton) return;
      const move: Record<string, [number, number]> = {
        arrowright: [1, 0],
        arrowleft: [-1, 0],
        arrowup: [0, 1],
        arrowdown: [0, -1],
      };
      if (move[key]) {
        e.preventDefault();
        const from = at.tile ?? youIn(state).tile;
        const { width, height } = state.arena.extent;
        const tile = {
          col: Math.max(0, Math.min(width / 2 - 1, from.col + move[key][0])),
          row: Math.max(0, Math.min(height / 2 - 1, from.row + move[key][1])),
        };
        const placing = at.mode === "throw" || using?.needs === "square";
        return point({
          mode: placing ? at.mode : "move",
          tile,
          person: null,
          thing:
            placing || moveCost(state, tile) !== null ? null : (dangerOn(state, tile)?.id ?? null),
          rig: null,
        });
      }
      const near = nearlyGone(state);
      const does: Record<string, () => void> = {
        "1": () => (gunIn(youIn(state)) ? nextTarget(1) : void act({ kind: "swap" })),
        q: () => (at.mode === "thing" ? nextThing(-1) : nextTarget(-1)),
        e: () => (at.mode === "thing" ? nextThing(1) : nextTarget(1)),
        r: () => nextThing(1),
        tab: () => latest.current.turnTo(state.lent ? "you" : "mate"),
        v: () => state.goal?.work && void act({ kind: "work" }),
        c: () => {
          const { refuse } = latest.current;
          const hurt = helpable(state, (targetId) => refuse({ kind: "help", targetId }));
          if (hurt) void act({ kind: "help", targetId: hurt.id });
        },
        p: () => youIn(state).burning && void act({ kind: "douse" }),
        "2": () => void act({ kind: "watch" }),
        "3": () => void act({ kind: "hunker" }),
        "4": () => reload(),
        t: () => {
          const lob = underfoot(state);
          if (lob) void act({ kind: "return", lob: lob.id });
        },
        "5": () => inBag(state.grenades) > 0 && setMode(at.mode === "throw" ? "move" : "throw"),
        ...Object.fromEntries(
          kitOf(state).map((id) => [keyOf(id, state.fitted), () => pick(id)] as const),
        ),
        i: () => items.length > 0 && rummage(),
        h: () => !state.lent && void act({ kind: "hide" }),
        u: () => press(e.shiftKey ? -1 : 1),
        l: () => state.exit?.yours && void act({ kind: "leave" }),
        w: () => nextWay(1),
        s: () => nextWay(-1),
        x: () => void act({ kind: "swap" }),
        f: () => near && void act({ kind: "takedown", targetId: near.id }),
        escape: () => aimAt(null),
        backspace: () => void act({ kind: "end" }),
        enter: () => {
          const round = at.mode === "load" ? inLoad(state, at) : null;
          if (using) go();
          else if (round) void act({ kind: "reload", with: round });
          else if (at.mode === "aim" && at.person) shoot(at.person);
          else if (at.thing) workIt(at.thing);
          else if (at.mode === "throw" && at.tile) void act(throwAt(state, at, at.tile));
          else if (look?.going) void act({ kind: "move", to: look.going.tile });
        },
        " ": () => director.rest(300),
      };
      // Only there to be used when there is somebody to turn to: otherwise it is the page's own.
      if (!does[key] || (key === "tab" && (!mateReady(latest.current.whole) || onButton))) return;
      e.preventDefault();
      does[key]();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") latest.current.director.hurried = false;
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, [live]);
}
