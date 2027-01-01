/** The home on the page: the room fills it, and what goes over the room stays at its edges. */
import { SceneGraphics } from "@/components/SceneGraphics";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Camera,
  Images,
  Check,
  Eye,
  Focus,
  EyeOff,
  Paintbrush,
  Redo2,
  RotateCcw,
  RotateCw,
  Swords,
  Tv,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BEDTIME_SHOUT, goodOf, HOME_RANKS, planOf, type Humanity } from "@/engine/homeRoom";
import { tune, type Edition } from "@/features/broadcast/feed";
import { Broadcast } from "@/features/broadcast/Viewer";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";
import { press } from "./homeWords";
import { HomeCard } from "./HomeCard";
import { HomeCatalog, type Shelf } from "./HomeCatalog";
import { HomeReady, HumanityLine, type HomeDoes } from "./HomeReady";
import { PetCard, PetRow } from "./PetCard";
import { PhotoAlbum } from "./PhotoAlbum";
import { Together } from "./Together";
import { GuestBook, GuestCard, GuestRow } from "./GuestCard";
import { HomeSound } from "./sound/homeSound";
import { television } from "./stage/television";
import type { HomeStage, Seen } from "./stage/stage";
import { RoomBackdrop } from "../likeness/RoomBackdrop";
import "./home.css";

const offAir = tune([]);

export type HomeParts = {
  broadcast?: Edition;
  /** The map temporarily owns the speakers. Preserve radio and mute settings. */
  planning?: boolean;
  /** Draw it on this. */
  make: (canvas: HTMLCanvasElement, still: boolean) => HomeStage;
  /** Everything that has to hear about it; hands back how to stop, called while it is still up. */
  wire?: (stage: HomeStage) => () => void;
  /** Beside the money. */
  beside: (stage: HomeStage) => ReactNode;
  /** Buttons at the top, before the ones every home has. */
  tools: (stage: HomeStage, seen: Seen) => ReactNode;
  /** Campaign views share a switch. The standalone room has a Leave link. */
  viewSwitch?: ReactNode;
  leave?: ReactNode;
  /** What living there does for them: nights, and something done before a job. */
  does?: (stage: HomeStage, seen: Seen) => HomeDoes;
  /** Something better to say than how to walk about. */
  help?: (seen: Seen) => string | null;
  /** Under everything. */
  foot?: ReactNode;
};

export function HomeView({ make, wire, ...parts }: HomeParts) {
  const [stage, setStage] = useState<HomeStage | null>(null);
  const [sound] = useState(() => new HomeSound());
  const holder = useRef<HTMLDivElement>(null);
  // Only what it was opened with: nothing that changes later opens it again.
  const [opened] = useState({ make, wire });
  useEffect(() => {
    // Its own canvas each time: a picture that has been thrown away cannot be drawn on again.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    holder.current!.append(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = opened.make(canvas, still);
    next.noise = sound.play;
    const unwire = opened.wire?.(next);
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
    // A sheet over the room has the keys for as long as it is open.
    const elsewhere = () => !!document.querySelector("[role=dialog]");
    const typing = (e: Event) =>
      e.target instanceof HTMLElement && !!e.target.closest("input, select, textarea");
    window.addEventListener("keydown", (e) => typing(e) || elsewhere() || next.key(e, true), {
      signal,
    });
    window.addEventListener("keyup", (e) => next.key(e, false), { signal });
    window.addEventListener("blur", () => next.blur(), { signal });
    window.addEventListener("pointerdown", () => sound.unlock(), { signal, capture: true });
    window.addEventListener("keydown", () => sound.unlock(), { signal, capture: true });
    return () => {
      off.abort();
      unwire?.();
      size.disconnect();
      next.close();
      canvas.remove();
      setStage(null);
    };
  }, [sound, opened]);
  useEffect(() => () => sound.dispose(), [sound]);
  return (
    <main className="hm">
      <h1 className="sr-only">Your home</h1>
      <div className="hm-room" ref={holder} />
      {stage && <Over stage={stage} sound={sound} {...parts} />}
    </main>
  );
}

const useSeen = (stage: HomeStage) => useSyncExternalStore(stage.watch, stage.read);

