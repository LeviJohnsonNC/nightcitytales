/** What a life leaves on the shelf. A trophy is for something the campaign's own record says
 * happened, with the day and the place off that record, and a Role's own piece is as big as
 * its Rank (`home-given.json`, house rule).
 *
 * Nothing here is kept: what they have earned is worked out each time, and whatever is not at
 * home yet is in a box by the door. Once it is in the room it stays, whatever happens to the
 * rows it came from, because nobody can sell it or throw it out. */
import type { ArcState } from "../arcs";
import { getPlace } from "../geography";
import { readHousingText } from "../home";
import {
  LEDGER_EVENTS,
  payloadOf,
  readDeathSaveEventData,
  readHaggleEventData,
  readJobSettledEventData,
  readJobSettledMeta,
  readLifeFightMarks,
  readMovedHouseEventData,
  readPlaceChangedEventData,
  readSkillRaisedEventData,
  readWantReachedEventData,
} from "../ledger";
import type { SheetItem } from "../screamsheet";
import { getSkill } from "../rulesData";
import { getVendor } from "../vendors";
import { goodOf, GOODS, ROLE_PIECE_RANKS, TROPHIES_AFTER as AFTER } from "./goods";
import type { Boxed, HomeRoom, Item, Mark } from "./room";

export type Given = { good: string; mark: Mark };
type Row = { seq: number; type: string; data?: unknown };
/** Everything a trophy can be for, as the campaign has it now. */
export type Lived = {
  /** Their name, as the fights write it. */
  name: string;
  handle: string;
  day: number;
  /** Rows of `TROPHY_EVENTS`, with the settled jobs and fights among them, in any order. */
  events: readonly Row[];
  sheet: readonly SheetItem[];
  reputation: number;
  /** Who died on their jobs. */
  bodies: number;
  /** Somebody they were on good terms with, and the day they died. */
  lost: readonly { name: string; day: number }[];
  /** What they gave their word on and did, first to last. */
  kept: readonly { name: string; day: number }[];
  /** Whose trouble they saw through to its end. */
  through: readonly { name: string; state: ArcState }[];
  /** Whose night they were there for, first to last: who it was, which of the things people
   * give them it came with, and what was said about it. */
  nights: readonly {
    name: string;
    role: "friend" | "fixer" | "ripperdoc" | "landlord" | "old_flame" | "enemy";
    kind: number;
    says: string;
    day: number | null;
  }[];
  truths: number;
  places: number;
};
/** The rows that are only read for this. */
export const TROPHY_EVENTS = [
  LEDGER_EVENTS.deathSave,
  LEDGER_EVENTS.movedHouse,
  LEDGER_EVENTS.haggle,
  "skill_raised",
  "cyberware_installed",
  "injury_mended",
  "pressure_arrived",
] as const;

const TIMES = ["", "once", "twice", "three times", "four times", "five times"];
const and = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const placed = (key: string | null | undefined) => (key ? (getPlace(key)?.name ?? null) : null);
/** "Day 4, the Afterlife", or as much of it as anybody wrote down. */
const when = (day: number | null | undefined, at?: string | null) =>
  [typeof day === "number" ? `Day ${day}` : null, at].filter(Boolean).join(", ");
const line = (...parts: string[]) =>
  parts
    .filter(Boolean)
    .map((p) => p.replace(/\.?$/, "."))
    .join(" ");
const text = (v: unknown) => (typeof v === "string" && v ? v : null);
const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** How many of these it has got past, less one: which shape it is. Under the first is none. */
const step = (steps: readonly number[], n: number) => steps.filter((s) => n >= s).length - 1;

