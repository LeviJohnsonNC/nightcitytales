/** Who everybody in a fight is drawn as.
 *
 * The engine keeps a few closed words about each person (`engine/personLook.ts`). This
 * turns them into one drawing each: a body, a head, a weapon and the colors all three
 * come in. Nobody in a fight is the double of anybody else in it, and the same person is
 * the same drawing every time. Presentation only, and pure. */
import drawn from "@/data/cast/people-drawn.json";
import looks from "@/data/cast/people-looks.json";
import castLooks from "@/data/cast/cast-looks.json";
import placeShops from "@/data/atlas/place-shops.json";
import type { Combatant } from "@/engine";
import { chance } from "@/engine/outdoorScene";
import { fullLook, gangIn, type LookId, type PersonLook } from "@/engine/personLook";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { CombatantData } from "../encounterModel";
import { findNpc, isPerson } from "@/features/cast/npcDirectory";
import { regular, matchesCast } from "@/features/life/faces/identity";
import { paintedOpponent } from "./opponents";
import { regularDrawing } from "@/features/life/faces/wardrobe";
import { fieldLook } from "../lastCallAppearance";
import type { Colors } from "./peoplePaint";

export type OutfitId = keyof typeof drawn.outfits;
export type HeadId = string;
export type WeaponKind =
  | "pistol"
  | "heavyPistol"
  | "smg"
  | "shotgun"
  | "rifle"
  | "launcher"
  | "knife"
  | "sword"
  | "club"
  | "bow";
export type Build = "m" | "w";
export type Appearance = {
  style?: {
    role: import("@/engine/skirmish").CharacterId;
    wardrobe: import("@/engine/homeRoom/wardrobe").Wardrobe;
  };
  chrome?: import("../../likeness/chrome").Chrome;
  kit?: import("../../likeness/equipment").Equipment;
  likeness?: import("@/engine/likeness").Likeness;
  /** Stable casting independent of today's outfit and hair dye. Only
   * curated people carry an art key. No campaign names in a drawing. */
  sitter?: { seed: number; portrait?: string; old?: boolean; curls?: boolean };
  build: Build;
  wear: OutfitId;
  head: HeadId;
  colors: Colors;
  /** What the head comes in where that is not the same as the body: a hat, mostly. */
  hat: Colors;
  /** A little taller or shorter than the next person. */
  size: number;
};

type Person = Pick<Combatant, "id" | "name" | "side" | "isPlayer">;
type CastRow = {
  wear: string;
  head: string;
  skin: number;
  hair: string;
  color?: string;
  body?: string;
};

const outfits = drawn.outfits as Record<string, { colors: Colors[]; main?: string[] }>;
const hats = drawn.heads.hats as Record<string, string[]>;
const cast = drawn.cast as Record<string, CastRow>;
const allLooks = looks.looks as Record<
  string,
  { wear: string[]; heads?: string[]; man?: string[]; woman?: string[]; uniform?: boolean }
>;

const seedOf = (words: string) => {
  let n = 2166136261;
  for (const c of words) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return n;
};
/** One of a list for a question, always the same one, starting the count at `skip`. */
const pick = <T>(seed: number, question: string, from: readonly T[], skip = 0): T =>
  from[(Math.floor(chance(seed, question) * from.length) + skip) % from.length]!;

/** Whether somebody the game has a picture of is drawn as a man or a woman. */
function builtLike(key: string): Build | null {
  const known = cast[key]?.body;
  if (known === "m" || known === "w") return known;
  const sex =
    (castLooks.people as Record<string, { sex: string | null }>)[key]?.sex ??
    placeShops.shops.find((s) => `${s.vendor}@${s.place}` === key)?.keeper?.sex;
  return sex === "male" ? "m" : sex === "female" ? "w" : null;
}

const darker = (color: string, by: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(color.slice(i, i + 2), 16) * by)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** An outfit in one color: what it is made of mostly, and its legs to go with it. */
function inColor(wear: string, colors: Colors, color: string): Colors {
  const [first = "top", ...rest] = outfits[wear]!.main ?? ["top"];
  return {
    ...colors,
    [first]: color,
    ...Object.fromEntries(rest.map((made) => [made, darker(color, 0.86)])),
  };
}

