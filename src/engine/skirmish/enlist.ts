/** What a character out of the game, and the people of the printed tables, bring to one of
 * these. `skirmish.json`'s `kit` and `threats` say how one becomes the other. Pure: who they
 * are is read off the campaign by `features/skirmish/fightState.ts`. */
import { brawlingDamageDice } from "../melee";
import type { ThreatProfile } from "../threats";
import type { Tile } from "../grid";
import { weaponProfile } from "../weaponProfile";
import type { Other, Self } from "./fight";
import {
  bladeOf,
  CHARACTERS,
  gunOf,
  itemOf,
  roleOfThreat,
  SKIRMISH,
  specOf,
  takesOf,
  type BladeId,
  type CharacterId,
  type ChromeId,
  type FoeRole,
  type GunId,
  type Injury,
  type ItemId,
  type TraitId,
  type RoundId,
} from "./rules";
import type { Bag, Fighter, Rounds, Sure } from "./types";

const K = SKIRMISH.kit;
const GUNS = K.guns as Record<string, GunId | undefined>;
const BLADES = K.blades as Record<string, BladeId | undefined>;
const CHROME = K.chrome as Record<string, ChromeId | undefined>;
const ITEM = K.items as Record<string, ItemId | undefined>;
const TRAITS = K.traits as Record<string, TraitId | undefined>;
const HOLDS = K.holds as Record<string, number | undefined>;
const THIRD = K.third as Record<string, FoeRole | undefined>;

const within = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));
/** STAT + Skill, pulled toward the middle the chances are worked out from. */
export const skilled = (total: number, off = 0) =>
  within(
    Math.round(K.skill.at + (total - K.skill.at) * K.skill.share) - off,
    K.skill.least,
    K.skill.most,
  );
/** How good the player is with something in their hands. A point of STAT or Skill is worth half
 * a tenth of a chance, and a die only has ten sides: so one point makes them surer, and the
 * next makes the same shot likelier to be a bad one. Past the top of the scale they are all of
 * the second kind. Nobody else has this: what a printed enemy is stays what it was. */
export function practised(total: number): { aim: number; keen: number } {
  const { at, share, most, leastOwn } = K.skill;
  const aim = within(Math.round(at + (total - at) * share), leastOwn, most);
  // The lowest total that aims as well as this one does.
  const first = Math.ceil(at + (aim - 0.5 - at) / share);
  return { aim, keen: Math.max(0, total - first) };
}
const mean = ({ damage }: { damage: readonly [number, number] }) => (damage[0] + damage[1]) / 2;

/** Each strike charged to the body is applied once to the starting SP.
 * Playback, settlement and the owner's armor should all show the same wear. */
export const remainingBodySp = (start: number, struck: number) => Math.max(0, start - struck);

const PLATES = K.armor as [sp: number, off: number][];
/** What so much SP takes off a hit here, with whatever is under it as well. */
export const plated = (sp: number, under = 0): number => {
  const [, off] = PLATES.filter(([least]) => sp >= least).at(-1) ?? [0, 0];
  return off + (under > 0 ? Math.ceil(plated(under) * K.under) : 0);
};

/** One gun out of somebody's kit. `id` is theirs, and comes back with whatever is taken. */
export type Carried = {
  id: string;
  itemId: string;
  loaded: number | null;
  total: number;
  /** REF + Autofire, which is what holding the trigger down is. */
  burst?: number;
  /** What kind of round is in it, when somebody has said. */
  holds?: RoundId;
};