export function trophiesFor(life: Lived): Given[] {
  const rows = [...life.events].sort((a, b) => a.seq - b.seq);
  const of = (type: string) => rows.filter((r) => r.type === type);
  const out: Given[] = [];
  const give = (good: string, says: string, more: Omit<Mark, "says"> = {}) =>
    void out.push({ good, mark: { says, ...more } });
  /** The first day and place written down after a row that has none of its own. */
  const since = (seq: number): { day: number | null; at: string | null } => {
    for (const r of rows) {
      if (r.seq < seq) continue;
      if (r.type === LEDGER_EVENTS.lifeFightSettled) {
        const fight = readLifeFightMarks(r.data);
        if (fight) return { day: fight.day, at: placed(fight.at) };
      }
      if (r.type === LEDGER_EVENTS.jobSettled) {
        const { day, placeKey } = readJobSettledMeta(r.data);
        if (day !== null) return { day, at: placed(placeKey) };
      }
    }
    return { day: null, at: null };
  };

  const saves = of(LEDGER_EVENTS.deathSave).filter((r) => {
    const save = readDeathSaveEventData(r.data);
    return !!save && !save.died && save.combatant.trim() === life.name.trim();
  });
  // Several rolls to one bad night are one slug: a night ends when something is settled.
  const nights = [...new Map(saves.map((r) => [nightOf(rows, r.seq), r])).values()];
  if (nights.length) {
    const { day, at } = since(saves[0]!.seq);
    give(
      "t_slug",
      line(
        when(day, at),
        nights.length > 1
          ? `You have nearly died ${TIMES[nights.length] ?? `${nights.length} times`} since you started counting`
          : "This is the one that nearly did it",
      ),
      { kind: Math.min(nights.length, 3) - 1 },
    );
  }

  const news = [...life.sheet].reverse().find((i) => i.kind === "job" || i.kind === "fight");
  if (news)
    give("t_page", line(when(news.day, news.placeName), "The first time you made the Sheet"), {
      words: news.headline,
    });

  const welcome = of(LEDGER_EVENTS.placeChanged)
    .map((r) => readPlaceChangedEventData(r.data))
    .find((c) => c?.set && c.flag === "welcome" && placed(c.placeKey));
  if (welcome) {
    const at = placed(welcome.placeKey)!;
    give("t_sign", line(when(welcome.day), `They know you at ${at}. This was up on their wall`), {
      words: at,
    });
  }

  if (life.lost.length) {
    const names = life.lost.map((d) => d.name);
    give("t_shrine", line(`For ${and(names)}`, when(life.lost.at(-1)!.day)), {
      kind: Math.min(names.length, 3) - 1,
    });
  }

  const jobs = of(LEDGER_EVENTS.jobSettled).flatMap((r) => {
    const job = readJobSettledEventData(r.data);
    return job ? [{ ...job, ...readJobSettledMeta(r.data) }] : [];
  });
  const paid = jobs.find((j) => j.agreed > 0);
  if (paid)
    give("t_chit", line(when(paid.day, placed(paid.placeKey)), `${paid.agreed}eb. The first`), {
      words: `${paid.agreed}`,
    });
  const clean = jobs.find((j) => (j.noticed.clean ?? 0) > 0);
  if (clean)
    give(
      "t_frame",
      line(when(clean.day, placed(clean.placeKey)), "Nobody saw anything. You were never there"),
    );
  const big = jobs.find((j) => j.agreed >= AFTER.case);
  if (big) give("t_case", line(when(big.day, placed(big.placeKey)), `${big.agreed}eb, in cash`));

  if (life.reputation >= AFTER.bobble)
    give("t_bobble", "They sell them outside a noodle stand. The head is too big. So they say.");

  const killed = of(LEDGER_EVENTS.lifeFightSettled).reduce(
    (n, r) => n + (readLifeFightMarks(r.data)?.killed ?? 0),
    life.bodies,
  );
  const spent = step(AFTER.casings, killed);
  if (spent >= 0)
    give("t_casings", `${killed} dead where you've been. You kept one from each.`, { kind: spent });

  const wanted = of("pressure_arrived").find((r) => payloadOf(r)["factionId"] === "ncpd");
  if (wanted)
    give("t_wanted", line("The NCPD came looking", when(since(wanted.seq).day)), {
      words: life.handle,
    });

  const won = of(LEDGER_EVENTS.haggle).flatMap((r) => {
    const h = readHaggleEventData(r.data);
    return h?.won ? [h] : [];
  });
  if (won.length >= AFTER.bell) {
    const last = won[AFTER.bell - 1]!;
    give("t_bell", line(when(last.day, seller(last.vendorId)), `${won.length} arguments won`));
  }

  const moves = of(LEDGER_EVENTS.movedHouse).flatMap((r) => readMovedHouseEventData(r.data) ?? []);
  const left = moves.find((m) => m.fromPlace !== m.toPlace || m.fromHousing !== m.toHousing);
  if (left)
    give(
      "t_number",
      line(when(left.day), `Off the door at ${placed(left.fromPlace) ?? "the old place"}`),
      {
        words: doorNumber(left.fromPlace ?? left.fromHousing),
      },
    );
  const bought = moves.find((m) => readHousingText(m.toHousing).owned);
  if (bought)
    give("t_deed", line(when(bought.day, placed(bought.toPlace)), "Bought, and paid for"));

  const chrome = of("cyberware_installed")[0];
  if (chrome) {
    const d = payloadOf(chrome);
    const item = text(d["item_name"]) ?? "chrome";
    give("t_jar", line(when(number(d["day_after"])), `It came out when the ${item} went in`), {
      kind: partOut(text(d["item_id"]) ?? item),
    });
  }

  const best = of("skill_raised")
    .flatMap((r) => readSkillRaisedEventData(r.data) ?? [])
    .reduce<{ skillId: string; specialization: string | null; toLevel: number } | null>(
      (a, b) => (a && a.toLevel >= b.toLevel ? a : b),
      null,
    );
  if (best && best.toLevel >= AFTER.cup[0]!) {
    const { name } = getSkill(best.skillId);
    const full = best.specialization ? `${name} (${best.specialization})` : name;
    give("t_cup", `${full}, Level ${best.toLevel}.`, {
      words: name,
      kind: step(AFTER.cup, best.toLevel),
    });
  }

  const word = life.kept[0];
  if (word) give("t_cat", line(`From ${word.name}, because you did what you said`, when(word.day)));

  const mended = of("injury_mended").at(-1);
  if (mended) {
    const d = payloadOf(mended);
    const part = text(d["part"]) ?? "arm";
    give("t_xray", line(when(number(d["day"])), `Your ${part}, before they fixed it`), {
      kind: Math.max(0, ["arm", "leg", "eye"].indexOf(part)),
    });
  }

  const friend = life.through[0];
  if (friend)
    give("t_photo", line(when(friend.state.lastDay), `You and ${friend.name}, once it was over`));

  const [night, another] = life.nights.filter((n) => n.role === "friend");
  const from = (role: (typeof life.nights)[number]["role"]) =>
    life.nights.find((n) => n.role === role);
  for (const [good, theirs] of [
    ["t_theirs", night],
    ["t_fixers", from("fixer")],
    ["t_docs", from("ripperdoc")],
    ["t_landlords", from("landlord")],
    ["t_flames", from("old_flame")],
    ["t_foes", from("enemy")],
  ] as const)
    if (theirs)
      give(good, line(`From ${theirs.name}`, when(theirs.day), theirs.says), { kind: theirs.kind });
  if (another)
    give("t_key", line(when(another.day), `To ${another.name}’s. You don’t have to knock`));

  const found = step(AFTER.board, life.truths);
  if (found >= 0)
    give("t_board", `${life.truths} things somebody would rather you hadn't found out.`, {
      kind: found,
    });
  const been = step(AFTER.map, life.places);
  if (been >= 0)
    give("t_map", `${life.places} places, and you've stood in them all.`, { kind: been });
  const got = of(LEDGER_EVENTS.wantReached)
    .map((r) => readWantReachedEventData(r.data))
    .find((w) => w?.all);
  if (got)
    give(`w_${got.want}`, line(when(got.day), got.says ?? "What you wanted"), {
      words: life.handle,
    });
  if (life.day >= AFTER.calendar) give("t_calendar", `Day ${AFTER.calendar}, and still here.`);
  return out;
}
/** Which stretch of a life a row is in: up to the next thing that was settled. */
const nightOf = (rows: readonly Row[], seq: number) =>
  rows.find(
    (r) =>
      r.seq > seq &&
      (r.type === LEDGER_EVENTS.lifeFightSettled || r.type === LEDGER_EVENTS.jobSettled),
  )?.seq ?? Infinity;
