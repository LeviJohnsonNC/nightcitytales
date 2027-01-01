import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cable, History, Save, X } from "lucide-react";
import {
  actionsFor,
  brainRange,
  encountered,
  online,
  rules,
  type Run,
} from "@/engine/netrun/afterHours";
import { commandFor } from "./commands";

export type Panel = "deck" | "help" | "log" | "pull";

export function PanelWindow({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog className="nr-dialog" ref={dialog} aria-labelledby="net-panel" onClose={close}>
      <div className="nr-dialog-title">
        <h2 id="net-panel">{title}</h2>
        <button
          type="button"
          className="nr-tool"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function CableWarning({ run, confirm }: { run: Run; confirm: () => void }) {
  return (
    <>
      <p>
        The guards will hear the alarm.{" "}
        {run.live?.kind === "stadium"
          ? "The gate and any patrol intel you saved stay as they are."
          : "Any door you opened stays open. You lose your chance to sneak inside."}
      </p>
      {encountered(run) && (
        <p className="nr-danger">
          The live Hunter gets one last bite for {brainRange(run)} HP, even after a Slide.
        </p>
      )}
      <button className="nr-cta nr-cut" onClick={confirm}>
        <Cable />
        Pull cable now
      </button>
    </>
  );
}

export function Guide({ run }: { run: Run }) {
  const lock = run.live?.kind === "stadium" ? "gate" : "door";
  return (
    <>
      <img className="nr-deck-img" alt="" src="/images/gear/cyberdeck-512.webp" />
      <h3>Get the {lock}. Get out.</h3>
      <p>
        Crack the password, take control, then unlock the {lock}. A failed check here gives you a
        sure retry. The guards are a separate problem.
      </p>
      <h3>Watch the last action</h3>
      <p>
        Every NET command costs one action unless marked free. Spend the last one and a new turn
        starts automatically. With pressure on, the breaker cuts the link at the end of turn{" "}
        {rules.cutoff}. A noisy diversion buys {rules.diversion} more turn. Reading takes no time.
      </p>
      <h3>
        {run.live
          ? run.live.programs.join(" / ") || "No programs loaded"
          : rules.loadout.join(" / ")}
      </h3>
      <p>
        If loaded, Worm boosts Backdoor. Armor stays on for the run. Sword hits hard once a turn.
        Zap works as often as you want. Pathfinder scouts the lower floors and can spare you an
        ambush.
      </p>
      <h3>Black ICE</h3>
      <p>
        Beat the Hunter’s speed on entry or take a bite. Drop its REZ to zero or try Slide once per
        turn to escape with the file. Eye-Dee makes the intel useful. Jack out safely to act on it.
      </p>
      <p>
        Brain damage hits HP directly. If power fails or you pull the cable, the guards hear it and
        any live Hunter you met bites once. The deck cuts you loose at 1 HP if a hit would drop you.
      </p>
      <h3>Inside the dice</h3>
      <p>
        Roll Interface plus a d10 against the difficulty or the opposing roll. Beat it outright. A
        natural 10 adds a die, a 1 subtracts one. Open the log for the math.
      </p>
      {run.live?.kind === "stadium" ? (
        <p>
          Each move saves to Life. The reader resets tomorrow. Open the service gate and return to
          Life to cross it. Decode the guard file to slip through unseen.
        </p>
      ) : run.live ? (
        <p>Each move saves to this job. Disconnecting ends your one attempt.</p>
      ) : (
        <p>This is a single house-rule run inspired by RED. Nothing here touches your campaign.</p>
      )}
    </>
  );
}

export function RollLog({ run }: { run: Run }) {
  return (
    <>
      <p className="nr-mono">
        {!run.live && <>Seed {run.setup.seed} / </>}Interface {run.setup.rank}
      </p>
      {!run.history.length && <p>Scan for access to start the log.</p>}
      <ol>
        {[...run.history].reverse().map((entry, i) => (
          <li key={i}>
            <h3>
              T{entry.turn} / {commandFor(run, entry.action)[1]}
            </h3>
            <p>{entry.message}</p>
            {entry.rolls.map((line, j) => (
              <code key={j}>{line}</code>
            ))}
          </li>
        ))}
      </ol>
    </>
  );
}

type SetupProps = {
  run: Run;
  saved: Run | null;
  save: () => void;
  restore: () => void;
  start: (settings: Run["setup"]) => void;
};

export function Setup({ run, saved, save, restore, start }: SetupProps) {
  const [rank, setRank] = useState(run.setup.rank);
  const [pressure, setPressure] = useState(run.setup.pressure);
  const [seed, setSeed] = useState(String(run.setup.seed));
  const [stored, setStored] = useState(false);
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          start({ rank, pressure, seed: Number(seed) });
        }}
      >
        <fieldset>
          <legend>Interface rank</legend>
          <div className="nr-split">
            {rules.ranks.map((r) => (
              <button key={r} type="button" aria-pressed={rank === r} onClick={() => setRank(r)}>
                Rank {r} · {actionsFor(r)} actions
              </button>
            ))}
          </div>
        </fieldset>
        <label className="nr-check">
          <input
            type="checkbox"
            checked={pressure}
            onChange={(event) => setPressure(event.target.checked)}
          />
          Power cuts after {rules.cutoff} turns
        </label>
        <label className="nr-seed">
          Dice seed
          <input
            required
            min={0}
            max={rules.lastSeed}
            type="number"
            inputMode="numeric"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
          />
        </label>
        <p>Same seed and moves, same dice. {online(run) && "Restarting ends this run."}</p>
        <button className="nr-cta" type="submit">
          {run.history.length ? "Restart run" : "Apply settings"}
        </button>
      </form>
      <h3>Checkpoint</h3>
      <p>One slot in this tab. Refreshing clears it.</p>
      <div className="nr-split">
        <button
          onClick={() => {
            save();
            setStored(true);
          }}
          disabled={!online(run)}
        >
          <Save />
          Save here
        </button>
        <button onClick={restore} disabled={!saved}>
          <History />
          Restore
        </button>
      </div>
      <p role="status">
        {saved
          ? (stored ? "Saved" : "Available") +
            " · Turn " +
            saved.turn +
            " / " +
            saved.floor +
            " / Seed " +
            saved.setup.seed
          : "Jack in to save a checkpoint."}
      </p>
    </>
  );
}
