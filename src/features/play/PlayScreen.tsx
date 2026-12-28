/**
 * The two screens Life does not have: a fight on the older board, and the wrap-up when a job
 * is over or a life is. Everything else happens on `LifeScreen`.
 */
import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import {
  armorStoppedHit,
  eventsForThisJob,
  readAttackEventData,
  readWalkOnsEventData,
} from "@/engine";
import { Button } from "@/components/ui/button";
import type { CampaignEvent } from "@/lib/backend";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import { portraitById, portraitArt } from "@/features/chargen/art";
import { MapButton } from "@/features/atlas/MapButton";
import { climbNews } from "@/features/campaign/climbNews";
import { injuryName } from "@/features/campaign/injury";
import {
  clippingsFor,
  frameOfCurrentJob,
  storyEndOfCurrentJob,
} from "@/features/campaign/previously";
import { NpcText } from "@/features/cast/NpcText";
import { WalkOnStrip } from "@/features/cast/WalkOnStrip";
import { DowntimePanel } from "@/features/downtime/DowntimePanel";
import { ScreamsheetItem } from "@/features/status/ScreamsheetItem";
import { StatusStrip } from "@/features/status/StatusRail";
import { statusView } from "@/features/status/statusModel";
import { openingAttackIntentFrom } from "./attackPrompt";
import { CampaignHeader } from "./CampaignHeader";
import type { RollRecord } from "./checkPrompt";
import { ClosingFrameCard, StoryEndCard } from "./ClosingFrameCard";
import { CombatBoard } from "./CombatBoard";
import { CombatCard } from "./CombatCard";
import { compactCombatFeedback } from "./combatFeedback";
import { CombatOpeningRecap } from "./CombatOpeningRecap";
import { PLAYBACK_PACES } from "./combatPlayback";
import { DeathSaveCard } from "./DeathSaveCard";
import { raisedWeapon } from "./encounterModel";
import { IpTallyCard } from "./IpTallyCard";
import { MobileStatusBar } from "./mobileShell";
import { ObituaryCard } from "./ObituaryCard";
import type { PlayBundle } from "./playBundleOps";
import { RollLine } from "./RollLine";
import {
  settlementFrom,
  settlementWoundText,
  SETTLEMENT_EVENT,
  wasShorted,
} from "./settlementReport";
import { SheetDrawer } from "./SheetDrawer";
import { usePlay } from "./usePlay";

function EventBlock({ event }: { event: CampaignEvent }) {
  const summary = event.summary ?? "";
  const text = event.type === SETTLEMENT_EVENT ? settlementWoundText(summary) : summary;
  switch (event.type) {
    case "player_input":
      return (
        <p className="border-l-2 border-accent/60 pl-3 text-sm italic text-accent">&gt; {text}</p>
      );
    case "gm_narration":
    case "life_narration":
      return (
        <div className="space-y-2">
          <p className="whitespace-pre-wrap text-[15px] leading-7 text-foreground sm:text-sm sm:leading-relaxed">
            <NpcText text={text} />
          </p>
          <WalkOnStrip walkOns={readWalkOnsEventData(event.data)} />
        </div>
      );

    case "inventory_changed":
      return (
        <p role="status" className="font-mono text-xs text-accent">
          {text}
        </p>
      );
    case "skill_check":
      return <RollLine event={event} text={text} />;
    case "attack":
    case "death_save":
      return (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-accent">◆</span> {text}
          {event.type === "attack" && armorStoppedHit(readAttackEventData(event.data)) && (
            <strong className="text-accent"> · Hit stopped by armor</strong>
          )}
        </p>
      );
    case "oracle_roll":
      // An oracle the player is allowed to watch: the die that decided the
      // shape of the job, shown once the job is over.
      return (
        <p className="font-mono text-xs text-muted-foreground/80">
          <span className="text-muted-foreground">⚄</span> {text}
        </p>
      );
    // Rows the log has no business printing. They are listed rather than left
    // to the default branch because that branch renders anything it does not
    // recognise, which would make a new one of these leak by omission.
    //
    // A secret oracle roll is written the moment it happens and shown to
    // nobody. The prompts are plumbing: each exists so a dice card can render,
    // and the card is already on the screen — printed as well, they read as a
    // running commentary of every target the player considered, three lines
    // deep after three clicks. What actually happened arrives as the roll that
    // resolves them, which is printed.
    case "oracle_secret":
    case "check_prompt":
    case "attack_prompt":
    case "death_save_prompt":
      return null;
    case "beat_advanced":
      return (
        <p className="my-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          — {text} —
        </p>
      );
    default:
      return <p className="font-mono text-xs text-muted-foreground">{text}</p>;
  }
}