function seller(id: string): string | null {
  try {
    return getVendor(id).label;
  } catch {
    return null;
  }
}
/** What they would have had to take out for it: something else, an eye, a hand or an ear. */
const partOut = (item: string) =>
  /eye/i.test(item) ? 1 : /arm|hand/i.test(item) ? 2 : /audio|ear\b/i.test(item) ? 3 : 0;
/** The number on a door, the same one every time for the same door. */
function doorNumber(key: string): string {
  let h = 7;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 8999;
  return String(1000 + h).slice(0, 3 + (h % 2));
}

export const rolePieceOf = (role: string | null | undefined) =>
  GOODS.find((g) => g.given === "role" && g.id === `r_${role}`);
/** What a Role's own piece is like at a Rank, and the Rank it next gets better at. */
export function rolePieceAt(rank: number): { kind: number; next: number | null } {
  const kind = Math.max(0, step(ROLE_PIECE_RANKS, rank));
  return { kind, next: ROLE_PIECE_RANKS[kind + 1] ?? null };
}
export function rolePiece(role: string | null | undefined, rank: number): Given | null {
  const good = rolePieceOf(role);
  if (!good?.grows) return null;
  const { kind } = rolePieceAt(rank);
  return { good: good.id, mark: { says: `Rank ${rank}. ${good.grows[kind]!}`, kind } };
}

