/** The housemate uses a real fixture or an open seat. Like a reply from
 * Life, this never calls the player's preparation, sleep or power commands. */
import {
  doingOf,
  mugOf,
  sitTogether,
  type HomeRoom,
  type Item,
  type Routine,
  type Spot,
  type Use,
} from "@/engine/homeRoom";
import type { Motion, Part } from "./plan";

export type SoloRoutine = {
  moment: Routine;
  move: Motion;
  power?: number;
  fixtures: Item[];
  elapsed: number;
  offered: boolean;
};

export function onTheirOwn(
  moment: Routine,
  home: HomeRoom,
  from: Spot,
  player: Spot,
  taken: Spot[],
  favourite: number | undefined,
  finishing = false,
): SoloRoutine | undefined {
  const { kind, item, key } = moment;
  const mug = mugOf(key);
  const alone = { moment, elapsed: 0, offered: false };
  if (item !== undefined && !finishing) {
    const target = home.items.find((it) => it.id === item);
    if (!target) return;
    const use: Use =
      kind === "coffee"
        ? target.good === "sink"
          ? "wash"
          : "drink"
        : kind === "dinner"
          ? "cook"
          : kind === "doze"
            ? "sit"
            : kind;
    const d = doingOf(
      home,
      from,
      item,
      use,
      taken,
      kind === "watch" || kind === "dance"
        ? undefined
        : (p) => Math.hypot(p.x - target.x, p.y - target.y),
    );
    if ("reason" in d) return;
    const part: Part =
      kind === "coffee"
        ? { role: "brew", guest: true, meal: "coffee", mug, towards: player }
        : { role: "routine", guest: true };
    return {
      ...alone,
      fixtures: home.items.filter((it) => it.id === item || it.id === d.item),
      move: { ...d, part },
      ...((kind === "watch" || kind === "dance" || kind === "dinner") && { power: item }),
    };
  }
  const seat = sitTogether(home, from, undefined, taken, {
    ...(favourite !== undefined && { favourite }),
    standOut: () => 0,
  })?.you;
  if (!seat) return;
  const part: Part =
    kind === "doze" || kind === "read"
      ? { role: kind, guest: true }
      : {
          role: "share",
          guest: true,
          towards: player,
          ...((kind === "coffee" || kind === "dinner") && { meal: kind, mug }),
        };
  return {
    ...alone,
    fixtures: home.items.filter((it) => it.id === seat.item),
    move: { ...seat, part },
  };
}
