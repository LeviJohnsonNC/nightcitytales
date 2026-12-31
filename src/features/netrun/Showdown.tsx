import type { Effect } from "./sound";
import { useEffect, useRef, useState } from "react";
import { HoloDie } from "@/features/dice/HoloDie";
import type { NetDie, Reveal } from "@/engine/netrun/afterHours";
import { command } from "./commands";

function Face({
  die,
  landed,
  settle,
  label,
  audible,
}: {
  die: NetDie;
  landed: boolean;
  settle: () => void;
  label: string;
  audible: boolean;
}) {
  const tone = die.critical === "success" ? "crit" : die.critical ? "fumble" : null;
  return (
    <div className="nr-face">
      <span>{label}</span>
      <HoloDie
        silent={!audible}
        extra={die.criticalDie}
        sides={10}
        size={122}
        value={die.base}
        autoRoll="mount"
        tone={tone}
        onSettled={settle}
      />
      {landed && (
        <div className="nr-equation">
          {die.critical && <em>{tone === "crit" ? "Critical" : "Fumble"}</em>}
          {die.base} + {die.modifier}{" "}
          {die.critical && (tone === "crit" ? "+ " : "− ") + die.criticalDie}
          <strong>{die.total}</strong>
        </div>
      )}
    </div>
  );
}

// The engine has already resolved the whole turn. Only the reveal is queued.
export function Showdown({
  checks,
  finish,
  play,
  audible,
}: {
  checks: Reveal[];
  finish: () => void;
  play: (name: Effect) => void;
  audible: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [settled, setSettled] = useState(0);
  const check = checks[index]!;
  const landed = settled >= (check.enemy ? 2 : 1);
  const settle = () => setSettled((n) => n + 1);
  const critical = check.player.critical;
  const label = check.move === "bite" ? "Hunter bite" : command[check.move][1];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (!landed) {
      const fallback = window.setTimeout(() => setSettled(2), 2500);
      return () => clearTimeout(fallback);
    }
    play(
      critical === "failure"
        ? "cut"
        : critical === "success"
          ? "critical"
          : check.playerWon
            ? "lock"
            : "reject",
    );
    const timer = window.setTimeout(
      () => {
        if (index + 1 === checks.length) finish();
        else {
          setSettled(0);
          setIndex(index + 1);
        }
      },
      critical || check.enemy?.critical ? 1500 : 1050,
    );
    return () => clearTimeout(timer);
  }, [landed, index, checks, finish, play, critical, check]);
  return (
    <dialog
      ref={dialog}
      className="nr-reveal"
      aria-label="NET roll"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <div
        className="nr-race"
        key={index}
        data-outcome={landed ? (check.playerWon ? "win" : "loss") : "rolling"}
      >
        <div className="nr-mono">
          {label} / {check.enemy ? "Opposed check" : "Interface check"}
        </div>
        <div className="nr-duel">
          <Face die={check.player} label="You" landed={landed} settle={settle} audible={audible} />
          <i>VS</i>
          {check.enemy ? (
            <Face
              die={check.enemy}
              label="Hunter"
              landed={landed}
              settle={settle}
              audible={audible}
            />
          ) : (
            <div className="nr-face">
              <span>Beat DV</span>
              <div className="nr-target">{check.dv}</div>
            </div>
          )}
        </div>
        <div className="nr-verdict" role="status">
          {!landed ? "Rolling…" : check.playerWon ? "Success" : "Failed"}
        </div>
      </div>
      <button onClick={finish}>Skip reveal ↠</button>
    </dialog>
  );
}
