/** The home on the page: the room fills it, and what goes over the room stays at its edges. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import {
  Eye,
  EyeOff,
  Moon,
  Paintbrush,
  Redo2,
  RotateCcw,
  RotateCw,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  goodOf,
  HOME_RANKS,
  moveIn,
  planOf,
  readHome,
  TEST_JOB_PAY,
  type Category,
} from "@/engine/homeRoom";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";
import { CAST, faceOf } from "@/features/skirmish/skirmishCast";
import { HomeCard } from "./HomeCard";
import { HomeCatalog, type Shelf } from "./HomeCatalog";
import { HomeSound } from "./sound/homeSound";
import { HomeStage, type Seen } from "./stage/stage";
import "./home.css";

const KEPT = "test-home";
const room = () => {
  try {
    return readHome(JSON.parse(remembered(KEPT) ?? "null")) ?? moveIn();
  } catch {
    return moveIn();
  }
};
const somebody = (): CharacterId =>
  CHARACTERS.find((c) => c === remembered("skirmish-who")) ?? "solo";

export function HomeScreen() {
  const [stage, setStage] = useState<HomeStage | null>(null);
  const [sound] = useState(() => new HomeSound());
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Its own canvas each time: a picture that has been thrown away cannot be drawn on again.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    holder.current!.append(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new HomeStage(canvas, room(), somebody(), still);
    next.noise = sound.play;
    let later = 0;
    next.kept = (home) => {
      window.clearTimeout(later);
      later = window.setTimeout(() => keep(KEPT, JSON.stringify(home)), 300);
    };
    if (import.meta.env.DEV) Object.assign(window, { homeStage: next });
    setStage(next);
    const size = new ResizeObserver(() => next.resize());
    size.observe(canvas);
    const off = new AbortController();
    const { signal } = off;
    canvas.addEventListener("pointerdown", (e) => next.down(e), { signal });
    canvas.addEventListener("pointermove", (e) => next.move(e), { signal });
    canvas.addEventListener("pointerup", (e) => next.up(e), { signal });
    canvas.addEventListener("pointercancel", (e) => next.cancel(e), { signal });
    canvas.addEventListener("pointerleave", () => next.away(), { signal });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        next.wheel(e);
      },
      { signal, passive: false },
    );
    const typing = (e: Event) =>
      e.target instanceof HTMLElement && !!e.target.closest("input, select, textarea");
    window.addEventListener("keydown", (e) => typing(e) || next.key(e, true), { signal });
    window.addEventListener("keyup", (e) => next.key(e, false), { signal });
    window.addEventListener("blur", () => next.blur(), { signal });
    window.addEventListener("pointerdown", () => sound.unlock(), { signal, capture: true });
    window.addEventListener("keydown", () => sound.unlock(), { signal, capture: true });
    return () => {
      off.abort();
      size.disconnect();
      next.close();
      canvas.remove();
      setStage(null);
    };
  }, [sound]);
  useEffect(() => () => sound.dispose(), [sound]);
  return (
    <main className="hm">
      <h1 className="sr-only">Your home</h1>
      <div className="hm-room" ref={holder} />
      {stage && <Over stage={stage} sound={sound} />}
    </main>
  );
}

/** What somebody does to a page with whatever they have. */
export const press = window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Click";
const useSeen = (stage: HomeStage) => useSyncExternalStore(stage.watch, stage.read);

