/**
 * Putting the standing cast on a campaign's books, and reading it back.
 *
 * The engine decides who the six are (engine/cast.ts); this module is the only
 * place they become rows and the only place rows become people again. The seed
 * is drawn once and stored, so seeding is idempotent: a campaign that already
 * has its cast gets it read back rather than rebuilt, and a campaign that
 * predates the cast gets one on next load without losing anyone it already met.
 *
 * The dossier rides in `campaign_npcs.data` alongside the opposition profile
 * that npcOpposition.ts already keeps there. Nothing in the schema changes,
 * because nothing needs to: the dossier is never queried, only carried.
 */
import {
  generateCast,
  isDossierFact,
  readCastPlan,
  CAST_PLAN_KEY,
  IDENTITY_KEY,
  identityLine,
  readIdentity,
  type Identity,
  raiseSuspicion,
  revealText,
  rollJobSeed,
  suspicionNow,
  type CastMember,
  type CastRole,
  type DossierFact,
  type Dossier,
  type LifepathTies,
  type SuspicionState,
} from "@/engine";
import {
  listCampaignNpcs,
  saveCampaignNpc,
  setCampaignFlag,
  fileStartingNpcs,
  type StartingNpc,
  type CampaignFlag,
  type CampaignNpc,
  type FullCharacter,
  type Json,
} from "@/lib/backend";
import { startingLifeFor, writeStartingLife } from "./startingLife";

/**
 * The campaign flag holding the seed the cast was built from. Its presence is
 * also the record that seeding has happened, so this never runs twice.
 */
export const CAST_SEED_FLAG = "cast_seed";

/** What a cast member's row carries beyond the columns. */
type CastData = {
  role?: unknown;
  standing?: unknown;
  tie?: unknown;
  dossier?: unknown;
  known?: unknown;
  suspicion?: unknown;
};

// ---------------------------------------------------------------------------
// Reading the character's own Lifepath.
// ---------------------------------------------------------------------------

function entryText(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const entry = raw as { value?: unknown; custom?: unknown };
  // The canonical table value is what the cast quotes: a player's own rewording
  // is theirs to display, but the tie should read as the printed result.
  if (typeof entry.value === "string" && entry.value.trim()) return entry.value.trim();
  if (typeof entry.custom === "string" && entry.custom.trim()) return entry.custom.trim();
  return null;
}

/**
 * The people the character already rolled at creation, pulled out of the saved
 * Lifepath. Everything is optional: a character who skipped these still gets a
 * cast, just one with no personal history written onto it.
 */
export const lifepathTiesFrom = (character: Pick<FullCharacter, "lifepath">): LifepathTies =>
  tiesIn(character.lifepath?.general);
/** The same, off a general Lifepath nobody has saved yet. */
export function tiesIn(lifepath: unknown): LifepathTies {
  const general = (lifepath ?? {}) as {
    friends?: unknown;
    enemies?: unknown;
    tragicLove?: unknown;
  };

  const firstFriend = Array.isArray(general.friends) ? general.friends[0] : null;
  const firstLove = Array.isArray(general.tragicLove) ? general.tragicLove[0] : null;
  const firstEnemy = Array.isArray(general.enemies) ? general.enemies[0] : null;

  const enemy =
    firstEnemy && typeof firstEnemy === "object"
      ? (() => {
          const record = firstEnemy as { who?: unknown; cause?: unknown; throwAtYou?: unknown };
          return {
            who: entryText(record.who),
            cause: entryText(record.cause),
            throwAtYou: entryText(record.throwAtYou),
          };
        })()
      : null;

  return {
    friend: entryText(firstFriend),
    enemy,
    tragicLove: entryText(firstLove),
  };
}

/** What creation decided about the cast, read off the saved character. */
export function castPlanFrom(
  character: Pick<FullCharacter, "lifepath">,
): ReturnType<typeof readCastPlan> {
  const general = (character.lifepath?.general ?? {}) as Record<string, unknown>;
  return readCastPlan(general[CAST_PLAN_KEY]);
}

// ---------------------------------------------------------------------------
// Rows in, people out.
// ---------------------------------------------------------------------------

function dossierFrom(raw: unknown): Dossier | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  const field = (key: string) => (typeof d[key] === "string" ? (d[key] as string) : null);
  const wants = field("wants");
  const fear = field("fear");
  const secret = field("secret");
  const breakingPoint = field("breakingPoint");
  if (!wants || !fear || !secret || !breakingPoint) return null;
  return { wants, fear, secret, breakingPoint };
}

