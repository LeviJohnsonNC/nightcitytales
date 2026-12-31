import { homeTurf } from "@/features/campaign/you";
import { givenIn } from "@/engine/homeRoom";
import { LucyOffer, OfferDecisions } from "./LucyOffer";
import "./job.css";
import { DoorArt } from "@/features/opening/DoorArt";
import { FirstReply } from "./FirstReply";
import { firstMoment } from "./lifeModel";
import { atArrival, sceneBeforeTrip } from "./lifeArrival";
import { NeighborhoodCard } from "./NeighborhoodCard";
import { neighborhoodContext } from "./neighborhoodOps";
import { LifeStatus } from "./LifeStatus";
import { lifeExchange, playerWords, atAgreement } from "./lifeExchange";
import { useLifeSound } from "./sound/useLifeSound";
import { lifeSceneMoment } from "./sceneMoment";
import { LifeSceneContent } from "./LifeSceneContent";
import { askTagFrom } from "./hookOffer";
import { AgentCallStrip } from "./AgentCallStrip";
import { LifeComposer } from "./LifeComposer";
import { sceneArt } from "./sceneArt";
import { NCAmp } from "@/features/music/ncamp/NCAmp";
import type { ReactNode } from "react";
import {
  AGENT_CALL_ENDED,
  FIXER_VENDOR,
  readAgentCallEventData,
  calledBy,
  readSceneCombatEnd,
  shopsAt,
  travelMinutes,
} from "@/engine";
/**
 * LIFE — the screen between jobs. One situation at a time, a free-text box, and
 * a clock that costs something to spend.
 *
 * There is deliberately NO menu. The scene describes what is there; what to do
 * about it is the player's problem. Options exist only if they ask for them,
 * behind a button, and asking costs no time.
 *
 * That included the standing business of the district, which used to sit on
 * screen permanently as a "here you can" strip — a menu by any other name, and
 * one that duplicated the options the model wrote from the same list. It is
 * offered behind the same button now, mixed in with what is live; see
 * lifeOptions.ts. Every card charges the minutes and the eurobucks it prints.
 *
 * A job can only appear here as an offer, with terms the player can push on and
 * an Accept they have to press themselves.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ChevronDown, House, MessageSquare, ShoppingBag } from "lucide-react";
import {
  A_NIGHT_AT_THE_OPERA,
  hasFlag,
  formatLifeClock,
  formatDuration,
  getSkill,
  knownTerms,
  luckPoolMax,
  luckRemaining,
  openAsks,
  resolveSkillId,
  DEFAULT_START,
  resolvePosition,
} from "@/engine";

import { NpcText } from "@/features/cast/NpcText";
import { WalkOnStrip } from "@/features/cast/WalkOnStrip";
import { castHere } from "./lifeContextOps";
import { inventoryPlayerInput } from "@/features/campaign/chatInventory";
import { acquaintanceOf } from "@/features/campaign/people";
import { SceneFaces } from "./SceneFaces";
import { FateCard, TrustCard, WarnedCard } from "./FriendSection";
import { sceneFaces } from "./sceneFaceModel";
import { readGmStakes } from "@/engine/ledger";
import { JOB_TIERS, readGrewCloser, readWalkOnsEventData } from "@/engine";
import { StandoffCard } from "./StandoffCard";
import { refusedService } from "./gm/tonight";
import { standoffCheck, standoffOwn, type Facing } from "./gm/standoffOps";
import { netReader, netWriter } from "./netReader";
import { actionsFor, jobAt, online, type Run } from "@/engine/netrun/afterHours";
const LiveDeck = lazy(() =>
  import("@/features/netrun/AfterHours").then((m) => ({ default: m.AfterHours })),
);
import { LifeJobCard } from "./LifeJobCard";
import { StoryCard } from "./StoryCard";
import { callsBy } from "./lifeStory";
import { LifeCheckCard, LifeCheckResult } from "./LifeCheckCard";
import {
  currentLifeRoll,
  lifeCheckAnnouncement,
  lifeRollOutcome,
  readLifeRoll,
} from "./lifeCheckView";
import { PreviouslyCard } from "@/features/play/ClosingFrameCard";
import {
  lastWorkTogether,
  previouslyFor,
  readDismissed,
  writeDismissed,
} from "@/features/campaign/previously";
import { useCityMap } from "@/features/atlas/useCityMap";
import { carriedKit } from "@/features/play/carriedKit";
import { SheetDrawer } from "@/features/play/SheetDrawer";
import { CharacterCard, VitalBar } from "./hud/CharacterCard";
import { faceOnFile, PeopleStrip } from "./hud/PeopleStrip";
import { planFor } from "./lifeStoryOps";
import { feudPlanFor } from "./gm/feudTurn";
import { ResourceStrip } from "./hud/ResourceStrip";
import {
  formatMoney,
  readDayBrief,
  statusView,
  welcomeBack,
  type StatusView,
} from "@/features/status/statusModel";
import { ReceiptBar } from "@/features/status/ReceiptBar";
import { snapshotOf } from "@/features/status/receipts";
import { useReceipts } from "@/features/status/useReceipts";
import { MobileStatusBar } from "@/features/play/mobileShell";
import { gmSkillList, statsRecord, type CurrentStatsContext } from "@/features/play/playModel";
import { type CheckRoll, type PendingCheck } from "@/features/play/checkPrompt";
import { previewPendingCheck, rollPendingCheck } from "@/features/play/rollCheck";
import { RollLine } from "@/features/play/RollLine";
import type { CampaignEvent, FullCharacter } from "@/lib/backend";
import { useLife } from "./useLife";
import { CityTurns } from "./CityTurns";
import { SceneHero } from "./SceneHero";
import { injuryName } from "@/features/campaign/injury";
import { ShopLead } from "./shop/ShopLead";
import { ShopView } from "./shop/ShopView";
import { browseLinkFor, newestBrowse } from "./browseIntent";
import { standingAt } from "@/features/campaign/favours";
import { DockTile } from "./hud/DockTile";
import { RipperdocSheet } from "./RipperdocSheet";
import { RoleSheet } from "./RoleSheet";
import { WorkshopSheet } from "./WorkshopSheet";
import { ScreamsheetSheet } from "./ScreamsheetSheet";
import { RecordSheet } from "./RecordSheet";
import { FavoursSheet } from "./FavoursSheet";
import { HomeSheet } from "./HomeSheet";
import type { Talk } from "./TalkAcross";
import { homeOf } from "@/features/campaign/home";
import { pictureOf } from "@/features/home/homePicture";
import { ClimbIntro } from "./ClimbIntro";
import { climbLogLine } from "@/features/campaign/climbNews";
import { ClimbStrip } from "@/features/climb/ClimbScene";
import { WantStrip } from "./WantCard";
import { WithinReachSheet } from "./WithinReachSheet";
import type { LifeActionCard } from "./lifeResponse";
import { cardInput } from "./lifeOptions";

/** Only for whoever goes in: it has a renderer of its own. */
const AtHome = lazy(() => import("./AtHome").then((m) => ({ default: m.AtHome })));

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </p>
  );
}

type Climber = { roleId: string | null; homeDistrictKey: string | null };
const NO_CLIMBER: Climber = { roleId: null, homeDistrictKey: null };
function lifeEventText(event: CampaignEvent) {
  return event.summary ?? "";
}

