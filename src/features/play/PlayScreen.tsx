import { CombatComposer } from "./combatBoard/CombatComposer";
import { FieldDialog } from "./combatBoard/FieldDialog";
import { LastCallBrief } from "./LastCallBrief";
import { battlefieldDebrief } from "./playBundleOps";
import {
  armorStoppedHit,
  readAttackEventData,
  GARAGE_HOLDOUT,
  lastCallSite,
  readRescueCombatEnd,
  isAuthoredCombatJob,
  isRunOpen,
  isSiteCombatBriefing,
  isSiteCombatClimax,
  RETRIEVAL_BEAT,
  readSceneCombatEnd,
} from "@/engine";
import { ExtractionRendezvous } from "./ExtractionRendezvousPanel";
import { authoredCombatResult, quietRetrieval } from "./authoredCombatJob";
import { SceneContact } from "@/features/scenes/SceneContact";
import { EvidenceDecision } from "./EvidenceDecision";
import { CombatOpeningRecap } from "./CombatOpeningRecap";
import { compactCombatFeedback } from "./combatFeedback";
import { openingAttackIntentFrom } from "./attackPrompt";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import { RollLine } from "./RollLine";
import { portraitById, portraitArt } from "@/features/chargen/art";
/**
 * The play screen: the narrative log and input in the center, with the
 * always-visible constructs (character vitals, the current scene + objectives +
 * choices, and the battlefield) alongside — all reading live campaign state.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CampaignEvent } from "@/lib/backend";
import { agreedMissionFee, eventsForThisJob, getSkill, resolveSkillId } from "@/engine";
import {
  operaActionForExit,
  operaAfterShowActions,
  operaEntryRoute,
  operaFirstLead,
  operaShowActions,
  NIGHT_AT_THE_OPERA,
} from "@/engine/missions/nightAtTheOpera";
import { JobScene } from "./JobScene";
import { CityTurns } from "@/features/life/CityTurns";
import { CharacterCard as LifeCharacterCard } from "@/features/life/hud/CharacterCard";
import { PeopleStrip } from "@/features/life/hud/PeopleStrip";
import { lifePeople } from "@/features/life/lifeModel";
import { formatMoney } from "@/features/status/statusModel";
import { JobStandoff } from "./JobStandoff";
import { LifeComposer } from "@/features/life/LifeComposer";
import { IpTallyCard } from "./IpTallyCard";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { GmSuggestedAction } from "@/features/gm/gmResponse";
import { CheckCard } from "./CheckCard";
import { CombatBoard } from "./CombatBoard";
import { PLAYBACK_PACES } from "./combatPlayback";
import { DispatchDialog } from "./combatBoard/DispatchDialog";
import { DecoyDialog } from "./combatBoard/DecoyDialog";
import { ShutterDialog } from "./combatBoard/ShutterControls";
import { SecurityDoorDialog } from "./combatBoard/SecurityDoorControls";
import { CombatCard } from "./CombatCard";
import { ObituaryCard } from "./ObituaryCard";
import { ClosingFrameCard, StoryEndCard } from "./ClosingFrameCard";
import { ScreamsheetItem } from "@/features/status/ScreamsheetItem";
import { clippingsFor } from "@/features/campaign/previously";
import { frameOfCurrentJob, storyEndOfCurrentJob } from "@/features/campaign/previously";
import { DeathSaveCard } from "./DeathSaveCard";

import { JobCard } from "./JobCard";
import { MapButton } from "@/features/atlas/MapButton";
import { CampaignHeader } from "./CampaignHeader";
import { SheetDrawer } from "./SheetDrawer";
import { BottomDock, MobileStatusBar } from "./mobileShell";
import { StatusStrip } from "@/features/status/StatusRail";
import { statusView } from "@/features/status/statusModel";
import { DowntimePanel } from "@/features/downtime/DowntimePanel";
import { RoleAbilityPanel } from "./RoleAbilityPanel";
import { raisedWeapon } from "./encounterModel";
import { gmSkillList, suggestionInput } from "./playModel";
import {
  settlementFrom,
  settlementWoundText,
  SETTLEMENT_EVENT,
  wasShorted,
} from "./settlementReport";
import { injuryName } from "@/features/campaign/injury";
import { climbNews } from "@/features/campaign/climbNews";
import { NpcText } from "@/features/cast/NpcText";
import { WalkOnStrip } from "@/features/cast/WalkOnStrip";
import { SceneFaces } from "@/features/life/SceneFaces";
import { sceneFaces } from "@/features/life/sceneFaceModel";
import { readPresentPeopleEventData, readWalkOnsEventData } from "@/engine";
import { distinctSuggestions } from "./playSceneOps";
import { usePlay } from "./usePlay";
import type { PlayBundle } from "./playOps";
import type { RollRecord } from "./checkPrompt";

function latestChatInventoryTurn(events: CampaignEvent[]): CampaignEvent[] {
  const index = [...events].reverse().findIndex((event) => event.type === "gm_narration");
  return index < 0 ? [] : events.slice(events.length - index - 1);
}

function EventBlock({
  event,
  isCurrentTurn = false,
}: {
  event: CampaignEvent;
  /** The pinned "latest result" view, not the scrolling journal — always the newest turn. */
  isCurrentTurn?: boolean;
}) {
  const summary = event.summary ?? "";
  const text = event.type === SETTLEMENT_EVENT ? settlementWoundText(summary) : summary;
  switch (event.type) {
    case "player_input":
      return (
        <p className="border-l-2 border-accent/60 pl-3 text-sm italic text-accent">&gt; {text}</p>
      );
    case "gm_narration":
      return (
        <div className="space-y-2">
          <p
            className={
              isCurrentTurn
                ? "scene-narration"
                : "whitespace-pre-wrap text-[15px] leading-7 text-foreground sm:text-sm sm:leading-relaxed"
            }
          >
            <NpcText text={text} />
          </p>
          {/* The pinned latest turn shows its faces as one "Here" row above (see
              NarrativeLog); the journal keeps a collapsed strip under each paragraph. */}
          {!isCurrentTurn && <WalkOnStrip walkOns={readWalkOnsEventData(event.data)} />}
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

/**
 * The faces for the pinned latest turn: the people its narration names and the
 * walk-ons it tagged. Not the roles the place has standing in it: on a Job the
 * beat decides who is in a scene, so only people the narration actually put there.
 */
function currentFaces(
  events: CampaignEvent[],
  people: readonly { name: string; disposition: number }[],
  confirmedOnly = false,
) {
  const latest = [...events].reverse().find((e) => e.type === "gm_narration");
  return sceneFaces({
    text: latest?.summary ?? "",
    walkOns: latest ? readWalkOnsEventData(latest.data) : [],
    ...(confirmedOnly && { present: readPresentPeopleEventData(latest?.data) }),
    people,
  });
}

function NarrativeLog({
  events,
  readAloud,
  isCurrentTurn = false,
  people = [],
}: {
  events: CampaignEvent[];
  readAloud?: string | undefined;
  /** This list IS the pinned "latest result" view, not the scrolling journal. */
  isCurrentTurn?: boolean;
  /** Who the character knows, for the ring on a face. */
  people?: readonly { name: string; disposition: number }[];
}) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events.length]);
  // Not a scroller itself: on a desktop it sits inside the column's one scroll
  // region, alongside the dice cards, so the card that answers the last line of
  // the log scrolls with it. On a phone the page scrolls and this is just a box.
  return (
    <div className="space-y-3 border border-border bg-card/40 p-4">
      {readAloud && (
        <blockquote className="border-l-2 border-accent bg-accent/5 p-3 text-sm leading-relaxed text-foreground">
          <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
            Briefing
          </p>
          {readAloud}
        </blockquote>
      )}
      {isCurrentTurn && <SceneFaces faces={currentFaces(events, people)} />}
      {events.length === 0 && !readAloud ? (
        <p className="text-sm text-muted-foreground">Night City holds its breath…</p>
      ) : (
        events.map((e) => <EventBlock key={e.id} event={e} isCurrentTurn={isCurrentTurn} />)
      )}
      <div ref={endRef} />
    </div>
  );
}

