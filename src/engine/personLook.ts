/** What somebody in a fight looks like, as a few closed words.
 *
 * The Game Master describes people in prose. When a fight starts it also says which of
 * the city's clothes comes nearest, what color, and what their hair is doing, off the
 * lists in people-looks.json (a house rule), so the person on the map is the one the
 * player just read about. Somebody nobody dressed is read off their name, and failing
 * that off what they fight with. The board does the drawing. Pure. */
import { readLikeness, type Likeness } from "./likeness";
import data from "@/data/cast/people-looks.json";
import { ageBand, type Identity } from "./identity";

const keysOf = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as [K, ...K[]];

export type LookId = keyof typeof data.looks;
export const LOOK_IDS = keysOf<LookId>(data.looks);
export type HairId = keyof typeof data.hairs;
export const HAIR_IDS = keysOf<HairId>(data.hairs);
export type ClothColor = keyof typeof data.colors;
export const CLOTH_COLORS = keysOf<ClothColor>(data.colors);
export type HairDye = keyof typeof data.dyes;
export const HAIR_DYES = keysOf<HairDye>(data.dyes);
export const LOOK_GENDERS = ["male", "female"] as const;
export type LookGender = (typeof LOOK_GENDERS)[number];

export type PersonLook = {
  likeness?: Likeness;
  as?: LookId;
  gender?: LookGender;
  hair?: HairId;
  color?: ClothColor;
  /** What color their hair is. */
  dye?: HairDye;
  /** Gray, whoever they are. */
  old?: true;
  /** One drawing by name: what the player's own character is wearing. */
  wear?: string;
  head?: string;
  dyed?: true;
};

const list = (rows: [string, string][]) => rows.map(([k, says]) => `${k}: ${says}`).join(". ");
export const lookMeanings = () => list(LOOK_IDS.map((k) => [k, data.looks[k].says]));
export const hairMeanings = () => list(HAIR_IDS.map((k) => [k, data.hairs[k].says]));

/** Somebody drawn, for whoever has to describe them. */
export function lookInWords({ as, gender, hair, dye, color }: PersonLook): string {
  const person = gender === "female" ? "woman" : gender === "male" ? "man" : "person";
  return [
    person,
    as && data.looks[as].says,
    color && `mostly in ${color}`,
    hair && `hair ${data.hairs[hair].says}${dye ? `, ${dye}` : ""}`,
  ]
    .filter(Boolean)
    .join("; ");
}

const oneOf = <T extends string>(ids: readonly T[], value: unknown): T | undefined =>
  ids.find((id) => id === value);
const word = (value: unknown) =>
  typeof value === "string" && /^[a-z]{2,24}$/i.test(value) ? value : undefined;

/** A look, held to the lists. Anything else in it is left out, and nothing at all is null. */
export function readPersonLook(value: unknown): PersonLook | null {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const as = oneOf(LOOK_IDS, v["as"]);
  const gender = oneOf(LOOK_GENDERS, v["gender"]);
  const hair = oneOf(HAIR_IDS, v["hair"]);
  const color = oneOf(CLOTH_COLORS, v["color"]);
  const dye = oneOf(HAIR_DYES, v["dye"]);
  const wear = word(v["wear"]);
  const head = word(v["head"]);
  const likeness = readLikeness(v["likeness"]);
  const look: PersonLook = {
    ...(likeness && { likeness }),
    ...(as && { as }),
    ...(gender && { gender }),
    ...(hair && { hair }),
    ...(color && { color }),
    ...(dye && { dye }),
    ...(v["old"] === true && { old: true as const }),
    ...(wear && { wear }),
    ...(head && { head }),
    ...(v["dyed"] === true && { dyed: true as const }),
  };
  return Object.keys(look).length ? look : null;
}

const said = (text: string, words: readonly string[]) =>
  words.some((w) => new RegExp(`\\b${w}s?\\b`, "i").test(text));

export type GangLook = (typeof data.gangs)[number];
/** Whose colors a name says somebody is wearing, if it says so. */
export const gangIn = (name: string): GangLook | null =>
  data.gangs.find((g) => said(name, g.words)) ?? null;

const WOMAN = "woman|girl|lady|she|her|waitress|barmaid|heiress|madam|nun|landlady|hostess|mrs|ms";
const MAN = "man|boy|guy|he|his|waiter|barman|monk|landlord|gentleman|mr|dude";
const OLD = "old|older|elderly|grey|gray|silver-haired|white-haired|ancient|granny|grandfather";

