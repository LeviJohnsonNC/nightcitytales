/** A room in words, for a Game Master who cannot see it. Names only, and what is worth a remark
 * first: they are told what is there, and it is all that is there. */
import { FLOOR_SURFACES, goodOf, planOf, readFinish, WALL_SURFACES } from "./goods";
import type { HomeRoom } from "./room";
import { standingOf } from "./worth";

/** What most of it is. */
function most(list: readonly string[]) {
  const count = new Map<string, number>();
  for (const f of list) count.set(f, (count.get(f) ?? 0) + 1);
  const [top] = [...count].sort((a, b) => b[1] - a[1]);
  return readFinish(top![0]).finish;
}
/** Each thing once, dearest first: "2 floor lamps" is one. */
export function thingsIn(home: {
  items: readonly { good: string }[];
}): { name: string; many: number }[] {
  const many = new Map<string, number>();
  for (const it of home.items) many.set(it.good, (many.get(it.good) ?? 0) + 1);
  return [...many]
    .map(([id, n]) => ({ good: goodOf(id)!, many: n }))
    .sort((a, b) => b.good.price - a.good.price || a.good.name.localeCompare(b.good.name))
    .map(({ good, many }) => ({ name: good.name.toLowerCase(), many }));
}
const counted = ({ name, many }: { name: string; many: number }) =>
  many > 1 ? `${name} x${many}` : name;

/** Keep the same priorities even when a full house leaves less room
 * to say what it looks like. Never cut a piece of furniture in half. */
export function furnishings(home: HomeRoom, upTo: number) {
  // What they earned is said first, and is never more than half of what is said.
  const given = (it: { good: string }) => !!goodOf(it.good)!.given;
  const earned = thingsIn({ items: home.items.filter(given) });
  const half = Math.floor(upTo / 2);
  const things = [
    ...earned.slice(0, half),
    ...thingsIn({ items: home.items.filter((it) => !given(it)) }),
    ...earned.slice(half),
  ];
  return things.map(counted);
}

export function roomInWords(home: HomeRoom, upTo: number): string {
  const plan = planOf(home.plan);
  const things = furnishings(home, upTo);
  const walls = WALL_SURFACES[most(home.walls.back.concat(home.walls.left))]!.name.toLowerCase();
  const floor = FLOOR_SURFACES[most(home.floors)]!.name.toLowerCase();
  const more = things.length - upTo;
  return [
    `${plan.rooms}, about ${plan.width} by ${plan.depth} metres in all`,
    `walls ${walls}, floor ${floor}`,
    things.length
      ? things.slice(0, upTo).join(", ") + (more > 0 ? ", and small things" : "")
      : "nothing in it",
    ...(home.boxes.length ? ["some of their things still in boxes"] : []),
    ...(home.mess.length ? ["somebody else's trash on the floor"] : []),
    `feels like: ${standingOf(home).name.toLowerCase()}`,
  ].join("; ");
}
/** What there is now that there was not, or was fewer of. */
export function newIn(
  was: Pick<HomeRoom, "items" | "boxes">,
  now: Pick<HomeRoom, "items" | "boxes">,
): string[] {
  // Unpacking is not buying.
  const all = (home: typeof was) => thingsIn({ items: [...home.items, ...home.boxes] });
  const before = new Map(all(was).map((t) => [t.name, t.many]));
  return all(now)
    .map((t) => ({ ...t, many: t.many - (before.get(t.name) ?? 0) }))
    .filter((t) => t.many > 0)
    .map(counted);
}
