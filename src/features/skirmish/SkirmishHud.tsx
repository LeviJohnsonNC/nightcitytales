/** The strip along the bottom: the player, what they can do, and what is in their hands. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { initialsOf } from "@/features/cast/faceInitials";
import { useFittedFace } from "@/features/play/people/drawnFace";
import {
  Backpack,
  Bomb,
  ChevronsRight,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  FireExtinguisher,
  Flame,
  GraduationCap,
  Handshake,
  HeartPulse,
  MessageSquareWarning,
  PlugZap,
  RotateCw,
  Shield,
  ShieldHalf,
  Skull,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import {
  bagged,
  bitesFrom,
  bladeOf,
  bleeding,
  dealt,
  dangersOf,
  grenadeOf,
  gunIn,
  gunOf,
  groundOf,
  helpCost,
  inBag,
  inGun,
  leaveBy,
  lend,
  mateIn,
  metresOf,
  nextGun,
  pairOdds,
  pairWith,
  roundOf,
  shieldsAt,
  SKIRMISH,
  spareFor,
  wardOf,
  takesOf,
  trueId,
  type Way,
  youIn,
  type Odds,
  type SkirmishAction,
  costOfHiding,
  easily,
  holds,
} from "@/engine/skirmish";
import { useMinWidth } from "@/hooks/use-min-width";
import { faceOf, nameOf, partOf } from "./skirmishCast";
import { BLADE_ICON, CHROME_ICON, ROLE_ICON } from "./skirmishIcons";
import { inWords, turnsLeft } from "./skirmishWords";
import {
  bladeDoes,
  INJURY,
  kitOf,
  roleWay,
  usesOf,
  BOX,
  WAYS,
  type Gear,
  type GearId,
} from "./skirmishGear";
import {
  alsoIn,
  blowAt,
  gearAction,
  gearShot,
  handy,
  inLoad,
  inThrow,
  loads,
  luckOn,
  nearlyGone,
  shielded,
  shotAt,
  throwAt,
  underfoot,
  wayOn,
  waysToTry,
} from "./skirmishModel";
import { NOTHING_NEAR, worthIt } from "./roomModel";
import { helpable, workWords } from "./goalWords";
import { Rigging } from "./SkirmishThings";
import { Tip } from "./SkirmishTip";
import type { Controller } from "./useSkirmish";

type More = {
  on?: boolean;
  count?: number;
  tip: string;
  cost?: string;
  do?: () => void;
  hot?: boolean;
  why?: string | null;
  /** What would make it better. */
  next?: string | null;
};
/** The number of each thing that is not there for everybody. */
const KEYS = ["6", "8", "9", "0", "-", "="] as const;
export const keyOf = (id: GearId, fitted: readonly GearId[]) =>
  id === "strike"
    ? "g"
    : id === "talk"
      ? "y"
      : id === "pair"
        ? "b"
        : id === "learned"
          ? "k"
          : id === "role"
            ? "7"
            : (KEYS[fitted.indexOf(id)] ?? "");

/** The telling of it, with whoever is being told what to do as `you`. */
const toldAs = ({ told, state }: Controller) => (state.lent ? lend(told) : told);

/** Whoever else there is to tell what to do, and what they have left. */
function Other({ game, face }: { game: Controller; face: ReactNode }) {
  const { told, state, whole, busy, turnTo } = game;
  const mate = mateIn(told);
  if (!mate) return null;
  const who = state.lent ? youIn(told) : mate;
  const left = state.lent ? whole.actions : whole.mate!.actions;
  const name = state.lent ? "You" : nameOf(mate);
  const why = who.bleeding
    ? `Bleeding, ${turnsLeft(who.bleeding)} left`
    : who.down
      ? "Down"
      : left < 1
        ? "Done for this turn"
        : null;
  return (
    <Tip
      title={state.lent ? "Back to you" : `Tell ${name} what to do`}
      hotkey="Tab"
      cost={why ?? (left === 1 ? "1 action left" : `${left} actions left`)}
      text={
        state.lent
          ? "Your own actions, and everything only you can do."
          : "Two actions of their own every turn. Or click on them."
      }
    >
      <button
        type="button"
        className="sk-other"
        disabled={busy || !!why}
        data-down={who.down || undefined}
        onClick={() => turnTo(state.lent ? "you" : "mate")}
        aria-label={`${state.lent ? "Back to you" : `Tell ${name} what to do`}. ${who.hp} of ${who.hpMax} HP. ${why ?? `${left} left`}.`}
      >
        <span className="sk-other-face">{face}</span>
        <span className="sk-other-name">
          {name}
          {!!who.bleeding && <em>{turnsLeft(who.bleeding)}</em>}
        </span>
        <span className="sk-other-pips">
          {Array.from({ length: Math.max(2, left) }, (_, i) => (
            <i key={i} data-left={(!who.down && i < left) || undefined} />
          ))}
        </span>
        <span className="sk-bar" style={{ "--cells": who.hpMax / 5 } as React.CSSProperties}>
          <i className="sk-bar-now" style={{ width: `${(who.hp / who.hpMax) * 100}%` }} />
        </span>
      </button>
    </Tip>
  );
}