function NarrativeLog({ events }: { events: CampaignEvent[] }) {
  return (
    <div className="space-y-3 border border-border bg-card/40 p-4">
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">Night City holds its breath…</p>
      ) : (
        events.map((e) => <EventBlock key={e.id} event={e} />)
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </p>
  );
}

function CharacterPanel({
  bundle,
  luck,
}: {
  bundle: PlayBundle;
  luck: { remaining: number; max: number };
}) {
  const { character, vitals } = bundle;
  return (
    <section className="space-y-3 border border-border bg-card p-4">
      <div>
        <h2 className="text-lg font-bold leading-tight">{character.character.name}</h2>
        <p className="text-sm text-muted-foreground">
          {character.character.handle ? `"${character.character.handle}" · ` : ""}
          {character.character.role}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <Label>HP</Label>
          <p className="num text-lg font-bold">
            {vitals.hp_current}/{vitals.hp_max}
          </p>
        </div>
        <div>
          <Label>Wound</Label>
          <p className="text-sm font-semibold capitalize">{vitals.wound_state}</p>
          {bundle.injury && (
            <p className="text-xs font-semibold text-destructive">{injuryName(bundle.injury)}</p>
          )}
        </div>
        <div>
          <Label>Humanity</Label>
          <p className="num text-lg font-bold">
            {vitals.humanity_current}/{vitals.humanity_max}
          </p>
        </div>
      </div>
      {luck.max > 0 && (
        <div>
          <Label>Luck</Label>
          <div className="flex items-center gap-2">
            <p className="num text-lg font-bold">
              {luck.remaining}/{luck.max}
            </p>
            <div className="flex flex-wrap gap-1" aria-hidden>
              {Array.from({ length: luck.max }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full ${
                    i < luck.remaining ? "bg-accent" : "bg-border"
                  }`}
                />
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Refills with each new job</p>
        </div>
      )}
      <div>
        <Label>Eurobucks</Label>
        <p className="num text-base font-bold">{vitals.eurobucks}eb</p>
      </div>
    </section>
  );
}

/**
 * What is closing in, during the job it might close in on. Only clocks with
 * something on them: an empty dial is not pressure, it is furniture.
 */
function PressurePanel({ pressure }: { pressure: PlayBundle["pressure"] }) {
  const live = pressure.filter((p) => !p.clock.hidden && p.clock.filled > 0);
  if (live.length === 0) return null;
  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        Pressure
      </p>
      {live.map(({ clock }) => (
        <div key={clock.key}>
          <p className="flex justify-between text-sm">
            <span>{clock.label}</span>
            <span className="num font-mono text-xs text-muted-foreground">
              {clock.filled}/{clock.segments}
            </span>
          </p>
          <div className="mt-1 flex gap-1" aria-hidden>
            {Array.from({ length: clock.segments }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 ${i < clock.filled ? "bg-destructive" : "bg-border"}`}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/**
 * One rolled die, collapsed.
 *
 * `22 vs 15 · HIT` by default, opening to `8 + REF 8 + Handgun 6` and what the
 * hit cost. Length is earned: the player wants to know whether it landed far
 * more often than they want to audit the addition, and burying the first in the
 * second is how a roll log stops being read at all.
 */
function RollRow({ roll }: { roll: RollRecord }) {
  const [open, setOpen] = useState(false);
  const verdict = roll.success === null ? "—" : roll.success ? "HIT" : "MISS";
  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={roll.detail.length === 0}
        aria-expanded={open}
        className="flex w-full items-baseline justify-between gap-2 text-left text-sm disabled:cursor-default"
      >
        <span className="truncate">
          {roll.skillName}
          {roll.opposedBy ? (
            <span className="text-muted-foreground"> vs {roll.opposedBy}</span>
          ) : null}
        </span>
        <span className="num shrink-0 font-mono text-xs text-muted-foreground">
          {roll.total}
          {roll.dv !== null ? ` vs ${roll.dv}` : ""}{" "}
          <span
            className={
              roll.critical ? "text-neon-pink" : roll.success ? "text-accent" : "text-destructive"
            }
          >
            {verdict}
          </span>
        </span>
      </button>
      {open && roll.detail.length > 0 && (
        <div className="mt-1 space-y-0.5 border-l border-border/60 pl-2">
          {roll.detail.map((line, i) => (
            <p key={i} className="font-mono text-[11px] leading-snug text-muted-foreground">
              {line}
            </p>
          ))}
        </div>
      )}
    </li>
  );
}

function RollHistory({ rolls }: { rolls: RollRecord[] }) {
  if (rolls.length === 0) return null;
  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <Label>Rolls · {rolls.length}</Label>
      <ul className="space-y-1">
        {rolls.map((r) => (
          <RollRow key={r.id} roll={r} />
        ))}
      </ul>
    </section>
  );
}

/**
 * What the job cost, itemised.
 *
 * Shown because a number that silently changed teaches nothing: seeing which
 * observations the engine read off the ledger is what makes the pressure feel
 * earned rather than arbitrary.
 */
function SettlementReport({
  events,
  shownInTally,
}: {
  events: CampaignEvent[];
  shownInTally?: string | undefined;
}) {
  const view = settlementFrom(events);
  if (!view) return null;

  return (
    <section className="space-y-2 border border-border bg-card/50 p-3">
      {view.approach && view.approach !== shownInTally && (
        <div className="border-l-2 border-primary pl-3">
          <Label>Your part</Label>
          <p className="text-sm">{view.approach}</p>
        </div>
      )}
      <Label>What the job cost</Label>

      {view.payment && (
        <p className={`num text-sm ${wasShorted(view) ? "text-destructive" : ""}`}>
          {view.payment.key === "forgone"
            ? `${view.payment.agreed}eb fee forgone`
            : `${view.payment.paid}eb paid`}
          {wasShorted(view) && (
            <span className="text-muted-foreground"> of {view.payment.agreed}eb agreed</span>
          )}
        </p>
      )}

      {(view.mechanical.hp ||
        view.mechanical.armor.length > 0 ||
        view.mechanical.ammunition.length > 0 ||
        view.mechanical.criticalInjuries > 0) && (
        <div className="space-y-1 text-sm text-muted-foreground">
          {view.mechanical.hp && (
            <p>
              HP {view.mechanical.hp.before} → {view.mechanical.hp.after}
              {view.mechanical.hp.lost > 0 ? ` (−${view.mechanical.hp.lost})` : ""}
            </p>
          )}
          {view.mechanical.armor.map((armor) => (
            <p key={armor.location}>
              {armor.location === "head" ? "Head" : "Body"} armor {armor.before} → {armor.after}
            </p>
          ))}
          {view.mechanical.ammunition.map((ammo) => (
            <p key={ammo.inventoryId}>
              {ammo.weapon}: {ammo.spent} rounds spent, {ammo.after} loaded
            </p>
          ))}
          {view.mechanical.criticalInjuries > 0 && (
            <p>{view.mechanical.criticalInjuries} critical injuries suffered</p>
          )}
        </div>
      )}

      {view.lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {view.fought
            ? "Whatever the city noticed, it noticed at the time."
            : "Nothing the city noticed."}
        </p>
      ) : (
        <ul className="space-y-1">
          {view.lines.map((line) => (
            <li key={line.observation} className="text-sm">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
                {line.count > 1 ? `${line.count}× ` : ""}
                {line.observation}
              </span>{" "}
              <span className="text-muted-foreground">— {line.because || line.meaning}</span>
            </li>
          ))}
        </ul>
      )}

      {view.pressure.length > 0 && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {view.pressure.map((change) => (
            <li key={`${change.kind}-${change.key}`}>
              {change.label}: {change.before} → {change.after}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * What the job did for their name: the deed, Reputation before and after, and
 * the work fixers will offer now. Settlement is where these move, so this is
 * the one screen that sees them change; the return to Life writes the same
 * news into the log.
 */
function NameReport({ bundle }: { bundle: PlayBundle }) {
  const news = climbNews({
    events: bundle.climbEvents,
    jobsFinished: bundle.tally.jobsFinished,
    npcs: bundle.npcs,
  });
  if (!news) return null;
  return (
    <section className="space-y-1 border border-border bg-card/50 p-3">
      <Label>What it did for your name</Label>
      {news.lines.map((line) => (
        <p
          key={line.text}
          className={line.tone === "good" ? "text-sm font-semibold text-accent" : "text-sm"}
        >
          {line.tone === "good" ? "▲ " : ""}
          {line.text}
        </p>
      ))}
    </section>
  );
}

function IpPanel({ play }: { play: ReturnType<typeof usePlay> }) {
  return (
    <IpTallyCard
      heading="declare how you played"
      awarded={play.ipAwarded}
      tally={play.ipTally}
      busy={play.ipBusy}
      error={play.ipError}
      onTally={play.tallyIp}
    />
  );
}

function WrapUpCard({
  bundle,
  status,
  play,
}: {
  bundle: PlayBundle;
  status: string;
  play: ReturnType<typeof usePlay>;
}) {
  const died = status === "died";
  if (died) {
    // A death is the end of the run, so it gets the page the run deserves
    // rather than the box a finished job gets. The Improvement Points and the
    // settlement stay: they are the same bookkeeping, and not this card's to drop.
    return (
      <div className="space-y-4">
        <ObituaryCard bundle={bundle} />
        <SettlementReport events={bundle.events} shownInTally={play.ipTally?.judgement.reason} />
        <IpPanel play={play} />
      </div>
    );
  }
  const summary = [...bundle.events]
    .reverse()
    .find((e) => e.type === "mission_completed" || e.type === "campaign_ended");
  const objectives = bundle.runtime?.objectives ?? [];
  // How THIS job ended, read back from the receipt the settlement wrote.
  const frame = frameOfCurrentJob({ events: bundle.events, settled: bundle.climbEvents });
  const end = storyEndOfCurrentJob({ events: bundle.events, settled: bundle.climbEvents });
  // What the city is going to print about it: the cutting, from the same receipt.
  const clippings = clippingsFor({
    events: bundle.events,
    settled: bundle.climbEvents,
    handle: bundle.character.character.handle?.trim() || bundle.character.character.name,
  });
  return (
    <section className="space-y-3 border border-accent bg-accent/5 p-4">
      <Label>{end ? "Job closed" : "Job complete"}</Label>
      {end && <StoryEndCard end={end} says={summary?.summary ?? ""} />}
      {frame && <ClosingFrameCard frame={frame} />}
      {clippings.length > 0 && (
        <section className="space-y-2" aria-label="What the Screamsheet will say">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            The Screamsheet
          </p>
          {clippings.map((item) => (
            <ScreamsheetItem key={item.key} item={item} clipping />
          ))}
        </section>
      )}
      {summary && !end && <p className="text-sm">{summary.summary}</p>}
      {!end && objectives.length > 0 && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {objectives.map((o) => (
            <li key={o.id}>
              {o.status === "done" ? "✓" : o.status === "failed" ? "✕" : "•"} {o.text}
            </li>
          ))}
        </ul>
      )}
      <p className="num text-sm">
        Eurobucks: <span className="font-bold">{bundle.vitals.eurobucks}eb</span> · HP{" "}
        {bundle.vitals.hp_current}/{bundle.vitals.hp_max}
      </p>
      <SettlementReport events={bundle.events} shownInTally={play.ipTally?.judgement.reason} />
      <NameReport bundle={bundle} />
      {/* Leave the sticky status bar and radio above the IP controls. */}
      <div
        id="aftermath-ip"
        className="scroll-mt-[calc(3.5rem+env(safe-area-inset-top))] lg:scroll-mt-2"
        tabIndex={-1}
      >
        <IpPanel play={play} />
      </div>
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          The run continues — your eurobucks, wounds and gear carry over. Take the downtime here if
          you want it, then go back to the street. The next job has to find you.
        </p>
        <DowntimePanel campaignId={bundle.campaign.id} character={bundle.character} />
        {play.ipAwarded === null && (
          <p id="street-requirement" className="text-sm">
            <a href="#aftermath-ip" className="font-bold text-primary underline">
              Tally IP
            </a>{" "}
            before returning to the street.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            aria-describedby={play.ipAwarded === null ? "street-requirement" : undefined}
            onClick={() => play.backToLife()}
            disabled={play.backToLifeBusy || play.ipAwarded === null}
            title={
              play.ipAwarded === null
                ? "Tally this session's Improvement Points first"
                : "Return to life between jobs"
            }
          >
            {play.backToLifeBusy ? "Heading out…" : "Back to the street"}
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/roster">Back to the roster</Link>
          </Button>
        </div>
        {play.backToLifeError && (
          <p className="text-sm text-destructive">{play.backToLifeError.message}</p>
        )}
      </div>
    </section>
  );
}

export function PlayScreen({ campaignId }: { campaignId: string }) {
  const play = usePlay(campaignId);
  const appearance = play.bundle?.character.character;
  const generatedPortrait = usePortraitUrl(appearance?.portrait_path);
  const savedPortrait = appearance?.portrait_id ? portraitById(appearance.portrait_id) : null;
  const playerPortrait =
    generatedPortrait ?? (savedPortrait ? portraitArt(savedPortrait).src : null);
  // The board and attack card share this selection. The saved attack prompt
  // still takes precedence while a roll is pending.
  const [weaponId, setWeaponId] = useState<string | null>(null);
  const weaponStorageKey = play.encounter ? `nct.combat.weapon.${play.encounter.id}` : null;
  useLayoutEffect(() => {
    let savedWeaponId: string | null = null;
    try {
      if (weaponStorageKey) savedWeaponId = window.localStorage.getItem(weaponStorageKey);
    } catch {
      // Use the usual weapon default when browser storage is unavailable.
    }
    setWeaponId(savedWeaponId);
  }, [weaponStorageKey]);
  const [rollingAttack, setRollingAttack] = useState(false);
  const [mapEncounter, setMapEncounter] = useState<string | null>(null);
  const readingMap = mapEncounter !== null && play.encounter?.id === mapEncounter;

  const locked =
    rollingAttack || play.busy || Boolean(play.actionError) || Boolean(play.pendingDeathSave);
  const { ready, cancelTiming } = play.playback;
  useLayoutEffect(() => {
    if (play.actionError || !play.encounter) cancelTiming();
    else if (!locked) ready();
  }, [locked, play.encounter, play.actionError, ready, cancelTiming]);
  if (play.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading the campaign…</p>;
  }
  if (play.error) {
    return <p className="p-8 text-sm text-destructive">{play.error.message}</p>;
  }
  const bundle = play.bundle;
  if (!bundle) return null;
  const chips = [
    { label: "HP", value: `${bundle.vitals.hp_current}/${bundle.vitals.hp_max}` },
    { label: "Wound", value: bundle.vitals.wound_state },
    ...(bundle.injury ? [{ label: "Injury", value: injuryName(bundle.injury) }] : []),
    { label: "eb", value: `${bundle.vitals.eurobucks}` },
    ...(play.luck.max > 0
      ? [{ label: "Luck", value: `${play.luck.remaining}/${play.luck.max}` }]
      : []),
  ];

  /**
   * Where they stand, collapsed.
   *
   * Play already carries vitals, the scene, prompts and the combat board, so
   * the rail is a strip that opens on demand rather than three standing chips.
   * Clocks are deliberately NOT passed as commitments here: PressurePanel below
   * is their home on this screen, and saying it twice is worse than either.
   */
  const standing = statusView({
    campaign: bundle.campaign,
    vitals: bundle.vitals,
    character: bundle.character,
    situations: [],
    clocks: [],
    objectives: bundle.runtime?.objectives ?? [],
    missionTitle: bundle.mission?.title ?? null,
  });

  const rail = (
    <>
      <StatusStrip status={standing} />
      <CharacterPanel bundle={bundle} luck={play.luck} />
      <RollHistory rolls={play.rolls} />
      <PressurePanel pressure={bundle.pressure} />
    </>
  );

  if (play.encounter && play.finished !== "died") {
    const openingIntent = openingAttackIntentFrom(bundle.events, play.encounter);
    const requestedWeapons = openingIntent?.weapon
      ? (play.capability?.weapons.filter((weapon) => weapon.rangeType === openingIntent.weapon) ??
        [])
      : [];
    const selectedWeapon =
      play.pendingAttack?.weaponId ??
      (openingIntent?.weapon
        ? (requestedWeapons.find((weapon) => weapon.itemId === weaponId)?.itemId ??
          requestedWeapons.find((weapon) => !weapon.broken && (weapon.roundsLoaded ?? 0) > 0)
            ?.itemId ??
          requestedWeapons[0]?.itemId ??
          null)
        : weaponId);
    return (
      <CombatBoard
        key={play.encounter.id}
        covered={readingMap}
        playerPortrait={playerPortrait}
        live={play.encounter}
        capability={play.capability}
        title={bundle.campaign.name}
        objective="Contact"
        moveHistory={bundle.events}
        actionFailed={!!play.actionError}
        onHold={play.holdAction}
        onMoveTo={play.moveTo}
        onEndTurn={play.endTurn}
        onReload={play.reload}
        onAttack={play.callShot}
        shotChance={play.shotChance}
        onLeaveLifeFight={play.leave}
        weaponId={selectedWeapon}
        onWeaponId={(id) => {
          setWeaponId(id);
          try {
            if (weaponStorageKey) window.localStorage.setItem(weaponStorageKey, id);
          } catch {
            // The selection still applies for the current page.
          }
          if (openingIntent?.weapon && !requestedWeapons.some((weapon) => weapon.itemId === id))
            play.cancelShot();
        }}
        busy={locked}
        playback={play.playback.playing ? play.playback.frame : null}
        feedback={
          play.playback.lastFrame?.live.id === play.encounter.id &&
          (play.playback.playing || play.playback.lastFrame.kind !== "turn")
            ? compactCombatFeedback(play.playback.lastFrame)
            : undefined
        }
        feedbackDetail={
          play.playback.lastFrame?.live.id === play.encounter.id
            ? play.playback.lastFrame.text
            : undefined
        }
        openingRecap={<CombatOpeningRecap live={play.encounter} events={bundle.events} />}
        onSkipPlayback={play.playback.skip}
        statusText={
          play.actionError
            ? "Action not saved"
            : play.pendingDeathSave
              ? "Death save required"
              : play.pendingAttack && !play.combatBusy && !rollingAttack
                ? "Shot ready"
                : undefined
        }
        tools={
          <>
            <label className="combat-pace">
              Playback
              <select
                aria-label="Playback speed"
                value={play.playback.pace}
                onChange={(e) => play.playback.changePace(e.currentTarget.value)}
              >
                {PLAYBACK_PACES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            {(readingMap ||
              (!locked &&
                !play.combatBusy &&
                !play.pendingAttack &&
                !openingIntent &&
                !play.playback.locked &&
                play.capability?.turn.isPlayerTurn &&
                play.encounter.state.status === "active")) && (
              <MapButton
                bundle={bundle}
                tactical
                compact
                open={readingMap}
                onOpenChange={(open) => setMapEncounter(open ? play.encounter!.id : null)}
              />
            )}
            <SheetDrawer
              character={bundle.character}
              cashOnHand={bundle.vitals.eurobucks}
              inventory={bundle.inventory}
              cyberware={bundle.cyberware}
            />
          </>
        }
        openingRequest={
          openingIntent && !play.pendingAttack ? (
            <>
              <p>{openingIntent.input}</p>
              <p>
                {!play.capability?.turn.isPlayerTurn
                  ? "Initiative is resolving. Your opening request is saved."
                  : openingIntent.weapon && !requestedWeapons.length
                    ? "No carried pistol matches this request. Cancel to choose another weapon."
                    : "Choose a hostile target on the battlefield."}
              </p>
              <button className="underline" onClick={play.cancelShot} disabled={locked}>
                Cancel opening attack
              </button>
            </>
          ) : null
        }
        journal={
          <>
            <NarrativeLog events={bundle.events} />
            {rail}
          </>
        }
        dice={
          play.actionError ||
          (!play.playback.locked && (play.pendingAttack || play.pendingDeathSave)) ? (
            <>
              {play.actionError && (
                <div role="alert">
                  <p className="text-sm text-destructive">{play.actionError.message}</p>
                  {play.canRetry && (
                    <Button size="sm" onClick={play.retry} disabled={play.busy}>
                      Retry
                    </Button>
                  )}
                  {play.dismissCombatError && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={play.dismissCombatError}
                      disabled={play.busy}
                    >
                      Dismiss
                    </Button>
                  )}
                </div>
              )}
              {play.pendingAttack && !play.attackFailed && (
                <CombatCard
                  key={play.pendingAttack.eventId}
                  pending={play.pendingAttack}
                  character={bundle.character}
                  roll={(option, luckSpend) => {
                    const result = play.rollAttack(play.pendingAttack!, option, luckSpend);
                    setRollingAttack(true);
                    return result;
                  }}
                  onSettled={() => setRollingAttack(false)}
                  onCancel={play.cancelShot}
                  busy={locked}
                  capability={play.capability}
                  luckRemaining={play.luck.remaining}
                  weaponItemId={raisedWeapon(play.capability, selectedWeapon)?.itemId ?? null}
                />
              )}
              {play.pendingDeathSave && !play.deathFailed && (
                <DeathSaveCard
                  key={play.pendingDeathSave.eventId}
                  pending={play.pendingDeathSave}
                  roll={() => play.rollDeathSave(play.pendingDeathSave!)}
                  busy={play.deathBusy}
                />
              )}
            </>
          ) : null
        }
      />
    );
  }

  return (
    <div className="touch-play">
      <MobileStatusBar
        title={bundle.character.character.name}
        chips={chips}
        compactRadio={!!play.finished}
      >
        {rail}
      </MobileStatusBar>
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-3 lg:h-[calc(100dvh-3rem)]">
          <CampaignHeader
            title={bundle.campaign.name}
            subtitle={
              bundle.mission && (
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                  {bundle.mission.title}
                </p>
              )
            }
            className="lg:flex-none lg:bg-background"
            actions={
              <>
                <MapButton bundle={bundle} />
                <SheetDrawer
                  character={bundle.character}
                  cashOnHand={bundle.vitals.eurobucks}
                  inventory={bundle.inventory}
                  cyberware={bundle.cyberware}
                />
              </>
            }
          />
          <div className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {play.actionError && (
              <p role="alert" className="text-sm text-destructive">
                {play.actionError.message}
              </p>
            )}
            {play.finished && <WrapUpCard bundle={bundle} status={play.finished} play={play} />}
            <details>
              <summary className="cursor-pointer py-2 text-sm">How it went</summary>
              <NarrativeLog events={eventsForThisJob(bundle.events)} />
            </details>
          </div>
        </div>
        <aside className="hidden space-y-4 lg:block lg:h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:pr-1">
          {rail}
        </aside>
      </div>
    </div>
  );
}
