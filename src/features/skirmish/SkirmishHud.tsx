/** The strip along the bottom: the player, what they can do, and what is in their hands. */
import {
  AudioWaveform,
  Banknote,
  Bomb,
  Bot,
  Car,
  ChevronsRight,
  ChevronsUp,
  Cpu,
  Crosshair,
  Eye,
  Grab,
  Package,
  RotateCw,
  ShieldHalf,
  Siren,
  Skull,
  Swords,
  Syringe,
  Users,
  Video,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  characterOf,
  gunIn,
  gunOf,
  groundOf,
  metresOf,
  shieldsAt,
  SKIRMISH,
  waysOf,
  youIn,
  type CharacterId,
  type ChromeId,
  type SkirmishAction,
} from "@/engine/skirmish";
import { faceOf, nameOf, partOf } from "./skirmishCast";
import { inWords } from "./skirmishWords";
import { INJURY, ROLE_WAY, usesOf, WAYS, type Gear } from "./skirmishGear";
import { gearAction, gearShot, shotAt } from "./skirmishModel";
import { Tip } from "./SkirmishTip";
import type { Controller } from "./useSkirmish";

export const CHROME_ICON: Record<ChromeId, LucideIcon> = {
  sandevistan: Zap,
  wolvers: Swords,
  boosters: ChevronsUp,
  cyberarm: Grab,
  reflex: Wind,
};
export const ROLE_ICON: Record<CharacterId, LucideIcon> = {
  solo: Users,
  netrunner: Cpu,
  tech: Bot,
  medtech: Syringe,
  rockerboy: AudioWaveform,
  media: Video,
  exec: Banknote,
  lawman: Siren,
  fixer: Package,
  nomad: Car,
};

