import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Cable,
  Check,
  CircleHelp,
  Cpu,
  DoorClosed,
  DoorOpen,
  Eye,
  Footprints,
  HeartPulse,
  History,
  MapPin,
  Package,
  Radio,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  VolumeX,
} from "lucide-react";
import {
  actionsFor,
  cutoff,
  jobAt,
  newRun,
  online,
  options,
  rules,
  type Action,
  type Run,
} from "@/engine/netrun/afterHours";
import { perform } from "@/engine/netrun/turn";
import { PanelWindow, CableWarning, Guide, RollLog, Setup, type Panel } from "./Deck";
import { Network } from "./Network";
import { Wordmark } from "./Wordmark";
import { useSound } from "./sound";
import { objective } from "./commands";
import { prepareThrow, reduceDiceMotion } from "@/features/dice/glass";
import { prepareDiceSound } from "@/features/dice/fx";
import { Showdown } from "./Showdown";
import "./netrun.css";
import "./signal.css";

const titles = {
  help: "Field guide",
  log: "Run log",
  deck: "Run settings",
  pull: "Cut the connection?",
};

function Street({
  run,
  act,
  settings,
  replay,
}: {
  run: Run;
  act: (a: Action) => void;
  settings: () => void;
  replay: () => void;
}) {
  const job = jobAt(run);
  const scan = run.floor === "reader";
  const end = run.exit;
  const inside = job.inside;
  const canSlip = options(run).includes("slip");
  const safe = end === "safe";
  const shot = job.door ? "service" : "reception";
  const art =
    !scan && !end ? "/images/netrun/entry.webp" : "/images/life-jobs-v1/h4-" + shot + ".webp";
  const limit = cutoff(run);
  return (
    <div className="nr-street">
      <img className="nr-wall" src={art} alt="" />
      {scan && (
        <div className="nr-reticle">
          <ScanLine />
          <span>AP / {rules.distance} m</span>
        </div>
      )}
      <div className="nr-brief">
        <div className="nr-kicker nr-mono">
          <MapPin />
          Mrs. Suzuki’s Bodega
        </div>
        {!scan && !end && (
          <>
            <Wordmark />
            <p>
              The crate’s in the stockroom. Hack the lock from the counter. Get out clean, or dive
              deeper for a way past the guards.
            </p>
          </>
        )}
        {scan && (
          <>
            <h1>
              Stockroom
              <br />
              <span>reader</span>
            </h1>
            <p>
              The reader hums under the counter. You’re {rules.distance} m away, inside the{" "}
              {rules.range} m link range. Your body stays here.
            </p>
            <p>
              {limit ? "Power cuts after " + limit + " turns." : "The power is steady."} You get{" "}
              {actionsFor(run.setup.rank)} NET actions per turn. Jacking in costs one. Save one to
              jack out.
            </p>
          </>
        )}
        {end && (
          <>
            <div className={"nr-outcome nr-mono " + (safe ? "nr-good" : "nr-danger")}>
              <Radio />
              {end === "overload"
                ? "Failsafe tripped"
                : end === "caught"
                  ? "Power cut"
                  : end === "pulled"
                    ? "Cable pulled"
                    : job.alarm
                      ? "Safe disconnect"
                      : "Clean disconnect"}
            </div>
            <h1>
              {inside
                ? "Inside."
                : !safe
                  ? "Link lost"
                  : job.lead
                    ? "Way in found"
                    : job.door
                      ? "Door open"
                      : "Back outside"}
            </h1>
            <div className="nr-receipt">
              <span>
                {job.door ? <DoorOpen /> : <DoorClosed />}Door {job.door ? "open" : "locked"}
              </span>
              <span>
                <Eye />
                {inside ? "Guards bypassed" : job.alarm ? "Guards alerted" : "Guards on duty"}
              </span>
              <span>
                <HeartPulse />
                {run.hp} HP
              </span>
              <span>
                <Package />
                Crate still on site
              </span>
            </div>
            <p>
              {inside
                ? "You’re through the door and past the guards. You still have to find the right crate. That’s where this run ends."
                : !safe
                  ? run.history[run.history.length - 1]!.message + " " + job.mood
                  : canSlip
                    ? job.lead
                    : job.door
                      ? "The bolt slides back. You can see the stacks, but the guards still stand between you and it."
                      : "The door is still locked. You leave the shop as you found it."}
            </p>
          </>
        )}
        <div className="nr-start">
          {!end ? (
            <button className="nr-cta" onClick={() => act(scan ? "jack" : "scan")}>
              {scan ? <Cable /> : <ScanLine />}
              {scan ? "Jack in" : "Scan for access"}
              <ArrowRight />
            </button>
          ) : (
            <>
              {canSlip && (
                <button className="nr-cta" onClick={() => act("slip")}>
                  <Footprints />
                  Slip past guards
                  <ArrowRight />
                </button>
              )}
              <button className={canSlip ? "nr-sub" : "nr-cta"} onClick={replay}>
                <RotateCcw />
                Replay seed {run.setup.seed}
              </button>
            </>
          )}
        </div>
        <button className="nr-tune nr-mono" onClick={settings}>
          <SlidersHorizontal />
          Rank {run.setup.rank} <i /> {limit ? limit + " turns" : "No cutoff"} <i />{" "}
          {end ? "New run" : "Setup"}
        </button>
      </div>
    </div>
  );
}