type Taken = { outfits: Set<string>; heads: Set<string>; glows: string[] };

// Contacts saved by generateCast use campaign keys. Keep the artwork
// key through the entire drawing so their seed and build agree at home.
function drawingKey(key: string, name: string) {
  const npc = findNpc(name);
  return npc && isPerson(npc) && matchesCast(key, name, npc) ? npc.id : key;
}

/** Dress one person, away from what everybody before them is wearing. */
function dress(
  key: string,
  look: PersonLook & { as: LookId },
  name: string,
  /** The fight they are in: people in one uniform get it from here. */
  fight: number,
  taken: Taken,
): Appearance {
  key = drawingKey(key, name);
  const seed = seedOf(key);
  const size = 0.95 + chance(seed, "size") * 0.09;
  const person = regular(key, name);
  const face = look.likeness;
  if (person && !face) {
    const drawing = regularDrawing(person.id, size);
    taken.heads.add(drawing.head);
    return { ...drawing, sitter: { seed, portrait: person.id } };
  }
  const painted = paintedOpponent(key, name, look);
  if (painted) {
    const { id, wear, head, build, colors } = painted;
    taken.heads.add(head);
    taken.glows.push(colors.glow);
    return {
      build,
      wear,
      head,
      size,
      hat: {},
      sitter: { seed, portrait: id },
      colors: { ...outfits[wear]!.colors[0]!, ...colors },
    };
  }
  const known = Object.hasOwn(cast, key) ? cast[key] : undefined;
  const gang = known ? null : gangIn(name);
  const spec = allLooks[look.as] ?? allLooks["street"]!;
  const build: Build = face
    ? face.frame === "curved"
      ? "w"
      : "m"
    : (builtLike(key) ??
      (look.gender === "female"
        ? "w"
        : look.gender === "male"
          ? "m"
          : chance(seed, "build") < 0.5
            ? "w"
            : "m"));
  const side = build === "w" ? "woman" : "man";
  const wears = known
    ? [known.wear]
    : look.wear && outfits[look.wear]
      ? [look.wear]
      : (gang?.wear ?? spec.wear);
  const hair = look.hair ? looks.hairs[look.hair][side] : null;
  const heads = known
    ? [known.head]
    : look.head
      ? [look.head]
      : (hair ?? spec[side] ?? spec.heads ?? drawn.heads[side]);

  // The first outfit in a color nobody here is in yet. A uniform is meant to match.
  let wear = wears[0]!;
  let colorway = 0;
  const alike = !!spec.uniform && !known;
  search: for (let round = 0; round < 6; round++)
    for (let i = 0; i < wears.length; i++) {
      wear = pick(alike ? fight : seed, "wear", wears, i);
      const ways = outfits[wear]!.colors.length;
      colorway = (Math.floor(chance(alike ? fight : seed, wear) * ways) + round) % ways;
      if (alike || !taken.outfits.has(`${wear}/${look.color ?? colorway}`)) break search;
    }
  taken.outfits.add(`${wear}/${look.color ?? colorway}`);

  let head = heads[0]!;
  for (let i = 0; i < heads.length; i++) {
    head = pick(seed, "head", heads, i);
    if (!taken.heads.has(head)) break;
  }
  taken.heads.add(head);

  const { natural, gray, dyed } = drawn.hair;
  const loud = ["mohawk", "undercut"].includes(head) || ["punk", "clubber"].includes(wear);
  const hairColor =
    known?.hair ??
    (look.dye && looks.dyes[look.dye]) ??
    (look.old
      ? pick(seed, "gray", gray)
      : look.dyed || chance(seed, "dyed") < (loud ? 0.85 : 0.22)
        ? pick(seed, "dye", dyed)
        : pick(seed, "hair", natural));
  // Nobody next to anybody glows the same, until there are more people than colors.
  const glow =
    drawn.glows
      .map((color, i) => ({ color, n: taken.glows.filter((g) => g === color).length, i }))
      .sort((a, b) => a.n - b.n || chance(seed, a.color) - chance(seed, b.color))[0]?.color ??
    drawn.glows[0]!;
  taken.glows.push(glow);

  let colors: Colors = { ...outfits[wear]!.colors[colorway]!, glow };
  const main = known?.color ?? (look.color ? looks.colors[look.color] : undefined);
  if (gang) colors = { ...colors, ...(gang.colors as Colors) };
  if (main) colors = inColor(wear, colors, main);
  colors = {
    ...colors,
    skin: drawn.skin[known?.skin ?? Math.floor(chance(seed, "skin") * drawn.skin.length)]!,
    hair: hairColor,
  };
  const hat = hats[head];
  return {
    sitter: {
      seed,
      ...(known && { portrait: key }),
      ...(look.old && { old: true }),
      ...(!known && look.hair === "big" && { curls: true }),
    },
    ...(face && { likeness: face }),
    build,
    wear: wear as OutfitId,
    head,
    colors: face ? { ...colors, skin: face.skin, hair: face.color } : colors,
    hat: hat ? { extra: pick(alike ? fight : seed, "hat", hat) } : {},
    size: face ? face.height / 180 : size,
  };
}

