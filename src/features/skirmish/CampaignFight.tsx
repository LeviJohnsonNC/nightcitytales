/** A fight in the game itself: the board of the test one, with the player's own character on it
 * and everybody the Game Master said was there. Every turn is written down as it is decided. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { counted, lifeFightId } from "@/engine";
import { youIn, type Skirmish } from "@/engine/skirmish";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import { initialsOf } from "@/features/cast/faceInitials";
import { FightKeeper, loadFight, type CampaignFightData, type Keeping } from "./fightOps";
import { resume, roundsIn, type SavedFight } from "./fightState";
import { lifeCast } from "./lifeCast";
import { keep, remembered, SkirmishFight, useFightSound } from "./SkirmishFight";
import { INJURY } from "./skirmishGear";

const KNOWN = "skirmish-known";

export function CampaignFight({
  campaignId,
  onHold,
  onOver,
  old,
}: {
  campaignId: string;
  /** Kept on screen until it has been read, whatever the campaign has moved on to. */
  onHold: () => void;
  onOver: () => void;
  /** The old board, for a fight that was started on it. */
  old: ReactNode;
}) {
  const { data, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["fight", campaignId],
    queryFn: () => loadFight(campaignId),
    // Nothing changes it but this screen, which already knows.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const kind = data?.kind;
  const does = useRef({ onHold, onOver });
  useLayoutEffect(() => {
    does.current = { onHold, onOver };
  });
  useEffect(() => {
    if (kind === "new") does.current.onHold();
    if (kind === "none") does.current.onOver();
  }, [kind]);
  if (kind === "old") return old;
  if (error)
    return (
      <p className="p-8 text-sm text-destructive" role="alert">
        {(error as Error).message}{" "}
        <button type="button" className="font-semibold underline" onClick={() => void refetch()}>
          Try again
        </button>
      </p>
    );
  if (data?.kind !== "new")
    return <p className="p-8 text-sm text-muted-foreground">Loading the fight…</p>;
  return (
    <Kept
      key={dataUpdatedAt}
      campaignId={campaignId}
      fight={data}
      onAgain={() => void refetch()}
      onOver={onOver}
    />
  );
}

function Kept({
  campaignId,
  fight,
  onAgain,
  onOver,
}: {
  campaignId: string;
  fight: CampaignFightData;
  onAgain: () => void;
  onOver: () => void;
}) {
  const { live, saved, day, portrait } = fight;
  const { sound, button } = useFightSound();
  const [status, setStatus] = useState<Keeping>("kept");
  const [keeper] = useState(() => new FightKeeper(campaignId, day, live, saved, setStatus));
  const [first] = useState(() => !remembered(KNOWN));
  const [moved, setMoved] = useState(false);
  // A page that was opened on a fight has not been touched yet, and may not make a sound.
  useEffect(() => {
    const on = () => sound.unlock();
    on();
    addEventListener("pointerdown", on, { once: true });
    addEventListener("keydown", on, { once: true });
    return () => {
      removeEventListener("pointerdown", on);
      removeEventListener("keydown", on);
    };
  }, [sound]);
  const generated = usePortraitUrl(portrait.path);
  const preset = portrait.id ? portraitById(portrait.id) : undefined;
  const picture = generated ?? (preset ? portraitArt(preset).src : null);
  const where = live.layout?.arena.label ?? "The fight";
  const trouble = <Trouble status={status} onRetry={() => void keeper.retry()} onAgain={onAgain} />;
  return (
    <main className="sk-screen">
      <h1 className="sr-only">Fight: {where}</h1>
      <SkirmishFight
        open={() => ({ state: resume(live, saved), rng: Math.random, cast: lifeCast(live) })}
        room={live}
        sound={sound}
        loading={where}
        face={
          picture ? (
            <img src={picture} alt="" className="sk-own" />
          ) : (
            <b className="sk-own">{initialsOf(youIn(saved.state).name ?? "")}</b>
          )
        }
        notice={
          <>
            {trouble}
            {first && !moved && saved.state.round === 1 && (
              <p className="sk-hint">
                Two actions a turn: move, shoot, or both. Pick the floor to move, or one of them to
                go for them.
              </p>
            )}
          </>
        }
        onTurned={(turned) => {
          setMoved(true);
          void keeper.keep(turned);
        }}
      >
        {(state) => (
          <Aftermath
            state={state}
            fight={fight}
            where={where}
            status={status}
            trouble={trouble}
            onOver={() => {
              keep(KNOWN, "yes");
              onOver();
            }}
          />
        )}
      </SkirmishFight>
      <div className="sk-corner">
        {button}
        <Link to="/roster" className="sk-leave">
          Menu
        </Link>
      </div>
    </main>
  );
}

/** Only when there is some. */
function Trouble({
  status,
  onRetry,
  onAgain,
}: {
  status: Keeping;
  onRetry: () => void;
  onAgain: () => void;
}) {
  if (status !== "stuck" && status !== "moved") return null;
  return (
    <p className="sk-trouble" role="alert">
      {status === "stuck"
        ? "Your last turn could not be saved."
        : "This fight has gone on in another window."}{" "}
      <button type="button" onClick={status === "stuck" ? onRetry : onAgain}>
        {status === "stuck" ? "Try again" : "Load it"}
      </button>
    </p>
  );
}

/** What it came to, for everybody who was in it. */
export function whatHappened(
  state: Skirmish,
  { live, saved }: { live: CampaignFightData["live"]; saved: Pick<SavedFight, "from"> },
) {
  const others = Object.values(state.fighters).filter((f) => live.state.combatants[f.id]);
  const who = (list: typeof others) =>
    counted(list.map((f) => ({ id: live.data[f.id]!.key, name: f.name ?? "Somebody" })));
  const [dead, down, ran] = [
    others.filter((f) => f.down && !f.gone && f.beyond),
    others.filter((f) => f.down && !f.gone && !f.beyond),
    others.filter((f) => f.gone),
  ];
  const { from } = saved;
  const you = youIn(state);
  const [had, has] = [from, state].map((_, i) =>
    from.guns.reduce(
      (n, g, k) => n + (i ? roundsIn(from, state, k) : g.magazine ? (g.loaded ?? g.magazine) : 0),
      i ? Math.floor(state.spare?.rounds ?? 0) : from.rounds.reduce((n, r) => n + r.n, 0),
    ),
  ) as [number, number];
  const { tally } = state;
  return {
    title: state.died
      ? "Flatlined"
      : state.outcome === "lost"
        ? "You went down"
        : state.outcome === "left"
          ? "You got out"
          : "You’re still standing",
    people: [
      dead.length && `Dead: ${who(dead)}.`,
      down.length && `Down: ${who(down)}.`,
      ran.length && `Ran: ${who(ran)}.`,
    ].filter((line) => !!line) as string[],
    tally: [
      ["Rounds", `${state.round}`],
      ...(tally.fired ? [["Shots landed", `${tally.hits} of ${tally.fired}`]] : []),
      ["Damage taken", `${tally.taken}`],
      ...(state.outcome === "lost" ? [] : [["You have left", `${you.hp} of ${you.hpMax} HP`]]),
      ...(had - has > 0 ? [["Ammunition spent", `${had - has}`]] : []),
      ...(from.sp && tally.struck
        ? [["Your armor", `${from.sp} SP, now ${Math.max(0, from.sp - tally.struck)}`]]
        : []),
    ] as [string, string][],
    injury: state.injury !== from.injury ? state.injury : null,
    // In Life the Game Master says where they come round, and what it cost them.
    after:
      state.outcome === "lost" && !state.died && !lifeFightId(live.origin)
        ? "You come round where you fell, on 1 HP. Whoever put you there has gone, and the job is still yours to finish."
        : null,
  };
}

export function Aftermath({
  state,
  fight,
  where,
  status = "kept",
  trouble,
  onOver,
}: {
  state: Skirmish;
  fight: Pick<CampaignFightData, "live" | "saved">;
  where: string;
  status?: Keeping;
  trouble?: ReactNode;
  onOver: () => void;
}) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  const { title, people, tally, injury, after } = whatHappened(state, fight);
  return (
    <div className="sk-memo-wrap sk-memo-late">
      <article className="sk-memo" data-lost={state.outcome === "lost" || undefined}>
        <header>
          <p>{where}</p>
        </header>
        <h2>{title}</h2>
        {people.map((line) => (
          <p key={line} className="sk-memo-line">
            {line}
          </p>
        ))}
        {after && <p className="sk-memo-line">{after}</p>}
        <dl className="sk-memo-tally">
          {tally.map(([name, much]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{much}</dd>
            </div>
          ))}
        </dl>
        {injury && !state.died && (
          <p className="sk-memo-hurt">
            <strong>{INJURY[injury].name}.</strong> {INJURY[injury].does} It stays with you until a
            ripperdoc sees to it.
          </p>
        )}
        {trouble}
        <div className="sk-memo-go">
          <button ref={go} type="button" data-first disabled={status !== "kept"} onClick={onOver}>
            <strong>{status === "keeping" ? "Saving…" : "Continue"}</strong>
          </button>
        </div>
      </article>
    </div>
  );
}
