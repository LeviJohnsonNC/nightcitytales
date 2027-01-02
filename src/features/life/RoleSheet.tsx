/**
 * What a Role Ability has to be told, in one sheet off Life's dock.
 *
 * Only for a Role with something to set: the rest are played, by the Game Master and in a
 * fight, and get no tile. The numbers and the lists come from the rules data through the
 * engine; this lays them out and posts the choice back.
 */
import { useEffect, useState, type ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import {
  BELIEVABILITY_FORBIDS_LUCK,
  COMBAT_AWARENESS_OPTIONS,
  FACTIONS,
  LOYALTY_GAINS,
  LOYALTY_LOSSES,
  MAKER_SPECIALTIES,
  MEDICINE_SPECIALTIES,
  RUMOR_TIERS,
  SYNTHESIS_DV,
  SYNTHESIS_MATERIALS_COST,
  TEAM_MEMBER_CLASSES,
  believabilityCheck,
  combatAwarenessEffects,
  combatAwarenessValue,
  credibilityFor,
  execPerks,
  loyaltyAfter,
  loyaltySave,
  medicineSkillLevels,
  medicineSpecialtyCap,
  rollTeamMember,
  storyImpactFor,
  synthesisDoses,
  unlockedDrugs,
  type BelievabilityResult,
  type CombatAwarenessOption,
  type FactionId,
} from "@/engine";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { unlockDiceSound } from "@/features/dice/fx";
import { DiceRoll } from "@/features/chargen/DiceRoll";
import { DockTile } from "./hud/DockTile";
import type { LifeBundle } from "./lifeBundleOps";
import { useRole, type RoleControls } from "./useRole";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </p>
  );
}

/** The cost of the next step up in a stepped option, or one point for a scaling one. */
function nextCost(option: CombatAwarenessOption, points: number): number | null {
  if (option.perPoint) return points + 1;
  const steps = option.steps ?? [];
  const next = steps.find((step) => step.cost > points);
  return next ? next.cost : null;
}

/** The cost of dropping back a step, or null when it is already empty. */
function prevCost(option: CombatAwarenessOption, points: number): number | null {
  if (points <= 0) return null;
  if (option.perPoint) return points - 1;
  const steps = option.steps ?? [];
  const below = [...steps].reverse().find((step) => step.cost < points);
  return below ? below.cost : 0;
}

function OptionRow({
  option,
  points,
  remaining,
  disabled,
  onChange,
}: {
  option: CombatAwarenessOption;
  points: number;
  remaining: number;
  disabled: boolean;
  onChange: (points: number) => void;
}) {
  const value = combatAwarenessValue(option.id, points);
  const up = nextCost(option, points);
  const down = prevCost(option, points);
  const canRaise = up !== null && up - points <= remaining;

  return (
    <li className="space-y-1 border-b border-border/40 pb-2 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{option.name}</span>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            className="h-6 w-6 p-0"
            disabled={disabled || down === null}
            aria-label={`Take points off ${option.name}`}
            onClick={() => down !== null && onChange(down)}
          >
            −
          </Button>
          <span className="num w-10 text-center text-xs">{points}p</span>
          <Button
            size="sm"
            variant="outline"
            className="h-6 w-6 p-0"
            disabled={disabled || !canRaise}
            aria-label={`Put points into ${option.name}`}
            onClick={() => up !== null && onChange(up)}
          >
            +
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {option.effect}
        {value > 0 && (
          <span className="ml-1 font-semibold text-accent">
            Active: {option.id === "fumble_recovery" ? "yes" : `+${value}`}
          </span>
        )}
      </p>
    </li>
  );
}

