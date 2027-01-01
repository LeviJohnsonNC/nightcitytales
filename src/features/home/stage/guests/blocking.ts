/** Arrange one action at a time, on the room as it is when it starts.
 * The cast order is always the player followed by the named people. */
import {
  doingOf,
  facing,
  goodOf,
  isSeated,
  lookAt,
  meetAtHome,
  middleOf,
  mugOf,
  seatsFor,
  sideBySide,
  upTo,
  type Cue,
  type Doing,
  type HomeRoom,
  type Spot,
  type Use,
  type PetKind,
} from "@/engine/homeRoom";
import { activityName, occasionName } from "../../eveningChoices";
import type { Motion, Part } from "./plan";

export type Beat = { cue: Cue; prepare?: true; returning?: true };
export function beatsFor(steps: readonly Cue[]) {
  const beats: Beat[] = [];
  for (let i = 0; i < steps.length; i++) {
    const cue = steps[i]!;
    if (
      (cue.kind === "coffee" || cue.kind === "dinner") &&
      !(cue.kind === "dinner" && steps[i - 1]?.kind === "cook")
    ) {
      beats.push({ cue, prepare: true });
      // Give the person at the stove time to serve while the player
      // switches a lamp. Everybody sits down after that.
      if (cue.host) while (steps[i + 1]?.kind === "light") beats.push({ cue: steps[++i]! });
    }
    beats.push({ cue });
  }
  return beats;
}

export type Blocking = {
  title: string;
  moves: (Motion | undefined)[];
  seconds: number;
  power?: number;
  stay?: true;
};

export type Floor = {
  home: HomeRoom;
  starts: Spot[];
  taken: Spot[];
  apart: (a: Spot, b: Spot) => number;
  favourite?: number | undefined;
  screen?: number | undefined;
  pet?: (from: Spot, kind: PetKind) => Doing | undefined;
};
const acting = (d: Doing, part: Part = { role: "routine" }): Motion => ({ ...d, part });
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const helper = (base: Doing, work: Part["work"]) =>
  acting(base, { role: "help", ...(work && { work }) });
const number = ["", "one", "two", "three", "four"];