export type Sheet = {
  role: string;
  name: string;
  tile: Tile;
  hp: number;
  hpMax: number;
  /** What stops a shot to the body: the better of what they wear and what is under the skin. */
  sp: number;
  /** The other of those two, when they have both. */
  under?: number;
  body: number;
  move: number;
  guns: Carried[];
  /** What they could cut or hit somebody with, fitted or carried, and how well. */
  blades: { itemId: string; total: number }[];
  /** The better of what they know about using their hands. */
  brawl: number;
  /** Everything fitted, by catalog id. */
  chrome: string[];
  spare: Rounds;
  /** What they are carrying that is neither, by catalog id, and how many of it. */
  gear?: Record<string, number>;
  grenades: Bag;
  /** Something to fire those out of. */
  launcher?: { twice?: true };
  injury: Injury | null;
  numb?: boolean;
  /** A shield, carried or built in. */
  ward?: boolean;
  /** What they did at home before they came out. */
  extra?: number;
  sure?: Sure;
  /** How a Solo has divided their attention: Combat Awareness, as the book has it. */
  awareness?: { attack: number; spot: number; deflect: number } | null;
  /** DEX + Evasion, DEX + Stealth, and the better of COOL + Persuasion and COOL +
   * Interrogation. */
  evasion?: number;
  stealth?: number;
  talk?: number;
  /** REF + Handgun, and the better of TECH + First Aid and TECH + Paramedic. */
  handgun?: number;
  care?: number;
  /** Points of it left, and their Rank. */
  luck?: number;
  rank?: number;
};
/** So many steps for that much of a Skill. */
const steps = (total = 0, { from, per, most }: { from: number; per: number; most: number }) =>
  within(Math.floor((total - from) / per), 0, most);

/** The player, and which of their guns came along, in the order this fight has them. `lent` is
 * how much of what is in one of them they do not own, for something nobody counts the rounds in. */
export function enlist(sheet: Sheet): {
  self: Self;
  guns: { id: string; per: number; lent?: number }[];
} {
  const { attack = 0, spot = 0, deflect = 0 } = sheet.awareness ?? {};
  const guns = sheet.guns
    .flatMap((g) => {
      const id = GUNS[g.itemId];
      if (!id) return [];
      const { magazine: printed, damageDice } = weaponProfile(g.itemId);
      const magazine = printed ?? HOLDS[g.itemId];
      const holds = gunOf(id).magazine;
      // Something the catalog gives no magazine is never short of what goes in it.
      const per = magazine ? magazine / holds : 0;
      const loaded = per ? Math.ceil(Math.min(magazine!, g.loaded ?? magazine!) / per) : holds;
      const round = takesOf(id).find((r) => r === g.holds) ?? takesOf(id)[0]!;
      const own = practised(g.total);
      const holding = g.burst === undefined ? own : practised(g.burst);
      const [aim, burst] = [own.aim + attack, holding.aim + attack];
      const [keen, keenBurst] = [own.keen, holding.keen];
      const strung = !printed && !!per;
      return [
        {
          ...{ row: g.id, id, per, loaded, aim, burst, keen, keenBurst },
          ...{ dice: damageDice ?? 0, holds: round, strung },
        },
      ];
    })
    // The best of them first, unless it has nothing in it, or only works across a table.
    .sort(
      (a, b) =>
        Number(!a.loaded) - Number(!b.loaded) ||
        Number(!!gunOf(a.id).stream) - Number(!!gunOf(b.id).stream) ||
        b.dice - a.dice ||
        b.aim - a.aim,
    )
    .slice(0, K.most);
  const hands = K.fists[brawlingDamageDice(sheet.body) - 1] as BladeId;
  const arms = [
    { id: hands, total: sheet.brawl },
    ...sheet.blades.flatMap(({ itemId, total }) => {
      const id = BLADES[itemId];
      return id ? [{ id, total }] : [];
    }),
  ]
    .sort((a, b) => mean(bladeOf(b.id)) - mean(bladeOf(a.id)) || b.total - a.total)
    .filter((a, i, all) => all.findIndex((b) => b.id === a.id) === i)
    .map(({ id, total }) => {
      const { aim, keen } = practised(total);
      return { blade: id, hand: aim + attack, ...(keen && { keen }) };
    });
  // What is on a bowstring is one of the arrows they brought, for as long as they have any.
  const spare = { ...sheet.spare };
  const lent = guns.map(({ strung, loaded, per, holds }) => {
    if (!strung) return undefined;
    const own = Math.min(spare[holds] ?? 0, loaded * per);
    if (own) spare[holds]! -= own;
    return loaded * per - own;
  });
  const all: [string, number][] = [
    ...Object.entries(sheet.gear ?? {}).filter(([, n]) => n > 0),
    ...sheet.chrome.map((id): [string, number] => [id, 1]),
  ];
  const items: Partial<Record<ItemId, number>> = {};
  for (const [itemId, n] of all) {
    const id = ITEM[itemId];
    // One of something that is not used up is as good as two of it.
    if (id) items[id] = itemOf(id).uses ?? (items[id] ?? 0) + n;
  }
  const traits = [...new Set(all.flatMap(([id]) => TRAITS[id] ?? []))];
  const has = (id: TraitId) => traits.includes(id);
  const { skates, voice, medic } = SKIRMISH.traits;
  const fitted = [...new Set(sheet.chrome.flatMap((id) => CHROME[id] ?? []))];
  return {
    self: {
      who: (CHARACTERS as string[]).includes(sheet.role) ? (sheet.role as CharacterId) : "solo",
      name: sheet.name,
      tile: sheet.tile,
      hp: Math.max(1, sheet.hp),
      hpMax: sheet.hpMax,
      armor: plated(sheet.sp, sheet.under),
      move:
        within(Math.round(sheet.move * K.move.share + K.move.plus), K.move.least, K.move.most) +
        (has("skates") ? skates : 0),
      guns: guns.map(({ id, loaded, aim, burst, keen, keenBurst, per, holds }) => ({
        id,
        loaded,
        aim,
        burst,
        keen,
        keenBurst,
        per,
        holds,
      })),
      blade: arms[0]!.blade,
      hand: arms[0]!.hand,
      arms,
      spare,
      chrome: fitted,
      grenades: sheet.grenades,
      injury: sheet.injury,
      ...(sheet.launcher && { launcher: sheet.launcher }),
      ...(sheet.chrome.some((id) => K.scopes.includes(id)) && { scope: true }),
      ...(sheet.ward && { ward: K.ward.hp }),
      ...(sheet.extra && { extra: sheet.extra }),
      ...(sheet.sure && { sure: sheet.sure }),
      ...(sheet.numb && { numb: true as const }),
      aware: spot || deflect ? { spot, deflect } : null,
      evade: steps(sheet.evasion, SKIRMISH.knows.evade),
      quiet: steps(sheet.stealth, SKIRMISH.knows.quiet),
      talk: skilled(sheet.talk ?? K.skill.least) + (has("voice") ? voice : 0),
      luck: Math.max(0, sheet.luck ?? 0),
      items,
      traits,
      handy: skilled(sheet.handgun ?? sheet.brawl) + attack,
      care: steps(sheet.care, SKIRMISH.knows.care) + (has("medic") ? medic : 0),
      rank: sheet.rank ?? SKIRMISH.knows.rank,
    },
    guns: guns.map(({ row, per }, i) => ({
      id: row,
      per,
      ...(lent[i] !== undefined && { lent: lent[i] }),
    })),
  };
}

