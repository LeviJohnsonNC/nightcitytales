/** The test fight: one club, whoever has come for the player, and nothing saved.
 *
 * The room is the whole screen. What is over it is only what the next decision needs: a bar
 * along the bottom, a plate over each head, and a card about whoever is being aimed at. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Link } from "@tanstack/react-router";
import { Volume2, VolumeX } from "lucide-react";
import type { Point } from "@/engine";
import { setupOf, youIn, type SetupId } from "@/engine/skirmish";
import { CourtyardLayer } from "@/features/play/courtyard/CourtyardLayer";
import { holdMusic, releaseMusic } from "@/features/music/musicDirector";
import { caught, roomOf, sameTile } from "./skirmishModel";
import { SkirmishHud, TargetCard } from "./SkirmishHud";
import { Mark } from "./SkirmishMark";
import { DieChip, Plates } from "./SkirmishPlates";
import { Brief, Report } from "./SkirmishMemo";
import { SkirmishSound } from "./sound/skirmishSound";
import { useSkirmish, type Controller } from "./useSkirmish";
import "./skirmish.css";

const remembered = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
/** A fight can be asked for again exactly: `/test-fight?seed=12`. */
const asked = () => {
  const seed = Number(new URLSearchParams(location.search).get("seed") ?? "");
  return Number.isInteger(seed) && seed > 0 ? seed : null;
};
const fresh = () => asked() ?? 1 + Math.floor(Math.random() * 1e6);

export function SkirmishScreen() {
  const [game, setGame] = useState<{ setup: SetupId; seed: number; key: number }>(() => ({
    setup: "standard",
    seed: fresh(),
    key: 0,
  }));
  const [started, setStarted] = useState(false);
  const [sound] = useState(() => new SkirmishSound());
  const [muted, setMuted] = useState(() => remembered("combat-muted") === "true");
  useEffect(() => sound.mute(muted), [sound, muted]);
  useEffect(() => {
    if (muted) return;
    holdMusic("Neon Storm Front");
    return () => releaseMusic();
  }, [muted]);
  useEffect(() => () => sound.dispose(), [sound]);
  const begin = (setup: SetupId) => {
    sound.unlock();
    setGame((was) =>
      was.setup === setup && !started ? was : { setup, seed: fresh(), key: was.key + 1 },
    );
    setStarted(true);
  };
  return (
    <main className="sk-screen">
      <h1 className="sr-only">Test fight</h1>
      <Fight
        key={game.key}
        setup={game.setup}
        seed={game.seed}
        sound={sound}
        started={started}
        onAgain={begin}
      />
      <div className="sk-corner">
        <button
          type="button"
          className="sk-icon"
          aria-pressed={muted}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
          onClick={() => {
            setMuted(!muted);
            try {
              localStorage.setItem("combat-muted", String(!muted));
            } catch {
              /* Private storage is optional. */
            }
          }}
        >
          {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
        </button>
        <Link to="/" className="sk-leave">
          Leave
        </Link>
      </div>
    </main>
  );
}

function Fight({
  setup,
  seed,
  sound,
  started,
  onAgain,
}: {
  setup: SetupId;
  seed: number;
  sound: SkirmishSound;
  started: boolean;
  onAgain: (setup: SetupId) => void;
}) {
  const game = useSkirmish(setup, seed, sound);
  const { director, state, told, busy, layer } = game;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [room] = useState(() => roomOf(state.arena, state.cover));
  const onFailure = useCallback(() => setFailed(true), []);
  const hud = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = hud.current;
    if (!bar) return;
    const measure = () => {
      director.camera.margin.bottom = bar.offsetHeight + 12;
      if (!director.busy) director.rest(0);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(bar);
    return () => watch.disconnect();
  }, [director]);
  useEffect(() => () => director.dispose(), [director]);
  useKeys(game, started && ready && !told.outcome);
  const you = youIn(told);
  const over = !busy && !!state.outcome;
  return (
    <>
      <Board game={game} live={started && ready}>
        <CourtyardLayer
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
            <Plates game={game} />
            <DieChip game={game} />
            <Going game={game} />
          </>
        )}
      </Board>
      {!ready && !failed && (
        <p className="sk-loading" role="status">
          Totentanz, a little after two
        </p>
      )}
      {failed && (
        <p className="sk-loading" role="alert">
          The room could not be drawn on this machine. The fight needs WebGL.
        </p>
      )}
      {started && !over && <Banner game={game} />}
      <div ref={hud} className="sk-hud" data-shown={(started && ready && !over) || undefined}>
        {started && ready && !over && (
          <>
            <TargetCard game={game} />
            <SkirmishHud game={game} />
          </>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {game.no?.text ?? game.log.at(-1) ?? ""}
      </p>
      {!started && <Brief onBegin={onAgain} />}
      {started && over && <Report state={state} setup={setup} onAgain={onAgain} />}
    </>
  );
}