type Live = {
  initial: Run;
  save: (before: Run, next: Run, request: string) => Promise<boolean>;
  cancel: () => void;
};
export function AfterHours({ live }: { live?: Live } = {}) {
  const [run, setRun] = useState(() => live?.initial ?? newRun());
  const stadium = run.live?.kind === "stadium";
  const writer = useRef(live?.save);
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ retry?: () => void } | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [saved, setSaved] = useState<Run | null>(null);
  const sound = useSound(!live);
  const [pending, setPending] = useState<Run | null>(null);
  const limit = cutoff(run);
  const warning =
    online(run) && limit && sound.enabled
      ? run.turn === limit
        ? "heart"
        : run.turn > 1
          ? "tick"
          : null
      : null;
  useEffect(() => {
    if (!warning || pending || panel) return;
    const t = setTimeout(() => sound.play(warning), 800);
    return () => clearTimeout(t);
  }, [warning, pending, panel, sound]);
  function deliver(next: Run) {
    setPending(null);
    const record = next.history.at(-1)!;
    if (record.hit && !next.rez) sound.play("shatter");
    else sound.cue(record);
    update(next);
  }
  const main = useRef<HTMLElement>(null);
  const last = run.history[run.history.length - 1];
  const active = online(run);
  useEffect(() => {
    if (!active || reduceDiceMotion()) return;
    prepareThrow(10);
    if (sound.enabled) prepareDiceSound(false);
  }, [active, sound.enabled]);
  function update(next: Run) {
    setPanel(null);
    setRun(next);
    if (document.activeElement?.matches(":focus-visible")) {
      requestAnimationFrame(() => {
        const target = main.current?.querySelector<HTMLElement>(".nr-space") ?? main.current;
        target?.focus({ preventScroll: true });
      });
    }
  }
  function act(action: Action) {
    if (action === "pull" && panel !== "pull") {
      setPanel("pull");
      return;
    }
    if (lock.current) return;
    const next = perform(run, action);
    if (!writer.current) return reveal(next);
    const save = writer.current;
    const request = crypto.randomUUID();
    async function commit() {
      if (lock.current) return;
      lock.current = true;
      setSaving(true);
      setFailure(null);
      setPanel(null);
      try {
        if (await save(run, next, request)) reveal(next);
        else setFailure({});
      } catch {
        setFailure({ retry: commit });
      } finally {
        setSaving(false);
        lock.current = false;
      }
    }
    void commit();
  }
  function reveal(next: Run) {
    if (
      next.history.at(-1)!.checks.length &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      setPending(next);
    else deliver(next);
  }

  if (failure)
    return (
      <main className="netrun grid place-content-center gap-4 p-6">
        <p role="alert">
          {failure.retry
            ? "Save unconfirmed. Retry the same action or reload your campaign."
            : "Your campaign changed. Reload to see the latest turn."}
        </p>
        {failure.retry && (
          <button className="nr-cta" onClick={failure.retry}>
            Retry save
          </button>
        )}
        <button className="nr-cta" onClick={() => window.location.reload()}>
          Reload campaign
        </button>
      </main>
    );
  return (
    <main
      inert={saving}
      aria-busy={saving}
      ref={main}
      className={
        "netrun" + (active ? " nr-online" : "") + (run.floor === "aisle" ? " nr-redzone" : "")
      }
      tabIndex={-1}
    >
      <header className="nr-top">
        <div className="nr-brand">
          <span aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <b>Night City Tales</b>
          <em>/</em> Netrun
        </div>
        <div>
          <button
            className="nr-tool"
            aria-label="Sound"
            aria-pressed={sound.enabled}
            onClick={sound.toggle}
          >
            {sound.enabled ? <AudioLines /> : <VolumeX />}
            <span>Sound {sound.enabled ? "on" : "off"}</span>
          </button>
          <button className="nr-tool" aria-label="Field guide" onClick={() => setPanel("help")}>
            <CircleHelp />
            <span>Guide</span>
          </button>
          <button className="nr-tool" aria-label="Run log" onClick={() => setPanel("log")}>
            <History />
            <span>Log</span>
          </button>
          {!live && (
            <button className="nr-tool" aria-label="Run settings" onClick={() => setPanel("deck")}>
              <SlidersHorizontal />
            </button>
          )}
        </div>
      </header>
      {active ? (
        <Network run={run} act={act} paused={!!pending} log={() => setPanel("log")} />
      ) : live && run.live ? (
        <section className="nr-reader">
          <img
            src={run.exit ? "/images/netrun/node.webp" : "/images/gear/cyberdeck-512.webp"}
            alt=""
          />
          <span className="nr-mono">
            {run.exit ? "Saved to campaign" : "Reader in range"} / {run.live.file.room}
          </span>
          <h1>{run.exit ? "Disconnected" : "Tap the reader"}</h1>
          <p>
            {run.hp} HP · Interface {run.setup.rank} ·{" "}
            {rules.loadout
              .filter((name) => run.live?.programs.includes(name.toLowerCase()))
              .join(" · ") || "No programs loaded"}
          </p>
          {run.exit ? (
            <>
              <p>{last?.message}</p>
              <p>
                {stadium ? "Service gate" : "Door"} {jobAt(run).door ? "open." : "still locked."}{" "}
                {jobAt(run).mood}
              </p>
              {jobAt(run).lead && <p>{jobAt(run).lead}</p>}
              <button className="nr-cta" onClick={() => window.location.reload()}>
                Return to Life
              </button>
            </>
          ) : (
            <>
              <p>
                {stadium ? "One connection today." : "One connection."} {rules.cutoff} turns. Unlock
                the {stadium ? "gate" : "door"}, then jack out or push on for intel. Hunter damage
                comes straight off your HP. The deck cuts out at 1 HP. A forced exit alerts the
                guards.
              </p>
              <button className="nr-cta" onClick={() => act("jack")}>
                Jack in · 1 action
              </button>
              <button className="nr-sub" onClick={live.cancel}>
                Step away
              </button>
            </>
          )}
        </section>
      ) : (
        <Street
          run={run}
          act={act}
          settings={() => setPanel("deck")}
          replay={() => update(newRun(run.setup))}
        />
      )}
      {!active && !live && (
        <footer className="nr-mono">
          <span>
            <Cpu /> {rules.slots}-slot deck <i /> {rules.loadout.join(" + ")}
          </span>
          <span>
            <Check />
            Practice run · No campaign saves
          </span>
        </footer>
      )}
      <div className="sr-only" role="status">
        {last ? last.message : ""} {active && objective(run) + " · " + run.left + " actions left"}
      </div>
      {last && (
        <div
          key={run.history.length}
          aria-hidden="true"
          className={
            "nr-impact nr-" + last.action + (last.damage ? " nr-damage" : last.hit ? " nr-hit" : "")
          }
        />
      )}
      {saving && (
        <div className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 bg-black p-3">
          Saving link…
        </div>
      )}
      {pending && (
        <Showdown
          checks={pending.history.at(-1)!.checks}
          play={sound.play}
          audible={sound.enabled}
          finish={() => deliver(pending)}
        />
      )}
      {panel && (
        <PanelWindow title={titles[panel]} close={() => setPanel(null)}>
          {panel === "log" && <RollLog run={run} />}
          {panel === "help" && <Guide run={run} />}
          {panel === "deck" && (
            <Setup
              run={run}
              saved={saved}
              save={() => setSaved(structuredClone(run))}
              restore={() => saved && update(structuredClone(saved))}
              start={(setup) => update(newRun(setup))}
            />
          )}
          {panel === "pull" && <CableWarning run={run} confirm={() => act("pull")} />}
        </PanelWindow>
      )}
    </main>
  );
}