export function blocking({ cue, prepare }: Beat, floor: Floor): Blocking | undefined {
  const { kind, keys, seat, occasion } = cue;
  const { home, starts, taken, apart, favourite } = floor;
  const you = starts[0]!;
  const friend = starts[1];
  const n = starts.length;
  const title = activityName[kind];
  const first = (use: Use, who = 0, goods?: string[]) => {
    const items = home.items.filter(
      (it) => goodOf(it.good)?.uses?.includes(use) && (!goods || goods.includes(it.good)),
    );
    if (goods) items.sort((a, b) => goods.indexOf(a.good) - goods.indexOf(b.good));
    for (const it of items) {
      const d = doingOf(
        home,
        starts[who]!,
        it.id,
        use,
        [...taken, ...starts.filter((_, i) => i !== who)],
        (p) => gap(p, it),
      );
      if (!("reason" in d)) return d;
    }
    return;
  };
  if (prepare) {
    const who = cue.host ? 1 : 0;
    const coffee = kind === "coffee";
    const d = coffee
      ? (first("drink", who, ["coffee_maker"]) ??
        first("wash", who, ["sink"]) ??
        first("drink", who, ["bar", "fridge"]))
      : first("cook", who);
    if (!d) return;
    const part: Part = coffee
      ? {
          role: "brew",
          meal: "coffee",
          ...(friend && { towards: cue.host ? you : friend, mug: mugOf(keys[0]!) }),
        }
      : { role: "routine" };
    if (cue.host) part.guest = true;
    return {
      title: coffee ? "Putting the coffee on" : "At the stove",
      seconds: coffee ? 2.3 : 3.3,
      moves: starts.map((_, i) => (i === who ? acting(d, part) : undefined)),
      ...(!coffee && { power: d.item }),
    };
  }
  if (kind === "light" && cue.lamp) {
    const item = home.items.find((x) => x.id === cue.lamp?.id);
    if (!item) return;
    const d = lookAt(home, you, item.id, taken);
    if (!d) return;
    return {
      title: cue.lamp.on ? "Lights on" : "Lights off",
      moves: [acting(d, { role: "reach" })],
      seconds: 1.02,
    };
  }
  if (kind === "stand" || kind === "pause" || kind === "resume" || kind === "photo")
    return { title, moves: [], seconds: kind === "photo" ? 1.8 : 1.1 };
  if ((kind === "hug" || kind === "bump" || kind === "handshake") && friend) {
    const pair = meetAtHome(home, you, friend, taken, (p) => apart(p, friend));
    if (!pair?.guest) return;
    const distance = gap(pair.you.at, pair.guest.at);
    if (distance > 1.1) return;
    return {
      title,
      seconds: kind === "hug" ? 3.4 : 2.14,
      moves: [pair.you, pair.guest].map((d, i) => {
        // Step off the walking grid onto the last half step together.
        const amount = (distance - (kind === "hug" ? 0.39 : kind === "bump" ? 0.88 : 0.79)) / 2;
        const at = { x: d.at.x + d.face.x * amount, y: d.at.y + d.face.y * amount, z: 0 };
        return acting(
          { ...d, at },
          {
            role: "greet",
            touch: kind,
            distance: distance - amount * 2,
            ...(i && { guest: true }),
          },
        );
      }),
    };
  }
  if (kind === "welcome" || kind === "dance") {
    const stereo = kind === "dance" ? first("dance") : undefined;
    if (kind === "dance" && !stereo) return;
    const places: Doing[] = [stereo ?? facing(you, friend ?? you)];
    for (const from of starts.slice(1)) {
      const near = upTo(home, from, places[0]!.at, [...taken, ...places.map((d) => d.at)], (p) =>
        places.reduce((t, d) => t + apart(p, d.at), 0),
      );
      if (!near) return;
      places.push(facing(near.stand, places[0]!.at, near.way));
    }
    const center = middleOf(places.map((d) => d.at));
    return {
      title,
      seconds: stereo ? 13 : 1.35,
      ...(stereo && { power: stereo.item }),
      moves: places.map((d) =>
        acting(
          { ...facing(d.stand, center, d.way), use: stereo ? "dance" : "listen" },
          stereo ? { role: "routine" } : { role: "wait" },
        ),
      ),
    };
  }
  if (isSeated(kind) || kind === "comfort" || kind === "close" || kind === "introduce") {
    const together = kind === "comfort" || kind === "close";
    const tv =
      kind === "watch"
        ? home.items.find((it) => goodOf(it.good)?.uses?.includes("watch"))?.id
        : together
          ? floor.screen
          : undefined;
    if (kind === "watch" && tv === undefined) return;
    const places =
      together && friend
        ? sideBySide(home, you, friend, taken, apart, tv)
        : seatsFor(home, starts, taken, {
            standOut: apart,
            ...(tv !== undefined && { screen: tv }),
            ...(seat && { seat }),
            ...(favourite !== undefined && { favourite }),
          });
    if (!places || places.length !== n) return;
    const group = middleOf(places.map((d) => d.at));
    const meal =
      kind === "toast" ? "coffee" : kind === "coffee" || kind === "dinner" ? kind : undefined;
    const moves = places.map((d, i) => {
      const next = places[(i + 1) % n]!;
      const towards = places.length === 2 ? next.at : group;
      return acting(d, {
        role: "share",
        towards,
        ...(i > 0 && { guest: true, mug: mugOf(keys[i - 1]!) }),
        ...(together && { touch: kind, distance: gap(d.at, next.at) }),
        ...(tv !== undefined && { watching: true }),
        ...(kind === "cards" && { cards: i }),
        ...(kind === "toast" && { raise: true }),
        ...(meal && { meal }),
      });
    });
    return {
      title: occasion
        ? "To " + occasionName[occasion].toLowerCase()
        : n > 1 && (meal || kind === "cards")
          ? title + " for " + number[n]
          : title,
      seconds: kind === "introduce" ? 6 : kind === "toast" ? 5.8 : together ? 5 : 7.2,
      moves,
      ...(tv !== undefined && { power: tv }),
      stay: true,
    };
  }
  const pet = kind === "pet" && cue.pet && floor.pet?.(you, cue.pet);
  const counter =
    kind === "tidy"
      ? home.items.find((it) =>
          ["coffee", "table", "counter", "desk", "sideboard"].includes(it.good),
        )
      : undefined;
  const d =
    kind === "cook"
      ? first("cook")
      : kind === "wash"
        ? first("wash", 0, ["sink"])
        : kind === "water"
          ? first("water")
          : kind === "tidy"
            ? (counter && lookAt(home, you, counter.id, taken)) ||
              facing(you, friend ?? { x: you.x, y: you.y - 1 })
            : pet;
  if (!d) return;
  const moves: Motion[] = [
    kind === "tidy"
      ? helper(d, "wipe")
      : kind === "wash"
        ? acting(d, { role: "routine", work: "scrub" })
        : acting(d),
  ];
  const target = home.items.find((it) => it.id === d.item) ?? {
    x: d.at.x + 0.57 * d.face.x,
    y: d.at.y + 0.57 * d.face.y,
  };
  for (const from of starts.slice(1)) {
    const reserved = [...taken, ...moves.map((m) => m.at)];
    const near = upTo(home, from, d.at, reserved, (p) => apart(p, d.at) + 2 * gap(p, target));
    if (!near) return;
    const by = facing(near.stand, target, near.way);
    const work =
      kind === "cook"
        ? "stir"
        : kind === "water"
          ? "care"
          : kind === "wash"
            ? "dry"
            : kind === "pet"
              ? "play"
              : "wipe";
    moves.push(helper(by, work));
  }
  return {
    title,
    seconds: kind === "tidy" ? 4.5 : 6.2,
    moves,
    ...(kind === "cook" && { power: d.item }),
  };
}