function Over({
  stage,
  sound,
  beside,
  tools,
  broadcast = offAir,
  viewSwitch,
  leave,
  planning,
  help,
  foot,
  does,
}: { stage: HomeStage; sound: HomeSound } & Omit<HomeParts, "make" | "wire">) {
  const seen = useSeen(stage);
  const { clear } = seen;
  const [saving, setSaving] = useState(false);
  const bringBack = useRef<HTMLButtonElement>(null);
  const hide = useRef<HTMLButtonElement>(null);
  const wasClear = useRef(false);
  useEffect(() => {
    if (clear) bringBack.current?.focus({ preventScroll: true });
    else if (wasClear.current) hide.current?.focus({ preventScroll: true });
    wasClear.current = clear;
  }, [clear]);
  const saveView = () => {
    setSaving(true);
    stage.photo((picture) => {
      setSaving(false);
      if (!picture) {
        stage.set({ clear: false });
        stage.tell("Couldn't get a picture of the room.", true);
        return;
      }
      const a = document.createElement("a");
      const url = URL.createObjectURL(picture);
      a.href = url;
      a.download = "night-city-home.png";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  };
  const [getting, setGetting] = useState(false);
  const got = useCallback(() => setGetting(false), []);
  const [asking, setAsking] = useState<false | "book" | "together" | "party" | "album">(false);
  const asked = useCallback(() => setAsking(false), []);
  const [shelf, setShelf] = useState<Shelf>("sleep");
  const [muted, setMuted] = useState(() => remembered("combat-muted") === "true");
  useEffect(() => sound.mute(muted || !!planning), [sound, muted, planning]);
  const playing = seen.home.items.some(
    (it) =>
      it.good === "radio" && (it.on || (seen.playing?.power ?? stage?.guests.power) === it.id),
  );
  useEffect(() => sound.tuned(playing), [sound, playing]);

  // What the shelf covers is not somewhere the room should be.
  const bottom = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const measure = useCallback(() => {
    if (clear) return stage.room(0, 0);
    const purse = top.current?.querySelector(".hm-purse")?.getBoundingClientRect();
    const tools = top.current?.querySelector(".hm-tools")?.getBoundingClientRect();
    const views = top.current?.querySelector(".hm-views")?.getBoundingClientRect();
    // A phone turned on its side has the purse down one edge. Measure
    // the actual controls, including any wrapped row or safe-area inset.
    const beside = purse && tools && purse.right <= tools.left;
    const over = beside
      ? Math.ceil(Math.max(tools.bottom, views?.bottom ?? 0) + 4)
      : (top.current?.offsetHeight ?? 0);
    const left =
      beside && (window.innerHeight <= 500 || (seen.following && window.innerWidth < 940))
        ? Math.ceil(purse.right + 4)
        : 0;
    // In landscape a short notice has to fit beside the money panel
    // and below the actual buttons, including a wrapped row.
    if (bottom.current) {
      const edge = beside && window.innerWidth < 2 * purse.right + 480 ? purse.right : 0;
      bottom.current.style.setProperty("--hm-edge", edge + "px");
      // Allow for the Life composer, safe area and wrapped rows. The
      // picture can scroll, but the close button must stay in reach.
      const free =
        bottom.current.getBoundingClientRect().top - (beside ? over : (views?.bottom ?? 0)) - 12;
      bottom.current.style.setProperty("--hm-free", Math.max(142, free) + "px");
      bottom.current.style.setProperty("--hm-tools-bottom", beside ? over + "px" : "0px");
    }
    stage.room(over, bottom.current?.offsetHeight ?? 0, left);
  }, [stage, clear, seen.following]);
  useEffect(() => {
    measure();
    const watch = new ResizeObserver(measure);
    if (bottom.current) watch.observe(bottom.current);
    if (top.current) {
      watch.observe(top.current);
      top.current
        .querySelectorAll(".hm-tools, .hm-purse, .hm-views")
        .forEach((el) => watch.observe(el));
    }
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const shop = useCallback(
    (want: Shelf) => {
      setShelf(want);
      setGetting(false);
      setAsking(false);
      stage.mode("decorate");
    },
    [stage],
  );
  useEffect(() => void (stage.boxes = () => shop("boxes")), [stage, shop]);

  if (seen.failed)
    return (
      <div className="hm-loading" role="alert">
        <p>{seen.failed}</p>
        {viewSwitch ?? leave}
      </div>
    );
  const decorating = seen.mode === "decorate";
  const good = does?.(stage, seen);
  const follow = (
    <button
      type="button"
      className="hm-icon hm-follow"
      onClick={() => stage.follow()}
      aria-label="Follow my character (F)"
      disabled={!seen.ready}
      aria-pressed={seen.following}
      aria-keyshortcuts="F"
      title={seen.following ? "Return to my view (F)" : "Follow my character (F)"}
    >
      <Focus aria-hidden />
    </button>
  );
  return (
    <div
      className="hm-over"
      data-clear={clear || undefined}
      data-decorating={decorating || undefined}
    >
      {seen.before && <p className="hm-before">The night you moved in</p>}
      <div className="hm-dark" data-on={seen.dark || undefined} />
      <div
        className="hm-bubble"
        data-on={(seen.bubble && !clear) || undefined}
        data-shout={seen.bubble === BEDTIME_SHOUT || undefined}
        ref={(el) => void (stage.bubble = el)}
      >
        {seen.bubble && <p key={seen.bubble}>{seen.bubble}</p>}
      </div>
      {seen.guests.map((g) => (
        <div
          key={g.key}
          className="hm-bubble"
          data-guest
          data-on={(g.said && !clear && seen.guest !== g.key) || undefined}
          ref={(el) => {
            if (el) stage.guests.bubbles.set(g.key, el);
            else stage.guests.bubbles.delete(g.key);
          }}
        >
          {g.said && (
            <p key={g.said}>
              <span className="sr-only">{g.short}: </span>
              {g.said}
            </p>
          )}
        </div>
      ))}
      <p
        className="hm-hint"
        data-bad={seen.hint?.bad || undefined}
        data-on={seen.hint ? "" : undefined}
        ref={(el) => void (stage.label = el)}
      >
        {seen.hint?.words}
      </p>
      {seen.picked !== null && !clear && (
        <HomeCard key={seen.picked} stage={stage} seen={seen} does={good} />
      )}
      {seen.pet && !decorating && !clear && <PetCard key={seen.pet} stage={stage} seen={seen} />}
      {seen.guest && !decorating && !clear && (
        <GuestCard key={seen.guest} stage={stage} seen={seen} />
      )}
      <p className="sr-only" role="status">
        {seen.bubble ?? seen.said?.words ?? seen.playing?.title}
      </p>

      <div className="hm-top" ref={top}>
        {viewSwitch && <div className="hm-views">{viewSwitch}</div>}
        <Purse
          seen={seen}
          onShop={shop}
          humanity={good?.humanity ?? null}
          stage={stage}
          onAsk={(panel) => {
            stage.mode("live");
            setGetting(false);
            stage.set({ guest: null, pet: null, picked: null });
            setAsking(panel);
          }}
        >
          {beside(stage)}
        </Purse>
        <div className="hm-tools">
          {!!seen.home.album?.length && (
            <button
              type="button"
              className="hm-icon"
              title="Photo album"
              aria-label="Photo album"
              aria-expanded={asking === "album"}
              onClick={() => {
                stage.mode("live");
                setGetting(false);
                stage.set({ guest: null, pet: null, picked: null });
                setAsking(asking === "album" ? false : "album");
              }}
            >
              <Images aria-hidden />
            </button>
          )}
          <RoomBackdrop.Provider value={stage}>{tools(stage, seen)}</RoomBackdrop.Provider>
          {seen.home.items.some(
            (it) =>
              (it.on || (seen.playing?.power ?? stage?.guests.power) === it.id) &&
              television(it.good),
          ) && (
            <Broadcast edition={broadcast} stage={stage}>
              {seen.ready &&
              !planning &&
              !decorating &&
              !seen.before &&
              !seen.dark &&
              seen.doing !== "sleep" ? (
                <button
                  type="button"
                  className="hm-icon nc-watch"
                  aria-label="Watch TV"
                  title="Watch TV"
                >
                  <Tv aria-hidden />
                  <span>TV</span>
                </button>
              ) : null}
            </Broadcast>
          )}
          <SceneGraphics className="hm-icon" />
          <button
            type="button"
            className="hm-icon"
            aria-pressed={muted}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            title={muted ? "Turn sound on" : "Turn sound off"}
            onClick={() => {
              if (muted && !planning) {
                sound.mute(false);
                sound.unlock();
              }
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
              setGetting(false);
              setAsking(false);
              stage.set({ clear: true });
            }}
            ref={hide}
            aria-label="Hide everything but the room"
            title="Hide everything but the room"
          >
            <EyeOff aria-hidden />
          </button>
          {leave}
        </div>
        {!seen.ready && (
          <p className="hm-loading" role="status">
            {planOf(seen.home.plan).line}
          </p>
        )}
      </div>
      {clear && (
        <div className="hm-back">
          {follow}
          <button
            type="button"
            className="hm-icon"
            aria-label="Save a picture of the room"
            title="Save a picture of the room"
            onClick={saveView}
            disabled={saving || !seen.ready}
          >
            <Camera aria-hidden />
          </button>
          <button
            type="button"
            className="hm-icon"
            ref={bringBack}
            onClick={() => stage.set({ clear: false })}
            title="Bring everything back (Esc)"
          >
            <Eye aria-hidden />
            <span className="sr-only">Bring everything back</span>
          </button>
        </div>
      )}

      <div className="hm-bottom" ref={bottom}>
        {good && getting && !decorating && (
          <HomeReady stage={stage} seen={seen} does={good} onShop={shop} onClose={got} />
        )}
        {asking === "album" && !decorating && (
          <PhotoAlbum stage={stage} seen={seen} onClose={asked} />
        )}
        {asking === "book" && !decorating && (
          <GuestBook stage={stage} onClose={asked} celebrate={() => setAsking("party")} />
        )}
        {(asking === "together" || asking === "party") && !decorating && (
          <Together stage={stage} seen={seen} celebrate={asking === "party"} onClose={asked} />
        )}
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
            {!decorating && follow}
          </div>
          {seen.said && !clear && (
            <p
              className="hm-said"
              data-bad={seen.said.bad || undefined}
              data-inline={!decorating || undefined}
              key={seen.said.at}
              aria-hidden
            >
              {seen.said.words}
            </p>
          )}
          {decorating ? (
            <InHand stage={stage} seen={seen} />
          ) : (
            <p className="hm-help">
              {seen.playing
                ? `${seen.playing.title} · ${press()} the floor to stop.`
                : (help?.(seen) ??
                  (seen.doing
                    ? `${press()} the floor to stop.`
                    : `${press()} the floor to walk, or a thing to use it.`))}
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
            {good && !decorating && (
              <button
                type="button"
                className="hm-text"
                aria-expanded={getting}
                data-done={(good.ready && !good.had) || undefined}
                title="One thing before a job"
                onClick={() => {
                  stage.pick(null);
                  setAsking(false);
                  setGetting(!getting);
                }}
              >
                {good.ready ? <Check aria-hidden /> : <Swords aria-hidden />}
                {good.ready ? "Ready" : "Get ready"}
              </button>
            )}
            <button
              type="button"
              className="hm-main"
              disabled={seen.locked}
              onClick={() => {
                setGetting(false);
                setAsking(false);
                stage.mode(decorating ? "live" : "decorate");
              }}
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
        {foot && <div className="hm-foot">{foot}</div>}
      </div>
    </div>
  );
}

/** What a click will do now, and the ways out of it. */
function InHand({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const { tool } = seen;
  if (tool.kind === "hand")
    return <p className="hm-help">{press()} or drag what is already here to change it.</p>;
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
  seen,
  onShop,
  humanity,
  stage,
  onAsk,
  children,
}: {
  onAsk: (panel: "book" | "together") => void;
  stage: HomeStage;
  seen: Seen;
  humanity: Humanity | null;
  onShop: (shelf: Shelf) => void;
  children: ReactNode;
}) {
  const { standing, home } = seen;
  const from = HOME_RANKS[standing.rank]![0];
  const to = standing.next?.at ?? 100;
  const along = Math.max(0.02, Math.min(1, (standing.score - from) / Math.max(1, to - from)));
  return (
    <section className="hm-purse" aria-label="Your home and your money">
      <div className="hm-money">
        <Money eb={home.eurobucks} />
        {children}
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
        {home.boxes.length > 0 ? (
          <p className="hm-wants">
            <button type="button" onClick={() => onShop("boxes")}>
              {home.boxes.length === 1 ? "One box" : `${home.boxes.length} boxes`} still to unpack
            </button>
            .
          </p>
        ) : home.mess.length > 0 ? (
          <p className="hm-wants">There's trash on the floor. {press()} it to pick it up.</p>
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
        {humanity && <HumanityLine of={humanity} />}
        <PetRow stage={stage} seen={seen} />
        <GuestRow stage={stage} seen={seen} onAsk={onAsk} />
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