/** Rounds left in the real thing, from what is left in the one this fight has. */
export const unload = (before: number, now: number, was: number, per: number) =>
  now === was ? before : Math.round(now * per);

/** Everybody else, by what the printed tables say they are. */
export function theOthers(
  people: {
    id: string;
    name: string;
    side: Fighter["side"];
    tile: Tile;
    hp: number;
    hpMax: number;
    sp: number;
    /** Nothing for somebody with no part in it. */
    profile: Pick<ThreatProfile, "key" | "ref" | "dex" | "attackSkill" | "move"> | null;
    /** What they fight as, where a story says so. All of it is that one's, body and all. */
    as?: Other["role"];
    loyal?: boolean;
  }[],
): Other[] {
  const seen = new Map<string, number>();
  return people.map(({ profile, sp, as, ...p }) => {
    if (as) {
      const { hp, armor, skill, move } = specOf(as);
      return { ...p, role: as, hp, hpMax: hp, armor, skill, move };
    }
    if (!profile || p.side === "nobody")
      return {
        ...p,
        side: "nobody",
        role: null,
        armor: 0,
        skill: K.crowd.skill,
        move: K.crowd.move,
      };
    let role = roleOfThreat(profile.key);
    const nth = (seen.get(role) ?? 0) + (p.side === "them" ? 1 : 0);
    if (p.side === "them") seen.set(role, nth);
    // Three of them make a squad, and a squad brings one of these.
    if (nth === 3) role = THIRD[role] ?? role;
    return {
      ...p,
      role,
      armor: plated(sp),
      skill: skilled((profile.dex ?? profile.ref) + profile.attackSkill, K.skill.aim),
      move: within(
        Math.round(profile.move * K.move.metres + K.move.metresPlus),
        K.move.least,
        K.move.most,
      ),
    };
  });
}