/** What a few words about somebody say they look like: "the old man in coveralls". */
export function lookFromWords(words: string): PersonLook {
  const text = words.replace(/[-_]/g, " ");
  const has = (pattern: string) => new RegExp(`\\b(?:${pattern})\\b`, "i").test(text);
  const as = LOOK_IDS.find((id) => said(text, data.looks[id].words));
  const color = CLOTH_COLORS.find((c) => has(`${c === "gray" ? "gr[ae]y" : c}(?! hair)`));
  // "boiler suit" is not a suit: the longest thing said is the one that was meant.
  const worn = Object.entries(data.garments)
    .flatMap(([wear, names]) => (Array.isArray(names) ? names.map((name) => ({ wear, name })) : []))
    .sort((a, b) => b.name.length - a.name.length)
    .find(({ name }) => said(text, [name]));
  const hair = HAIR_IDS.find((id) => said(text, data.hairs[id].words));
  // "Green hair", "a pink mohawk", "red-haired", "a blonde".
  const dye = HAIR_DYES.find((d) =>
    d === "blond"
      ? has("blonde?")
      : has(
          `${d === "gray" ? "gr[ae]y" : d}(?: \\w+)? (?:hair|haired|mohawk|braids?|dreads|locs|ponytail|bun|curls|fringe|undercut|buzz)`,
        ),
  );
  return {
    ...(as && { as }),
    ...(worn && { wear: worn.wear }),
    ...(hair && { hair }),
    ...(dye && { dye }),
    ...(has(WOMAN) ? { gender: "female" as const } : has(MAN) ? { gender: "male" as const } : {}),
    ...(color && (worn || has("coat|jacket|vest|shirt|dress|top|skirt|sweater|sleeves|uniform"))
      ? { color }
      : {}),
    ...(has(OLD) && { old: true as const }),
  };
}

/** What somebody with this printed opponent behind them wears, when nobody has said. */
export const lookForProfile = (profile: string | undefined): LookId =>
  data.profiles[profile as keyof typeof data.profiles]
    ? (data.profiles[profile as keyof typeof data.profiles] as LookId)
    : "tough";

/** Everything known about how somebody looks: what was said of them first, then what
 * their name says, then what they came to do. */
export function fullLook(input: {
  name: string;
  key: string;
  look?: PersonLook | null | undefined;
  /** What to dress them as when neither says. */
  otherwise: LookId;
}): PersonLook & { as: LookId } {
  const read = lookFromWords(`${input.name} ${input.key}`);
  return { as: input.otherwise, ...read, ...input.look };
}

/** The player's own character: how they said they dress, and what the armor they bought
 * does to that. */
export function playerLook(input: {
  role: string;
  identity: Identity;
  clothing?: string | undefined;
  hairstyle?: string | undefined;
  affectation?: string | undefined;
  /** Stopping power on the body. Plate is worn over everything. */
  bodySp?: number;
}): PersonLook {
  const { roles, styles, hairstyles, dyed, mirrorshades, plate } = data.player;
  const { sex, age } = input.identity;
  const woman = sex === "female";
  // A Lifepath answer is stored whole: "Urban Flash (Flashy, Technological, Streetwear)".
  const from = <T>(table: Record<string, T>, answer?: string): T | undefined =>
    Object.entries(table).find(([k]) => answer?.startsWith(k))?.[1];
  const hair = from<string[]>(hairstyles, input.hairstyle)?.[woman ? 1 : 0];
  const shades = input.affectation?.startsWith(mirrorshades);
  const wear =
    (input.bodySp ?? 0) >= plate.sp
      ? plate.wear
      : (from<string>(styles, input.clothing) ?? from<string>(roles, input.role));
  const head = shades ? (hair === "bald" ? "baldshades" : "shades") : hair;
  return {
    ...(sex === "male" || sex === "female" ? { gender: sex } : {}),
    ...(age !== null && ["older", "elderly"].includes(ageBand(age).id) && { old: true as const }),
    ...(wear && { wear }),
    ...(head && { head }),
    ...(dyed.some((d) => input.hairstyle?.startsWith(d)) && { dyed: true as const }),
  };
}