/** Whose turn it is, and what is about to come through the door. */
function Banner({ game: { told, busy, director, no } }: { game: Controller }) {
  const theirs = busy && director.theirs;
  const second = setupOf(told.setup).second;
  const coming =
    second && told.round >= second.warned && !told.order.some((id) => id.startsWith("late_"))
      ? Math.max(1, second.round - told.round)
      : 0;
  return (
    <div className="sk-top">
      <p className="sk-round" data-theirs={theirs || undefined}>
        <span>Round {told.round}</span>
        <strong>{theirs ? "Their turn" : "Your turn"}</strong>
      </p>
      {coming > 0 && <p className="sk-coming">More of them in {coming}</p>}
      {no && (
        <p key={no.key} className="sk-no">
          {no.text}
        </p>
      )}
    </div>
  );
}

/** What going to the square under the pointer comes to. */
function Going({ game }: { game: Controller }) {
  const { look, busy, at, state, director } = game;
  const node = useRef<HTMLDivElement>(null);
  const tile = busy ? null : at.mode === "throw" ? at.tile : (look?.going?.tile ?? null);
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
  const lines =
    at.mode === "throw"
      ? thrown(game)
      : look.going && [
          `${look.going.actions === 1 ? "1 action" : "2 actions"}`,
          look.going.cover === "full"
            ? "Full cover"
            : look.going.cover === "half"
              ? "Half cover"
              : "In the open",
        ];
  if (!lines) return null;
  return (
    <div
      ref={node}
      className="sk-going"
      data-open={look.going?.cover === "none" || !!look.view.going?.open.length || undefined}
    >
      <div>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
        {!!look.view.going?.open.length && (
          <span className="sk-bad">Open to {look.view.going.open.length}</span>
        )}
        {!!look.going?.finishes.length && state.actions > look.going.actions && (
          <span className="sk-good">Can finish them from here</span>
        )}
      </div>
    </div>
  );
}
function thrown({ at, state, refuse }: Controller) {
  if (!at.tile) return null;
  const why = refuse({ kind: "throw", at: at.tile });
  if (why) return [why];
  const ids = caught(state, at.tile);
  const them = ids.filter((id) => id !== "you").length;
  return [ids.includes("you") ? "Catches you too" : them ? `Catches ${them}` : "Catches nobody"];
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
  const { director, busy, at, look, act, point, aimAt, setMode, state, refuse } = game;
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
    (e.target as HTMLElement).closest?.<HTMLElement>(".sk-plate")?.dataset["id"] ??
    director.personAt(p, reach);
  const hover = (p: Point, e: React.PointerEvent) => {
    const person = under(p, e, 14);
    const tile = director.tileAt(p);
    if (at.mode === "aim") return;
    if (at.mode === "throw") return point({ tile, person: null });
    point({ person, tile: person ? null : tile });
  };
  const choose = (p: Point, touch: boolean) => {
    const person = director.personAt(p, touch ? 24 : 14);
    if (at.mode === "throw") {
      const tile = director.tileAt(p);
      if (!tile) return;
      if (touch && !sameTile(tile, at.tile)) return point({ tile });
      return void act({ kind: "throw", at: tile });
    }
    if (person) {
      const end = { kind: "takedown", targetId: person } as const;
      if (!touch && !refuse(end)) return void act(end);
      if (at.mode === "aim" && at.person === person)
        return void act({ kind: "shoot", targetId: person });
      return aimAt(person);
    }
    if (at.mode === "aim") return setMode("move");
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
      data-mode={live && !busy ? at.mode : undefined}
      data-over={live && !busy && look?.over ? (look.over.does ?? "nothing") : undefined}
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
        choose(spot(e), e.pointerType !== "mouse");
      }}
      onPointerCancel={(e) => {
        fingers.current.delete(e.pointerId);
        director.hurried = false;
        press.current = null;
      }}
      onPointerLeave={(e) => {
        if (!press.current && e.pointerType === "mouse" && at.mode !== "aim")
          point({ tile: null, person: null });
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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
        return point({ mode: at.mode === "throw" ? "throw" : "move", tile, person: null });
      }
      const near = latest.current.targets.find(
        ({ foe }) => !latest.current.refuse({ kind: "takedown", targetId: foe.id }),
      );
      const does: Record<string, () => void> = {
        "1": () => nextTarget(1),
        q: () => nextTarget(-1),
        e: () => nextTarget(1),
        "2": () => void act({ kind: "watch" }),
        "3": () => void act({ kind: "hunker" }),
        "4": () => void act({ kind: "reload" }),
        "5": () => (at.mode === "throw" ? setMode("move") : setMode("throw")),
        "6": () => void act({ kind: "boost" }),
        x: () => void act({ kind: "swap" }),
        f: () => near && void act({ kind: "takedown", targetId: near.foe.id }),
        escape: () => aimAt(null),
        backspace: () => void act({ kind: "end" }),
        enter: () => {
          if (at.mode === "aim" && at.person) void act({ kind: "shoot", targetId: at.person });
          else if (at.mode === "throw" && at.tile) void act({ kind: "throw", at: at.tile });
          else if (look?.going) void act({ kind: "move", to: look.going.tile });
        },
        " ": () => director.rest(300),
      };
      if (!does[key]) return;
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