/** Read both faces from the original cast so lending a turn changes
 * places without recasting either of them. Chosen art takes precedence. */
function useActorFace(game: Controller, partner: boolean, chosen: ReactNode) {
  const { whole, cast } = game;
  const preset = !partner && cast === partOf;
  const actor = chosen != null || preset ? undefined : partner ? mateIn(whole) : youIn(whole);
  const part = useMemo(
    () => (actor ? cast(actor, whole.who) : undefined),
    [actor, cast, whole.who],
  );
  const image = useFittedFace(part?.look);
  if (chosen != null) return chosen;
  if (preset) return <img src={faceOf(whole.who)} alt="" />;
  if (!actor) return null;
  return image ? (
    <img className="sk-own" src={image} alt="" />
  ) : (
    <b className="sk-own">{initialsOf(actor.name ?? part?.name ?? "")}</b>
  );
}
export function SkirmishHud({
  game,
  face,
  mateFace,
  ready,
}: {
  game: Controller;
  face?: ReactNode;
  mateFace?: ReactNode;
  ready: boolean;
}) {
  // Begin the two small portraits alongside the room. Starting their renderer
  // on the first playable frame can freeze the very first tap. The board
  // never waits for them, and a shortcut can't reach a command before ready.
  const own = useActorFace(game, false, face);
  const theirs = useActorFace(game, true, mateFace);
  return ready ? <Commands game={game} own={own} theirs={theirs} /> : null;
}
function Commands({ game, own, theirs }: { game: Controller; own: ReactNode; theirs: ReactNode }) {
  const { state, busy, at, act, setMode, nextTarget, refuse, targets, aimAt, gear, pick } = game;
  const told = toldAs(game);
  const { things, nextThing, items, rummage } = game;
  const you = youIn(told);
  const mine = youIn(state);
  // During a swap, playback can still show the gun after the next state
  // has already drawn the blade. Use one snapshot for its reload label.
  const inHand = gunIn(you);
  const bombs = inBag(state.grenades);
  const ward = wardOf(told);
  const near = nearlyGone(state);
  const lob = busy ? null : underfoot(state);
  const kinds = loads(state);
  const mate = mateIn(game.told);
  const work = busy ? null : workWords(state);
  const hurt = busy ? null : helpable(state, (targetId) => refuse({ kind: "help", targetId }));
  const sides = shieldsAt(groundOf(told.arena, told.cover), you.tile);
  const cover = sides.some((s) => s.level === "full")
    ? "Full cover"
    : sides.length
      ? "Half cover"
      : "In the open";
  const how = [
    told.hidden && "Out of sight",
    you.pinnedBy ? null : you.hunkered ? "Head down" : told.hidden && !sides.length ? null : cover,
    you.watching > 0 && "Overwatch",
    you.dazed === "blind" && "Blind",
    you.dodging && "Reflexes up",
    told.lit > 0 && `Live, ${told.lit} more`,
  ].filter(Boolean);
  const button = (
    key: string,
    label: string,
    Icon: LucideIcon,
    action: SkirmishAction | null,
    more: More,
  ): ReactNode => {
    const why = more.why ?? (action && refuse(action));
    return (
      <Tip
        key={label}
        title={label}
        hotkey={key}
        text={more.tip}
        next={more.next}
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
  const special = (it: Gear) =>
    button(keyOf(it.id, state.fitted), it.label, iconOf(it.id as Exclude<GearId, "item">), null, {
      on: at.mode === it.id,
      ...(it.left !== null && { count: it.left }),
      cost: it.cost,
      tip: it.does,
      next: it.next,
      why: it.why,
      hot: it.id === "talk" || ((it.id === "pair" || it.id === "learned") && !it.why),
      do: () => pick(it.id),
    });
  const iconOf = (id: Exclude<GearId, "item">) =>
    id === "role"
      ? ROLE_ICON[state.who]
      : id === "strike"
        ? BLADE_ICON[bladeOf(mine.blade ?? "fists").kind]
        : id === "talk"
          ? MessageSquareWarning
          : id === "pair"
            ? Handshake
            : id === "learned"
              ? GraduationCap
              : CHROME_ICON[id];
  // As many as there could be, so that the strip does not jump about when one comes or goes.
  const rooms = dangersOf(state.arena).size > 0;
  const most =
    7 +
    kitOf(state).filter((id) => id !== "talk" && id !== "pair" && id !== "learned").length +
    (state.exit?.yours ? 1 : 0) +
    (items.length ? 1 : 0) +
    (rooms ? 1 : 0);
  const oneLine = useMinWidth(Math.max(1181, (mate ? 650 : 540) + most * 72));
  const useful = handy(state, items);
  const anyShot = targets.some((t) => t.odds) && mine.loaded[mine.gun]! > 0;
  const out = leaveBy(state);
  const dying = bleeding(state);
  return (
    <div className="sk-strip" data-stacked={!oneLine || undefined} data-two={!!mate || undefined}>
      <div className="sk-me">
        <span className="sk-face">{state.lent ? theirs : own}</span>
        <div>
          {state.lent && mate && <p className="sk-lead">{nameOf(mate)}</p>}
          <div className="sk-hp">
            <strong>{you.hp}</strong>
            <span>
              / {you.hpMax}
              <i className="sk-unit"> HP</i>
            </span>
            {!!state.extra && (
              <Tip title="Ready for this" text="Whatever hits you comes off this first.">
                <span
                  className="sk-ward sk-extra"
                  tabIndex={0}
                  role="img"
                  aria-label={`${state.extra} extra, before your own HP`}
                >
                  +{state.extra}
                </span>
              </Tip>
            )}
            {!!state.vest && (
              <Tip title="A vest" text="Whatever hits you comes off this first.">
                <span
                  className="sk-ward sk-extra"
                  tabIndex={0}
                  role="img"
                  aria-label={`${state.vest} left in the vest, before your own HP`}
                >
                  +{state.vest}
                </span>
              </Tip>
            )}
            {state.kick && !state.kick.used && !state.lent && (
              <Tip
                title={`${state.kick.from}’s work`}
                text={`The first thing that should put you down doesn’t. You get another turn, on ${SKIRMISH.kick.hp} HP.`}
              >
                <span
                  className="sk-ward sk-kick"
                  tabIndex={0}
                  role="img"
                  aria-label={`${state.kick.from}’s work: once, what should put you down doesn’t`}
                >
                  <HeartPulse aria-hidden />
                </span>
              </Tip>
            )}
            {ward && (
              <Tip
                title={ward.left ? "Shield" : "Shield gone"}
                text={
                  !ward.left
                    ? "It is in pieces."
                    : ward.away
                      ? `Out of the way: the ${inWords(inHand ? gunOf(inHand).name : bladeOf(mine.blade!).name)} takes both hands.`
                      : "Whatever hits you hits this instead, until it comes apart. A grenade goes round it."
                }
              >
                <span
                  className="sk-ward"
                  data-off={!ward.left || ward.away || undefined}
                  tabIndex={0}
                  role="img"
                  aria-label={
                    ward.left
                      ? `Shield, ${ward.left} left${ward.away ? ", out of the way" : ""}`
                      : "Shield gone"
                  }
                >
                  <Shield aria-hidden /> {ward.left}
                </span>
              </Tip>
            )}
          </div>
          <span
            className="sk-bar sk-bar-big"
            style={{ "--cells": you.hpMax / 5 } as React.CSSProperties}
          >
            <i className="sk-bar-late" style={{ width: `${(you.hp / you.hpMax) * 100}%` }} />
            <i className="sk-bar-now" style={{ width: `${(you.hp / you.hpMax) * 100}%` }} />
          </span>
          <p className="sk-state">
            {you.burning && <em className="sk-alight">On fire</em>}
            {you.burning && " · "}
            {you.pinnedBy && <em>Pinned</em>}
            {you.pinnedBy && " · "}
            {how.join(" · ")}
            {told.injury && <em className="sk-hurt">{INJURY[told.injury].name}</em>}
          </p>
        </div>
        <Other game={game} face={state.lent ? own : theirs} />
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
        <button
          type="button"
          className="sk-back"
          aria-label="Back to actions"
          onClick={() => aimAt(null)}
        >
          ‹ Back
        </button>
        <div className="sk-row">
          {near && !busy
            ? button(
                "f",
                "Finish",
                Skull,
                { kind: "takedown", targetId: near.id },
                {
                  tip: state.hidden
                    ? `Put ${nameOf(near)} down by hand. Nobody hears it, and nobody knows where you are.`
                    : `End it for ${nameOf(near)}, up close. It cannot miss.`,
                  hot: true,
                },
              )
            : null}
          {hurt
            ? button(
                "c",
                hurt.raised && hurt.down ? "Stop bleeding" : hurt.down ? "Get up" : "Patch up",
                HeartPulse,
                { kind: "help", targetId: hurt.id },
                {
                  cost: helpCost(state, hurt) > 1 ? "The turn" : "1 action",
                  tip: hurt.down
                    ? hurt.raised
                      ? `${nameOf(hurt)} is not getting up again. This is so that they live.`
                      : `Get ${state.lent && hurt.id === state.lent.id ? "you" : nameOf(hurt)} back on their feet, once, with some of it left in them.`
                    : `${SKIRMISH.mates.heals} HP back, out of the bag. ${state.mate!.uses} left.`,
                  hot: true,
                },
              )
            : null}
          {work &&
            button(
              "v",
              work.label,
              PlugZap,
              { kind: "work" },
              { tip: work.tip, next: work.next || null, hot: !refuse({ kind: "work" }) },
            )}
          {gear.has("pair") && !busy && special(gear.get("pair")!)}
          {gear.has("learned") && !busy && special(gear.get("learned")!)}
          {gear.has("talk") && !busy && special(gear.get("talk")!)}
          {!state.hidden && !state.lent && !busy && !refuse({ kind: "hide" })
            ? button(
                "h",
                "Hide",
                EyeOff,
                { kind: "hide" },
                {
                  tip: `Nobody can see you here. Slip away, and they go looking where they last saw you. What you do next is ${SKIRMISH.hide.tenths * 10}% surer and hits half as hard again, or puts somebody down without a sound.`,
                  hot: true,
                  ...(!costOfHiding(state) && { cost: "Free" }),
                },
              )
            : null}
          {lob &&
            button(
              "t",
              "Throw back",
              Undo2,
              { kind: "return", lob: lob.id },
              {
                tip: "It has not gone off yet. Give it back to whoever it came from.",
                hot: true,
              },
            )}
          {mine.burning && !busy
            ? button(
                "p",
                "Put it out",
                FireExtinguisher,
                { kind: "douse" },
                {
                  tip: `You are on fire. It takes ${SKIRMISH.dangers.fire.burn.join(" to ")} off you every turn, armor or not.`,
                  hot: true,
                },
              )
            : null}
          {inHand
            ? button("1", "Shoot", Crosshair, null, {
                on: at.mode === "aim",
                tip: "Pick somebody and see the chance first. Or just click on them.",
                do: () => (at.mode === "aim" ? aimAt(null) : nextTarget(1)),
                hot: anyShot && !near,
              })
            : mine.guns.length > 0 &&
              button(
                "1",
                "Draw",
                Crosshair,
                { kind: "swap" },
                { cost: "Free", tip: "Get a gun out. They will see you do it." },
              )}
          {mine.blade && special(gear.get("strike")!)}
          {inHand &&
            button(
              "2",
              "Overwatch",
              Eye,
              { kind: "watch" },
              {
                cost: "The turn",
                tip: `Hold your fire, and shoot whoever moves first on their turn.${holds(state, "still_looking") ? " You get one shot more than the actions you keep." : ""}`,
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
          {inHand &&
            button(
              "4",
              "Reload",
              RotateCw,
              { kind: "reload" },
              {
                on: at.mode === "load",
                cost: gunOf(inHand).slow ? "The turn" : "1 action",
                tip:
                  kinds.length > 1
                    ? "Fill it back up, and pick what with."
                    : `Fill the ${inWords(gunOf(inHand).name)} back up.`,
                hot: you.loaded[you.gun] === 0,
                why: kinds.some((c) => !c.why) ? null : refuse({ kind: "reload" }),
                do: game.reload,
              },
            )}
          {!state.lent &&
            (state.setup || bombs > 0) &&
            button("5", "Grenade", Bomb, null, {
              on: at.mode === "throw",
              count: bombs,
              ...(easily(state) && { cost: "Free, the first time" }),
              tip: "Goes over cover, never misses, and is not fussy about who. What it does depends on the kind.",
              do: () =>
                bombs ? setMode(at.mode === "throw" ? "move" : "throw") : game.say("None left."),
            })}
          {items.length > 0 &&
            button("i", "Items", Backpack, null, {
              on: at.mode === "item",
              count: items.filter((it) => it.left).length,
              cost: "Depends what",
              tip: `${items.map((it) => (it.left ? it.name : `${it.name} (used up)`)).join(", ")}.`,
              why: useful.length
                ? null
                : items.some((it) => it.left)
                  ? "Nothing in there would do any good now."
                  : "All used up.",
              hot: mine.hp * 2 <= mine.hpMax && useful.some((it) => HEALS.has(it.what)),
              do: rummage,
            })}
          {rooms &&
            button("r", "Surroundings", Flame, null, {
              on: at.mode === "thing",
              tip: "Shoot something that burns, blows up or shorts out beside them, or push something heavy over on them. You can also just click on a thing.",
              why: things.length ? null : NOTHING_NEAR,
              hot: things.some((r) => worthIt(state, r)),
              do: () => (at.mode === "thing" ? setMode("move") : nextThing(1)),
            })}
          {state.fitted.map((id) => special(gear.get(id)!))}
          {gear.has("role") && special(gear.get("role")!)}
          {state.exit?.yours &&
            button(
              "l",
              "Get out",
              DoorOpen,
              { kind: "leave" },
              {
                cost: out ? COST[out.actions]! : "The turn",
                tip: dying.length
                  ? `${dying.map(nameOf).join(" and ")} ${dying.length > 1 ? "are" : "is"} still on the floor, and will not get out without you.`
                  : "Run for it, and leave them to it. Whoever is waiting for you to move gets a shot.",
              },
            )}
        </div>
      </div>

      <div className="sk-kit">
        <InHand game={game} />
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

/** What somebody half gone would want to be reminded of. */
const HEALS: ReadonlySet<Gear["what"]> = new Set(["hypo", "bag"]);
const COST = ["Free", "1 action", "2 actions", "3 actions", "4 actions"] as const;

/** What is out, what is left in it, and what is next round. */
function InHand({ game }: { game: Controller }) {
  const { busy, act } = game;
  const told = toldAs(game);
  const you = youIn(told);
  const thing = (at: number) => {
    const id = you.guns[at];
    return id ? gunOf(id) : you.blade ? bladeOf(you.blade) : null;
  };
  const now = thing(you.gun);
  const other = nextGun(you);
  const next = other === you.gun ? null : thing(other);
  if (!now) return null;
  const rounds = "magazine" in now ? now.magazine : 0;
  const loaded = you.loaded[you.gun] ?? 0;
  const out = you.guns[you.gun];
  const round = out ? inGun(you) : null;
  const odd = out && round && round !== "basic" && takesOf(out).length > 1 && roundOf(round).name;
  const does = out ? dealt(out, round!) : now.damage;
  // A charge and not a round: there is always more where that came from.
  const left = round ? spareFor(told, round) : 0;
  const spare = told.spare && Number.isFinite(left) ? left : null;
  const button = (
    <button
      type="button"
      className="sk-gun"
      disabled={busy || !next}
      onClick={() => void act({ kind: "swap" })}
    >
      <span>
        {now.name}
        {does[1] > 0 && (
          <small>
            {does[0]}–{does[1]}
          </small>
        )}
      </span>
      {rounds > 0 && (
        <span
          className="sk-rounds"
          data-round={round ?? undefined}
          aria-label={`${loaded} of ${rounds} loaded${odd ? `, ${inWords(odd)}` : ""}`}
        >
          {Array.from({ length: rounds }, (_, i) => (
            <i key={i} data-left={i < loaded || undefined} />
          ))}
          {spare !== null && <small className="sk-spare">+{spare}</small>}
          {odd && <small className="sk-loaded">{odd}</small>}
        </span>
      )}
      {next && (
        <small className="sk-swap">
          Swap to {inWords(next.name)} <kbd aria-hidden>x</kbd>
        </small>
      )}
    </button>
  );
  if (!next) return button;
  return (
    <Tip
      title={`Swap to ${inWords(next.name)}`}
      hotkey="x"
      cost="Free"
      text={`${next.damage[0]}–${next.damage[1]} damage${"magazine" in next ? `, ${you.loaded[other]} of ${next.magazine} loaded` : ""}.`}
      side="right"
    >
      {button}
    </Tip>
  );
}

/** What is up, whoever it is on, and what would come of it. */
export function TargetCard({ game }: { game: Controller }) {
  const { at, busy, using, aimAt } = game;
  if (busy) return null;
  if (at.mode === "aim") return <Aiming game={game} />;
  if (at.mode === "thing") return <Rigging game={game} />;
  if (at.mode === "throw") return <Throwing game={game} />;
  if (at.mode === "load") return <Loading game={game} />;
  if (at.mode === "item") return using && <Carrying game={game} gear={using} />;
  if (using?.needs === "square")
    return (
      <p className="sk-hint">
        {using.hint} <button onClick={() => aimAt(null)}>Never mind</button>
      </p>
    );
  return using ? <Using game={game} gear={using} /> : null;
}

/** What there is to put in the gun they have out. One click, and it is in. */
function Loading({ game }: { game: Controller }) {
  const { at, act, aimAt, point, state } = game;
  const you = youIn(state);
  const gun = gunOf(gunIn(you)!);
  const now = inLoad(state, at);
  const [in_, left] = [inGun(you), you.loaded[you.gun]!];
  const kinds = loads(state);
  const load = (id = now) => id && void act({ kind: "reload", with: id });
  return (
    <section className="sk-target" aria-label={`Reloading the ${inWords(gun.name)}`}>
      <div className="sk-who">
        <h2>{gun.name}</h2>
        <p>{left ? `${left} of ${gun.magazine} left, ${inWords(roundOf(in_).name)}` : "Empty"}</p>
        {gun.slow && <p className="sk-cover">Takes the whole turn</p>}
      </div>
      <div
        className="sk-ways"
        data-many={kinds.length > 4 || undefined}
        role="group"
        aria-label="What to load"
      >
        {kinds.map(({ id, n, why }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === now}
            disabled={!!why}
            title={why ?? undefined}
            onPointerEnter={() => !why && point({ round: id })}
            onFocus={() => point({ round: id })}
            onClick={() => load(id)}
          >
            <span>{roundOf(id).name}</span>
            <small>{Number.isFinite(n) ? `×${n}` : "Plenty"}</small>
          </button>
        ))}
        {now && <p>{roundOf(now).what}</p>}
      </div>
      <button className="sk-fire" disabled={!now} onClick={() => load()}>
        Load <kbd aria-hidden>Enter</kbd>
      </button>
      <button className="sk-side" onClick={() => aimAt(null)} aria-label="Never mind">
        ×
      </button>
    </section>
  );
}

/** A detail from the known target's live wardrobe. Use the same actor as
 * the board, including when control has passed to a teammate. */
function TargetPortrait({ game, id }: { game: Controller; id: string }) {
  const node = useRef<HTMLCanvasElement>(null);
  const actor = trueId(game.state, id);
  const { troupe } = game.director;
  useEffect(() => {
    return node.current ? troupe.poseForTarget(actor, node.current) : undefined;
  }, [troupe, actor]);
  return (
    <canvas
      key={actor}
      ref={node}
      aria-hidden="true"
      className="sk-target-face"
      width={112}
      height={128}
    />
  );
}

/** What is in their pockets, and what one of them would do. */
function Carrying({ game, gear }: { game: Controller; gear: Gear }) {
  const { at, state, items, pickItem, go, aimAt } = game;
  const [over, setOver] = useState<Gear | null>(null);
  const foe = at.person ? state.fighters[at.person] : undefined;
  const shot = foe && gearShot(state, foe, gear, null, at.luck);
  const ready = gearAction(gear, at);
  const shown = over ?? gear;
  return (
    <section className="sk-target" aria-label="What you are carrying">
      <div className="sk-who">
        {foe && <TargetPortrait game={game} id={foe.id} />}
        <h2>{foe ? nameOf(foe) : gear.name}</h2>
        <p>{foe ? gear.name : gear.cost}</p>
        <p className="sk-cover">
          {foe
            ? told(state, foe)
            : gear.needs === "square"
              ? ready
                ? "There"
                : gear.hint
              : `${youIn(state).hp} HP`}
        </p>
      </div>
      <div
        className="sk-ways"
        data-many={items.length > 4 || undefined}
        role="group"
        aria-label="Which of them"
      >
        {items.map((it) => {
          const { what, why, needs, left } = it;
          const on = what === gear.what;
          const best = needs === "person" && !why && (on ? shot : null);
          return (
            <button
              key={what}
              type="button"
              aria-pressed={on}
              aria-disabled={!!why || undefined}
              title={why ?? undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && setOver(it)}
              onPointerLeave={() => setOver(null)}
              onClick={() =>
                // Nothing to point it at, and what it does is there to read: one click.
                needs === "nothing" && !why && (on || over?.what === what)
                  ? void game.act(it.can[0]!)
                  : pickItem(what!)
              }
            >
              <span>{it.name}</span>
              {best ? (
                <>
                  <strong>{best.tenths * 10}%</strong>
                  {best.damage && (
                    <small data-kills={(!best.lasts && best.damage[0] >= foe!.hp) || undefined}>
                      {best.damage[0]}–{best.damage[1]}
                      {best.lasts && " a turn"}
                    </small>
                  )}
                </>
              ) : (
                <small>{left ? `×${left}` : "Used up"}</small>
              )}
            </button>
          );
        })}
        <p>
          {over?.why && over.left ? `${over.why} ` : ""}
          {shown.does}
          {shown.cost !== "1 action" && ` ${shown.cost}.`}
        </p>
      </div>
      <button className="sk-fire" disabled={!ready} onClick={() => go()}>
        {gear.verb} <kbd aria-hidden>Enter</kbd>
      </button>
      <button className="sk-side" onClick={() => aimAt(null)} aria-label="Never mind">
        ×
      </button>
      <Luck game={game} />
      {shot?.odds && <Why odds={shot.odds} />}
    </section>
  );
}

/** Which of their grenades it is, and what it does. */
function Throwing({ game }: { game: Controller }) {
  const { at, act, aimAt, point, state } = game;
  const now = inThrow(state, at);
  const { name, what } = grenadeOf(now);
  return (
    <section className="sk-target" aria-label="Throwing a grenade">
      <div className="sk-who">
        <h2>{name}</h2>
        <p>{at.tile ? "It lands there" : "Pick where it lands"}</p>
      </div>
      <div
        className="sk-ways"
        data-many={bagged(state.grenades).length > 4 || undefined}
        role="group"
        aria-label="Which grenade"
      >
        {bagged(state.grenades).map(({ id, n }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === now}
            onClick={() => point({ what: id })}
          >
            <span>{grenadeOf(id).name}</span>
            <small>×{n}</small>
          </button>
        ))}
        <p>{what}</p>
      </div>
      <button
        className="sk-fire"
        disabled={!at.tile || !!game.refuse(throwAt(state, at, at.tile))}
        onClick={() => at.tile && void act(throwAt(state, at, at.tile))}
      >
        {grenadeOf(now).flat ? "Fire" : "Throw"} <kbd aria-hidden>Enter</kbd>
      </button>
      <button className="sk-side" onClick={() => aimAt(null)} aria-label="Never mind">
        ×
      </button>
    </section>
  );
}

/** Whoever is being aimed at: the ways to shoot them, and what each is worth. */
function Aiming({ game }: { game: Controller }) {
  const { at, nextTarget, state, setWay, refuse, shoot } = game;
  const foe = at.person ? state.fighters[at.person] : undefined;
  if (!foe || foe.down) return null;
  const you = youIn(state);
  const gun = gunIn(you);
  if (!gun) return null;
  // What is not there to be aimed at is not offered. What is behind a shield is, crossed out.
  const ways = waysToTry(state, foe).map((how) => ({
    why: refuse({ kind: "shoot", targetId: foe.id, how }),
    ...shotAt(state, foe, how, at.luck)!,
  }));
  /** What is on their back is not the same thing on everybody's. */
  const named = (how: Way) => (how === "tank" && foe.boss ? BOX : WAYS[how]);
  const way = wayOn(state, foe, at.way);
  const shot = ways.find((w) => w.how === way) ?? ways[0]!;
  const held = shielded(state, foe);
  const { odds } = shot;
  const loaded = inGun(you);
  const also = alsoIn(state, shot.also);
  const empty = you.loaded[you.gun]! < 1;
  return (
    <section className="sk-target" aria-label={`Aiming at ${nameOf(foe)}`}>
      <button className="sk-side" onClick={() => nextTarget(-1)} aria-label="Previous target">
        ‹
      </button>
      <div className="sk-who">
        <TargetPortrait game={game} id={foe.id} />
        <h2>{nameOf(foe)}</h2>
        <p>{game.cast(foe, state.who).does}</p>
        <p className="sk-cover" data-open={odds?.shield === "none" || undefined}>
          {held
            ? odds
              ? "Shield up. Only the legs show"
              : shot.why
            : odds
              ? state.lit
                ? "Lit up, nowhere to hide"
                : showing(odds, foe)
              : "No line to them from here"}
          {foe.staggered && " · Staggered"}
        </p>
      </div>
      {odds && (
        <div className="sk-ways" data-shots role="group" aria-label="Where to shoot them">
          {ways.map((w) => (
            <button
              key={w.how}
              type="button"
              aria-pressed={w === shot}
              disabled={!!w.why}
              onClick={() => setWay(w.how)}
              title={w.why ?? undefined}
            >
              <span>{named(w.how).name}</span>
              <strong>{w.odds ? `${w.odds.tenths * 10}%` : "–"}</strong>
              <small data-kills={(w.odds && w.kills) || undefined}>
                {w.odds ? (w.each[1] ? `${w.each[0]}–${w.each[1]}` : w.besides) : "Shield"}
                {w.odds && w.rounds > 1 && ` ×${w.rounds}`}
                {w.odds && !!w.each[1] && roundOf(loaded).dose && " a turn"}
              </small>
            </button>
          ))}
          <p>
            {named(shot.how).does(gun)}
            {loaded !== takesOf(gun)[0] &&
              ` ${roundOf(loaded).name}: ${inWords(roundOf(loaded).what)}`}
            {also && <em className="sk-also"> And {also}.</em>}
          </p>
        </div>
      )}
      <button className="sk-fire" disabled={!odds || !!shot.why} onClick={() => shoot(foe.id)}>
        {empty ? "Empty" : "Fire"} <kbd aria-hidden>Enter</kbd>
      </button>
      <button className="sk-side" onClick={() => nextTarget(1)} aria-label="Next target">
        ›
      </button>
      <Luck game={game} />
      {odds && <Why odds={odds} />}
    </section>
  );
}
/** Everything a chance is made of, for whoever asks. */
function Why({ odds }: { odds: Odds }) {
  return (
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
  );
}
/** Leaning on it before the die is rolled. What goes on this does not come back until the job
 * is over, and it is the same Luck that goes on anything else they try. */
function Luck({ game }: { game: Controller }) {
  const { at, state, using, press } = game;
  const luck = luckOn(state, at, using);
  if (!luck || state.lent || (!luck.left && !state.setup)) return null;
  const on = Math.min(at.luck, luck.most);
  return (
    <div className="sk-luck" role="group" aria-label="Luck" data-on={on > 0 || undefined}>
      <span>Luck</span>
      <button type="button" onClick={() => press(-1)} disabled={!on} aria-label="Less Luck">
        −
      </button>
      <span className="sk-luck-left" role="img" aria-label={`${on} of ${luck.left} on this`}>
        {Array.from({ length: luck.left }, (_, i) => (
          <i key={i} data-on={i < on || undefined} />
        ))}
        {!luck.left && <small>None left</small>}
      </span>
      <button
        type="button"
        onClick={() => press(1)}
        disabled={on >= luck.most}
        aria-label="More Luck"
      >
        +
      </button>
      {on ? <strong>+{luck.adds * 10}%</strong> : <kbd aria-hidden>u</kbd>}
    </div>
  );
}

/** Something only this one can do, with somebody picked to do it to. */
function Using({ game, gear }: { game: Controller; gear: Gear }) {
  const { at, state, nextTarget, choose, go } = game;
  const foe = at.person ? state.fighters[at.person] : undefined;
  const does = foe && gearShot(state, foe, gear, at.how, at.luck);
  const others = gear.can.filter((a) => a.targetId && a.targetId !== at.person).length > 0;
  const arms = gear.id === "strike" && foe ? (state.arms ?? []) : [];
  const { blade } = youIn(state);
  const both = gear.id === "pair" && foe && pairWith(state) ? pairOdds(state, foe.id) : null;
  return (
    <section className="sk-target" aria-label={gear.name}>
      {others && at.how !== "patch" && (
        <button className="sk-side" onClick={() => nextTarget(-1)} aria-label="Previous target">
          ‹
        </button>
      )}
      <div className="sk-who">
        {foe && <TargetPortrait game={game} id={foe.id} />}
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
                <span>{roleWay(how, state).name}</span>
                {(gear.left ?? 0) > 1 && <small>Takes {usesOf(how, state.rank)}</small>}
              </button>
            );
          })}
          {at.how && <p>{roleWay(at.how, state).does}</p>}
        </div>
      )}
      {arms.length > 1 && (
        <div className="sk-ways" role="group" aria-label="What with">
          {arms.map((arm) => {
            const { odds, damage } = blowAt(state, foe!, arm.blade, at.luck)!;
            return (
              <button
                key={arm.blade}
                type="button"
                aria-pressed={arm.blade === blade}
                onClick={() =>
                  arm.blade !== blade && void game.act({ kind: "swap", to: arm.blade })
                }
              >
                <span>{bladeOf(arm.blade).name}</span>
                <strong>{odds.tenths * 10}%</strong>
                <small data-kills={damage[0] >= foe!.hp || undefined}>
                  {damage[0]}–{damage[1]}
                </small>
              </button>
            );
          })}
          <p>{bladeDoes(blade!, state)}</p>
        </div>
      )}
      {both && (
        <dl className="sk-figures">
          {both.theirs !== undefined && (
            <div>
              <dt>{nameOf(pairWith(state)!)}</dt>
              <dd>{both.theirs * 10}%</dd>
            </div>
          )}
          <div>
            <dt>Then you</dt>
            <dd>{(both.yours ?? 0) * 10}%</dd>
          </div>
        </dl>
      )}
      {does && arms.length < 2 && (
        <dl className="sk-figures">
          <div>
            <dt>Chance</dt>
            <dd>{does.tenths * 10}%</dd>
          </div>
          {does.damage && (
            <div>
              <dt>Damage</dt>
              <dd data-kills={(foe && does.damage[0] >= foe.hp) || undefined}>
                {does.damage[0] === does.damage[1]
                  ? does.damage[0]
                  : `${does.damage[0]}–${does.damage[1]}`}
              </dd>
            </div>
          )}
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
      <Luck game={game} />
      {does?.odds && <Why odds={does.odds} />}
    </section>
  );
}
const told = (state: Controller["state"], foe: Controller["state"]["fighters"][string]) =>
  `${foe.hp} HP, ${Math.round(metresOf(youIn(state).tile, foe.tile))} metres away`;
const SHIELD = {
  none: "In the open",
  half: "Behind half cover",
  full: "Behind full cover",
} as const;
/** How much of them there is to hit, and what makes a bad hit of it where that is worth saying. */
const showing = (odds: Odds, { hunkered, dodging }: { hunkered: boolean; dodging: boolean }) => {
  const from = bitesFrom(odds, hunkered || dodging);
  return `${SHIELD[odds.shield]}${from < 10 ? `: critical on ${from} or better` : ""}`;
};