function CombatAwarenessSection({ role }: { role: RoleControls }) {
  const { rank, awareness: saved } = role;
  const [draft, setDraft] = useState<Record<string, number>>(saved);

  // The saved division is the truth; adopt it whenever it changes underneath.
  useEffect(() => setDraft(saved), [saved]);

  const effects = combatAwarenessEffects(draft, rank);
  const remaining = effects.pool - effects.spent;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Combat Awareness</Label>
        <p className="num text-xs text-muted-foreground">
          {remaining} of {effects.pool} points free
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Divide the pool before the shooting starts. The division holds until you change it.
      </p>

      <ul className="space-y-2">
        {COMBAT_AWARENESS_OPTIONS.map((option) => (
          <OptionRow
            key={option.id}
            option={option}
            points={draft[option.id] ?? 0}
            remaining={remaining}
            disabled={role.busy}
            onChange={(points) => setDraft({ ...draft, [option.id]: points })}
          />
        ))}
      </ul>

      {dirty && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={role.busy} onClick={() => role.setAwareness(draft)}>
            {role.busy ? "…" : "Set the division"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDraft(saved)}>
            Revert
          </Button>
        </div>
      )}
    </section>
  );
}

/** Points shared out over a list of specialties, and nothing saved until they say so. */
function Points({
  title,
  pool,
  says,
  options,
  saved,
  capOf = () => null,
  role,
  children,
}: {
  title: string;
  pool: number;
  says: string;
  options: readonly { id: string; name: string }[];
  saved: Record<string, number>;
  capOf?: (id: string) => number | null;
  role: RoleControls;
  children?: (draft: Record<string, number>) => ReactNode;
}) {
  const [draft, setDraft] = useState<Record<string, number>>(saved);
  useEffect(() => setDraft(saved), [saved]);
  const left = pool - Object.values(draft).reduce((sum, value) => sum + value, 0);

  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <Label>{title}</Label>
        <p className="num text-xs text-muted-foreground">
          {left} of {pool} points free
        </p>
      </div>
      <p className="text-xs text-muted-foreground">{says}</p>
      <ul className="space-y-1">
        {options.map(({ id, name }) => {
          const points = draft[id] ?? 0;
          const cap = capOf(id);
          const capped = cap !== null && points >= cap;
          return (
            <li key={id} className="flex items-center justify-between gap-2">
              <span className="text-sm">
                {name}
                {capped && <span className="ml-1 text-xs text-muted-foreground">(at cap)</span>}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 w-6 p-0"
                  disabled={role.busy || points <= 0}
                  aria-label={`Fewer points in ${name}`}
                  onClick={() => setDraft({ ...draft, [id]: points - 1 })}
                >
                  −
                </Button>
                <span className="num w-6 text-center text-xs">{points}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 w-6 p-0"
                  disabled={role.busy || left <= 0 || capped}
                  aria-label={`More points in ${name}`}
                  onClick={() => setDraft({ ...draft, [id]: points + 1 })}
                >
                  +
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {children?.(draft)}
      {JSON.stringify(draft) !== JSON.stringify(saved) && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={role.busy} onClick={() => role.setSpecialties(draft)}>
            {role.busy ? "…" : "Set specialties"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDraft(saved)}>
            Revert
          </Button>
        </div>
      )}
    </section>
  );
}

/** The two of a Tech's specialties the game plays. Upgrading and inventing would need an
 * item's rules made up on the spot, so points are not offered where they would do nothing. */
const MAKER_PLAYED = ["field_expertise", "fabrication_expertise"];

function MakerSection({ role }: { role: RoleControls }) {
  return (
    <Points
      title="Maker"
      pool={role.makerPool}
      says="Two points for every Rank. Field Expertise is added to your Tech Skills, and Fabrication Expertise to anything you build at the workbench."
      options={MAKER_SPECIALTIES.filter(
        ({ id }) => MAKER_PLAYED.includes(id) || (role.maker[id] ?? 0) > 0,
      )}
      saved={role.maker}
      role={role}
    />
  );
}

/** A Medtech's Specialties, the Skills they buy, and the drugs they unlock. */
function MedicineSection({ role }: { role: RoleControls }) {
  return (
    <Points
      title="Medicine"
      pool={role.rank}
      says="One point for every Rank. Surgery buys two Skill points each. Both kinds of Medical Tech feed the same Skill."
      options={MEDICINE_SPECIALTIES}
      saved={role.medicine}
      capOf={medicineSpecialtyCap}
      role={role}
    >
      {(draft) => <Synthesis draft={draft} role={role} />}
    </Points>
  );
}

function Synthesis({ draft, role }: { draft: Record<string, number>; role: RoleControls }) {
  const skills = medicineSkillLevels(draft);
  const drugs = unlockedDrugs(draft["pharmaceuticals"] ?? 0);
  const doses = synthesisDoses(skills["medical_tech"] ?? 0);
  return (
    <>
      <p className="num text-xs text-muted-foreground">
        Surgery {skills["surgery"] ?? 0} · Medical Tech {skills["medical_tech"] ?? 0}
      </p>

      {drugs.length > 0 ? (
        <div className="space-y-1">
          <Label>Can synthesize</Label>
          <ul className="space-y-1">
            {drugs.map((drug) => (
              <li key={drug.id} className="text-xs">
                <span className="font-semibold">{drug.name}</span>{" "}
                <span className="text-muted-foreground">{drug.effect}</span>
                {(role.doses[drug.id] ?? 0) > 0 && (
                  <span className="num ml-1 text-accent">×{role.doses[drug.id]} on hand</span>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            A batch is {SYNTHESIS_MATERIALS_COST}eb of materials and a DV{SYNTHESIS_DV} Medical Tech
            Check, for {doses} dose{doses === 1 ? "" : "s"}.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Put points into Pharmaceuticals to unlock drugs you can synthesize.
        </p>
      )}
    </>
  );
}

/** A Media putting a story out, and what it takes to be believed. */
function CredibilitySection({ role }: { role: RoleControls }) {
  const { rank } = role;
  const band = credibilityFor(rank);
  const impact = storyImpactFor(rank);
  const [factionId, setFactionId] = useState<FactionId>(FACTIONS[0]!.id);
  const [result, setResult] = useState<BelievabilityResult | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Not a stepper. What the story is worth is what the character has actually
  // found out about these people since they last filed — which is why the
  // believe chance cannot be talked up and a consequence can hang off it.
  const evidence = role.evidenceOn(factionId);
  const chance = Math.min(10, (band?.believeIn10 ?? 0) + evidence.bonus);

  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Credibility</Label>
        <p className="num text-xs text-muted-foreground">Rank {rank}</p>
      </div>
      <p className="text-xs text-muted-foreground">
        {band ? `Reach: ${band.audience}. Impact: ${band.impact}.` : "No reach at this Rank."}
      </p>
      <p className="text-xs text-muted-foreground">
        Hunting a rumor actively: {RUMOR_TIERS.map((t) => `${t.name} DV${t.activeDv}`).join(" · ")}
      </p>

      <Label>Who the story is about</Label>
      <div className="flex flex-wrap gap-1.5">
        {FACTIONS.map((faction) => (
          <Button
            key={faction.id}
            size="sm"
            variant={faction.id === factionId ? "default" : "outline"}
            disabled={publishing || result !== null}
            onClick={() => setFactionId(faction.id)}
          >
            {faction.name}
          </Button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {evidence.publishable ? (
          <>
            <span className="num font-bold">{evidence.pieces}</span> piece
            {evidence.pieces === 1 ? "" : "s"} of hard evidence since your last story on them
            {evidence.bonus > 0 ? ` (+${evidence.bonus} to the chance)` : ""} ·{" "}
            <span className="num">{chance}-in-10</span> believed
          </>
        ) : (
          "Nothing new on them since your last story. Go and find something out first — the rules do not let you run the same piece twice."
        )}
      </p>

      {result === null ? (
        <div className="flex items-center gap-3">
          <DiceRoll
            sides={10}
            value={null}
            size={44}
            disabled={role.busy || !band || !evidence.publishable}
            label="Roll Believability"
            roll={() => {
              setPublishing(true);
              const rolled = believabilityCheck(rank, evidence.pieces);
              return {
                face: rolled.roll,
                commit: () => {
                  setResult(rolled);
                  role.publish({ factionId, result: rolled, pieces: evidence.pieces });
                },
              };
            }}
          />
          <p className="text-xs text-muted-foreground">
            {chance} or under and they buy it.
            {BELIEVABILITY_FORBIDS_LUCK && " Luck cannot touch this roll."}
            {impact
              ? ` A story that lands takes ${impact.clockSegments} segment${impact.clockSegments === 1 ? "" : "s"} off what they are building against you — and they will know who wrote it.`
              : ""}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3" role="status">
          <DiceRoll sides={10} value={result.roll} size={44} />
          <p className={result.believed ? "text-sm text-accent" : "text-sm text-destructive"}>
            {result.believed
              ? `Rolled ${result.roll} — ${result.audience} believes it. ${result.impact}.`
              : `Rolled ${result.roll} — the story does not land.`}
          </p>
        </div>
      )}
    </section>
  );
}

/** An Exec's team, and how loyal they are to you today. */
function TeamworkSection({ role }: { role: RoleControls }) {
  const { rank, team } = role;
  const [name, setName] = useState("");
  const [memberClass, setMemberClass] = useState(TEAM_MEMBER_CLASSES[0] ?? "Bodyguard");
  const [save, setSave] = useState<{
    id: string;
    text: string;
    roll: number;
    landed: boolean;
    attempt: number;
  } | null>(null);
  const rolling = save !== null && !save.landed;
  if (!team) return null;

  const full = team.members.length >= team.slots;

  const hire = () => {
    const rolled = rollTeamMember();
    role.setTeam([
      ...team.members,
      {
        id: crypto.randomUUID(),
        name: name.trim() || memberClass,
        memberClass,
        statRoll: rolled.statRoll,
        loyalty: rolled.loyalty,
      },
    ]);
    setName("");
  };

  const shift = (id: string, delta: number) =>
    role.setTeam(
      team.members.map((m) =>
        m.id === id ? { ...m, loyalty: loyaltyAfter(m.loyalty, delta) } : m,
      ),
    );

  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Teamwork</Label>
        <p className="num text-xs text-muted-foreground">Rank {rank}</p>
      </div>
      <ul className="space-y-1 text-xs text-muted-foreground">
        {execPerks(rank).map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>

      {team.slots === 0 ? (
        <p className="text-xs text-muted-foreground">No Team Members until Rank 3.</p>
      ) : (
        <>
          <p className="num text-xs text-muted-foreground">
            {team.members.length} of {team.slots} Team Members
          </p>

          <ul className="space-y-2">
            {team.members.map((member) => (
              <li
                key={member.id}
                className="space-y-1 border-b border-border/40 pb-2 last:border-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    {member.name}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {member.memberClass}
                    </span>
                  </span>
                  <span
                    className={
                      member.loyalty <= 0
                        ? "num text-xs font-bold text-destructive"
                        : "num text-xs font-bold"
                    }
                  >
                    Loyalty {member.loyalty}
                  </span>
                </div>

                {member.loyalty <= 0 && (
                  <p className="text-xs text-destructive">
                    Working against you. Below zero at the end of the session and they walk.
                  </p>
                )}

                <div className="flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={role.busy || rolling}
                    onClick={() => {
                      unlockDiceSound();
                      const result = loyaltySave(member.loyalty);
                      setSave({
                        id: member.id,
                        attempt: (save?.attempt ?? 0) + 1,
                        roll: result.roll,
                        landed: false,
                        text: result.betrays
                          ? `Rolled ${result.roll}. They are past caring — they work against you.`
                          : result.passed
                            ? `Rolled ${result.roll} under ${result.loyalty}. They do it.`
                            : `Rolled ${result.roll} against ${result.loyalty}. They may refuse, botch it, or turn on you.`,
                      });
                    }}
                  >
                    Ask them to do it
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={role.busy || rolling}
                    onClick={() => role.setTeam(team.members.filter((m) => m.id !== member.id))}
                  >
                    Let them go
                  </Button>
                </div>

                {save?.id === member.id && (
                  <div className="flex items-center gap-2" role="status">
                    <DiceRoll
                      key={save.attempt}
                      label="Loyalty save"
                      sides={6}
                      value={save.roll}
                      size={52}
                      autoRoll="mount"
                      onSettled={() => setSave({ ...save, landed: true })}
                    />
                    <p className="text-xs text-accent">{save.landed ? save.text : "Rolling…"}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {[...LOYALTY_GAINS, ...LOYALTY_LOSSES].map((change) => (
                    <Button
                      key={change.id}
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[10px]"
                      disabled={role.busy || rolling}
                      title={change.label}
                      onClick={() => shift(member.id, change.delta)}
                    >
                      {change.delta > 0 ? `+${change.delta}` : change.delta} {change.label}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          {!full && (
            <div className="flex flex-wrap items-center gap-1">
              <input
                className="h-7 flex-1 border border-border bg-background px-2 text-sm"
                placeholder="Name (optional)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <select
                aria-label="Team member class"
                className="text-sm"
                value={memberClass}
                onChange={(e) => setMemberClass(e.target.value)}
              >
                {TEAM_MEMBER_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Button size="sm" disabled={role.busy} onClick={hire}>
                Bring them on
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * A Nomad's Family Motorpool.
 *
 * One vehicle is out at a time and the Family brings another the next morning,
 * which is the printed rule and the reason this is a call rather than a
 * dropdown: choosing costs you a day in whatever you are already driving.
 */
function MotorpoolSection({ role }: { role: RoleControls }) {
  const motorpool = role.motorpool;
  if (!motorpool) return null;

  return (
    <section className="space-y-2 border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <Label>Family Motorpool</Label>
        <p className="num text-xs text-muted-foreground">{motorpool.available.length} permitted</p>
      </div>

      {motorpool.out ? (
        <p className="text-sm">
          Out: <span className="font-bold">{motorpool.out.name}</span>
          <span className="text-xs text-muted-foreground">
            {" "}
            · {motorpool.out.kind} · {motorpool.out.seats} seat
            {motorpool.out.seats === 1 ? "" : "s"}
            {motorpool.out.kind === "air" ? " · no bridges" : ""}
          </span>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing out. No Rank reaches a vehicle yet.</p>
      )}

      {motorpool.incoming && (
        <p className="text-xs text-accent">
          The Family are bringing a {motorpool.incoming.vehicle.name} on day{" "}
          {motorpool.incoming.arrivesOnDay}.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        +{role.rank} on driving, piloting and working on vehicles. One out at a time. Call the
        Family and they swap it over the next morning.
      </p>

      <ul className="space-y-1">
        {motorpool.available.map((vehicle) => {
          const isOut = motorpool.out?.id === vehicle.id;
          const isComing = motorpool.incoming?.vehicle.id === vehicle.id;
          return (
            <li key={vehicle.id} className="flex items-center justify-between gap-2">
              <span className="text-sm">
                {vehicle.name}
                <span className="ml-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {vehicle.kind}
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={role.busy || isOut || isComing}
                onClick={() => role.callFor(vehicle.id)}
              >
                {isOut ? "out" : isComing ? "coming" : "call for it"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const SECTIONS: Record<string, (props: { role: RoleControls }) => ReactNode> = {
  combat_awareness: CombatAwarenessSection,
  maker: MakerSection,
  credibility: CredibilitySection,
  medicine: MedicineSection,
  teamwork: TeamworkSection,
  moto: MotorpoolSection,
};

export function RoleSheet({
  bundle,
  narrate,
}: {
  bundle: LifeBundle;
  narrate: (facts: string) => Promise<boolean>;
}) {
  const role = useRole(bundle, narrate);
  const Section = role && SECTIONS[role.id];
  if (!Section) return null;
  return (
    <Sheet>
      <SheetTrigger asChild>
        <DockTile icon={<BadgeCheck className="size-6" />} label={role.name} />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{role.name}</SheetTitle>
        </SheetHeader>
        {role.error && (
          <p role="alert" className="text-sm text-destructive">
            {role.error}
          </p>
        )}
        <Section role={role} />
      </SheetContent>
    </Sheet>
  );
}
