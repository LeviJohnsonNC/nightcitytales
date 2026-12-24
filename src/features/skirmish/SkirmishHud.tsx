/** The strip along the bottom: the player, what they can do, and what is in their hands. */
import {
  Bomb,
  ChevronsRight,
  Crosshair,
  Eye,
  RotateCw,
  ShieldHalf,
  Skull,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  gunIn,
  gunOf,
  groundOf,
  shieldsAt,
  SKIRMISH,
  youIn,
  type SkirmishAction,
} from "@/engine/skirmish";
import { useFace } from "@/features/play/people/faces";
import { nameOf, PARTS } from "./skirmishCast";
import type { Shot } from "./skirmishModel";
import { Tip } from "./SkirmishTip";
import type { Controller } from "./useSkirmish";

export function SkirmishHud({ game }: { game: Controller }) {
  const { told, state, busy, at, act, setMode, nextTarget, refuse, targets, aimAt } = game;
  const you = youIn(told);
  const mine = youIn(state);
  const face = useFace("skirmish-you");
  const gun = gunOf(gunIn(you));
  const spare = gunOf(you.guns[1 - you.gun]!);
  const loaded = you.loaded[you.gun]!;
  const near = targets.find(({ foe }) => !refuse({ kind: "takedown", targetId: foe.id }));
  const sides = shieldsAt(groundOf(told.arena, told.cover), you.tile);
  const cover = sides.some((s) => s.level === "full")
    ? "Full cover"
    : sides.length
      ? "Half cover"
      : "In the open";
  const button = (
    key: string,
    label: string,
    Icon: LucideIcon,
    action: SkirmishAction | null,
    more: {
      on?: boolean;
      count?: number;
      tip: string;
      cost?: string;
      do?: () => void;
      hot?: boolean;
    },
  ) => {
    const why = action && refuse(action);
    return (
      <Tip
        key={key}
        title={label}
        hotkey={key}
        text={more.tip}
        cost={more.cost ?? "1 action"}
        why={busy ? null : why}
      >
        <button
          type="button"
          className="sk-act"
          aria-pressed={more.on}
          data-hot={more.hot || undefined}
          disabled={busy || !!why}
          onClick={more.do ?? (() => action && void act(action))}
        >
          <Icon aria-hidden />
          <span className="sk-act-label">{label}</span>
          <kbd aria-hidden>{key}</kbd>
          {more.count !== undefined && <b>{more.count}</b>}
        </button>
      </Tip>
    );
  };
  const anyShot = targets.some((t) => t.odds) && mine.loaded[mine.gun]! > 0;
  return (
    <div className="sk-strip">
      <div className="sk-me">
        <span className="sk-face">{face && <img src={face} alt="" />}</span>
        <div>
          <p className="sk-hp">
            <strong>{you.hp}</strong>
            <span>/ {you.hpMax} HP</span>
          </p>
          <span
            className="sk-bar sk-bar-big"
            style={{ "--cells": you.hpMax / 5 } as React.CSSProperties}
          >
            <i className="sk-bar-late" style={{ width: `${(you.hp / you.hpMax) * 100}%` }} />
            <i className="sk-bar-now" style={{ width: `${(you.hp / you.hpMax) * 100}%` }} />
          </span>
          <p className="sk-state">
            {you.pinnedBy ? <em>Pinned</em> : you.hunkered ? "Head down" : cover}
            {you.watching > 0 && " · Overwatch"}
          </p>
        </div>
      </div>

      <div className="sk-acts">
        <p className="sk-ap">
          {Array.from({ length: Math.max(SKIRMISH.actions, state.actions) }, (_, i) => (
            <i key={i} data-left={i < state.actions || undefined} />
          ))}
          <span>
            {busy ? " " : state.actions === 1 ? "1 action left" : `${state.actions} actions`}
          </span>
        </p>
        <div className="sk-row">
          {near && !busy
            ? button(
                "f",
                "Finish",
                Skull,
                { kind: "takedown", targetId: near.foe.id },
                {
                  tip: `End it for ${nameOf(near.foe)}, up close. It cannot miss.`,
                  hot: true,
                },
              )
            : null}
          {button("1", "Shoot", Crosshair, null, {
            on: at.mode === "aim",
            tip: "Pick somebody and see the chance first. Or just click on them.",
            do: () => (at.mode === "aim" ? aimAt(null) : nextTarget(1)),
            hot: anyShot && !near,
          })}
          {button(
            "2",
            "Overwatch",
            Eye,
            { kind: "watch" },
            {
              cost: "The turn",
              tip: "Hold your fire, and shoot whoever moves first on their turn.",
            },
          )}
          {button(
            "3",
            "Hunker",
            ShieldHalf,
            { kind: "hunker" },
            {
              cost: "The turn",
              tip: "Keep your head down: harder to hit, and never by a critical from the open.",
            },
          )}
          {button(
            "4",
            "Reload",
            RotateCw,
            { kind: "reload" },
            {
              tip: `Fill the ${gun.name.toLowerCase()} back up.`,
              hot: mine.loaded[mine.gun] === 0,
            },
          )}
          {button("5", "Grenade", Bomb, null, {
            on: at.mode === "throw",
            count: state.grenades,
            tip: "Goes over cover and blows most of it to pieces. Never misses, and is not fussy about who.",
            do: () =>
              state.grenades
                ? setMode(at.mode === "throw" ? "move" : "throw")
                : game.say("None left."),
          })}
          {button(
            "6",
            "Sandevistan",
            Zap,
            { kind: "boost" },
            {
              count: state.boosts,
              cost: "Once a fight",
              tip: "The world slows down and you do not. Two more actions, and nobody can touch you on the move.",
            },
          )}
        </div>
      </div>

      <div className="sk-kit">
        <Tip
          title={`Swap to ${spare.name.toLowerCase()}`}
          hotkey="x"
          cost="Free"
          text={`${spare.damage[0]}–${spare.damage[1]} damage, ${you.loaded[1 - you.gun]} of ${spare.magazine} loaded.`}
          side="right"
        >
          <button
            type="button"
            className="sk-gun"
            disabled={busy}
            onClick={() => void act({ kind: "swap" })}
          >
            <span>
              {gun.name}
              <small>
                {gun.damage[0]}–{gun.damage[1]}
              </small>
            </span>
            <span className="sk-rounds" aria-label={`${loaded} of ${gun.magazine} loaded`}>
              {Array.from({ length: gun.magazine }, (_, i) => (
                <i key={i} data-left={i < loaded || undefined} />
              ))}
            </span>
            <small className="sk-swap">
              Swap to {spare.name.toLowerCase()} <kbd aria-hidden>x</kbd>
            </small>
          </button>
        </Tip>
        <Tip title="End turn" hotkey="⌫" text="Everybody else gets theirs." side="right">
          <button
            type="button"
            className="sk-end"
            disabled={busy}
            onClick={() => void act({ kind: "end" })}
          >
            End turn <ChevronsRight aria-hidden />
          </button>
        </Tip>
      </div>
    </div>
  );
}