type More = {
  on?: boolean;
  count?: number;
  tip: string;
  cost?: string;
  do?: () => void;
  hot?: boolean;
  why?: string | null;
};
export function SkirmishHud({ game }: { game: Controller }) {
  const { told, state, busy, at, act, setMode, nextTarget, refuse, targets, aimAt, gear, use } =
    game;
  const you = youIn(told);
  const mine = youIn(state);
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
  const how = [
    you.pinnedBy ? null : you.hunkered ? "Head down" : cover,
    you.watching > 0 && "Overwatch",
    you.dodging && "Reflexes up",
    told.lit > 0 && `Live, ${told.lit} more`,
  ].filter(Boolean);
  const button = (
    key: string,
    label: string,
    Icon: LucideIcon,
    action: SkirmishAction | null,
    more: More,
  ) => {
    const why = more.why ?? (action && refuse(action));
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
          data-key={key}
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
  const special = (key: string, it: Gear, Icon: LucideIcon) =>
    button(key, it.label, Icon, null, {
      on: at.mode === it.id,
      count: it.left,
      cost: it.cost,
      tip: it.does,
      why: it.why,
      do: () => use(it.id),
    });
  const anyShot = targets.some((t) => t.odds) && mine.loaded[mine.gun]! > 0;
  const { chrome } = characterOf(state.who);
  return (
    <div className="sk-strip">
      <div className="sk-me">
        <span className="sk-face">
          <img src={faceOf(state.who)} alt="" />
        </span>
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
            {you.pinnedBy && <em>Pinned</em>}
            {how.join(" · ")}
            {told.injury && <em>{INJURY[told.injury].name}</em>}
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
          {special("6", gear.chrome, CHROME_ICON[chrome])}
          {special("7", gear.role, ROLE_ICON[state.who])}
        </div>
      </div>

      <div className="sk-kit">
        <Tip
          title={`Swap to ${inWords(spare.name)}`}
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
              Swap to {inWords(spare.name)} <kbd aria-hidden>x</kbd>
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

/** What is up, whoever it is on, and what would come of it. */
export function TargetCard({ game }: { game: Controller }) {
  const { at, busy, using, aimAt } = game;
  if (busy) return null;
  if (at.mode === "aim") return <Aiming game={game} />;
  if (at.mode === "throw" || using?.needs === "square")
    return (
      <p className="sk-hint">
        {at.mode === "throw" ? "Pick where it lands." : using!.hint}{" "}
        <button onClick={() => aimAt(null)}>Never mind</button>
      </p>
    );
  return using ? <Using game={game} gear={using} /> : null;
}

/** Whoever is being aimed at: the ways to shoot them, and what each is worth. */
function Aiming({ game }: { game: Controller }) {
  const { at, act, nextTarget, state, setWay, refuse } = game;
  const foe = at.person ? state.fighters[at.person] : undefined;
  if (!foe || foe.down) return null;
  const you = youIn(state);
  const gun = gunIn(you);
  const ways = waysOf(gun).map((how) => ({
    how,
    why: refuse({ kind: "shoot", targetId: foe.id, how }),
    ...shotAt(state, foe, how),
  }));
  const shot = ways.find((w) => w.how === at.way) ?? ways[0]!;
  const { odds } = shot;
  const empty = you.loaded[you.gun]! < 1;
  return (
    <section className="sk-target" aria-label={`Aiming at ${nameOf(foe)}`}>
      <button className="sk-side" onClick={() => nextTarget(-1)} aria-label="Previous target">
        ‹
      </button>
      <div className="sk-who">
        <h2>{nameOf(foe)}</h2>
        <p>{partOf(foe, state.who).does}</p>
        <p className="sk-cover" data-open={odds?.shield === "none" || undefined}>
          {odds
            ? state.lit
              ? "Lit up, nowhere to hide"
              : SHIELD[odds.shield]
            : "No line to them from here"}
          {foe.staggered && " · Staggered"}
        </p>
      </div>
      {odds && (
        <div className="sk-ways" role="group" aria-label="Where to shoot them">
          {ways.map((w) => (
            <button
              key={w.how}
              type="button"
              aria-pressed={w === shot}
              disabled={!!w.why}
              onClick={() => setWay(w.how)}
              title={w.why ?? undefined}
            >
              <span>{WAYS[w.how].name}</span>
              <strong>{w.odds!.tenths * 10}%</strong>
              <small data-kills={w.kills || undefined}>
                {w.each[0]}–{w.each[1]}
                {w.rounds > 1 && ` ×${w.rounds}`}
              </small>
            </button>
          ))}
          <p>{WAYS[shot.how].does(gun)}</p>
        </div>
      )}
      <button
        className="sk-fire"
        disabled={!odds || !!shot.why}
        onClick={() => void act({ kind: "shoot", targetId: foe.id, how: shot.how })}
      >
        {empty ? "Empty" : "Fire"} <kbd aria-hidden>Enter</kbd>
      </button>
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

/** Something only this one can do, with somebody picked to do it to. */
function Using({ game, gear }: { game: Controller; gear: Gear }) {
  const { at, state, nextTarget, choose, go } = game;
  const foe = at.person ? state.fighters[at.person] : undefined;
  const does = foe && gearShot(state, foe, gear, at.how);
  const others = gear.can.filter((a) => a.targetId && a.targetId !== at.person).length > 0;
  return (
    <section className="sk-target" aria-label={gear.name}>
      {others && at.how !== "patch" && (
        <button className="sk-side" onClick={() => nextTarget(-1)} aria-label="Previous target">
          ‹
        </button>
      )}
      <div className="sk-who">
        <h2>{foe ? nameOf(foe) : "You"}</h2>
        <p>{gear.name}</p>
        <p className="sk-cover">{foe ? told(state, foe) : `${youIn(state).hp} HP`}</p>
      </div>
      {gear.ways.length > 0 && (
        <div className="sk-ways" role="group" aria-label="What to do">
          {gear.ways.map((how) => {
            const can = gear.can.some((a) => a.kind === "role" && a.how === how);
            return (
              <button
                key={how}
                type="button"
                aria-pressed={at.how === how}
                disabled={!can}
                onClick={() => choose(how)}
              >
                <span>{ROLE_WAY[how].name}</span>
                {gear.left > 1 && <small>Takes {usesOf(how)}</small>}
              </button>
            );
          })}
          {at.how && <p>{ROLE_WAY[at.how].does}</p>}
        </div>
      )}
      {does && (
        <dl className="sk-figures">
          <div>
            <dt>Chance</dt>
            <dd>{does.tenths * 10}%</dd>
          </div>
          <div>
            <dt>Damage</dt>
            <dd data-kills={(foe && does.damage[0] >= foe.hp) || undefined}>
              {does.damage[0] === does.damage[1]
                ? does.damage[0]
                : `${does.damage[0]}–${does.damage[1]}`}
            </dd>
          </div>
        </dl>
      )}
      <button className="sk-fire" disabled={!gearAction(gear, at)} onClick={() => go()}>
        {gear.verb} <kbd aria-hidden>Enter</kbd>
      </button>
      {others && at.how !== "patch" && (
        <button className="sk-side" onClick={() => nextTarget(1)} aria-label="Next target">
          ›
        </button>
      )}
    </section>
  );
}
const told = (state: Controller["state"], foe: Controller["state"]["fighters"][string]) =>
  `${foe.hp} HP, ${Math.round(metresOf(youIn(state).tile, foe.tile))} metres away`;
const SHIELD = {
  none: `In the open: critical on ${SKIRMISH.critical.openFrom} or better`,
  half: "Behind half cover",
  full: "Behind full cover",
} as const;