/** What there is in a home that nobody can buy, by its place in the catalogue, and its name. */
// What a pet drags in it has already been thanked for, at home.
export const givenIn = (home: HomeRoom): Record<string, string> =>
  Object.fromEntries(
    [...home.items, ...home.boxes].flatMap(({ good }) => {
      const { given, name } = goodOf(good)!;
      return given && given !== "find" ? [[good, name]] : [];
    }),
  );
const sameMark = (a: Mark | undefined, b: Mark) =>
  a?.says === b.says && a.words === b.words && a.kind === b.kind;
/** A home with everything they have been given in it: new things in boxes by the door, and what
 * is there already as it ought to be by now. The same home where there is nothing to change. */
export function withGiven(home: HomeRoom, list: readonly Given[]): HomeRoom {
  const marks = new Map(list.map((g) => [g.good, g.mark]));
  const fresh = <T extends Item | Boxed>(it: T): T => {
    const mark = marks.get(it.good);
    return mark && !sameMark(it.mark, mark) ? { ...it, mark } : it;
  };
  const [items, kept] = [home.items.map(fresh), home.boxes.map(fresh)];
  const have = new Set([...items, ...kept].map((it) => it.good));
  const boxes = list
    .filter((g) => !have.has(g.good) && goodOf(g.good))
    .map((g, i): Boxed => {
      return { id: home.next + i, good: g.good, color: 0, second: 0, glow: 0, mark: g.mark };
    });
  const same =
    !boxes.length &&
    items.every((it, i) => it === home.items[i]) &&
    kept.every((b, i) => b === home.boxes[i]);
  if (same) return home;
  return { ...home, items, boxes: [...kept, ...boxes], next: home.next + boxes.length };
}