function Over({ stage, sound }: { stage: HomeStage; sound: HomeSound }) {
  const seen = useSeen(stage);
  const [clear, setClear] = useState(false);
  const [shelf, setShelf] = useState<Shelf>("sleep");
  const [muted, setMuted] = useState(() => remembered("combat-muted") === "true");
  useEffect(() => sound.mute(muted), [sound, muted]);
  const playing = seen.home.items.some((it) => it.good === "radio" && it.on);
  useEffect(() => sound.tuned(playing), [sound, playing]);

  // What the shelf covers is not somewhere the room should be.
  const bottom = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const measure = useCallback(() => {
    // On a wide page the corner with the money in it is beside the room, not over it.
    const over = window.innerWidth > 760 ? 56 : (top.current?.offsetHeight ?? 0);
    stage.room(clear ? 0 : over, clear ? 0 : (bottom.current?.offsetHeight ?? 0));
  }, [stage, clear]);
  useEffect(() => {
    measure();
    const watch = new ResizeObserver(measure);
    if (bottom.current) watch.observe(bottom.current);
    if (top.current) watch.observe(top.current);
    return () => watch.disconnect();
  }, [measure]);

  if (seen.failed)
    return (
      <div className="hm-loading" role="alert">
        <p>{seen.failed}</p>
        <Link to="/">Leave</Link>
      </div>
    );
  const decorating = seen.mode === "decorate";
  const shop = (want: Category) => {
    setShelf(want);
    stage.mode("decorate");
  };
  return (
    <div
      className="hm-over"
      data-clear={clear || undefined}
      data-decorating={decorating || undefined}
    >
      {!seen.ready && (
        <p className="hm-loading" role="status">
          Nine floors up. The stairs are the elevator.
        </p>
      )}
      {seen.before && <p className="hm-before">The night you moved in</p>}
      <div className="hm-dark" data-on={seen.dark || undefined} />
      <div
        className="hm-bubble"
        data-on={(seen.bubble && !clear) || undefined}
        ref={(el) => void (stage.bubble = el)}
      >
        {seen.bubble && <p key={seen.bubble}>{seen.bubble}</p>}
      </div>
      <p
        className="hm-hint"
        data-bad={seen.hint?.bad || undefined}
        data-on={seen.hint ? "" : undefined}
        ref={(el) => void (stage.label = el)}
      >
        {seen.hint?.words}
      </p>
      {seen.picked !== null && !clear && <HomeCard key={seen.picked} stage={stage} seen={seen} />}
      <p className="sr-only" role="status">
        {seen.said?.words ?? seen.bubble}
      </p>
      {seen.said && !clear && (
        <p className="hm-said" data-bad={seen.said.bad || undefined} key={seen.said.at} aria-hidden>
          {seen.said.words}
        </p>
      )}

      <div className="hm-top" ref={top}>
        <Purse stage={stage} seen={seen} onShop={shop} />
        <div className="hm-tools">
          <Who stage={stage} who={seen.who} />
          <button
            type="button"
            className="hm-icon"
            onClick={() => stage.hour(seen.hour === "night" ? "day" : "night")}
            aria-label={seen.hour === "night" ? "Make it day" : "Make it night"}
            title={seen.hour === "night" ? "Make it day" : "Make it night"}
          >
            {seen.hour === "night" ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
          <button
            type="button"
            className="hm-icon"
            aria-pressed={muted}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            title={muted ? "Turn sound on" : "Turn sound off"}
            onClick={() => {
              setMuted(!muted);
              keep("combat-muted", String(!muted));
            }}
          >
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </button>
          <button
            type="button"
            className="hm-icon"
            onClick={() => {
              stage.mode("live");
              setClear(true);
            }}
            aria-label="Hide everything but the room"
            title="Hide everything but the room"
          >
            <EyeOff aria-hidden />
          </button>
          <Link to="/" className="hm-icon hm-leave">
            Leave
          </Link>
        </div>
      </div>
      {clear && (
        <button type="button" className="hm-icon hm-back" onClick={() => setClear(false)}>
          <Eye aria-hidden />
          <span className="sr-only">Bring everything back</span>
        </button>
      )}

      <div className="hm-bottom" ref={bottom}>
        <div className="hm-bar">
          <div className="hm-group">
            <button
              type="button"
              className="hm-icon"
              onClick={() => stage.look(-1)}
              aria-label="Walk round to the left (Q)"
              title="Walk round to the left (Q)"
            >
              <RotateCcw aria-hidden />
            </button>
            <button
              type="button"
              className="hm-icon"
              onClick={() => stage.look(1)}
              aria-label="Walk round to the right (E)"
              title="Walk round to the right (E)"
            >
              <RotateCw aria-hidden />
            </button>
            <button
              type="button"
              className="hm-icon hm-wide"
              onClick={() => stage.zoom(1.3)}
              aria-label="Closer"
              title="Closer"
            >
              <ZoomIn aria-hidden />
            </button>
            <button
              type="button"
              className="hm-icon hm-wide"
              onClick={() => stage.zoom(1 / 1.3)}
              aria-label="Further away"
              title="Further away"
            >
              <ZoomOut aria-hidden />
            </button>
          </div>
          {decorating ? (
            <InHand stage={stage} seen={seen} />
          ) : (
            <p className="hm-help">
              {seen.doing
                ? `${press} the floor to stop.`
                : `${press} the floor to walk, or a thing to use it.`}
            </p>
          )}
          <div className="hm-group">
            {decorating && (
              <>
                <button
                  type="button"
                  className="hm-icon hm-undo"
                  onClick={() => stage.undo()}
                  disabled={!seen.canUndo}
                  aria-label="Undo (Ctrl Z)"
                  title="Undo (Ctrl Z)"
                >
                  <Undo2 aria-hidden />
                </button>
                <button
                  type="button"
                  className="hm-icon"
                  onClick={() => stage.redo()}
                  disabled={!seen.canRedo}
                  aria-label="Redo (Ctrl Y)"
                  title="Redo (Ctrl Y)"
                >
                  <Redo2 aria-hidden />
                </button>
                <button
                  type="button"
                  className="hm-text hm-wide"
                  title="Hold to see the night you moved in"
                  onPointerDown={() => stage.before(true)}
                  onPointerUp={() => stage.before(false)}
                  onPointerLeave={() => stage.before(false)}
                  onKeyDown={(e) => (e.key === " " || e.key === "Enter") && stage.before(true)}
                  onKeyUp={() => stage.before(false)}
                  onBlur={() => stage.before(false)}
                >
                  Before
                </button>
              </>
            )}
            <button
              type="button"
              className="hm-main"
              onClick={() => stage.mode(decorating ? "live" : "decorate")}
              title={decorating ? "Back to living in it (B)" : "Decorate (B)"}
            >
              {decorating ? (
                "Done"
              ) : (
                <>
                  <Paintbrush aria-hidden /> Decorate
                </>
              )}
            </button>
          </div>
        </div>
        {decorating && <HomeCatalog stage={stage} seen={seen} shelf={shelf} onShelf={setShelf} />}
      </div>
    </div>
  );
}

/** What a click will do now, and the ways out of it. */
function InHand({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const { tool } = seen;
  if (tool.kind === "hand")
    return <p className="hm-help">{press} or drag what is already here to change it.</p>;
  if (tool.kind === "paint")
    return (
      <div className="hm-inhand">
        <div className="hm-switch" role="group" aria-label="How much at a time">
          <button type="button" aria-pressed={tool.whole} onClick={() => stage.whole(true)}>
            {tool.what === "wall" ? "Whole wall" : "Whole floor"}
          </button>
          <button type="button" aria-pressed={!tool.whole} onClick={() => stage.whole(false)}>
            {tool.what === "wall" ? "One strip" : "One square"}
          </button>
        </div>
        <button type="button" className="hm-text" onClick={() => stage.drop()}>
          Put it down
        </button>
      </div>
    );
  const good =
    tool.kind === "place" ? tool.good : seen.home.items.find((it) => it.id === tool.id)?.good;
  const g = good ? goodOf(good) : undefined;
  return (
    <div className="hm-inhand">
      {g && g.on !== "wall" && (
        <button type="button" className="hm-text" onClick={() => stage.turnIt(1)}>
          <RotateCw aria-hidden /> Turn <kbd>R</kbd>
        </button>
      )}
      <button type="button" className="hm-text" onClick={() => stage.drop()}>
        {tool.kind === "place" ? "Put it back" : "Leave it"} <kbd>Esc</kbd>
      </button>
    </div>
  );
}

function Purse({
  stage,
  seen,
  onShop,
}: {
  stage: HomeStage;
  seen: Seen;
  onShop: (cat: Category) => void;
}) {
  const { standing, home } = seen;
  const from = HOME_RANKS[standing.rank]![0];
  const to = standing.next?.at ?? 100;
  const along = Math.max(0.02, Math.min(1, (standing.score - from) / Math.max(1, to - from)));
  return (
    <section className="hm-purse" aria-label="Your home and your money">
      <div className="hm-money">
        <Money eb={home.eurobucks} />
        <button type="button" className="hm-text" onClick={() => stage.paid()}>
          + a job's pay
          <span className="sr-only"> ({TEST_JOB_PAY}eb of play money)</span>
        </button>
      </div>
      <div className="hm-rank">
        <p>
          <strong key={standing.rank}>{standing.name}</strong>
          <span>{planOf(home.plan).name}</span>
        </p>
        <div
          className="hm-meter"
          role="meter"
          aria-label="How far it has come"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={standing.score}
        >
          <i style={{ transform: `scaleX(${along})` }} />
        </div>
        {home.mess.length > 0 ? (
          <p className="hm-wants">There's trash on the floor. {press} it to pick it up.</p>
        ) : standing.missing.length > 0 ? (
          <p className="hm-wants">
            Wants{" "}
            {standing.missing.slice(0, 2).map((m, i) => (
              <span key={m.want}>
                {i > 0 && " and "}
                <button type="button" onClick={() => onShop(m.cat)}>
                  {m.words}
                </button>
              </span>
            ))}
            .
          </p>
        ) : (
          <p className="hm-wants">
            {standing.next ? "It has everything. Now make it yours." : "Nothing left to want."}
          </p>
        )}
      </div>
    </section>
  );
}

/** Counts there rather than jumping, and says what it went by. */
function Money({ eb }: { eb: number }) {
  const [shown, setShown] = useState(eb);
  const [by, setBy] = useState<{ eb: number; key: number } | null>(null);
  const was = useRef(eb);
  useEffect(() => {
    const from = was.current;
    if (from === eb) return;
    was.current = eb;
    setBy((b) => ({ eb: eb - from, key: (b?.key ?? 0) + 1 }));
    const began = performance.now();
    let frame = 0;
    const go = (now: number) => {
      const t = Math.min(1, (now - began) / 420);
      setShown(Math.round(from + (eb - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    return () => {
      cancelAnimationFrame(frame);
      setShown(eb);
    };
  }, [eb]);
  return (
    <p className="hm-eb">
      <strong>{shown.toLocaleString("en-US")}</strong>
      <span>eb</span>
      {by && (
        <i key={by.key} data-down={by.eb < 0 || undefined} aria-hidden>
          {by.eb > 0 ? "+" : "−"}
          {Math.abs(by.eb).toLocaleString("en-US")}
        </i>
      )}
    </p>
  );
}

function Who({ stage, who }: { stage: HomeStage; who: CharacterId }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", away);
    };
  }, [open]);
  return (
    <div className="hm-who" ref={box}>
      <button
        type="button"
        className="hm-icon"
        aria-expanded={open}
        aria-label={`Who lives here: ${CAST[who].name}`}
        title="Who lives here"
        onClick={() => setOpen(!open)}
      >
        <img src={faceOf(who)} alt="" width={40} height={46} />
      </button>
      {open && (
        <fieldset className="hm-cast">
          <legend>Who lives here</legend>
          {CHARACTERS.map((id) => (
            <label key={id} title={CAST[id].name}>
              <input
                type="radio"
                name="who"
                className="sr-only"
                checked={id === who}
                onChange={() => {
                  keep("skirmish-who", id);
                  void stage.be(id);
                }}
              />
              <img src={faceOf(id)} alt={CAST[id].name} width={56} height={64} />
            </label>
          ))}
          <button
            type="button"
            className="hm-text hm-over-again"
            onClick={() => {
              setOpen(false);
              stage.startOver();
            }}
          >
            Start over with a bare room
          </button>
        </fieldset>
      )}
    </div>
  );
}