/** Whoever is being aimed at: the chance, what it would do, and why, if anybody asks. */
export function TargetCard({ game }: { game: Controller }) {
  const { at, targets, busy, act, nextTarget, aimAt, state } = game;
  const shot = at.mode === "aim" ? targets.find((t) => t.foe.id === at.person) : undefined;
  if (busy || at.mode === "throw")
    return busy ? null : (
      <p className="sk-hint">
        Pick where it lands. <button onClick={() => aimAt(null)}>Never mind</button>
      </p>
    );
  if (!shot) return null;
  const { foe, odds, damage, kills } = shot;
  const empty = youIn(state).loaded[youIn(state).gun]! < 1;
  return (
    <section className="sk-target" aria-label={`Aiming at ${nameOf(foe)}`}>
      <button className="sk-side" onClick={() => nextTarget(-1)} aria-label="Previous target">
        ‹
      </button>
      <div className="sk-who">
        <h2>{nameOf(foe)}</h2>
        <p>{PARTS[foe.role].does}</p>
        <p className="sk-cover" data-open={odds?.shield === "none" || undefined}>
          {odds ? SHIELD[odds.shield] : "No line to them from here"}
          {foe.staggered && " · Staggered"}
        </p>
      </div>
      {odds && (
        <dl className="sk-figures">
          <div>
            <dt>Chance</dt>
            <dd>{odds.tenths * 10}%</dd>
          </div>
          <div>
            <dt>Damage</dt>
            <dd data-kills={kills || undefined}>
              {damage[0]}–{damage[1]}
            </dd>
          </div>
        </dl>
      )}
      <Fire
        shot={shot}
        empty={empty}
        onFire={() => void act({ kind: "shoot", targetId: foe.id })}
      />
      <button className="sk-side" onClick={() => nextTarget(1)} aria-label="Next target">
        ›
      </button>
      {odds && (
        <details className="sk-why">
          <summary>Why {odds.tenths * 10}%?</summary>
          <ul>
            {odds.parts.map((p) => (
              <li key={p.label}>
                <span>{p.label}</span>
                <span>
                  {p.tenths > 0 ? "+" : "−"}
                  {Math.abs(p.tenths) * 10}
                </span>
              </li>
            ))}
            <li>
              <span>So the d10 needs</span>
              <span>{odds.need}+</span>
            </li>
          </ul>
        </details>
      )}
    </section>
  );
}
function Fire({ shot, empty, onFire }: { shot: Shot; empty: boolean; onFire: () => void }) {
  return (
    <button className="sk-fire" disabled={!shot.odds || empty} onClick={onFire}>
      {empty ? "Empty" : "Fire"} <kbd aria-hidden>Enter</kbd>
    </button>
  );
}
const SHIELD = {
  none: `In the open: critical on ${SKIRMISH.critical.openFrom} or better`,
  half: "Behind half cover",
  full: "Behind full cover",
} as const;