/** Somebody on their own, out of any fight: the same drawing they would be in one. Whoever is
 * already there is in `taken`, and a stranger changes so as not to match them. */
export const nobodyYet = (): Taken => ({ outfits: new Set(), heads: new Set(), glows: [] });
export const personAppearance = (
  who: { key: string; name: string; look?: PersonLook | undefined },
  taken: Taken = nobodyYet(),
): Appearance =>
  dress(who.key, fullLook({ ...who, look: who.look, otherwise: "street" }), who.name, 0, taken);

/** The people a job was written around have their own look, which its badges show too. */
const STAGED: Record<string, { wear: OutfitId; head: HeadId; build: Build }> = {
  enforcer: { wear: "merc", head: "riot", build: "m" },
  lookout: { wear: "runner", head: "hood", build: "w" },
  ren: { wear: "worker", head: "goggles", build: "m" },
  kit: { wear: "hivis", head: "hardhat", build: "w" },
  val: { wear: "hoodie", head: "hood", build: "w" },
  dispatcher: { wear: "office", head: "visor", build: "w" },
  arc: { wear: "guard", head: "riot", build: "m" },
  cross: { wear: "guard", head: "hoodmask", build: "m" },
  crest: { wear: "guard", head: "mohawk", build: "w" },
};

/** Whether a badge was drawn for one person in particular, rather than for anybody. */
export const isStaged = (badge: string | undefined) => !!badge && badge in STAGED;

function staged(actor: Person, data: CombatantData, live: LiveEncounter): Appearance | null {
  const badge = fieldLook(actor, data, live.sceneContext);
  const spec = badge && STAGED[badge.id];
  if (!spec) return null;
  const seed = seedOf(badge.id);
  return {
    ...spec,
    sitter: { seed },
    colors: {
      ...inColor(spec.wear, outfits[spec.wear]!.colors[0]!, badge.color),
      trim: badge.seam,
      glow: badge.color,
      skin: pick(seed, "skin", drawn.skin),
      hair: pick(seed, "hair", drawn.hair.natural),
    },
    hat: { extra: badge.color },
    size: 1,
  };
}

/** The player's own character, the same in a fight and out of one. */
export function playerAppearance(
  name: string,
  look: CombatantData["look"],
  fight = 0,
  taken: Taken = { outfits: new Set(), heads: new Set(), glows: [] },
): Appearance {
  const full = fullLook({ name: "", key: "", look, otherwise: "solo" });
  const face = look?.likeness;
  if (face) {
    full.gender = face.frame === "curved" ? "female" : "male";
    // The original pose sheets still use their nearest cut. Moving figures
    // receive the full sculpt, independently of their clothes and weapons.
    const similar: Record<typeof face.hair, string> = {
      crop: "short",
      buzz: "bald",
      bald: "bald",
      fade: face.frame === "straight" ? "fade" : "short",
      undercut: "undercut",
      mohawk: "mohawk",
      spikes: "messy",
      bob: face.frame === "straight" ? "long" : "bob",
      long: "long",
      braids: "long",
      ponytail: "long",
      bun: "short",
      curls: "afro",
      afro: "afro",
    };
    if (full.head !== "riot" && full.head !== "beanie")
      full.head = face.optics === "mirrorshades" ? "shades" : similar[face.hair];
  }
  const made = dress(`player ${name}`, full, name, fight, taken);
  return {
    ...made,
    size: face ? made.size : 1,
    colors: { ...made.colors, glow: looks.player.glow },
  };
}

