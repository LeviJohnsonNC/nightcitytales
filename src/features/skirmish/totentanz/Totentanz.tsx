import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Clapperboard,
  Crosshair,
  Eye,
  Footprints,
  MessageSquare,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { GlassDie } from "@/features/dice/GlassDie";
import { isDiceSoundEnabled, unlockDiceSound } from "@/features/dice/fx";
import { Aftermath } from "../CampaignFight";
import { SceneGraphics } from "@/components/SceneGraphics";
import { remembered, SkirmishFight } from "../SkirmishFight";
import {
  atTheRail,
  barFight,
  opening,
  takeDice,
  takes,
  type Offer,
  type Readout,
  type Take,
} from "./case";
import { armedKrail } from "./stage";
import type { CloseUp } from "./actors";
import { Projector, type Reel } from "./Projector";
import { lineAt, reaction } from "./score";
import { soundstage } from "./sound";
import { Title } from "./Title";
import "./totentanz.css";

const alternatives = Object.keys(takes) as Take[];
const moves = {
  stare: ["Face him down", Eye],
  talk: ["Talk him down", MessageSquare],
  strike: ["Draw first", Crosshair],
  run: ["Make a break", Footprints],
} as const;
type Run = (take: Take | null) => void;
type Receipt = { read: Readout; against: number };
const poster: Reel = {
  title: true,
  stopped: true,
  clip: "enter",
  alone: false,
  first: false,
  door: false,
};