/** The facts this person has actually given up. */
export function knownFactsOf(npc: CampaignNpc | null | undefined): DossierFact[] {
  const data = (npc?.data ?? {}) as CastData;
  if (!Array.isArray(data.known)) return [];
  return data.known.filter(isDossierFact);
}

/** Read a row back into a cast member, or null when it is not one of the six. */
export function castMemberFrom(npc: CampaignNpc): CastMember | null {
  const data = (npc.data ?? {}) as CastData;
  const dossier = dossierFrom(data.dossier);
  if (!dossier || typeof data.role !== "string") return null;
  return {
    key: npc.npc_id ?? npc.name,
    name: npc.name,
    role: data.role as CastRole,
    standing: typeof data.standing === "string" ? data.standing : "",
    tie: typeof data.tie === "string" ? data.tie : null,
    disposition: npc.disposition,
    dossier,
  };
}

/** Everyone on this campaign's books who is one of the standing six. */
export function castFrom(npcs: CampaignNpc[]): CastMember[] {
  return npcs.map(castMemberFrom).filter((member): member is CastMember => member !== null);
}

/** The member holding a given job, read off the rows. */
export function castMemberInRole(npcs: CampaignNpc[], role: CastRole): CastMember | null {
  // Somebody else has the chair by now (`theDead.ts`).
  const alive = npcs.filter((npc) => npc.status !== "dead");
  return castFrom(alive).find((member) => member.role === role) ?? null;
}

// ---------------------------------------------------------------------------
// Seeding.
// ---------------------------------------------------------------------------

export function castSeedFrom(flags: CampaignFlag[]): number | null {
  const value = flags.find((f) => f.flag === CAST_SEED_FLAG)?.value;
  return typeof value === "number" && Number.isFinite(value) ? value >>> 0 : null;
}

export function castRowFor(member: CastMember): { name: string; data: Json } {
  return {
    name: member.name,
    data: {
      role: member.role,
      standing: member.standing,
      tie: member.tie,
      dossier: member.dossier,
      known: [],
      // Day zero means "not dealt with yet". The Life engine reads the gap from
      // here, so a fresh cast starts quiet rather than all knocking at once.
      lastSeenDay: 0,
    } as unknown as Json,
  };
}

export type EnsureCastResult = {
  /** The campaign's people after this call. */
  npcs: CampaignNpc[];
  /** True when the cast was written on this call rather than read back. */
  seeded: boolean;
};

/**
 * Make sure this campaign has its six.
 *
 * Idempotent by the stored seed, not by row count: a campaign whose enemy has
 * since died still has a cast and is not re-seeded around the corpse. Existing
 * rows are updated rather than duplicated, so an NPC the campaign already met
 * under one of these keys keeps their disposition and their remembered numbers.
 */
export async function ensureCast(input: {
  campaignId: string;
  flags: CampaignFlag[];
  character: FullCharacter;
  npcs: CampaignNpc[];
  /** The day it is. A campaign starts on its first. */
  day?: number;
}): Promise<EnsureCastResult> {
  if (castSeedFrom(input.flags) !== null) return { npcs: input.npcs, seeded: false };

  // Creation may already have decided: the fixer who interviewed the character
  // and whoever they picked are written into the saved Lifepath, and the
  // campaign seeds exactly those people rather than rolling strangers.
  const plan = castPlanFrom(input.character);
  const seed = plan?.seed ?? rollJobSeed();
  const cast = generateCast({
    seed,
    ties: lifepathTiesFrom(input.character),
    ...(plan ? { picks: plan.picks } : {}),
  });
  const existing = new Map(input.npcs.map((npc) => [npc.npc_id ?? npc.name, npc]));

  const { campaignId, character, day = 1 } = input;
  const start = startingLifeFor({ character, plan, cast, campaignId, day });

  const newPeople: StartingNpc[] = [];
  for (const member of cast) {
    const row = castRowFor(member);
    const { feels, ...theirs } = start.cast[member.key] ?? {};
    const data = { ...(row.data as Record<string, unknown>), ...theirs };
    const prior = existing.get(member.key);
    if (prior)
      await saveCampaignNpc(campaignId, member.key, {
        name: row.name,
        // Anything the campaign already knew about this key survives: the cast
        // adds a dossier, it does not overwrite a history.
        data: { ...(prior.data as Record<string, unknown> | null), ...data } as unknown as Json,
      });
    // A friend is not neutral and an enemy is not a stranger. Only someone the
    // campaign had formed no view about gets an opening disposition written:
    // a person it already knows keeps whatever it thinks of them.
    else
      newPeople.push({
        key: member.key,
        name: row.name,
        disposition: feels ?? member.disposition,
        data: data as unknown as Json,
      });
  }
  if (newPeople.length) await fileStartingNpcs(campaignId, newPeople);
  await writeStartingLife(campaignId, start, character, day);

  await setCampaignFlag(input.campaignId, CAST_SEED_FLAG, seed as unknown as Json);
  return { npcs: await listCampaignNpcs(input.campaignId), seeded: true };
}

