/** The wrap-up, when a job is over or a life is. Everything else happens on `LifeScreen`. */
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  armorStoppedHit,
  eventsForThisJob,
  readAttackEventData,
  readWalkOnsEventData,
} from "@/engine";
import { Button } from "@/components/ui/button";
import type { CampaignEvent } from "@/lib/backend";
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
import { LifeMast } from "@/features/life/LifeStatus";
import "@/features/life/job.css";
import { formatMoney, statusView } from "@/features/status/statusModel";
import { CampaignHeader } from "./CampaignHeader";
import type { RollRecord } from "./checkPrompt";
import { SceneHero } from "@/features/life/SceneHero";
import { AftermathLead } from "./AftermathLead";
import "./aftermath.css";
import { ClosingFrameCard } from "./ClosingFrameCard";
import { MobileStatusBar } from "./mobileShell";
import { ClimbScene } from "@/features/climb/ClimbScene";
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
function SettlementReport({ events }: { events: CampaignEvent[] }) {
  const view = settlementFrom(events);
  if (!view) return null;

  return (
    <section className="space-y-2 border border-border bg-card/50 p-3">
      {view.approach && (
        <div className="border-l-2 border-primary pl-3">
          <Label>Your part</Label>
          <p className="text-sm">{view.approach}</p>
        </div>
      )}
      <Label>Pay and costs</Label>

      {view.payment && (
        <p className={`num text-sm ${wasShorted(view) ? "text-destructive" : ""}`}>
          {view.payment.paid
            ? `${view.payment.paid}eb paid`
            : view.payment.agreed
              ? `${view.payment.agreed}eb fee forgone`
              : "No fee agreed"}
          {!!view.payment.paid && view.payment.paid !== view.payment.agreed && (
            <span className="text-muted-foreground"> · {view.payment.agreed}eb agreed</span>
          )}
        </p>
      )}

      {view.account && (
        <div className="space-y-1 text-sm">
          {view.payment?.text && <p>{view.payment.text}</p>}
          {view.account.transfer !== view.payment?.paid && (
            <p>{view.account.transfer}eb credited at settlement</p>
          )}
          {!!view.account.sale && <p>{view.account.sale}eb from the separate sale</p>}
          {!!view.account.fightPay && <p>{view.account.fightPay}eb received after fights</p>}
          {!!view.account.spent && <p>{view.account.spent}eb spent during the job</p>}
          {view.account.change !== null &&
            (view.account.change !== view.payment?.paid ||
              !!view.account.sale ||
              !!view.account.fightPay ||
              !!view.account.spent ||
              !!view.account.other) && (
              <p>
                Change in cash since acceptance · {view.account.change > 0 ? "+" : ""}
                {view.account.change}eb
              </p>
            )}
        </div>
      )}
      {view.people.map((p) => (
        <p key={p.key} className="text-sm">
          {p.name} ·{" "}
          {p.before === null ? `New contact · Trust ${p.after}` : `Trust ${p.before} → ${p.after}`}
          {p.cost && <span className="block text-muted-foreground">{p.cost}</span>}
        </p>
      ))}
      {view.sold && (
        <p className="num text-sm">
          {view.sold.eb}eb for the story
          <span className="text-muted-foreground">
            : {view.sold.things === 1 ? "one thing" : `${view.sold.things} things`} nobody else has
          </span>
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

      {view.lines.length === 0 && view.fought && (
        <p className="text-sm text-muted-foreground">The fight was counted when it happened.</p>
      )}
      {view.lines.length > 0 && (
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
    rank: bundle.character.roleAbility?.rank,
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

function WrapUpCard({
  bundle,
  status,
  play,
}: {
  bundle: PlayBundle;
  status: string;
  play: ReturnType<typeof usePlay>;
}) {
  const [downtime, setDowntime] = useState(false);
  const died = status === "died";
  if (died) {
    // A death is the end of the run, so it gets the page the run deserves
    // rather than the box a finished job gets. The Improvement Points and the
    // settlement stay: they are the same bookkeeping, and not this card's to drop.
    return (
      <div className="space-y-4">
        <ObituaryCard bundle={bundle} />
        <SettlementReport events={bundle.events} />
        <ClimbScene bundle={bundle} />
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
  const view = settlementFrom(bundle.events);
  const more = end?.after.slice(1) ?? [];
  return (
    <div className="aftermath-story">
      <AftermathLead
        view={view}
        end={end}
        says={view?.outcome ?? summary?.summary ?? ""}
        bundle={bundle}
        play={play}
      />
      {more.length > 0 && (
        <details className="after-panel">
          <summary>What happened to them</summary>
          {more.map((line, i) => (
            <p key={i}>
              <NpcText text={line} />
            </p>
          ))}
        </details>
      )}
      {bundle.next && <p className="after-next">{bundle.next}</p>}
      {clippings.length > 0 && (
        <details className="after-panel">
          <summary>In the Screamsheet</summary>
          {clippings.map((item) => (
            <ScreamsheetItem key={item.key} item={item} clipping />
          ))}
        </details>
      )}
      <ClimbScene bundle={bundle} fold />
      <details className="after-panel">
        <summary>Receipt and consequences</summary>
        {!end && objectives.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {objectives.map((o) => (
              <li key={o.id}>
                {o.status === "done" ? "✓" : o.status === "failed" ? "✕" : "•"} {o.text}
              </li>
            ))}
          </ul>
        )}
        <SettlementReport events={bundle.events} />
        <NameReport bundle={bundle} />
        {frame && <ClosingFrameCard frame={frame} />}
      </details>
      <details
        className="after-panel"
        onToggle={(event) => {
          if (event.currentTarget.open) setDowntime(true);
        }}
      >
        <summary>Downtime, skills and market</summary>
        {downtime && <DowntimePanel campaignId={bundle.campaign.id} character={bundle.character} />}
      </details>
    </div>
  );
}

export function PlayScreen({ campaignId }: { campaignId: string }) {
  const play = usePlay(campaignId);
  const [statusOpen, setStatusOpen] = useState(false);
  if (play.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading the campaign…</p>;
  }
  if (play.error) {
    return <p className="p-8 text-sm text-destructive">{play.error.message}</p>;
  }
  const bundle = play.bundle;
  if (!bundle) return null;
  const closed = play.finished === "completed";
  const chips = [
    { label: "HP", value: `${bundle.vitals.hp_current}/${bundle.vitals.hp_max}` },
    ...(closed
      ? [{ label: "Cash", value: formatMoney(bundle.vitals.eurobucks) }]
      : [
          { label: "Wound", value: bundle.vitals.wound_state },
          ...(bundle.injury ? [{ label: "Injury", value: injuryName(bundle.injury) }] : []),
          { label: "eb", value: `${bundle.vitals.eurobucks}` },
        ]),
    ...(play.luck.max > 0
      ? [{ label: "Luck", value: `${play.luck.remaining}/${play.luck.max}` }]
      : []),
  ];

  /**
   * Where they stand, collapsed.
   *
   * The rail is a strip that opens on demand rather than three standing chips.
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

  const title = bundle.mission?.title ?? bundle.campaign.name;
  const map = <MapButton bundle={bundle} compact />;
  const sheet = <SheetDrawer bundle={bundle} compact />;
  return (
    <div className={closed ? "aftermath life-play life-shell life-illustrated" : "touch-play"}>
      {closed ? (
        <LifeMast
          map={map}
          character={bundle.character.character}
          chips={chips}
          wound={bundle.vitals.wound_state}
          injury={bundle.injury ? injuryName(bundle.injury) : undefined}
          open={statusOpen}
          onOpenChange={setStatusOpen}
        >
          {rail}
        </LifeMast>
      ) : (
        <MobileStatusBar
          title={bundle.character.character.name}
          chips={chips}
          compactRadio={!!play.finished}
        >
          {rail}
        </MobileStatusBar>
      )}
      <div className="touch-play after-wrap mx-auto max-w-6xl px-4 py-3">
        {closed ? (
          <div className="after-title">
            <h1>{title}</h1>
            {sheet}
          </div>
        ) : (
          <CampaignHeader
            title={title}
            actions={
              <>
                {map}
                {sheet}
              </>
            }
          />
        )}
        <div className={closed ? "after-layout" : "after-layout after-obituary"}>
          {closed && (
            <SceneHero
              locationKey={bundle.campaign.location_key}
              clock={{ day: bundle.campaign.day, minute: bundle.campaign.minute }}
              heading="h2"
            />
          )}
          <div className="after-content">
            {play.finished && <WrapUpCard bundle={bundle} status={play.finished} play={play} />}
            <details className="after-panel">
              <summary>How it went</summary>
              <NarrativeLog events={eventsForThisJob(bundle.events)} />
            </details>
            <Link className="after-roster" to="/roster">
              Back to the roster
            </Link>
          </div>
          {!closed && <aside className="after-rail hidden lg:block">{rail}</aside>}
        </div>
      </div>
    </div>
  );
}