function mark(take: Take) {
  return "0" + (alternatives.indexOf(take) + 1);
}
function Selection({ play }: { play: Run }) {
  return (
    <div className="tz-select">
      <p className="tz-code">
        <Clapperboard aria-hidden /> Watch the three outcomes
      </p>
      <div>
        {alternatives.map((take) => (
          <button key={take} onClick={() => play(take)}>
            <span>{mark(take)}</span>
            {takes[take].label}
            <Play aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

function TotentanzMark() {
  return (
    <div className="tz-venue">
      <svg viewBox="0 0 70 68" fill="currentColor" aria-hidden>
        <path
          fillRule="evenodd"
          d="M34 0 40 16 56 5 50 21 69 17 55 30 68 39 52 38 57 59 43 47 35 68 29 47 13 59 19 38 1 43 15 30 1 17 20 21 14 6 29 16ZM34 14 32 24 22 17 26 28 14 25 23 30 14 36 25 33 21 47 31 38 35 52 39 38 49 47 45 33 57 35 48 30 56 25 44 28 48 17 38 24Z"
        />
        <path d="M27 32 36 20 34 28 45 27 32 42 36 32Z" />
      </svg>
      <div>
        <strong>Totentanz</strong>
        <small>
          The Hot Zone <i /> 23:48
        </small>
      </div>
    </div>
  );
}

function Headlines({ receipt }: { receipt: Receipt }) {
  const {
    read: { now, roll, move },
    against,
  } = receipt;
  const winner = now.edge
    ? now.edge === "door"
      ? "They cut you off"
      : now.edge === "first"
        ? "You move first"
        : "They move first"
    : now.end
      ? now.end.how === "ran"
        ? "You slip away"
        : now.gone.length
          ? "Krail backs off"
          : "They both back off"
      : roll.result.success
        ? "Pin walks. Krail stays."
        : "His patience wears thin.";
  const a = roll.kind === "opposed" ? roll.result.actor.total : roll.result.total;
  const b = roll.kind === "opposed" ? roll.result.opponent.total : against;
  return (
    <div className="tz-result" data-ok={!!roll.result.success} role="status">
      <span className="tz-code">
        {moves[move][0]} <b>{a}</b> vs {roll.kind === "dv" ? "DV " : ""}
        {b}
      </span>
      <strong>{winner}</strong>
    </div>
  );
}

/** A reaction shot has its own timing. Keep the dice beside the subtitle
 * until the engine's totals are ready to read, without holding the film. */
function ReactionRoll({ receipt, silent }: { receipt: Receipt; silent: boolean }) {
  const { roll } = receipt.read;
  const dice = roll.kind === "opposed" ? [roll.result.actor, roll.result.opponent] : [roll.result];
  const [landed, setLanded] = useState(0);
  return (
    <div className="tz-roll">
      <div className="tz-dice" aria-hidden>
        {dice.map((result, i) => (
          <GlassDie
            key={i}
            sides={10}
            value={result.rolls[0]!}
            extra={result.rolls[1]}
            subtract={result.critical === "failure"}
            animate={landed < dice.length}
            silent={silent}
            delay={i * 70}
            onSettled={() => setLanded((n) => n + 1)}
          />
        ))}
      </div>
      {landed >= dice.length && <Headlines receipt={receipt} />}
    </div>
  );
}

function Menu({ play, close, reset }: { play: Run; close: () => void; reset: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const n = dlg.current!;
    n.showModal();
    return () => n.close();
  }, []);
  return (
    <dialog ref={dlg} onCancel={close} aria-label="Play the scene" className="tz-menu">
      <div className="tz-tools">
        <strong>Two Fingers of Chrome</strong>
        <button onClick={close} aria-label="Resume">
          <X />
        </button>
      </div>
      <p>
        Play with fresh dice, or watch how the same opening can end three ways. Each take uses
        repeatable rolls. You can take over when Krail stays or combat begins.
      </p>
      <button className="tz-primary" onClick={() => play(null)}>
        Play as Ember <ArrowRight />
      </button>
      <Selection play={play} />
      <button className="tz-back" onClick={reset}>
        Back to title
      </button>
    </dialog>
  );
}

export default function Totentanz({ closeUp }: { closeUp?: CloseUp }) {
  const [game] = useState(() => barFight(opening()));
  useEffect(() => {
    const previous = document.title;
    document.title = "Two Fingers of Chrome · Night City Tales";
    return () => {
      document.title = previous;
    };
  }, []);
  const [audio] = useState(soundstage);
  const [muted, setMuted] = useState(() => remembered("combat-muted") === "true");
  const [menu, setMenu] = useState(false);
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [status, setStatus] = useState<"loading" | "ready" | "still">("loading");
  const [take, setTake] = useState<Take | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [shot, setShot] = useState<Reel>(poster);
  const [last, setLast] = useState("");
  const [fight, setFight] = useState<typeof game | null>(null);
  const dice = useRef(takeDice());
  const quiet = reduced || status === "still";
  const reel = useMemo(() => (quiet ? { ...shot, stopped: true } : shot), [quiet, shot]);
  const now = receipt?.read.now ?? opening();
  const offers = useMemo(() => atTheRail(game), [game]);
  const actions = now.end || now.edge ? [] : offers(now);
  const automatic = take && takes[take].moves[now.tries.length];
  const next = automatic && actions.find((a) => a.move === automatic);
  const choosing = reel.stopped && !reel.title;
  const rolling = choosing && !!next;
  const sound = audio.sound;

  function start(run: Take | null) {
    dice.current = takeDice(run ? takes[run].seed : undefined);
    setReceipt(null);
    setTake(run);
    setMenu(false);
    setShot({ ...poster, title: false, stopped: false });
    if (!muted) {
      sound.unlock();
      unlockDiceSound();
    }
    audio.bed(0.52);
  }
  function reset() {
    if (fight) setStatus("loading");
    setFight(null);
    setLast("");
    setMenu(false);
    setReceipt(null);
    setTake(null);
    setShot(poster);
    audio.bed(0.21);
  }
  function roll(o: Offer, scripted = false) {
    // The selected stream ends when the take hands control back.
    if (!muted && !scripted) unlockDiceSound();
    if (quiet && isDiceSoundEnabled()) sound.play("glassLand", 0, 0.28);
    const read = o.roll(scripted ? dice.current : Math.random);
    setReceipt({ read, against: o.odds.against });
    setShot({
      clip: reaction(read),
      talk: read.move === "talk",
      alone: now.against.length === 1,
      stopped: false,
      first: read.now.edge === "first",
      door: read.now.edge === "door",
    });
    audio.bed(read.now.edge ? 0.24 : 0.36);
  }
  function combat() {
    audio.bed(0.18);
    const room = barFight(now, armedKrail());
    setFight(take ? room : { ...room, rng: Math.random });
  }
  function finish(frame?: HTMLCanvasElement) {
    if (now.edge) {
      // Retain only the final image while the actual combat room loads.
      // The pilot releases its GPU context before the new stage draws.
      if (frame) {
        try {
          setLast(frame.toDataURL("image/jpeg", 0.91));
        } catch {
          /* A blocked capture uses the club art. */
        }
      }
      combat();
      return;
    }
    setShot({ ...shot, stopped: true });
  }
  const advance = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    advance.current = () => {
      if (next) roll(next, true);
    };
  });
  useEffect(() => {
    if (!rolling || menu || fight) return;
    const timer = setTimeout(() => advance.current(), quiet ? 820 : 1640);
    return () => clearTimeout(timer);
  }, [rolling, menu, quiet, fight, shot]);
  useEffect(() => {
    const onVisibility = () => sound.mute(muted || document.hidden || menu);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [sound, muted, menu]);
  useEffect(
    () => () => {
      sound.dispose();
    },
    [sound],
  );
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(motion.matches);
    motion.addEventListener("change", change);
    return () => motion.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (fight || reel.title || menu) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenu(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [fight, reel.title, menu]);

  const toggle = (
    <button
      className={fight ? "sk-icon" : "tz-icon"}
      aria-label={muted ? "Turn sound on" : "Mute sound"}
      onClick={() => {
        if (muted && !menu && !document.hidden) {
          sound.mute(false);
          sound.unlock();
        }
        setMuted(!muted);
      }}
    >
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  if (fight)
    return (
      <main
        className="sk-screen tz-fight"
        onPointerDown={() => {
          if (!muted) sound.unlock();
        }}
      >
        <h1 className="sr-only">Totentanz fight</h1>
        <SkirmishFight
          open={() => ({ state: fight.state, rng: fight.rng, cast: fight.cast })}
          sound={sound}
          room={fight.live}
          loading={
            <span
              className="tz-cut"
              role="status"
              style={last ? { backgroundImage: "url(" + last + ")" } : undefined}
            >
              <span>
                <b>
                  Totentanz <i /> Initiative
                </b>
                {now.edge === "late"
                  ? "They move first"
                  : now.edge === "first"
                    ? "You move first"
                    : "At the door"}
              </span>
            </span>
          }
        >
          {(state) => <Aftermath state={state} fight={fight} where={fight.where} onOver={reset} />}
        </SkirmishFight>
        <div className="sk-corner">
          <SceneGraphics className="sk-icon" />
          {toggle}
          <button className="sk-leave" onClick={reset}>
            Back to takes
          </button>
        </div>
      </main>
    );

  const stillLine =
    quiet &&
    !reel.title &&
    lineAt({ ...reel, t: reel.clip === "win" ? 1.78 : reel.clip === "enter" ? 3 : 1.21, clock: 0 });
  return (
    <main
      className="tz"
      data-title={reel.title || undefined}
      data-clip={reel.clip}
      data-phase={reel.title ? "title" : choosing ? "decision" : "scene"}
      data-ready={status}
      onPointerDown={() => {
        if (!muted && !reel.title) sound.unlock();
      }}
    >
      {status !== "still" && (
        <Projector
          game={game}
          closeUp={closeUp}
          reel={reel}
          paused={menu}
          audio={audio}
          quiet={quiet}
          done={finish}
          ready={(ok) => setStatus(ok ? "ready" : "still")}
        />
      )}
      <header className="tz-top">
        <TotentanzMark />
        <div className="tz-tools">
          {!reel.stopped && (
            <button className="tz-skip" onClick={() => finish()}>
              Skip <SkipForward />
            </button>
          )}
          {toggle}
          {!reel.title && (
            <button aria-label="Open takes" onClick={() => setMenu(true)}>
              <Clapperboard />
            </button>
          )}
        </div>
      </header>
      {reel.title ? (
        <section className="tz-title">
          <span className="tz-code">
            <i /> Maelstrom <b>/</b> Standoff
          </span>
          <Title />
          <p>One Solo. Two gangers. One hand on the rail.</p>
          {status === "loading" ? (
            <div className="tz-loading" role="status">
              Setting the scene…
            </div>
          ) : (
            <>
              <button className="tz-primary" onClick={() => start(null)}>
                Play as Ember <ArrowRight aria-hidden />
              </button>
              <Selection play={start} />
            </>
          )}
          <small>
            Unsaved preview{closeUp ? " · Ember performance study" : ""}
            {status === "still"
              ? " · Still mode. 3D unavailable."
              : reduced
                ? " · Reduced motion"
                : ""}
          </small>
        </section>
      ) : (
        <>
          <h1 className="sr-only">Ember at Totentanz</h1>
          {!choosing && receipt && (
            <ReactionRoll key={now.tries.length} receipt={receipt} silent={menu || muted} />
          )}
          {choosing && (
            <section className="tz-hand" aria-label="Standoff">
              {stillLine && (
                <p className="tz-still">
                  <b>{stillLine[0]}</b> {stillLine[1]}
                </p>
              )}
              {receipt && <Headlines receipt={receipt} />}
              {now.end ? (
                <div className="tz-end">
                  <button className="tz-primary" onClick={() => start(null)}>
                    Play again <RotateCcw />
                  </button>
                  <button className="tz-back" onClick={reset}>
                    All takes
                  </button>
                </div>
              ) : now.edge ? (
                <div className="tz-end">
                  <button className="tz-primary" onClick={combat}>
                    Enter combat <Crosshair />
                  </button>
                  <button className="tz-back" onClick={reset}>
                    All takes
                  </button>
                </div>
              ) : (
                <div className="tz-options">
                  <div className="tz-info">
                    <strong>{now.against.map((a) => a.name).join(" + ")}</strong>
                    <span className="tz-code">
                      Patience{" "}
                      <span
                        className="tz-pips"
                        role="img"
                        aria-label={now.left + " of " + now.patience + " remaining"}
                      >
                        {Array.from({ length: now.patience }, (_, i) => (
                          <i key={i} data-lit={i < now.left} />
                        ))}
                      </span>
                    </span>
                  </div>
                  <div className="tz-moves">
                    {actions.map((o) => {
                      const [name, Icon] = moves[o.move];
                      return (
                        <button
                          key={o.move}
                          onClick={() => roll(o)}
                          disabled={rolling}
                          data-cued={next === o || undefined}
                        >
                          <Icon aria-hidden />
                          <span>
                            {name}
                            <small>{o.skill}</small>
                          </span>
                          <b>{o.odds.percent}%</b>
                          <ChevronRight aria-hidden />
                        </button>
                      );
                    })}
                  </div>
                  <p className="tz-foot">
                    {next
                      ? "Take " + mark(take!) + " · " + moves[next.move][0]
                      : now.left === 1
                        ? "One more miss gives them the first move."
                        : "Choose Ember’s next move."}
                  </p>
                </div>
              )}
            </section>
          )}
        </>
      )}
      {menu && <Menu close={() => setMenu(false)} play={start} reset={reset} />}
    </main>
  );
}