type SkillHint = { name: string; base: number | null };

/** Pretty skill name + how strong the character is in it, for the hover. */
function skillHint(full: PlayBundle["character"], raw: string): SkillHint | null {
  const id = resolveSkillId(raw);
  if (!id) return null;
  const entry = gmSkillList(full).find((s) => s.id === id);
  return { name: getSkill(id).name, base: entry ? entry.base : null };
}

function SuggestionBar({
  suggestions,
  onPick,
  busy,
  character,
}: {
  suggestions: GmSuggestedAction[];
  onPick: (suggestion: GmSuggestedAction) => void;
  busy: boolean;
  character: PlayBundle["character"];
}) {
  if (suggestions.length === 0) return null;
  return (
    <TooltipProvider delayDuration={150}>
      <div className="grid gap-2 sm:flex sm:flex-wrap">
        {suggestions.map((s) => {
          const hint = s.skill ? skillHint(character, s.skill) : null;
          const isSkill = hint !== null;
          const button = (
            <Button
              variant="outline"
              disabled={busy}
              className={`h-auto w-full flex-col items-start gap-1 whitespace-normal py-2 text-left sm:w-auto ${
                isSkill
                  ? "border-neon-pink shadow-[0_0_8px_rgba(255,61,154,0.25)] hover:border-neon-pink/80"
                  : ""
              }`}
              onClick={() => onPick(s)}
            >
              <span className="text-sm font-semibold">{s.label}</span>
              {/* Touch has no hover: the skill hint is written out on small screens. */}
              {hint && (
                <span className="num font-mono text-[10px] uppercase tracking-[0.18em] text-neon-pink lg:hidden">
                  {hint.name}: {hint.base ?? 0}
                </span>
              )}
            </Button>
          );
          if (!isSkill) return <span key={s.label}>{button}</span>;
          return (
            <Tooltip key={s.label}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent
                side="top"
                className="max-w-xs border border-neon-pink bg-card text-foreground"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Skill
                </p>
                <p className="text-sm font-semibold">
                  {hint.name}: {hint.base ?? 0}
                </p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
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

function ScenePanel({
  bundle,
  onChoose,
  busy,
}: {
  bundle: PlayBundle;
  onChoose: (to: PlayBundle["availableExits"][number]) => void;
  busy: boolean;
}) {
  if (!bundle.mission || !bundle.beat) {
    return (
      <section className="border border-border bg-card p-4">
        <Label>Scene</Label>
        <p className="mt-1 text-sm text-muted-foreground">No active mission.</p>
      </section>
    );
  }
  const activeObjectives = bundle.runtime?.objectives.filter((o) => o.status === "active") ?? [];
  return (
    <section className="space-y-3 border border-border bg-card p-4">
      <div>
        <Label>{bundle.mission.title}</Label>
        <h3 className="text-base font-bold">{bundle.beat.title}</h3>
      </div>
      {activeObjectives.length > 0 && (
        <div>
          <Label>Objectives</Label>
          <ul className="mt-1 space-y-1 text-sm">
            {activeObjectives.map((o) => (
              <li key={o.id} className="text-muted-foreground">
                • {o.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {bundle.availableExits.length > 0 && (
        <div className="space-y-2">
          <Label>Move the story on</Label>
          {bundle.availableExits.map((exit) => (
            <Button
              key={exit.to}
              variant="outline"
              size="sm"
              className="w-full justify-start whitespace-normal text-left"
              disabled={busy}
              onClick={() => onChoose(exit)}
            >
              {exit.label}
            </Button>
          ))}
        </div>
      )}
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

      {view.survivors.length > 0 && (
        <p className="text-sm">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-destructive">
            Walked away
          </span>{" "}
          <span className="text-muted-foreground">
            {view.survivors.join(", ")} — and remembers you.
          </span>
        </p>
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

function InputBar({
  onSend,
  onAskOptions,
  busy,
  showOptions = true,
  sceneLayout = false,
}: {
  onSend: (text: string) => Promise<boolean> | void;
  onAskOptions: () => void;
  busy: boolean;
  showOptions?: boolean;
  sceneLayout?: boolean;
}) {
  const [text, setText] = useState("");
  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    // Sent as typed. When to reach for the dice is the GM prompt's job, not a
    // note stapled to the player's own words and then shown back to them.
    const result = await onSend(trimmed);
    // Keep the intent in the box when the turn failed, so it can be retried.
    if (result !== false) {
      setText("");
    }
  };
  if (sceneLayout) {
    return (
      <LifeComposer
        draft={text}
        onDraft={setText}
        onAct={send}
        busy={busy}
        suggestions={null}
        {...(showOptions && { onSuggest: onAskOptions })}
      />
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          aria-label="What do you do?"
          placeholder="What do you do?"
          rows={2}
          className="flex-1 resize-none"
          disabled={busy}
        />
        <div className="flex gap-2 sm:flex-col">
          <Button className="flex-1 sm:flex-none" onClick={send} disabled={busy || !text.trim()}>
            {busy ? "…" : "Act"}
          </Button>
          {showOptions && (
            <Button
              variant="outline"
              className="flex-1 sm:flex-none"
              onClick={onAskOptions}
              disabled={busy}
              title="Ask the GM what angles it can see. The scene does not move."
            >
              Options?
            </Button>
          )}
        </div>
      </div>
    </>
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
    rollingAttack ||
    play.busy ||
    play.opening ||
    Boolean(play.actionError) ||
    Boolean(play.pendingDeathSave) ||
    Boolean(play.pendingCheck);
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
  const turnWait = (
    <CityTurns
      locationKey={bundle.campaign.location_key}
      minute={bundle.campaign.minute}
      seed={bundle.events.length}
      message={play.turnActivity?.message}
      action={play.turnActivity?.action}
    />
  );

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

  const operaLead = operaFirstLead(bundle.runtime);
  const operaRoute = operaEntryRoute(bundle.runtime);
  const rail = (
    <>
      <StatusStrip status={standing} />
      <CharacterPanel bundle={bundle} luck={play.luck} />
      <RoleAbilityPanel play={play} />
      <RollHistory rolls={play.rolls} />
      <PressurePanel pressure={bundle.pressure} />
      {operaLead && (
        <section className="space-y-1 border border-border bg-card p-4" aria-label="Case file">
          <Label>First lead</Label>
          <p className="text-sm">{operaLead.lead}</p>
          {operaRoute && <p className="text-sm text-muted-foreground">{operaRoute.title}</p>}
        </section>
      )}
      {!bundle.beat?.evidenceDecision && (
        <ScenePanel bundle={bundle} onChoose={play.choose} busy={play.busy} />
      )}
      {bundle.mission && bundle.beat && (
        <JobCard mission={bundle.mission} beat={bundle.beat} agreedPayout={bundle.agreedPayout} />
      )}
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
        playerOutfit={{
          character: bundle.character,
          inventory: bundle.inventory,
          cyberware: bundle.cyberware,
          wardrobe: bundle.wardrobe,
        }}
        live={play.encounter}
        capability={play.capability}
        title={bundle.campaign.name}
        objective={bundle.beat?.title ?? "Contact"}
        moveHistory={bundle.events}
        actionFailed={!!play.actionError}
        protection={play.protection}
        contact={play.contact}
        onHold={play.holdAction}
        onMoveTo={play.moveTo}
        onEndTurn={play.endTurn}
        onReload={play.reload}
        onAttack={play.callShot}
        shotChance={play.shotChance}
        onEvidence={play.evidenceCommand}
        onEvacuation={play.evidenceCommand}
        onDispatch={play.pendingAttack ? undefined : play.dispatchPlan.open}
        nextDispatch={play.dispatchPlan.next}
        onDecoy={play.pendingAttack ? undefined : play.requestDecoy}
        evidenceError={play.evidenceError?.message}
        onDismissEvidenceError={play.dismissEvidenceError}
        onManifest={play.combatJobCommand}
        onGarage={play.combatJobCommand}
        onExtraction={play.combatJobCommand}
        onLeaveLifeFight={() => play.combatJobCommand("leave-life")}
        onShutter={play.requestShutter}
        onSecurityDoor={play.requestSecurityDoor}
        shutterResult={play.shutterResult}
        terrainDialog={
          play.dispatchPlan.sheet && play.fieldControls ? (
            (reach, previewStop) => (
              <FieldDialog
                key={play.dispatchPlan.sheet!.edit}
                reach={reach}
                previewStop={previewStop}
                live={play.encounter!}
                busy={locked}
                sheet={play.dispatchPlan.sheet!}
                controls={play.fieldControls!}
              />
            )
          ) : play.dispatchPlan.sheet ? (
            <DispatchDialog
              key={play.dispatchPlan.sheet.edit}
              bundle={bundle}
              sheet={play.dispatchPlan.sheet}
              onDoor={play.previewDoorClosure}
              remaining={play.luck.remaining}
              busy={locked}
            />
          ) : play.broadcast ? (
            <DecoyDialog
              bundle={bundle}
              channel={play.broadcast}
              remaining={play.luck.remaining}
              busy={locked}
            />
          ) : play.shutterPreview ? (
            <ShutterDialog
              preview={play.shutterPreview}
              busy={locked}
              stale={play.terrainStale}
              error={play.terrainError}
              onClose={play.closeTerrain}
              onConfirm={play.confirmTerrain}
            />
          ) : (
            play.securityDoorPreview && (
              <SecurityDoorDialog
                preview={play.securityDoorPreview}
                busy={locked}
                stale={play.terrainStale}
                error={play.terrainError}
                onClose={play.closeTerrain}
                onConfirm={play.confirmTerrain}
              />
            )
          )
        }
        manifestError={play.combatJobError?.message}
        onDismissManifestError={play.clearCombatJobError}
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
              : play.pendingCheck
                ? "Check ready"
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
        cancelReview={play.cancelReview}
        improvisation={
          // On a job Life's own Game Master runs, a fight is a fight in Life.
          bundle.mission && !isRunOpen(bundle.runtime?.currentBeatId, []) ? (
            <>
              {bundle.encounter && (
                <CombatComposer
                  key={bundle.encounter.id + "/" + bundle.encounter.version}
                  review={play.reviewCombat}
                  commit={(input) =>
                    play.submit(input, {
                      id: bundle.encounter!.id,
                      version: bundle.encounter!.version,
                    })
                  }
                  busy={locked || Boolean(play.pendingAttack)}
                />
              )}
              {bundle.encounter?.origin && (
                <div className="flex flex-wrap gap-2 text-sm">
                  <button
                    className="rounded border border-border px-3 py-2 text-primary"
                    disabled={locked || !!play.pendingAttack}
                    onClick={() =>
                      void play.dispatchPlan.submit("Check my line of sight from here.")
                    }
                  >
                    Scout from here
                  </button>
                  <button
                    className="rounded border border-border px-3 py-2 text-primary"
                    disabled={locked || !!play.pendingAttack}
                    onClick={
                      play.dispatchPlan.resumeReview ??
                      (() => void play.dispatchPlan.submit("I ask everyone to walk away."))
                    }
                  >
                    {play.dispatchPlan.resumeReview
                      ? play.dispatchPlan.resumeLabel
                      : "Preview public appeal"}
                  </button>
                </div>
              )}
              {bundle.encounter?.sceneContext?.evacuation &&
                (play.evidenceError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {play.evidenceError.message}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Radio commands cost 1 Action. Try “Send the crew to{" "}
                    {bundle.encounter.sceneContext.evacuation.exits[0]!.label}” or “Split the crew”
                    at the {bundle.encounter.sceneContext.evacuation.station}. To fool the enforcer,
                    describe a fake announcement or a sound at a pickup. Preview for free.
                  </p>
                ))}
              {turnWait}
              <div className="combat-intent-result" aria-live="polite">
                <NarrativeLog
                  events={latestChatInventoryTurn(bundle.events).filter(
                    (event) =>
                      event.type === "gm_narration" ||
                      event.type === "inventory_changed" ||
                      (event.type === "action_refused" &&
                        (event.data as { code?: unknown } | null)?.code ===
                          "inventory_unavailable"),
                  )}
                  people={bundle.npcs.map((n) => ({ name: n.name, disposition: n.disposition }))}
                  isCurrentTurn
                />
              </div>
            </>
          ) : undefined
        }
        journal={
          <>
            <NarrativeLog events={bundle.events} readAloud={bundle.beat?.readAloud} />
            {rail}
          </>
        }
        checkRecovery={
          play.checkToNarrate && (
            <div className="combat-feedback pointer-events-auto" role="status">
              <RollLine event={play.checkToNarrate} text={play.checkToNarrate.summary ?? ""} />
              <Button
                size="sm"
                onClick={play.retryCheckNarration}
                disabled={locked || play.checkNarrationBusy}
              >
                {play.checkNarrationBusy ? "Narrating…" : "Retry narration"}
              </Button>
              {play.checkNarrationFailed && <p>Narration is unavailable. Your roll is saved.</p>}
            </div>
          )
        }
        dice={
          play.actionError ||
          (!play.playback.locked &&
            (play.pendingAttack || play.pendingCheck || play.pendingDeathSave)) ? (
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
              {play.pendingCheck && (
                <CheckCard
                  key={play.pendingCheck.eventId}
                  pending={play.pendingCheck}
                  roll={(luckSpend) => play.rollCheck(play.pendingCheck!, luckSpend)}
                  odds={(luckSpend) => play.checkOdds(play.pendingCheck!, luckSpend)}
                  onSettled={(rolled) => play.commitCheck(play.pendingCheck!, rolled)}
                  busy={play.checkBusy}
                  luckRemaining={play.luck.remaining}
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

  const retrieval = bundle.mission?.retrieval;
  const contact = bundle.mission?.extraction?.contact;
  if (
    (retrieval || contact) &&
    bundle.campaign.phase === "job" &&
    play.finished !== "died" &&
    (isSiteCombatClimax(bundle.mission, bundle.beat?.id) ||
      (bundle.runtime?.status === "completed" &&
        bundle.runtime.completedBeats.includes(RETRIEVAL_BEAT)))
  ) {
    const combat = authoredCombatResult(bundle.events, bundle.mission!.id, RETRIEVAL_BEAT);
    if (contact && !combat && bundle.extractionBriefing && !bundle.extractionBriefing.confirmed)
      return (
        <ExtractionRendezvous
          key={bundle.extractionBriefing.startedId}
          bundle={bundle}
          brief={bundle.extractionBriefing}
        />
      );
    const quiet = retrieval ? quietRetrieval(bundle.events) : null;
    const delivered =
      combat === "escaped" || combat === "delivered" || (!combat && quiet === "recovered");
    const busy = play.busy || !!play.pendingCheck;
    return (
      <main className="mx-auto grid min-h-[100dvh] max-w-2xl content-center gap-6 px-6 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {bundle.mission?.offer?.placeName} · {bundle.mission?.title}
        </p>
        <h1 className="font-display text-4xl">
          {contact
            ? delivered
              ? `${contact} got out alive`
              : combat === "defeated"
                ? `${contact} is still inside`
                : combat
                  ? `You left without ${contact}`
                  : `Meet ${contact}`
            : delivered
              ? `You have ${retrieval?.item}`
              : combat
                ? "You left empty-handed"
                : `Recover ${retrieval?.item}`}
        </h1>
        <p className="text-muted-foreground">
          {contact
            ? delivered
              ? "Report the escape to collect your agreed fee."
              : combat
                ? "Report back to the fixer. The fee depended on getting them out alive."
                : bundle.extractionBriefing?.confirmed
                  ? bundle.extractionBriefing.narration
                  : `Meet ${contact} inside.`
            : delivered
              ? "The fixer is waiting for the handoff."
              : combat
                ? "Report back to the fixer."
                : quiet === "spotted"
                  ? "The guard saw you approach and is still watching the pickup point."
                  : "One guard is posted near the item. You can try slipping past or enter combat."}
        </p>
        {play.pendingCheck && (
          <CheckCard
            key={play.pendingCheck.eventId}
            pending={play.pendingCheck}
            roll={(luckSpend) => play.rollCheck(play.pendingCheck!, luckSpend)}
            odds={(luckSpend) => play.checkOdds(play.pendingCheck!, luckSpend)}
            onSettled={(rolled) => play.commitCheck(play.pendingCheck!, rolled)}
            busy={play.checkBusy}
            luckRemaining={play.luck.remaining}
          />
        )}
        {(play.combatJobError || play.actionError) && (
          <p role="alert" className="text-destructive">
            {(play.combatJobError ?? play.actionError)?.message}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {retrieval && !combat && !quiet && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => play.combatJobCommand("quiet")}
            >
              Slip past the guard
            </Button>
          )}
          <Button
            disabled={busy || (!combat && quiet === "pending")}
            onClick={() => play.combatJobCommand("continue")}
          >
            {delivered
              ? contact
                ? "Report the escape"
                : `Deliver ${retrieval?.item}`
              : combat
                ? "Report back to the fixer"
                : contact
                  ? `Enter the ${bundle.mission?.extraction?.recipe}`
                  : "Enter combat"}
          </Button>
        </div>
      </main>
    );
  }

  if (
    bundle.mission &&
    isAuthoredCombatJob(bundle.mission.id) &&
    bundle.campaign.phase === "job" &&
    play.finished !== "died"
  ) {
    const garage = bundle.mission.id === GARAGE_HOLDOUT.id;
    const outcome = authoredCombatResult(
      bundle.events,
      bundle.mission.id,
      bundle.mission.startBeatId,
    );
    const venue = lastCallSite(bundle.mission.id);
    if (venue) {
      const report = outcome
        ? bundle.events
            .slice()
            .reverse()
            .filter((e) => e.type === "encounter_ended")
            .map((e) => readRescueCombatEnd(e.data))
            .find((r) => r?.missionId === bundle.mission?.id)
        : null;
      return (
        <LastCallBrief
          site={venue}
          report={report ?? null}
          busy={play.busy}
          error={play.combatJobError?.message}
          onContinue={() => play.combatJobCommand("continue")}
        />
      );
    }
    const result =
      outcome ?? (bundle.runtime?.status === "completed" ? bundle.runtime.currentBeatId : null);
    return (
      <main className="mx-auto grid min-h-[100dvh] max-w-2xl content-center gap-6 px-6 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          North Heywood · {bundle.mission.title}
        </p>
        <h1 className="font-display text-4xl">
          {garage
            ? result === "escaped"
              ? "You got Inez out"
              : result
                ? "The garage job is over"
                : "Hold the repair bay"
            : result === "delivered"
              ? "You have the manifest"
              : result
                ? "The manifest stayed inside"
                : "The receiving floor"}
        </h1>
        <p className="text-muted-foreground">
          {garage
            ? result === "escaped"
              ? "Inez drove out with you. The fixer is waiting for your report."
              : result
                ? "Inez stayed at the garage. The fixer owes no fee."
                : bundle.beat?.playerBrief
            : result === "delivered"
              ? "You brought the signed original out through the loading door. The fixer is waiting for the handoff."
              : result
                ? "The depot kept the original. The fixer owes no delivery fee."
                : bundle.beat?.playerBrief}
        </p>
        {play.combatJobError && (
          <p role="alert" className="text-destructive">
            {play.combatJobError.message}
          </p>
        )}
        <Button
          className="justify-self-start"
          onClick={() => play.combatJobCommand("continue")}
          disabled={play.busy}
        >
          {garage
            ? result === "escaped"
              ? "Report the escape"
              : result
                ? "Report back to the fixer"
                : "Enter garage"
            : result === "delivered"
              ? "Deliver the manifest"
              : result
                ? "Report back to the fixer"
                : "Enter warehouse"}
        </Button>
      </main>
    );
  }

  const jobScene =
    bundle.campaign.phase === "job" && bundle.mission && bundle.beat && !play.finished
      ? { mission: bundle.mission, beat: bundle.beat }
      : null;
  const headerActions = (
    <>
      <MapButton compact={!!jobScene} bundle={bundle} />
      {!jobScene && (
        <SheetDrawer
          character={bundle.character}
          cashOnHand={bundle.vitals.eurobucks}
          inventory={bundle.inventory}
          cyberware={bundle.cyberware}
        />
      )}
    </>
  );
  const prompts = (
    <>
      {play.actionError && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2">
          <p role="alert" className="text-sm text-destructive">
            {play.actionError.message}
          </p>
          {play.canRetry && (
            <Button size="sm" variant="outline" onClick={play.retry} disabled={play.busy}>
              Retry
            </Button>
          )}
        </div>
      )}
      {play.pendingCheck && (
        <div className="space-y-1">
          <CheckCard
            key={play.pendingCheck.eventId}
            pending={play.pendingCheck}
            roll={(luckSpend) => play.rollCheck(play.pendingCheck!, luckSpend)}
            odds={(luckSpend) => play.checkOdds(play.pendingCheck!, luckSpend)}
            onSettled={(rolled) => play.commitCheck(play.pendingCheck!, rolled)}
            busy={play.checkBusy}
            luckRemaining={play.luck.remaining}
          />
          {play.pendingCheckCount > 1 && (
            <p className="text-muted-foreground text-xs">
              {play.pendingCheckCount - 1} more check
              {play.pendingCheckCount - 1 === 1 ? "" : "s"} on the table after this one.
            </p>
          )}
        </div>
      )}
      <JobStandoff play={play} />
      {play.pendingDeathSave && !play.deathFailed && (
        <DeathSaveCard
          key={play.pendingDeathSave.eventId}
          pending={play.pendingDeathSave}
          roll={() => play.rollDeathSave(play.pendingDeathSave!)}
          busy={play.deathBusy}
        />
      )}
    </>
  );
  const blocked =
    play.busy ||
    play.opening ||
    Boolean(
      play.finished ||
      play.pendingCheck ||
      play.pendingAttack ||
      play.pendingDeathSave ||
      play.standoff.pending,
    );

  const sceneControls = bundle.campaign.status === "active" && !play.standoff.pending && (
    <SceneContact
      campaignId={campaignId}
      phase={bundle.campaign.phase}
      location={bundle.campaign.location_key}
      {...(jobScene
        ? { job: { missionId: jobScene.mission.id, beat: jobScene.beat, busy: blocked } }
        : {})}
    />
  );

  if (jobScene) {
    const { mission, beat } = jobScene;
    const debrief = battlefieldDebrief(bundle);
    const isOpera = mission.id === NIGHT_AT_THE_OPERA.id;
    const jobEvents = eventsForThisJob(bundle.events);
    const sceneEvents = jobEvents.filter((event) => event.beat_id === beat.id);
    // A completed fight supersedes the narration that opened it. The next
    // actual Job turn can take the lead again, and the Journal keeps both.
    const latestScene = sceneEvents
      .filter(
        (event) =>
          event.type === "gm_narration" ||
          (event.type === "encounter_ended" &&
            (event.id === debrief?.id || readSceneCombatEnd(event.data))),
      )
      .at(-1);
    const latestTurn =
      !isSiteCombatBriefing(mission, beat.id) && latestScene?.type === "gm_narration"
        ? latestScene
        : undefined;
    const actionEvents = sceneEvents.slice(
      sceneEvents.map(({ type }) => type).lastIndexOf("player_input") + 1,
    );
    const latestRoll = actionEvents.filter((event) => event.type === "skill_check").at(-1);
    const refusals = actionEvents.filter((event) => event.type === "action_refused");
    const player = bundle.character.character;
    const ideas =
      isOpera && beat.id === "night_at_opera"
        ? operaShowActions.filter(
            (idea) =>
              !("item" in idea) ||
              play.capability?.items.some(
                ({ itemId, quantity }) => itemId === idea.item && quantity > 0,
              ),
          )
        : isOpera && beat.id === "noodles_and_info"
          ? operaAfterShowActions
          : [];
    const moreIdeas = distinctSuggestions(play.suggestions, [
      ...ideas.map(({ label }) => label),
      ...bundle.availableExits.map(({ label }) => label),
    ]);
    return (
      <JobScene
        bundle={bundle}
        mission={mission}
        beat={beat}
        onChoose={(exit, input) => {
          if (isOpera && operaActionForExit(bundle.runtime, exit.to))
            void play.submit(input ?? exit.label);
          else play.choose(exit);
        }}
        turnActivity={play.turnActivity}
        blocked={blocked}
        tools={headerActions}
        history={jobEvents.map((event) => (
          <EventBlock key={event.id} event={debrief?.id === event.id ? debrief : event} />
        ))}
        status={
          <LifeCharacterCard
            name={player.name}
            handle={player.handle}
            role={player.role}
            portraitPath={player.portrait_path}
            portraitId={player.portrait_id}
            hp={{ current: bundle.vitals.hp_current, max: bundle.vitals.hp_max }}
            humanity={{ current: bundle.vitals.humanity_current, max: bundle.vitals.humanity_max }}
            wound={bundle.vitals.wound_state}
            luck={{ left: play.luck.remaining, max: play.luck.max }}
            cash={formatMoney(bundle.vitals.eurobucks)}
          />
        }
        navigation={
          <>
            <SheetDrawer
              label="Character"
              character={bundle.character}
              cashOnHand={bundle.vitals.eurobucks}
              inventory={bundle.inventory}
              cyberware={bundle.cyberware}
            />
            <PeopleStrip
              people={lifePeople(bundle.npcs, bundle.campaign.day)}
              standings={bundle.factionStandings}
            />
          </>
        }
        roleLabel={play.roleAbility?.info.abilityName ?? "Character tools"}
        roleTools={
          <>
            <RoleAbilityPanel play={play} />
            <StatusStrip status={standing} />
            <RollHistory rolls={play.rolls} />
            <PressurePanel pressure={bundle.pressure} />
          </>
        }
        currentTurn={
          debrief && !latestTurn ? (
            <div className="opera-current-turn">
              <p className="scene-narration">{debrief.summary}</p>
            </div>
          ) : (
            latestTurn && (
              <div className="opera-current-turn">
                <SceneFaces scene faces={currentFaces([latestTurn], bundle.npcs, true)} />
                {latestRoll && <EventBlock event={latestRoll} />}
                <EventBlock event={latestTurn} isCurrentTurn />
              </div>
            )
          )
        }
        prompts={
          <>
            {!latestTurn && latestRoll && <EventBlock event={latestRoll} />}
            {refusals.length > 0 && (
              <div role="status" className="space-y-1">
                {refusals.map((event) => (
                  <EventBlock key={event.id} event={event} />
                ))}
              </div>
            )}
            {prompts}
            {sceneControls}
          </>
        }
        decision={
          beat.evidenceDecision && (
            <EvidenceDecision
              beat={beat}
              exits={bundle.availableExits}
              fee={agreedMissionFee(mission, bundle.agreedPayout)}
              onChoose={play.choose}
              busy={blocked}
            />
          )
        }
        ideas={ideas}
        moreIdeas={moreIdeas}
        onTry={(idea) => void play.submit(suggestionInput(idea))}
        onSuggest={play.askOptions}
        suggesting={play.optionsBusy}
        suggestionError={play.optionsError}
        ideasAdded={play.ideasAdded}
        pendingId={
          (play.pendingCheck ?? play.pendingAttack ?? play.pendingDeathSave)?.eventId ??
          play.standoff.facing?.id
        }
        standoff={!!play.standoff.pending}
        chips={chips
          .filter(({ label }) => label !== "Wound")
          .map((chip) =>
            chip.label === "eb"
              ? { label: "Cash", value: formatMoney(bundle.vitals.eurobucks) }
              : chip,
          )}
        composer={
          <InputBar
            key={beat.id}
            onSend={play.submit}
            onAskOptions={() => play.askOptions()}
            showOptions={false}
            busy={blocked}
            sceneLayout
          />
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
              bundle.beat && (
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                  {bundle.mission?.title} · {bundle.beat.title}
                </p>
              )
            }
            className="lg:flex-none lg:bg-background"
            actions={headerActions}
          />
          {/*
            Everything that grows, in one scroller.

            The narration and the dice cards belong together: a card is the
            answer to the last line of the log, and the log auto-scrolls to the
            bottom, so the card the player has to act on arrives in view on its
            own. Splitting them left the card below the fold on the very turn it
            mattered.

            min-h-0 is what makes it scroll rather than push: a flex child's
            default minimum is its content, so without it this region would grow
            the column past the viewport and take the input bar with it.
          */}
          <div className="space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            <NarrativeLog events={bundle.events} readAloud={bundle.beat?.readAloud} />
            {sceneControls}
            {bundle.mission && bundle.beat?.evidenceDecision && !play.finished && (
              <EvidenceDecision
                beat={bundle.beat}
                exits={bundle.availableExits}
                fee={agreedMissionFee(bundle.mission, bundle.agreedPayout)}
                onChoose={play.choose}
                busy={
                  play.busy ||
                  play.opening ||
                  !!play.pendingDeathSave ||
                  !!play.pendingCheck ||
                  !!play.pendingAttack ||
                  !!play.standoff.pending
                }
              />
            )}
            {prompts}
            {play.finished && <WrapUpCard bundle={bundle} status={play.finished} play={play} />}
          </div>
          {/* Pinned under the scroller: the two things the player acts THROUGH
              must never be the things they have to go looking for. */}
          <SuggestionBar
            suggestions={play.finished || bundle.beat?.evidenceDecision ? [] : play.suggestions}
            onPick={(suggestion) => void play.submit(suggestionInput(suggestion))}
            busy={play.busy || play.opening}
            character={bundle.character}
          />
          {/* The wait, pinned above the input rather than at the tail of the
              scroller above — the lowest thing on the screen until the turn
              actually lands. */}
          {turnWait}
          {play.optionsBusy && (
            <p role="status" className="text-sm text-muted-foreground">
              Looking for ideas…
            </p>
          )}
          {play.optionsError && (
            <p role="status" className="text-sm text-destructive">
              Couldn’t load suggestions. Try again.
            </p>
          )}
          {!play.finished && (
            <BottomDock>
              <InputBar
                onSend={play.submit}
                onAskOptions={() => play.askOptions()}
                busy={
                  play.busy ||
                  play.opening ||
                  Boolean(play.pendingCheck) ||
                  Boolean(play.pendingAttack) ||
                  Boolean(play.pendingDeathSave) ||
                  Boolean(play.standoff.pending)
                }
              />
            </BottomDock>
          )}
        </div>
        <aside className="hidden space-y-4 lg:block lg:h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:pr-1">
          {rail}
        </aside>
      </div>
    </div>
  );
}
