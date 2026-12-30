/** A fight in the game itself: the board of the test one, with the player's own character on it
 * and everybody the Game Master said was there. Every turn is written down as it is decided. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { goodOf } from "@/engine/homeRoom/goods";
import { mateIn, takeHome, type Skirmish } from "@/engine/skirmish";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import {
  recoverPanels,
  FightKeeper,
  loadFight,
  type CampaignFightData,
  type Keeping,
} from "./fightOps";
import { whatHappened } from "./fightReport";
import { resume } from "./fightState";
import { lifeCast } from "./lifeCast";
import { keep, remembered, SkirmishFight, useFightSound } from "./SkirmishFight";
import { FightMap } from "@/features/atlas/FightMap";
import { INJURY } from "./skirmishGear";

const KNOWN = "skirmish-known";

export function CampaignFight({
  campaignId,
  onHold,
  onOver,
}: {
  campaignId: string;
  /** Kept on screen until it has been read, whatever the campaign has moved on to. */
  onHold: () => void;
  onOver: () => void;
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
  const [readingMap, setReadingMap] = useState(false);
  const { sound, button } = useFightSound(readingMap);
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
  const mate = mateIn(saved.state);
  const companion = mate && fight.faces[live.data[mate.id]?.key ?? ""];
  const where = live.layout.arena.label;
  const trouble = <Trouble status={status} onRetry={() => void keeper.retry()} onAgain={onAgain} />;
  return (
    <main className="sk-screen">
      <h1 className="sr-only">Fight: {where}</h1>
      <SkirmishFight
        open={() => ({
          state: resume(live, saved),
          rng: Math.random,
          cast: lifeCast({ ...live, data: fight.castData }, fight.equipment),
        })}
        room={live}
        sound={sound}
        loading={where}
        covered={readingMap}
        corner={(canInspect) => (
          <div className="sk-corner">
            {(readingMap || (canInspect && status === "kept")) && (
              <FightMap campaignId={campaignId} open={readingMap} onOpenChange={setReadingMap} />
            )}
            {button}
            <Link to="/roster" className="sk-leave">
              Menu
            </Link>
          </div>
        )}
        face={picture ? <img src={picture} alt="" className="sk-own" /> : null}
        mateFace={companion ? <img src={companion} alt="" className="sk-own" /> : null}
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
            recovery={{ campaignId, day }}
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

export function Aftermath({
  state,
  fight,
  where,
  recovery,
  status = "kept",
  trouble,
  onOver,
}: {
  state: Skirmish;
  fight: Pick<CampaignFightData, "live" | "saved">;
  where: string;
  recovery?: { campaignId: string; day: number };
  status?: Keeping;
  trouble?: ReactNode;
  onOver: () => void;
}) {
  const go = useRef<HTMLButtonElement>(null);
  const [taking, setTaking] = useState<"offer" | "busy" | "failed">("offer");
  const panels = recovery ? takeHome(state, fight.live.id, recovery.day, where) : [];
  const collecting = useRef(false);
  const take = async () => {
    if (!recovery || status !== "kept" || collecting.current) return;
    collecting.current = true;
    setTaking("busy");
    try {
      await recoverPanels(recovery.campaignId, panels);
    } catch {
      collecting.current = false;
      setTaking("failed");
      return;
    }
    onOver();
  };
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
        {!!panels.length && (
          <p className="sk-memo-line">
            {panels.length === 1
              ? "Your Last Stop panel held."
              : panels.length + " Last Stop panels held."}{" "}
            Steve at the Shed can turn {panels.length === 1 ? "it" : "each one"} into a table for{" "}
            {goodOf("last_stop_table")!.price}eb.
          </p>
        )}
        {taking === "failed" && (
          <p role="alert" className="sk-memo-hurt">
            Couldn’t confirm pickup. Try again to check the same receipt.
          </p>
        )}
        <div className="sk-memo-go">
          {!!panels.length && (
            <button
              type="button"
              disabled={status !== "kept" || taking === "busy"}
              onClick={() => void take()}
            >
              <strong>
                {taking === "busy"
                  ? "Packing…"
                  : taking === "failed"
                    ? "Check pickup"
                    : panels.length === 1
                      ? "Recover panel"
                      : "Recover panels"}
              </strong>
              <span>Take to Steve’s Shed</span>
            </button>
          )}
          <button
            ref={go}
            type="button"
            data-first
            disabled={status !== "kept" || taking === "busy"}
            onClick={onOver}
          >
            <strong>
              {status === "keeping"
                ? "Saving…"
                : panels.length && taking === "offer"
                  ? "Leave behind"
                  : "Continue"}
            </strong>
          </button>
        </div>
      </article>
    </div>
  );
}
