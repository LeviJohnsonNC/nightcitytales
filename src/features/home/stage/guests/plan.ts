/** Stage directions only. Pick actual reachable objects, and mark every
 * step so arrivals never go through the ordinary furniture commands. */
import {
  doingOf,
  facing,
  goodOf,
  GUESTS_MOST,
  itemBox,
  overlap,
  type KeptGuests,
  meetAtHome,
  mugOf,
  sitTogether,
  type Doing,
  type HomeRoom,
  type Shared,
  type Spot,
  type Use,
} from "@/engine/homeRoom";
import type { HomeAction } from "../../homeActivity";

/** A small token of a visit, on an actual clear patch of tabletop.
 * This is decoration, never a new item, hit target or occupied tile. */
export function mugsOn(home: HomeRoom, people: KeptGuests["people"]) {
  const owners = Object.entries(people)
    .filter(([, p]) => p.mug)
    .sort(([, a], [, b]) => b.last - a.last)
    .slice(0, GUESTS_MOST);
  const mugs: { key: string; color: number; x: number; y: number; z: number }[] = [];
  if (!owners.length) return mugs;
  const surfaces = ["counter", "table", "coffee", "sideboard", "desk"];
  const coffee = home.items.find((it) => it.good === "coffee_maker")?.under;
  const rank = (it: HomeRoom["items"][number]) =>
    it.id === coffee ? -1 : surfaces.indexOf(it.good);
  for (const it of home.items
    .filter((it) => surfaces.includes(it.good))
    .sort((a, b) => rank(a) - rank(b))) {
    const z = goodOf(it.good)?.holds;
    if (!z) continue;
    const used = home.items.filter((p) => p.under === it.id).map(itemBox);
    const { x, y, w, d } = itemBox(it);
    for (let left = x + 0.14; left < x + w - 0.1; left += 0.18) {
      const front = y + 0.14;
      if (used.some((box) => overlap({ x: left - 0.08, y: front - 0.08, w: 0.16, d: 0.16 }, box)))
        continue;
      const [key] = owners[mugs.length]!;
      mugs.push({ key, color: mugOf(key), x: left, y: front, z: z + 0.046 });
      if (mugs.length === owners.length) return mugs;
    }
  }
  return mugs;
}

export type Serving = "coffee" | "dinner";
export type Part = {
  role: "act" | "wait" | "brew" | "pass" | "take" | "share" | "doze";
  meal?: Serving;
  /** The second mug belongs to the visitor, whichever hand it is in. */
  mug?: number;
  guest?: true;
  /** In a handoff the arms and the prop have to move to the same clock. */
  elapsed?: number;
  towards?: Spot;
};
export type Motion = Doing & { part?: Part };
export type Step = {
  you: Motion;
  guest?: Motion;
  seconds: number;
  title: string;
  power?: number;
};

export const sharedLabels: Record<Shared, string> = {
  coffee: "Coffee for two",
  dinner: "Share dinner",
  sit: "Sit together",
  talk: "Have a chat",
  watch: "Watch TV",
  dance: "Dance together",
};
const solo: Partial<Record<Use, string>> = {
  shower: "Taking a shower",
  wash: "Washing up",
  soak: "Taking a bath",
  play: "Playing guitar",
  keys: "Playing piano",
  read: "Reading",
  water: "Watering the plants",
  game: "At the arcade",
  punch: "At the bag",
  sleep: "Turning in",
};
export const enjoys: Record<Shared, Use> = {
  coffee: "drink",
  dinner: "cook",
  sit: "sit",
  talk: "talk",
  watch: "watch",
  dance: "dance",
};
const standing = (d: Doing | { reason: string }) => ("reason" in d ? undefined : d);
const act = (d: Doing, part: Part = { role: "act" }): Motion => ({ ...d, part });
/** Return no steps if an action would have to invent a missing screen,
 * companion, or way through a wall. An unheated meal needs no cooker. */