/** Everybody in a fight, by id. `before` is anybody already drawn, who stays as they are. */
export function appearances(
  live: Pick<LiveEncounter, "id" | "state" | "data" | "sceneContext">,
  before: ReadonlyMap<string, Appearance> = new Map(),
): Map<string, Appearance> {
  const taken: Taken = { outfits: new Set(), heads: new Set(), glows: [] };
  const out = new Map<string, Appearance>();
  const fight = seedOf(live.id);
  // Whoever has a face goes first, so that it is a stranger who changes to suit.
  const rank = (a: Person, d: CombatantData) =>
    a.isPlayer
      ? 0
      : cast[drawingKey(d.key, a.name)] || regular(d.key, a.name)
        ? 1
        : a.side === "neutral"
          ? 3
          : 2;
  const people = Object.values(live.state.combatants)
    .flatMap((actor) => {
      const data = live.data[actor.id];
      return data ? [{ actor, data }] : [];
    })
    .sort(
      (a, b) =>
        Number(before.has(b.actor.id)) - Number(before.has(a.actor.id)) ||
        rank(a.actor, a.data) - rank(b.actor, b.data) ||
        a.data.key.localeCompare(b.data.key),
    );
  for (const { actor, data } of people) {
    const { id, isPlayer, side, name } = actor;
    const kept = before.get(id);
    if (kept) {
      taken.heads.add(kept.head);
      taken.glows.push(kept.colors.glow ?? "");
      out.set(id, kept);
      continue;
    }
    const written = isPlayer ? null : staged(actor, data, live as LiveEncounter);
    if (written) {
      taken.heads.add(written.head);
      out.set(id, written);
      continue;
    }
    if (isPlayer) {
      out.set(id, playerAppearance(name, data.look, fight, taken));
      continue;
    }
    const look = fullLook({
      name,
      key: data.key,
      look: data.look,
      otherwise: side === "neutral" ? "street" : "tough",
    });
    out.set(id, dress(data.key, look, name, fight, taken));
  }
  return out;
}

/** What somebody has in their hands, or null for fists. The player's is what they raised. */
export function weaponIn(weapon: {
  weaponName: string;
  rangeType: string | null;
  meleeWeapon?: string | undefined;
}): WeaponKind | null {
  const { rangeType, weaponName, meleeWeapon } = weapon;
  if (rangeType) {
    if (/launcher|flame|rocket/.test(rangeType)) return "launcher";
    if (/shotgun/.test(rangeType)) return "shotgun";
    if (/rifle/.test(rangeType)) return "rifle";
    if (/smg/.test(rangeType)) return "smg";
    if (/bow/.test(rangeType)) return "bow";
    return /heavy/i.test(weaponName) ? "heavyPistol" : "pistol";
  }
  const swung = `${meleeWeapon ?? ""} ${weaponName}`.toLowerCase();
  if (!swung.trim() || /brawl|unarmed|fist|martial/.test(swung)) return null;
  if (/knife|light|razor|wolver|shiv|bottle/.test(swung)) return "knife";
  if (/heavy|katana|sword|mono|machete/.test(swung)) return "sword";
  return "club";
}

/** The same, of something in the player's own kit. */
export const raisedKind = (w: {
  itemId: string;
  name: string;
  melee: boolean;
  rangeType: string | null;
}) =>
  weaponIn({
    weaponName: w.name,
    rangeType: w.rangeType,
    meleeWeapon: w.melee ? w.itemId : undefined,
  });

/** The names of the pictures somebody is put together from, the furthest back first. */
export const partsOf = (look: Appearance, weapon: WeaponKind | null): string[] => [
  `body/${look.wear}-${look.build}`,
  `head/${look.head}-${look.build}`,
  ...(weapon ? [`weapon/${weapon}`] : []),
];