function LifeEvent({
  event,
  climber,
  here = null,
  onBrowse,
}: {
  event: CampaignEvent;
  climber?: Climber;
  /** The atlas place the character is standing in, for the lines that offer a counter. */
  here?: string | null;
  onBrowse?: ((vendorId: string) => void) | undefined;
}) {
  const text =
    event.type === "player_input" ? playerWords(lifeEventText(event)) : lifeEventText(event);
  if (!text) return null;
  // An arrival somewhere that sells, or a look at a counter, offers the counter
  // again while they are still standing there.
  const seller = onBrowse ? browseLinkFor(event, here) : null;
  const browse = seller ? (
    <>
      {" "}
      <button
        type="button"
        onClick={() => onBrowse?.(seller)}
        className="ml-1 inline-flex items-center gap-1 border border-accent/50 px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.18em] text-accent hover:bg-accent/10"
      >
        <ShoppingBag aria-hidden className="size-3" />
        {event.type === "travelled" ? "Browse" : "Back to the counter"}
      </button>
    </>
  ) : null;
  switch (event.type) {
    case "player_input":
      return (
        <p className="border-l-2 border-accent/60 pl-3 text-sm italic text-accent">&gt; {text}</p>
      );
    case "life_narration":
      return (
        <div className="space-y-2">
          <p className="whitespace-pre-wrap text-[15px] leading-7 text-foreground sm:text-sm sm:leading-relaxed">
            <NpcText text={text} />
          </p>
          <WalkOnStrip walkOns={readWalkOnsEventData(event.data)} />
        </div>
      );

    case "skill_check":
      return <RollLine event={event} text={text} />;
    case "day_began": {
      const brief = readDayBrief(event.data);
      if (!brief) return null;
      return (
        <div className="my-2 border-l-2 border-accent bg-accent/5 px-3 py-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Day {brief.day}
          </p>
          <ul className="mt-1 space-y-0.5 text-sm text-foreground">
            {brief.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      );
    }
    case "pressure_arrived":
      return (
        <p className="my-1 border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
          {text}
        </p>
      );
    // Something on the climb went up: a Skill, the Rank, a job's worth of name,
    // the points that pay for the next one. Kept in the log, not flashed, so the
    // player can scroll back to the night it happened.
    case "milestone":
    case "want_reached":
    case "skill_raised":
    case "role_rank_raised":
    case "ip_awarded":
      return (
        <p className="my-1 border-l-2 border-accent bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">
          <span aria-hidden>▲</span> {climbLogLine(event, climber ?? NO_CLIMBER) ?? text}
        </p>
      );
    case "grew_closer": {
      const grew = readGrewCloser(event.data);
      if (!grew || "step" in grew) return null;
      return "shown" in grew ? (
        <p className="my-1 border-l-2 border-accent bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">
          {text}
        </p>
      ) : (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-accent">◆</span> {text}
        </p>
      );
    }
    case "pressure_moved":
      return (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-destructive">▲</span> {text}
        </p>
      );
    case "oracle_roll":
      // The pacing dice, shown. Seeing "Nobody calls" roll in is what makes a
      // quiet evening read as a fact about the city rather than a lull the
      // narrator chose, so these are deliberately never hidden.
      return (
        <p className="font-mono text-xs text-muted-foreground/80">
          <span className="text-muted-foreground">⚄</span> {text}
        </p>
      );
    case "world_moved":
      return (
        <p className="my-1 border-l-2 border-neon-pink/60 bg-neon-pink/5 px-3 py-2 text-sm text-foreground">
          {text}
        </p>
      );
    case "purchase":
    case "sold":
    case "reload":
    case "cyberware_installed":
    case "moved_house":
    case "home_furnished":
    case "home_visit":
    case "friend_came":
    case "favour_called":
      return (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-accent">◆</span> {text}
        </p>
      );
    case "npc_read":
      return (
        <p className="border-l-2 border-neon-pink/60 pl-3 font-mono text-xs text-neon-pink">
          ◆ {text}
        </p>
      );
    case "hook_negotiated":
      return (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-accent">◆</span> {text}
        </p>
      );
    case "hook_offered":
    case "hook_declined":
    case "hook_expired":
    case "mission_started":
      return (
        <p className="my-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          — {text} —
        </p>
      );
    case "travelled":
      return (
        <p className="font-mono text-xs text-accent">
          <span className="text-accent">➜</span> <NpcText text={text} />
          {browse}
        </p>
      );
    case "shop_browsed":
      return (
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-accent">◆</span> {text}
          {browse}
        </p>
      );
    // Something the character tried and could not do. Shown for the same reason
    // a travel line is: without it the prose says they went and the map says
    // they did not, and the player has no way to tell which is true.
    case "inventory_changed":
      return (
        <p role="status" className="font-mono text-xs text-accent">
          {text}
        </p>
      );
    case "action_refused":
      return (
        <p className="font-mono text-xs text-ember">
          <span>✕</span> {text}
        </p>
      );
    case "check_prompt":
      return null;

    default:
      return <p className="font-mono text-xs text-muted-foreground">{text}</p>;
  }
}

const LIFE_EVENT_TYPES = new Set([
  AGENT_CALL_ENDED,
  "neighborhood_action",
  "encounter_ended",
  "player_input",
  "travelled",
  "action_refused",
  // They asked to see what a seller has; the counter opened on it.
  "shop_browsed",

  "life_narration",
  "life_action",
  "inventory_changed",
  "life_note",
  "skill_check",
  "hook_offered",
  "hook_negotiated",
  "npc_read",
  // "oracle_roll" is intentionally hidden for now; the raw die results were
  // reading as noise next to the narration. Re-enable here to bring the box back.
  "pressure_moved",
  "pressure_arrived",
  "hook_declined",
  "hook_expired",
  "mission_started",
  "mission_completed",
  // What you bought and what you loaded: short, factual, and the record that
  // the money actually turned into something.
  "purchase",
  "sold",
  "reload",
  "cyberware_installed",
  // A new home, or a new Lifestyle: the deposit and the new monthly bill.
  "moved_house",
  // What was bought for it.
  "home_furnished",
  // Somebody came round, and it was a good evening.
  "home_visit",
  "friend_came",
  "grew_closer",
  // A place that was glad to see them did something about it.
  "favour_called",
  // The climb: what went up, and what paid for it.
  "milestone",
  "want_reached",
  "skill_raised",
  "role_rank_raised",
  "ip_awarded",
  // Somebody moved while the character was not looking.
  "world_moved",
  // A new day, and what is waiting in it.
  "day_began",
]);

/**
 * What the log actually shows: the Life event types, minus the narration that
 * is already printed in its own block below the input.
 *
 * Shared, because the screen has to ask the same question the log answers — an
 * opening with nothing in it is what puts the scene picture at full height, and
 * a second copy of this filter would drift from the first the day one of the
 * event types moves.
 */
function shownLifeEvents(events: CampaignEvent[], suppressText?: string): CampaignEvent[] {
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  const suppressed = suppressText ? norm(suppressText) : null;
  return events
    .filter(
      (e) =>
        LIFE_EVENT_TYPES.has(e.type) &&
        (e.type !== "encounter_ended" || readSceneCombatEnd(e.data)) &&
        // That somebody trusts them is said once it has been shown.
        !(e.type === "grew_closer" && "step" in (readGrewCloser(e.data) ?? {})),
    )
    .filter(
      (e) =>
        !(
          suppressed &&
          (e.type === "life_narration" || e.type === "encounter_ended") &&
          norm(lifeEventText(e)) === suppressed
        ),
    )
    .slice(-40);
}

/**
 * The running log. The current turn's narration is shown below the input in its
 * own block, so any narration text identical to it is dropped here: the same
 * paragraph twice reads as a bug, because it is one.
 */
function LifeLog({
  events,
  suppressText,
  climber,
  here = null,
  onBrowse,
}: {
  events: CampaignEvent[];
  suppressText?: string;
  climber?: Climber;
  here?: string | null;
  onBrowse?: ((vendorId: string) => void) | undefined;
}) {
  const shown = shownLifeEvents(events, suppressText);
  // Nothing has happened yet: the scene above is the screen, and an empty
  // bordered box under it reads as something that failed to load. The wait
  // itself is no longer this component's problem — it renders once, at the
  // bottom of the screen, above the input, rather than at the tail of
  // whatever this box happens to hold.
  if (shown.length === 0) return null;
  // One scroller on a phone (the page); the desktop column keeps its own.
  return (
    <div className="space-y-3 border border-border bg-card/40 p-4 lg:flex-1 lg:overflow-y-auto">
      {shown.map((e) => (
        <LifeEvent
          key={e.id}
          event={e}
          here={here}
          onBrowse={onBrowse}
          {...(climber ? { climber } : {})}
        />
      ))}
    </div>
  );
}

/** One option, shown only when the player asked: time, money and dice up front. */
function ActionCard({
  action,
  character,
  context,
  onPick,
  busy,
}: {
  action: LifeActionCard;
  character: FullCharacter;
  /**
   * The live context the roll will use: worn armor, current Humanity, and the
   * district underfoot. The card prints the number the engine is going to add,
   * so it has to be asked the same question the check asks — without the
   * district, a Local Expert option advertised a Level the character only has
   * in another neighbourhood.
   */
  context: CurrentStatsContext;
  onPick: () => void;
  busy: boolean;
}) {
  const skillId = action.skillId ? resolveSkillId(action.skillId) : null;
  const line = skillId
    ? gmSkillList(character, character.skills.length, context).find((s) => s.id === skillId)
    : undefined;
  const hint = skillId
    ? {
        // The engine's own label, which names the specialization — and for
        // Local Expert, the district this number is for.
        name: line?.skill ?? getSkill(skillId).name,
        base: line?.base,
      }
    : null;

  return (
    <button type="button" className="life-suggestion" disabled={busy} onClick={onPick}>
      <span>
        {action.label}
        {action.description && <small>{action.description}</small>}
      </span>
      <span>
        {[
          formatDuration(action.timeMinutes),
          action.knownCost ? action.knownCost + "eb" : "",
          hint ? hint.name + (hint.base === undefined ? "" : " +" + hint.base) : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </button>
  );
}

/**
 * The offer on the table.
 *
 * Everything shown here is read off the mission this offer will actually start:
 * the title, the broker, the fee, the pitch. Pushing on the terms posts a real
 * check the player rolls on the same card as any other, and the engine decides
 * what it bought.
 */
function HookCard({ life }: { life: ReturnType<typeof useLife> }) {
  const hook = life.hook;
  const [reason, setReason] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [isClosing, setIsClosing] = useState(false);
  const [passed, setPassed] = useState(false);
  if (!hook && !passed) return null;
  if (!hook) return null;

  const { offer, terms, mission } = hook;
  const free = !terms.basePayout;
  const raised = terms.payout !== terms.basePayout;
  const learned = knownTerms(terms, offer);
  const asks = openAsks(terms, offer);
  const blocked = life.busy || life.held;
  const expanded = isOpen && !isClosing && !passed;

  if (passed) {
    return (
      <section className="border border-neon-pink/40 bg-neon-pink/5 px-4 py-3">
        <p className="text-sm text-muted-foreground">
          Passed on <span className="font-semibold text-foreground">{mission.title}</span>
        </p>
      </section>
    );
  }

  return (
    <section className="border border-neon-pink bg-neon-pink/5">
      <Collapsible open={expanded} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-start justify-between gap-3 p-4 text-left"
            aria-label="Toggle job offer details"
          >
            <div className="min-w-0 flex-1">
              <Label>{free ? "Somebody is asking" : "Work on the table"}</Label>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="text-base font-bold">{mission.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {offer.brokerName}, {offer.brokerLine}
                </p>
                <p className="num font-mono text-sm">
                  {raised && (
                    <span className="mr-2 text-muted-foreground line-through">
                      {terms.basePayout}eb
                    </span>
                  )}
                  <span className="font-bold text-neon-pink">
                    {free ? "Nobody is paying" : `${terms.payout}eb`}
                  </span>
                  <span className="ml-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {offer.district}
                  </span>
                </p>
              </div>
              {hook.dueDay !== undefined && (
                <p className="mt-2 text-xs text-amber-400">
                  Accept before midnight at the start of day {hook.dueDay}.
                </p>
              )}
            </div>
            <span className="mt-0.5 shrink-0 text-muted-foreground">
              <ChevronDown
                className={`h-5 w-5 transition-transform duration-200 ${
                  expanded ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="px-4 pb-4">
          <div className="space-y-3">
            <p className="text-sm leading-relaxed">
              <NpcText text={offer.pitch} />
            </p>
            <p className="text-sm">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                They want{" "}
              </span>
              {offer.ask}
            </p>

            {learned.length > 0 && (
              <ul className="space-y-1 border-l-2 border-accent pl-3">
                {learned.map((fact) => (
                  <li key={fact} className="text-sm text-accent">
                    {fact}
                  </li>
                ))}
              </ul>
            )}

            {asks.length > 0 && (
              <div className="space-y-1">
                <Label>Before you answer</Label>
                <div className="grid gap-2 sm:flex sm:flex-wrap">
                  {asks.map((spec) => (
                    <Button
                      key={spec.ask}
                      variant="outline"
                      disabled={blocked}
                      title={spec.blurb}
                      onClick={() => life.pushHook(spec.ask)}
                      className="h-auto w-full flex-col items-start gap-1 whitespace-normal py-2 text-left sm:w-auto"
                    >
                      <span className="text-sm font-semibold">{spec.label}</span>
                      <span className="num font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        {getSkill(spec.skillId).name} · {formatDuration(spec.minutes)}
                      </span>
                      {/* Hover-only blurbs are invisible on touch, so it is written out here. */}
                      <span className="text-xs font-normal text-muted-foreground sm:hidden">
                        {spec.blurb}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Nothing starts until you say yes.
              {free && ` Say no, and ${calledBy(offer.brokerName)} goes without you.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={blocked}
                onClick={() => {
                  setIsClosing(true);
                  life.acceptHook();
                }}
              >
                {free ? "Go with them" : "Take the job"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={blocked}
                onClick={() => {
                  setIsClosing(true);
                  setPassed(true);
                  life.declineHook(reason || "Not this one.");
                }}
              >
                {free ? "Not this time" : "Turn it down"}
              </Button>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="…or say why (optional)"
                className="min-w-[12rem] flex-1 border border-border bg-background px-2 py-1 text-sm"
                disabled={blocked}
              />
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}

/**
 * The full status sheet for illustrated Life and the rail for the authored
 * opera offer. Both use the same character, resources, journal and tools.
 */
function LifeRail({
  life,
  bundle,
  luckLeft,
  luckMax,
  status,
  journal,
  compact = false,
  onOpenShop,
  onOpenHome,
}: {
  life: ReturnType<typeof useLife>;
  bundle: NonNullable<ReturnType<typeof useLife>["bundle"]>;
  luckLeft: number;
  luckMax: number;
  status: StatusView;
  compact?: boolean;
  /** History and neighborhood leads, with a way to return to the scene. */
  journal: (close: () => void) => ReactNode;
  /** Turn the main column into the shop (the Counter). */
  onOpenShop: () => void;
  /** Into the room they live in, wherever they are now. */
  onOpenHome: () => void;
}) {
  const home = homeOf(bundle);
  const awayBy = home.here
    ? 0
    : travelMinutes(
        bundle.campaign.location_key ?? DEFAULT_START,
        home.at,
        life.vehicleRule ?? undefined,
      );
  const [reachOpen, setReachOpen] = useState(false);
  const navigation = (
    <nav className="life-rail-nav" aria-label="Campaign">
      <SheetDrawer
        label="Character"
        character={bundle.character}
        cashOnHand={bundle.vitals.eurobucks}
        inventory={bundle.inventory}
        cyberware={bundle.cyberware}
      />
      {bundle.homeRoom ? (
        <DockTile
          icon={<House className="size-6" />}
          label="Home"
          badge={home.here ? null : formatDuration(awayBy)}
          title={home.here ? "Your place" : `Go home (${formatDuration(awayBy)})`}
          disabled={!home.here && (life.busy || life.held || life.travelBusy)}
          onClick={onOpenHome}
        />
      ) : (
        <HomeSheet life={life} />
      )}
      <PeopleStrip
        people={life.people}
        standings={life.standings}
        asking={{
          onAsk: life.callFriend,
          busy: life.busy,
          said: life.friendSaid,
        }}
      />
      <RecordSheet bundle={bundle} journal={journal} />
      {!compact && <ScreamsheetSheet bundle={bundle} />}
    </nav>
  );
  const resources = (
    <>
      <ResourceStrip status={status} />

      <ClimbIntro
        campaignId={bundle.campaign.id}
        pinnedCount={life.pinned.length}
        onShow={() => setReachOpen(true)}
      />
    </>
  );
  const services = (
    <>
      <WithinReachSheet life={life} open={reachOpen} onOpenChange={setReachOpen} />
      {/* Renders nothing unless the place you are standing in has taken to you. */}
      <FavoursSheet bundle={bundle} />
      <DockTile icon={<ShoppingBag className="size-6" />} label="Shop" onClick={onOpenShop} />
      <RipperdocSheet
        bundle={bundle}
        narrate={life.narrateFixedResult}
        onTravel={life.travelTo}
        travelBusy={life.travelBusy}
        travelMode={life.vehicleRule}
      />
      {/* Renders nothing at all for a character without Maker. */}
      <WorkshopSheet bundle={bundle} />
      {/* Nor this for a Role with nothing to set. */}
      <RoleSheet bundle={bundle} narrate={life.narrateFixedResult} />
    </>
  );
  const tools = (
    <>
      {compact ? (
        <div className="life-tools">{services}</div>
      ) : (
        <details className="life-tools">
          <summary>Tools and services</summary>
          {services}
        </details>
      )}
      <Link
        to="/roster"
        className="block text-center font-mono text-[10px] uppercase tracking-[0.2em] text-text-dim hover:text-foreground"
      >
        Back to the roster
      </Link>
    </>
  );
  return (
    <>
      <CharacterCard
        name={bundle.character.character.name}
        handle={bundle.character.character.handle}
        role={bundle.character.character.role}
        portraitPath={bundle.character.character.portrait_path}
        portraitId={bundle.character.character.portrait_id}
        hp={{ current: bundle.vitals.hp_current, max: bundle.vitals.hp_max }}
        humanity={{ current: bundle.vitals.humanity_current, max: bundle.vitals.humanity_max }}
        luck={{ left: luckLeft, max: luckMax }}
        wound={bundle.vitals.wound_state}
        injury={bundle.injury ? injuryName(bundle.injury) : undefined}
        cash={compact ? formatMoney(status.money.eurobucks) : undefined}
      />
      <ClimbStrip bundle={bundle} />
      {bundle.want && <WantStrip want={bundle.want} onOpen={() => setReachOpen(true)} />}

      {compact ? (
        <>
          {navigation}
          <details className="lucy-rail-details">
            <summary>More status and tools</summary>
            <div>
              <VitalBar
                label="Humanity"
                current={bundle.vitals.humanity_current}
                max={bundle.vitals.humanity_max}
              />
              {resources}
              <ScreamsheetSheet bundle={bundle} />
              {tools}
            </div>
          </details>
        </>
      ) : (
        <>
          {resources}
          {navigation}
          {tools}
        </>
      )}
    </>
  );
}

export function LifeScreen(props: { campaignId: string }) {
  return <CampaignLife key={props.campaignId} {...props} />;
}

function CampaignLife({ campaignId }: { campaignId: string }) {
  const life = useLife(campaignId);
  const [connecting, connect] = useState<Run | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);
  const switchingView = useRef(false);
  const bundle = life.bundle;
  // Theirs only while they are standing in it, and not with somebody swinging at them.
  const myRoom = bundle?.homeRoom && homeOf(bundle).here ? bundle.homeRoom : null;
  const inside = homeOpen && !!myRoom && !life.fight;
  const atlas = useCityMap({
    compact: true,
    bundle,
    onTravel: life.depart,
    travelBusy: life.busy || life.held,
  });
  const soundControls = useLifeSound(life, inside || atlas.open);
  const lucyHook = life.hook?.missionId === A_NIGHT_AT_THE_OPERA.id ? life.hook : null;
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<{
    text: string;
    card: LifeActionCard;
    turn: string | undefined;
  }>();
  const pickedForThisTurn =
    picked && picked.text === draft && picked.turn === bundle?.events.at(-1)?.id
      ? picked.card
      : undefined;
  const correctCheck = async (id: string) => {
    const prompt = bundle?.events.findIndex((e) => e.id === id) ?? -1;
    const original =
      prompt > 0 && !bundle?.hook
        ? bundle?.events
            .slice(0, prompt)
            .reverse()
            .find((e) => e.type === "player_input")?.summary
        : "";
    if (await life.correctJobCheck(id).catch(() => false)) {
      setPicked(undefined);
      setDraft(playerWords(original ?? ""));
      requestAnimationFrame(() => document.getElementById("life-intent")?.focus());
    }
  };
  const [submitted, setSubmitted] = useState("");
  const sending = useRef(false);
  const send = async (input: string, card?: LifeActionCard) => {
    if (sending.current || life.busy || !input.trim()) return;
    sending.current = true;
    setSubmitted(card?.label ?? input);
    try {
      const result = await life.act(
        input,
        card
          ? {
              minutes: card.timeMinutes,
              ...(card.local && { local: card.local }),
              ...(card.knownCost ? { spend: { amount: card.knownCost, reason: card.label } } : {}),
            }
          : undefined,
      );
      if (result === true && (!card || card === pickedForThisTurn)) {
        setDraft("");
        setPicked(undefined);
      }
    } finally {
      sending.current = false;
      setSubmitted("");
    }
  };
  const call = life.agentCall;
  const hangUp = async (keyboard: boolean) => {
    if (!call || sending.current || life.busy) return;
    sending.current = true;
    try {
      await life.hangUp(call.contactKey);
      if (keyboard) document.getElementById("life-intent")?.focus();
    } catch {
      // useLife displays the save error and keeps the call available for retry.
    } finally {
      sending.current = false;
    }
  };
  // The Counter: a shop takes the main column, in place of the scene, until the
  // player leaves it. The phone's status sheet is closed so the shop is what
  // they see.
  const [shopOpen, setShopOpen] = useState(false);
  /** The seller the Counter opens on, when the story or a log line chose one. */
  const [opening, setOpening] = useState<{ vendor: string | null; item?: string }>({
    vendor: null,
  });
  const shopVendor = opening.vendor;
  const [statusOpen, setStatusOpen] = useState(false);
  const returnFromShop = useRef<{ scroll: number; target: string } | null>(null);
  const shopHeading = useRef<HTMLDivElement>(null);
  const openShop = (vendorId: string | null = null, item?: string) => {
    returnFromShop.current = {
      scroll: window.scrollY,
      target: document.activeElement?.id === "life-browse" ? "life-browse" : "life-intent",
    };
    setStatusOpen(false);
    setOpening({ vendor: vendorId, ...(item && { item }) });
    setShopOpen(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    if (!returnFromShop.current) return;
    if (shopOpen) {
      shopHeading.current?.focus({ preventScroll: true });
    } else {
      const { scroll, target } = returnFromShop.current;
      returnFromShop.current = null;
      document.getElementById(target)?.focus({ preventScroll: true });
      window.scrollTo({ top: scroll, behavior: "instant" });
    }
  }, [shopOpen]);
  useEffect(() => {
    if (homeOpen && bundle && !inside) setHomeOpen(false);
  }, [homeOpen, bundle, inside]);
  const goHome = async () => {
    if (!bundle || life.travelBusy) return;
    const { at, here } = homeOf(bundle);
    setStatusOpen(false);
    setShopOpen(false);
    if (here || (await life.arriveAt(at))) setHomeOpen(true);
  };
  const landedSummary = useRef<HTMLDivElement>(null);
  const restoreRollFocus = useRef(false);
  useEffect(() => {
    if (restoreRollFocus.current && landedSummary.current) {
      restoreRollFocus.current = false;
      landedSummary.current.focus({ preventScroll: true });
    }
  }, [life.checkAttempt]);
  // Who sells where the character stands, for the switch above the scene. A
  // trip away from the shop closes the Counter: it belongs to where they were.
  const standing = bundle ? standingAt(bundle.campaign) : null;
  const refused = !!bundle && refusedService(bundle.events, standing, bundle.clock.day);
  const sellerHere =
    standing && !refused && !hasFlag(bundle?.places[standing], "shut")
      ? (shopsAt(standing)[0] ?? null)
      : null;
  const lastStanding = useRef(standing);
  const activeJob = bundle?.phase === "job" ? bundle.campaign.current_mission_id : null;
  const lastJob = useRef(activeJob);
  useEffect(() => {
    if (
      activeJob &&
      (lastJob.current !== activeJob || lastStanding.current !== standing) &&
      !shopOpen &&
      !inside
    ) {
      window.scrollTo({ top: 0, behavior: "instant" });
      shopHeading.current?.focus({ preventScroll: true });
    }
    lastJob.current = activeJob;
  }, [activeJob, standing, shopOpen, inside]);
  useEffect(() => {
    if (lastStanding.current !== standing && shopOpen && shopVendor !== FIXER_VENDOR.id) {
      setShopOpen(false);
    }
    lastStanding.current = standing;
  }, [standing, shopOpen, shopVendor]);
  // "What have you got?" opens the Counter on its own. The turn writes a
  // shop_browsed row when the engine found a seller to show; the newest one
  // seen when the screen first loaded is remembered, so a reload never
  // reopens an old visit and only a turn taken here opens the shop.
  const browsed = bundle ? newestBrowse(bundle.events) : null;
  const seenBrowse = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!bundle) return;
    if (seenBrowse.current === undefined) {
      seenBrowse.current = browsed?.eventId ?? null;
      return;
    }
    if (browsed && browsed.eventId !== seenBrowse.current) {
      seenBrowse.current = browsed.eventId;
      openShop(browsed.vendorId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle, browsed?.eventId]);
  useEffect(() => {
    if (!shopOpen) return;
    const onKey = (e: KeyboardEvent) => {
      // Reduced motion can unmount the dialog before Escape reaches the window.
      // Radix has already handled that key. Keep the shop open for the next one.
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]"))
        setShopOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shopOpen]);
  // Which job's "Previously" this browser has put away. Read when the screen
  // first draws, so a card already put away never flashes back for a frame; it
  // is a per-viewer convenience held in storage that may be absent or blocked
  // (`readDismissed` answers null then, and the card simply shows again).
  const [dismissedFrame, setDismissedFrame] = useState<string | null>(() =>
    readDismissed(campaignId),
  );
  useEffect(() => {
    setDismissedFrame(readDismissed(campaignId));
  }, [campaignId]);

  /**
   * What the last turn cost.
   *
   * Diffed across bundles rather than read from a row: every one of these
   * numbers was already moved by the turn and written down, and none of them
   * was ever shown as a CHANGE. Called above the loading and error returns
   * below, because hooks do not get to be conditional.
   */
  const inventoryRefusals = (() => {
    const rows: CampaignEvent[] = [];
    for (const event of [...(bundle?.events ?? [])].reverse()) {
      if (event.type === "player_input") break;
      if (
        event.type === "action_refused" &&
        (event.data as { code?: unknown } | null)?.code === "inventory_unavailable"
      )
        rows.push(event);
    }
    return rows.reverse();
  })();
  const receipts = useReceipts(
    bundle
      ? snapshotOf({
          clock: bundle.clock,
          vitals: bundle.vitals,
          inventory: carriedKit(bundle.inventory).flatMap((group) =>
            group.lines.map((line) => ({
              key: `${group.kind}:${line.itemId}`,
              name: line.name,
              quantity: line.quantity,
            })),
          ),
          npcs: bundle.npcs.map((n) => ({ ...n, met: !!acquaintanceOf(n) })),
          matters: life.matters.every,
          pressure: bundle.pressure,
          goals: life.pinned,
          climb: {
            reputation: bundle.climb.reputation.level,
            tierIndex: JOB_TIERS.findIndex((t) => t.id === bundle.climb.tier.tier.id),
            tierName: bundle.climb.tier.tier.name,
          },
          sheet: bundle.sheet,
          want: bundle.want,
          been: life.people.flatMap((p) => p.page?.been.map((b) => b.says) ?? []),
          ...(bundle.homeRoom ? { given: givenIn(bundle.homeRoom.room) } : {}),
        })
      : null,
  );

  // Open the first moment automatically, once, so Life is never a blank page.
  const opened = useRef<string | null>(null);
  useEffect(() => {
    // A cached terminal scene can mount briefly during the return to Life.
    // Never start a paid turn off the old phase or an unanswered agreement.
    if (!bundle || life.refreshing || lucyHook || life.busy || life.actionError) return;
    if (bundle.phase === "aftermath" || bundle.phase === "job") return;
    if (life.narration || life.held) return;
    if (life.atNeighborhoodScene || atArrival(bundle.events)) return;
    const key = `${bundle.campaign.id}:${bundle.clock.day}`;
    if (opened.current === key) return;
    opened.current = key;
    life.openMoment();
  }, [bundle, life, lucyHook]);

  // A fight that is over is paid for and told without being asked, once a visit. After
  // that there is a button, so a dropped connection never strands anybody.
  const told = useRef<string | null>(null);
  const over = life.fight && life.fight.stage !== "start" ? bundle?.events.at(-1)?.id : null;
  useEffect(() => {
    if (!over || life.fate || life.busy || life.fightError || told.current === over) return;
    told.current = over;
    life.settleFight();
  }, [over, life]);
  // Trouble across a counter is trouble in the scene.
  const trouble = !!life.fight;
  useEffect(() => {
    if (trouble) setShopOpen(false);
  }, [trouble]);

  if (life.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading your life…</p>;
  }
  if (!bundle && life.error)
    return <p className="p-8 text-sm text-destructive">{life.error.message}</p>;
  if (!bundle) return null;

  const reader = netReader(bundle);
  const session = connecting ?? (reader && online(reader.run) ? reader.run : null);
  if (session && bundle.job?.net && !life.held && !life.fight)
    return (
      <Suspense fallback={<p>Linking deck…</p>}>
        <LiveDeck
          live={{ initial: session, save: netWriter(bundle), cancel: () => connect(null) }}
        />
      </Suspense>
    );

  const luckMax = luckPoolMax(statsRecord(bundle.character));
  const luckLeft = luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character));

  /**
   * Where the player stands, derived from rows this screen already holds.
   *
   * Life carries no mission runtime, so no objectives are passed: in Life the
   * commitments are the situations and the clocks. Play passes its own.
   */
  const status = statusView({
    campaign: bundle.campaign,
    vitals: bundle.vitals,
    character: bundle.character,
    situations: life.situations,
    clocks: life.clocks,
    promised: life.matters.open,
    currentKey: life.situation?.key ?? null,
    pinned: life.pinned,
  });

  // Read at render rather than held in a hook: this sits after the screen's
  // early returns, and the card should vanish the moment they act anyway —
  // their own turn makes the newest event recent.
  const working = !!(life.story || life.job);
  const returning =
    !working && welcomeBack(bundle.events.at(-1)?.created_at, Date.now(), status.commitments);
  // How the last job closed, until the player does anything or puts it away.
  const previously = previouslyFor({
    latest: bundle.lastFrame,
    events: bundle.events,
    dismissedId: dismissedFrame,
  });

  /**
   * The live context every number on this screen is read through: worn armor,
   * current Humanity, and the district under the character's feet. A Local
   * Expert check is about the neighbourhood they are standing in, so the
   * district travels with the rest of it.
   */
  const rollContext: CurrentStatsContext = {
    vitals: bundle.vitals,
    inventory: bundle.inventory,
    cyberware: bundle.cyberware,
    districtKey:
      resolvePosition(bundle.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
  };

  const locationKey = bundle.campaign.location_key ?? DEFAULT_START;
  // Who is in the scene, as faces: the people this passage names (when the
  // engine has them here) and the walk-ons it tagged. A place's usual roles
  // that the passage never brings in are not shown.
  const sharedJob = call && !working ? lastWorkTogether(bundle.mapEvents, call.contactKey) : null;
  const speaker = call?.name ?? readAgentCallEventData(life.narration?.event.data)?.name;
  const localPerson = castHere(bundle);
  const faces = sceneFaces({
    text: life.narration?.text ?? "",
    walkOns: life.narration?.walkOns.filter((person) => person.name !== speaker || !speaker) ?? [],
    present: [
      ...bundle.guests.here,
      ...(localPerson && !bundle.guests.here.length ? [localPerson] : []),
    ]
      .map((p) => p.name)
      .filter((name) => name !== speaker),
    people: life.people,
    story: life.story?.people.filter(
      (p) => life.story!.near.includes(p.id) && callsBy(life.narration?.text ?? "", p.name),
    ),
  });
  const latestRoll = currentLifeRoll(bundle.events);
  const attempt = life.checkAttempt;
  const activeAttempt =
    attempt &&
    (life.checkBusy ||
      life.pendingCheck?.eventId === attempt.pending.eventId ||
      latestRoll?.promptId === attempt.pending.eventId)
      ? attempt
      : null;
  const recovered = life.checkSettlement?.saved;
  const saved =
    activeAttempt && latestRoll?.promptId !== activeAttempt.pending.eventId
      ? recovered
        ? readLifeRoll(recovered)
        : null
      : latestRoll;
  const checkResult = saved?.roll ?? activeAttempt?.roll;
  const resultPrompt = saved?.promptId ?? activeAttempt?.pending.eventId;
  const outcome = saved ? lifeRollOutcome(saved, bundle.events) : undefined;
  const unresolved = !!activeAttempt && !saved && !life.checkBusy;
  const settlement = activeAttempt ? life.checkSettlement : undefined;
  const canRoll = life.pendingCheck?.eventId !== resultPrompt ? life.pendingCheck : null;
  // Keep the setup passage in its original place when the answer arrives below the die.
  const setup =
    outcome && saved
      ? bundle.events
          .filter((event) => event.type === "life_narration" && event.seq < saved.event.seq)
          .at(-1)
      : undefined;
  const passage =
    !working && outcome && life.narration?.event.id === outcome.id
      ? setup
        ? {
            title: (setup.data as { title?: string } | null)?.title ?? "",
            text: setup.summary ?? "",
            before: sceneBeforeTrip(bundle.events, setup.seq),
            event: setup,
          }
        : null
      : life.narration;
  const resultStatus = outcome
    ? null
    : life.checkBusy
      ? "Resolving the outcome…"
      : unresolved
        ? settlement?.state === "unsaved"
          ? "The roll could not be saved."
          : "The roll could not be verified."
        : saved
          ? "Roll saved. The scene outcome is unavailable."
          : null;
  const lastEvent = bundle.events.at(-1);
  const expiredOffer = [...bundle.events]
    .reverse()
    .find(
      (event) =>
        event.type === "hook_expired" ||
        event.type === "hook_offered" ||
        event.type === "player_input",
    );
  const callEnded = lastEvent?.type === AGENT_CALL_ENDED ? lastEvent.summary : null;
  const visibleEvents = shownLifeEvents(bundle.events);

  const chips = [
    { label: "HP", value: `${bundle.vitals.hp_current}/${bundle.vitals.hp_max}` },
    { label: "Cash", value: formatMoney(bundle.vitals.eurobucks) },
    { label: "Luck", value: `${luckLeft}/${luckMax}` },
    ...(status.commitments.overdue
      ? [{ label: "Overdue", value: String(status.commitments.overdue) }]
      : status.commitments.dueToday
        ? [{ label: "Due today", value: String(status.commitments.dueToday) }]
        : []),
  ];
  /** The engine rolls; the card only animates toward what it rolled. */
  const rollCheck = (pending: PendingCheck, luckSpend: number): CheckRoll =>
    rollPendingCheck({
      campaign: bundle.campaign,
      character: bundle.character,
      vitals: bundle.vitals,
      inventory: bundle.inventory,
      cyberware: bundle.cyberware,
      ready: bundle.home.ready,
      pending,
      luckSpend,
    });

  /** The chance of the same check, built from the same inputs as the roll. */
  const checkOdds = (pending: PendingCheck, luckSpend: number) =>
    previewPendingCheck({
      campaign: bundle.campaign,
      character: bundle.character,
      vitals: bundle.vitals,
      inventory: bundle.inventory,
      cyberware: bundle.cyberware,
      ready: bundle.home.ready,
      pending,
      luckSpend,
    });

  /** A fight that is about to start, and everything there is to do about it instead. */
  const standoffCard = (facing: Facing) => (
    <StandoffCard
      key={facing.id}
      facing={facing}
      beside={life.beside.map((p) => p.name)}
      about={
        facing.fight.story
          ? planFor(bundle.story, facing.fight.story, bundle.clock.day)?.goal?.says
          : feudPlanFor(bundle, facing.fight)?.goal?.says
      }
      theirs={
        facing.fight.feud ? life.beside.find((p) => p.id === facing.fight.mate)?.name : undefined
      }
      mate={life.beside.find((p) => p.id === facing.fight.mate)?.name}
      cash={bundle.vitals.eurobucks}
      said={
        // It walked in on whatever they had just typed. That is still theirs to try.
        (facing.fight.story || facing.fight.feud) && !facing.fight.typed
          ? inventoryPlayerInput(bundle.events, facing.id)?.summary?.trim()
          : undefined
      }
      busy={waiting}
      luckRemaining={luckLeft}
      own={standoffOwn(bundle, facing)}
      calls={life.people.flatMap(({ key, page }) =>
        page?.offer?.what === "come" && !page.offer.reason
          ? [{ key, name: page.offer.name, says: page.offer.says }]
          : [],
      )}
      onCall={life.callFriend}
      check={(move, idea, own) => standoffCheck(bundle, facing, move, idea, own)}
      odds={checkOdds}
      roll={rollCheck}
      onRolled={(rolled) =>
        life.rollStandoff({ fight: facing.id, n: facing.standoff.tries.length, ...rolled })
      }
      unsaved={life.standoffUnsaved}
      onRetry={life.retryStandoff}
      onEnd={(ending) => life.endStandoff({ fight: facing.id, ...ending })}
      onIdea={(words) => life.readIdea(facing.id, words)}
      onFight={life.startFight}
    />
  );

  const journal = (close: () => void) => (
    <>
      {lucyHook && <p>Adventure source · {lucyHook.mission.source}</p>}
      {life.phase === "life" && (
        <NeighborhoodCard
          journal
          state={bundle.neighborhood}
          context={neighborhoodContext(bundle)}
          location={locationKey}
          travelMode={life.vehicleRule}
          busy={life.busy || life.held}
          act={life.takeNeighborhoodAction}
          travel={(to) => {
            close();
            setStatusOpen(false);
            life.travelTo(to);
          }}
        />
      )}
      {visibleEvents.length > 0 && (
        <details className="my-4">
          <summary className="cursor-pointer py-2">Earlier events</summary>
          <LifeLog
            events={bundle.events}
            here={standing}
            onBrowse={(vendor) => {
              close();
              openShop(vendor);
            }}
            climber={{
              roleId: bundle.character.character.role,
              homeDistrictKey: homeTurf(bundle.character),
            }}
          />
        </details>
      )}
    </>
  );
  const rail = (compact = false) => (
    <div className="life-rail">
      <LifeRail
        compact={compact}
        life={life}
        bundle={bundle}
        luckLeft={luckLeft}
        luckMax={luckMax}
        status={status}
        journal={journal}
        onOpenShop={() => openShop()}
        onOpenHome={() => void goHome()}
      />
    </div>
  );
  const waiting = life.busy || !!submitted;
  const suggested = life.actions.map((action) => (
    <ActionCard
      key={action.label}
      action={action}
      character={bundle.character}
      context={rollContext}
      busy={waiting}
      onPick={() => {
        if (!working) return void send(cardInput(action), action);
        const text = playerWords(cardInput(action));
        const editing = draft.trim() && !pickedForThisTurn;
        setDraft(editing ? `${draft.trimEnd()} ${text}` : text);
        setPicked(editing ? undefined : { text, card: action, turn: bundle.events.at(-1)?.id });
        requestAnimationFrame(() => document.getElementById("life-intent")?.focus());
      }}
    />
  ));
  const scene = sceneArt(locationKey);
  const atHome =
    standing &&
    standing === (bundle.campaign.home_place_key ?? bundle.character.finance?.home_place_key);
  const latest = visibleEvents.at(-1);
  // A resumed offer may contain the old automatic introduction. Show replies to
  // player actions here, while keeping earlier narration available in the Journal.
  const offeredAt = lucyHook
    ? bundle.events.filter((e) => e.type === "hook_offered").at(-1)?.seq
    : undefined;
  const showPassage =
    !lucyHook ||
    !!call ||
    bundle.events.some(
      (e) =>
        e.type === "player_input" &&
        e.seq > (offeredAt ?? -1) &&
        e.seq < (life.narration?.event.seq ?? -1),
    );
  const illustrated = !lucyHook;
  const broker = bundle.story?.broker ?? bundle.job?.broker;
  const agreement = broker && !call && !life.fight && atAgreement(bundle.events, passage?.event.id);
  const exchange = lifeExchange(bundle.events, passage?.event, !!passage?.before);
  const artExchange =
    passage?.event === life.narration?.event
      ? exchange
      : lifeExchange(bundle.events, life.narration?.event, !!life.narration?.before);
  const moment = lifeSceneMoment({
    campaignId: bundle.campaign.id,
    location: locationKey,
    day: bundle.clock.day,
    minute: bundle.clock.minute,
    events: bundle.events,
    narration: life.narration?.event,
    faces,
    contacts: bundle.npcs,
    dead: bundle.dead,
    localPerson,
    atHome: !!atHome,
    homePicture: myRoom ? pictureOf(bundle.campaign.id, myRoom.at) : null,
    mission: bundle.job?.mission ?? bundle.story?.mission,
    player: artExchange.player?.summary ? playerWords(artExchange.player.summary) : null,
    blocked: !illustrated || !!call || !!life.narration?.before || !!life.fight,
    checking: !!canRoll || life.checkBusy || (!!checkResult && !outcome),
  });
  const featured = agreement ? null : moment.portrait;
  // Both views unmount on a switch. Return focus only after an explicit choice,
  // including when the apartment has to load before its controls are ready.
  const focusSelectedView = (button: HTMLButtonElement | null) => {
    if (button && switchingView.current) {
      switchingView.current = false;
      button.focus();
    }
  };
  const switchView = () => {
    switchingView.current = true;
    if (inside) setHomeOpen(false);
    else void goHome();
  };
  const homeSwitch = myRoom && !life.fight && (
    <div role="group" aria-label="Home view" className="life-home-switch">
      <button
        type="button"
        aria-pressed={!inside}
        ref={!inside ? focusSelectedView : undefined}
        onClick={inside ? switchView : undefined}
      >
        <MessageSquare aria-hidden size={20} />
        Scene
      </button>
      <button
        type="button"
        aria-pressed={inside}
        ref={inside ? focusSelectedView : undefined}
        disabled={!inside && life.travelBusy}
        onClick={inside ? undefined : switchView}
      >
        <House aria-hidden size={20} />
        Your place
      </button>
    </div>
  );
  const localActions = (faces.length > 0 ||
    sellerHere ||
    (atHome && bundle.character.character.role === "tech")) && (
    <div className="life-presence">
      <SceneFaces faces={faces} compact />
      <div className="life-local-actions">
        {sellerHere && (
          <button
            type="button"
            id="life-browse"
            className="life-link"
            onClick={() => openShop(sellerHere.id)}
          >
            Browse the counter
          </button>
        )}
        {atHome && bundle.character.character.role === "tech" && (
          <WorkshopSheet bundle={bundle} contextual />
        )}
      </div>
    </div>
  );
  const deciding = working && (!!canRoll || !!life.fight || !!life.checkBusy);
  const showComposer =
    !life.story?.over &&
    !life.job?.over &&
    !canRoll &&
    !life.checkBusy &&
    !unresolved &&
    !life.fight;
  const first =
    !showAll && showComposer && !life.held && !inside && !life.atNeighborhoodScene
      ? firstMoment(bundle.events)
      : null;
  const arrival =
    first?.lead && (first.choice === "take_work" ? lucyHook : life.narration) ? first : null;
  const composer = (
    <LifeComposer
      first={!!arrival}
      job={working}
      draft={draft}
      onDraft={setDraft}
      busy={waiting}
      onAct={() => void send(draft.trim(), working ? pickedForThisTurn : undefined)}
      onSuggest={life.askOptions}
      onHangUp={call ? (keyboard) => void hangUp(keyboard) : undefined}
      suggestions={
        life.actions.length > 0 && (
          <div className="life-suggestions" aria-label="Suggested actions">
            {working && <p>Choose an idea to edit before you act.</p>}
            {suggested.slice(0, 2)}
            {suggested.length > 2 && (
              <details className="life-more-actions">
                <summary>More actions ({suggested.length - 2})</summary>
                {suggested.slice(2)}
              </details>
            )}
          </div>
        )
      }
    />
  );
  /** The story's text box, for a screen that has taken the scene's place. */
  const talkFrom = (onScene: () => void): Talk => ({
    onSay: async (text) => (await life.act(text)) !== false,
    busy: life.busy,
    last: life.narration?.text ?? null,
    waitingOnRoll: !!life.pendingCheck,
    offered: !!life.hook,
    onScene,
  });
  if (arrival)
    return (
      <TooltipProvider delayDuration={150}>
        <FirstReply
          bundle={bundle}
          first={arrival}
          text={lucyHook?.offer.pitch ?? life.narration?.text ?? ""}
          speaker={lucyHook?.offer.brokerName ?? call?.name ?? null}
          composer={composer}
          busy={waiting}
          error={life.actionError}
          onShowAll={() => setShowAll(true)}
          offer={
            lucyHook ? (
              <OfferDecisions
                hook={lucyHook}
                busy={waiting}
                composer={null}
                onAccept={life.acceptHook}
                onPass={life.declineHook}
                onAsk={life.pushHook}
              />
            ) : null
          }
        />
      </TooltipProvider>
    );
  if (inside)
    return (
      <TooltipProvider delayDuration={150}>
        <div className="life-play">
          {atlas.dialog}
          <Suspense fallback={null}>
            <AtHome
              life={life}
              onMap={atlas.show}
              planning={atlas.open}
              key={myRoom.at}
              home={myRoom}
              talk={talkFrom(() => setHomeOpen(false))}
              viewSwitch={homeSwitch}
            />
          </Suspense>
        </div>
      </TooltipProvider>
    );
  return (
    <TooltipProvider delayDuration={150}>
      <div className="life-play">
        {atlas.dialog}
        <div className={lucyHook ? "life-shell lucy-shell" : "life-shell life-illustrated"}>
          <header className="life-mast">
            <div className="life-brand">
              {illustrated && <b aria-hidden="true">//</b>}
              Night City Tales {!illustrated && <b aria-hidden="true">//</b>}
            </div>
            {!illustrated && <span className="life-campaign">{bundle.campaign.name}</span>}
            <div className="life-utilities">
              {atlas.pin}
              <NCAmp compact>{soundControls}</NCAmp>
              {illustrated && (
                <nav className="life-header-nav" aria-label="Campaign">
                  <RecordSheet bundle={bundle} journal={journal} />
                  <PeopleStrip people={life.people} standings={life.standings} />
                </nav>
              )}
            </div>
            {illustrated && (
              <LifeStatus
                character={bundle.character.character}
                chips={chips}
                wound={bundle.vitals.wound_state}
                injury={bundle.injury ? injuryName(bundle.injury) : undefined}
                open={statusOpen}
                onOpenChange={setStatusOpen}
              >
                {rail()}
              </LifeStatus>
            )}
          </header>
          {!illustrated && (
            <MobileStatusBar
              title={bundle.character.character.name}
              chips={chips}
              open={statusOpen}
              onOpenChange={setStatusOpen}
              showRadio={false}
              wideDesktop={!!lucyHook}
            >
              {rail()}
            </MobileStatusBar>
          )}
          <div
            className={
              lucyHook
                ? "life-layout lucy-layout"
                : shopOpen
                  ? "life-counter-layout"
                  : working
                    ? "life-layout life-spread on-job"
                    : "life-layout life-spread"
            }
          >
            {illustrated && !shopOpen && (
              <SceneHero
                key={locationKey}
                locationKey={locationKey}
                clock={bundle.clock}
                illustrated
                portrait={submitted ? null : featured}
                item={moment.item}
                scene={moment.scene}
              />
            )}
            <div className="life-main" ref={shopHeading} tabIndex={-1}>
              {shopOpen ? (
                // The Counter, in place of the scene. The input is hidden: a
                // shop is for shopping, and "Talk to them" goes back to the scene.
                <ShopView
                  key={shopVendor ?? "shop"}
                  bundle={bundle}
                  vendorId={shopVendor}
                  fromLead={opening.item}
                  goHome={() => void goHome()}
                  talk={talkFrom(() => setShopOpen(false))}
                  onClose={() => setShopOpen(false)}
                  onTravel={life.travelTo}
                  travelBusy={life.travelBusy}
                  travelMode={life.vehicleRule}
                  onTalk={() => setShopOpen(false)}
                />
              ) : (
                <>
                  {illustrated && (
                    <div className="life-scene-heading">
                      <span>{scene.subtitle || scene.title}</span>
                      <span className="life-scene-clock">{formatLifeClock(bundle.clock)}</span>
                    </div>
                  )}
                  {illustrated && homeSwitch}
                  {/* What happened on the job they just finished: the peak, and what it left open. */}
                  {previously && bundle.lastFrame && (
                    <PreviouslyCard
                      frame={previously}
                      onDismiss={() => {
                        writeDismissed(campaignId, bundle.lastFrame!.settledId);
                        setDismissedFrame(bundle.lastFrame!.settledId);
                      }}
                    />
                  )}

                  {/* Coming back after a while: the threads they left open, by name. */}
                  {returning && (
                    <div className="border-l-2 border-accent bg-accent/5 px-3 py-2">
                      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                        Where you left off
                      </p>
                      <ul className="mt-1 space-y-0.5 text-sm text-foreground">
                        {returning.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <LifeSceneContent
                    lead={
                      lucyHook ? (
                        <LucyOffer
                          hook={lucyHook}
                          location={scene.title + " · " + formatLifeClock(bundle.clock)}
                          busy={waiting || life.held}
                          onAccept={life.acceptHook}
                          onPass={life.declineHook}
                          onAsk={life.pushHook}
                          composer={showComposer && !call ? composer : null}
                        />
                      ) : null
                    }
                    narration={
                      <>
                        <p role="status" className={callEnded ? "life-agent-ended" : "sr-only"}>
                          {call
                            ? `${call.direction === "incoming" ? "Incoming" : "Outgoing"} voice call connected with ${call.name}.`
                            : callEnded}
                        </p>
                        {call && (
                          <AgentCallStrip
                            player={bundle.character.character}
                            call={call}
                            contactFace={
                              life.people.find((person) => person.key === call.contactKey)?.face
                            }
                          />
                        )}
                        {sharedJob && <p className="text-sm text-muted-foreground">{sharedJob}</p>}
                        {agreement && broker && (
                          <div className="job-speaker">
                            <DoorArt
                              door={{ choice: "take_work", person: { name: broker.name } }}
                            />
                            <span>
                              <strong>{broker.name}</strong>{" "}
                              {life.story?.pays === 0 ? "You said yes" : "Job accepted"}
                            </span>
                          </div>
                        )}
                        {illustrated && !deciding && exchange.player?.summary && showPassage && (
                          <div className="life-player-line">
                            <span>You</span>
                            <p>{playerWords(exchange.player.summary)}</p>
                          </div>
                        )}
                        {showPassage && passage ? (
                          <article
                            className="life-passage"
                            aria-live={illustrated ? "polite" : undefined}
                          >
                            {!lucyHook &&
                              passage.title &&
                              passage.title.trim().toLowerCase() !==
                                scene.title.trim().toLowerCase() && <h2>{passage.title}</h2>}
                            {passage.before && (
                              <div className="life-passage-before">
                                <NpcText text={passage.before} />
                              </div>
                            )}
                            {illustrated && featured && !outcome && (
                              <p className="life-speaker">{featured.name}</p>
                            )}
                            {illustrated ? (
                              <div className="life-prose">
                                {passage.text.split(/\n\s*\n/).map((paragraph, i, paragraphs) => {
                                  const parts = paragraph.split(
                                    /(\u201c[^\u201d]+\u201d|"[^"\n]+")/u,
                                  );
                                  const emphasis =
                                    !exchange.player &&
                                    paragraphs.length === 2 &&
                                    i === 1 &&
                                    paragraph.length < 240;
                                  return (
                                    <p key={i} className={emphasis ? "life-dialogue" : undefined}>
                                      {parts.map((part, j) =>
                                        j % 2 === 1 ? (
                                          <span key={j} className="life-dialogue">
                                            <NpcText text={part} />
                                          </span>
                                        ) : (
                                          <NpcText key={j} text={part} />
                                        ),
                                      )}
                                    </p>
                                  );
                                })}
                              </div>
                            ) : (
                              <div>
                                <NpcText text={passage.text} />
                              </div>
                            )}
                          </article>
                        ) : !lucyHook &&
                          !checkResult &&
                          !life.atNeighborhoodScene &&
                          latest &&
                          latest.type !== "neighborhood_action" ? (
                          <div className="life-passage">
                            <LifeEvent event={latest} here={standing} onBrowse={openShop} />
                          </div>
                        ) : null}
                      </>
                    }
                    outcome={
                      (!outcome || working) && !life.checkBusy ? (
                        <>
                          {!deciding && <ReceiptBar receipts={receipts} />}
                          {life.warned.map((w) => (
                            <WarnedCard key={w.key} of={w} />
                          ))}
                          <TrustCard
                            events={bundle.events}
                            after={life.narration?.event.seq}
                            people={life.people}
                          />
                        </>
                      ) : null
                    }
                    controls={
                      <>
                        {illustrated && (
                          <div className="life-scene-footer">
                            {!deciding && exchange.earlier.length > 0 && (
                              <details key={exchange.player?.id} className="life-earlier">
                                <summary>Earlier this scene</summary>
                                <div>
                                  {exchange.earlier.map((event) => (
                                    <div
                                      key={event.id}
                                      className={
                                        event.type === "player_input"
                                          ? "life-earlier-player"
                                          : undefined
                                      }
                                    >
                                      {event.type === "player_input" && <span>You</span>}
                                      <p>
                                        <NpcText
                                          text={
                                            event.type === "player_input"
                                              ? playerWords(event.summary ?? "")
                                              : (event.summary ?? "")
                                          }
                                        />
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}
                            {!deciding && localActions}
                          </div>
                        )}
                      </>
                    }
                  />
                  {life.phase === "life" && (
                    <NeighborhoodCard
                      state={bundle.neighborhood}
                      context={neighborhoodContext(bundle)}
                      location={locationKey}
                      receipt={lastEvent?.type === "neighborhood_action" ? lastEvent.summary : null}
                      travelMode={life.vehicleRule}
                      busy={life.busy || life.held}
                      act={life.takeNeighborhoodAction}
                      travel={life.travelTo}
                    />
                  )}
                  {life.phase === "life" &&
                    !first &&
                    !life.fight &&
                    !life.atNeighborhoodScene &&
                    !call &&
                    !inside &&
                    !life.held &&
                    !life.pendingCheck && (
                      <ShopLead
                        bundle={bundle}
                        vehicle={life.vehicleRule}
                        busy={life.busy || life.travelBusy}
                        depart={life.depart}
                        browse={openShop}
                      />
                    )}
                  {life.hook && !lucyHook && <HookCard life={life} />}
                  {life.job && reader && !life.held && !life.fight && (
                    <aside className="my-3 space-y-2 border border-accent/60 bg-black/70 p-4 text-sm">
                      <h3 className="font-mono uppercase tracking-wider text-accent">
                        Interface · {reader.run.live?.file.room}
                      </h3>
                      {reader.run.exit ? (
                        <p>
                          Link closed.{" "}
                          {jobAt(reader.run).door ? "Door unlocked." : "Door still locked."}{" "}
                          {jobAt(reader.run).lead} {reader.run.history.at(-1)?.message}
                        </p>
                      ) : (
                        <>
                          <p>
                            A reader on the side facing {reader.side}. Walk up and jack in to unlock
                            the door. Go deeper for guard intel.
                          </p>
                          {reader.missing.length ? (
                            <p>Bring {reader.missing.join(", ")} to connect.</p>
                          ) : (
                            <Button
                              disabled={life.busy || life.travelBusy}
                              onClick={() => connect(reader.run)}
                            >
                              Approach reader · {actionsFor(reader.run.setup.rank)} actions per turn
                            </Button>
                          )}
                        </>
                      )}
                    </aside>
                  )}
                  {life.job && (
                    <LifeJobCard
                      job={life.job}
                      ready={bundle.home.ready}
                      holding={!showComposer || !!call}
                      busy={life.busy || life.held || life.travelBusy}
                      onTravel={life.travelTo}
                      onDecide={life.decideJob}
                      onClose={life.closeJob}
                    />
                  )}
                  {life.story && (
                    <StoryCard
                      story={life.story}
                      ready={bundle.home.ready}
                      holding={!showComposer || !!call}
                      busy={life.busy || life.held || life.travelBusy}
                      faces={(id) => {
                        const who = life.people.find((p) => p.key === id);
                        return who && faceOnFile(who)?.src;
                      }}
                      cash={bundle.vitals.eurobucks}
                      onAsk={life.bringAlong}
                      onTravel={life.travelTo}
                      onDecide={life.decideJob}
                      onClose={life.closeJob}
                    />
                  )}
                  {!life.hook && expiredOffer?.type === "hook_expired" && (
                    <p role="status" className="border border-border px-4 py-3 text-sm">
                      {expiredOffer.summary}
                    </p>
                  )}
                  <div className="life-turn-area">
                    {life.actionError && (
                      <p role="alert" className="life-error">
                        {life.actionError.message}
                      </p>
                    )}
                    <CityTurns
                      locationKey={locationKey}
                      minute={bundle.clock.minute}
                      seed={bundle.events.length}
                      message={
                        waiting && !life.checkBusy && !life.endingCall
                          ? "Resolving your turn."
                          : undefined
                      }
                      action={
                        submitted &&
                        (!exchange.player?.summary ||
                          !playerWords(exchange.player.summary).startsWith(submitted))
                          ? submitted
                          : ""
                      }
                    />
                    <p role="status" className="sr-only">
                      {activeAttempt && checkResult
                        ? `${lifeCheckAnnouncement(checkResult)} ${resultStatus ?? ""}`
                        : ""}
                    </p>
                    {checkResult && (
                      <LifeCheckResult
                        key={resultPrompt}
                        compact={working}
                        live={!!activeAttempt}
                        roll={checkResult}
                        skillName={saved?.skillName ?? activeAttempt?.pending.skillName ?? "Skill"}
                        summaryRef={landedSummary}
                        status={resultStatus}
                        recovery={
                          saved && !outcome && !life.checkBusy && (bundle.job || bundle.story) ? (
                            <button
                              type="button"
                              className="life-link"
                              disabled={waiting}
                              onClick={() => life.retryJobReply(saved.promptId)}
                            >
                              Hear what happened
                            </button>
                          ) : (
                            unresolved && (
                              <div className="life-check-recovery">
                                {settlement?.error && <p>{settlement.error}</p>}
                                <button
                                  type="button"
                                  className="life-link"
                                  onClick={life.recoverCheck}
                                >
                                  {settlement?.state === "unsaved"
                                    ? "Save this roll again"
                                    : "Check saved roll"}
                                </button>
                              </div>
                            )
                          )
                        }
                        outcome={
                          working
                            ? outcome && setup?.summary && <p>{setup.summary}</p>
                            : outcome?.summary && (
                                <div className="life-check-outcome">
                                  <NpcText text={outcome.summary} />
                                  <ReceiptBar receipts={receipts} />
                                </div>
                              )
                        }
                      />
                    )}
                    {canRoll && (
                      <LifeCheckCard
                        key={canRoll.eventId}
                        pending={canRoll}
                        job={working}
                        stakes={readGmStakes(
                          bundle.events.find((e) => e.id === canRoll.eventId)?.data,
                        )}
                        {...((bundle.story ||
                          bundle.job ||
                          (bundle.hook &&
                            askTagFrom(bundle.events.find((e) => e.id === canRoll.eventId)))) && {
                          onBack: () => void correctCheck(canRoll.eventId),
                          backLabel: bundle.hook ? "Take back the question" : "Not what I meant",
                        })}
                        focusHeading={!!lucyHook}
                        roll={(luckSpend) => rollCheck(canRoll, luckSpend)}
                        odds={(luckSpend) => checkOdds(canRoll, luckSpend)}
                        onLanded={(rolled, hadFocus) => {
                          restoreRollFocus.current = hadFocus;
                          life.commitCheck(canRoll, rolled);
                        }}
                        busy={waiting}
                        luckRemaining={luckLeft}
                      />
                    )}
                    {life.fight?.stage === "start" && standoffCard(life.fight)}
                    {life.fate && (
                      <FateCard name={life.fate.name} busy={waiting} onChoose={life.chooseFate} />
                    )}
                    {life.fight && life.fight.stage !== "start" && !life.fate && !waiting && (
                      <button
                        type="button"
                        className="life-check-button"
                        onClick={life.settleFight}
                      >
                        See what comes of it
                      </button>
                    )}
                    {inventoryRefusals.length > 0 && (
                      <div role="status" className="space-y-1">
                        {inventoryRefusals.map((event) => (
                          <LifeEvent
                            event={event}
                            key={event.id}
                            here={standing}
                            onBrowse={openShop}
                          />
                        ))}
                      </div>
                    )}
                    {showComposer && (!lucyHook || call) && composer}
                  </div>
                </>
              )}
            </div>
            {!illustrated && (
              <aside className="life-desktop-status" aria-label="Character status">
                {rail(!!lucyHook)}
              </aside>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