export function planAtHome(
  home: HomeRoom,
  action: HomeAction,
  start: Spot,
  guest: Spot | undefined,
  taken: readonly Spot[],
  favourite: number | undefined,
  separation: (a: Spot, b: Spot) => number,
): Step[] {
  const { activity, with: key } = action;
  if (!!key !== !!guest) return [];
  const meal = activity === "coffee" || activity === "dinner" ? activity : undefined;
  const first = (use: Use, goods?: readonly string[]) => {
    const items = home.items.filter(
      (it) => goodOf(it.good)?.uses?.includes(use) && (!goods || goods.includes(it.good)),
    );
    if (goods) items.sort((a, b) => goods.indexOf(a.good) - goods.indexOf(b.good));
    for (const it of items) {
      // The coffee maker can be anywhere on a table. Keep the pour
      // visible from this camera without reaching across the tabletop.
      const cost = meal
        ? (p: Spot) =>
            2 * separation(p, it) + 8 * Math.max(0, Math.hypot(p.x - it.x, p.y - it.y) - 0.75)
        : undefined;
      const d = standing(
        doingOf(home, start, it.id, use, meal && guest ? [...taken, guest] : taken, cost),
      );
      if (d) return d;
    }
    return undefined;
  };
  const together = !!guest;
  const mug = key ? mugOf(key) : 0;
  const steps: Step[] = [];
  let from = start;
  if (meal) {
    const coffee = meal === "coffee";
    const prep = coffee
      ? (first("drink", ["coffee_maker"]) ??
        first("wash", ["sink"]) ??
        first("drink", ["bar", "fridge"]))
      : first("cook");
    if (prep) {
      const instant =
        coffee && home.items.find((it) => it.id === prep.item)?.good !== "coffee_maker";
      steps.push({
        you: act(
          prep,
          coffee ? { role: "brew", meal, mug, ...(guest && { towards: guest }) } : { role: "act" },
        ),
        ...(guest && { guest: act(facing(guest, prep.at), { role: "wait" }) }),
        seconds: coffee ? 2.35 : 3.65,
        title: coffee ? (instant ? "Making instant coffee" : "Brewing coffee") : "Cooking dinner",
        ...(!coffee && { power: prep.item }),
      });
      from = prep.stand;
    } else if (coffee) return [];
    if (guest) {
      const meet = meetAtHome(home, from, guest, taken, (p) => separation(p, guest));
      if (!meet) return [];
      steps.push({
        you: act(meet.you, { role: "pass", meal, mug, elapsed: 0 }),
        guest: act(meet.guest, { role: "take", meal, mug, guest: true, elapsed: 0 }),
        title: coffee ? "Passing a mug" : "Serving dinner",
        seconds: 1.65,
      });
      from = meet.you.stand;
    }
  }
  if (activity === "coffee" || activity === "dinner" || activity === "sit" || activity === "talk") {
    const seats = sitTogether(home, from, guest, taken, {
      ...(favourite !== undefined && { favourite }),
      ...(action.seat && { seat: action.seat }),
      standOut: separation,
    });
    if (!seats) return [];
    const { you, guest: other } = seats;
    const sharing: Part = { role: "share", ...(meal && { meal, mug }) };
    steps.push({
      you: act(you, { ...sharing, ...(other && { towards: other.at }) }),
      ...(other && { guest: act(other, { ...sharing, guest: true, towards: you.at }) }),
      seconds: 12,
      title:
        (meal === "coffee"
          ? "Coffee"
          : meal
            ? "Dinner"
            : activity === "talk"
              ? "Talking"
              : "Sitting") + (you.item < 0 ? " on the floor" : together ? " together" : ""),
    });
    return steps;
  }
  const you = first(activity);
  if (!you) return [];
  const power = activity === "watch" || activity === "dance" ? (you.screen ?? you.item) : undefined;
  const other =
    guest && power !== undefined
      ? standing(doingOf(home, guest, power, activity, [...taken, you.at]))
      : undefined;
  if (guest && !other) return [];
  return [
    {
      you: act(you),
      ...(other && { guest: act(other) }),
      ...(power !== undefined && { power }),
      seconds: activity === "sleep" ? 4.2 : 8.5,
      title:
        (activity === "watch"
          ? "Watching TV"
          : activity === "dance"
            ? "Dancing"
            : solo[activity]!) + (together ? " together" : ""),
    },
  ];
}