// ---------------------------------------------------------------------------
// Learning something.
// ---------------------------------------------------------------------------

export type CastReveal = { fact: DossierFact; text: string };

/**
 * How guarded this person was when it was last written down, or null when
 * nobody has ever worked them.
 *
 * Lives in the row's `data`, beside the rungs they have given up, because it is
 * the same kind of thing: a fact about this campaign's relationship with them
 * rather than about who they are. No migration — `campaign_npcs.data` is
 * already where `known` and `lastSeenDay` live.
 */
export function suspicionOf(npc: CampaignNpc | null | undefined): SuspicionState | null {
  const raw = (npc?.data ?? {}) as CastData;
  const state = raw.suspicion;
  if (!state || typeof state !== "object") return null;
  const { points, onDay } = state as { points?: unknown; onDay?: unknown };
  if (typeof points !== "number" || typeof onDay !== "number") return null;
  return { points, onDay };
}

/** How guarded they are TODAY, with the cooling applied. */
export function guardednessOf(npc: CampaignNpc | null | undefined, today: number): number {
  return suspicionNow(suspicionOf(npc), today);
}

/**
 * Write down that somebody has been worked. Called whether or not the check
 * landed: the cost is having tried, which is the whole point of the axis.
 */
export async function raiseNpcSuspicion(
  campaignId: string,
  npc: CampaignNpc,
  add: number,
  today: number,
): Promise<CampaignNpc> {
  if (add <= 0) return npc;
  const data = (npc.data ?? {}) as Record<string, unknown>;
  const next = raiseSuspicion({ state: suspicionOf(npc), add, today });
  const written = { ...data, suspicion: next } as unknown as Json;
  await saveCampaignNpc(campaignId, npc.npc_id ?? npc.name, { data: written });
  // The row as written. `data` is replaced whole on save, so a second write
  // built from the row this one was handed would put the suspicion back.
  return { ...npc, data: written };
}

/**
 * Write down one rung this person has given up, and hand back the line the
 * character now knows. WHICH rung is the engine's decision (`socialRead`): this
 * only persists it, so the ladder and the reach rules stay in one place.
 */
export async function revealFact(
  campaignId: string,
  npc: CampaignNpc,
  fact: DossierFact,
): Promise<CastReveal | null> {
  const member = castMemberFrom(npc);
  if (!member) return null;
  const known = knownFactsOf(npc);
  if (known.includes(fact)) return null;

  const data = (npc.data ?? {}) as Record<string, unknown>;
  await saveCampaignNpc(campaignId, npc.npc_id ?? npc.name, {
    data: { ...data, known: [...known, fact] } as unknown as Json,
  });
  return { fact, text: revealText(member, fact) };
}

/**
 * Record that the character has actually dealt with someone today. Hands back
 * the row as written, for the next write to build on (see raiseNpcSuspicion).
 */
export async function markDealtWith(
  campaignId: string,
  npc: CampaignNpc,
  day: number,
): Promise<CampaignNpc> {
  const data = (npc.data ?? {}) as Record<string, unknown>;
  if (data["lastSeenDay"] === day) return npc;
  const written = { ...data, lastSeenDay: day } as unknown as Json;
  await saveCampaignNpc(campaignId, npc.npc_id ?? npc.name, { data: written });
  return { ...npc, data: written };
}

/** Who the character is on sight (sex, age), read off the saved character. */
export function identityFrom(character: Pick<FullCharacter, "lifepath">): Identity {
  const general = (character.lifepath?.general ?? {}) as Record<string, unknown>;
  return readIdentity(general[IDENTITY_KEY]);
}

/** The narrator's "Reads as" line for a packet's character, or nothing when there is none. */
export function appearsAsProp(
  character: Pick<FullCharacter, "lifepath">,
): { appearsAs: string } | Record<string, never> {
  const appearsAs = identityLine(identityFrom(character));
  return appearsAs ? { appearsAs } : {};
}
