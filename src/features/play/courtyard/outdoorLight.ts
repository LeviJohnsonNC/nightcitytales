/** The hour, the weather and the light the Game Master gave a spot outside, as numbers the
 * board already paints with. Nothing here changes what anybody can see or hit. */
import { rectInside, type Arena, type EnvironmentArt, type OutdoorLook } from "@/engine";
import type { GroundLight, NightLighting, Rgb } from "./nightLighting";

/** What the sky alone gives, by the lamps the place has: a lit street is never quite dark. */
const NIGHT: Record<OutdoorLook["light"], Rgb> = {
  lamps: [0.47, 0.53, 0.64],
  neon: [0.44, 0.44, 0.62],
  flood: [0.44, 0.51, 0.62],
  dark: [0.36, 0.43, 0.57],
};
const DAY: Record<OutdoorLook["weather"], Rgb> = {
  dry: [0.98, 0.96, 0.91],
  wet: [0.86, 0.89, 0.93],
  rain: [0.76, 0.81, 0.87],
};
/** How much of a lamp is left in daylight. */
const BY_DAY = 0.2;

export function outdoorNight(base: NightLighting, look: OutdoorLook): NightLighting {
  const day = look.hour === "day";
  return {
    ...base,
    ambient: day ? DAY[look.weather] : NIGHT[look.light],
    // Somebody's windows may still be lit: it is the street's own lamps that are out.
    ...(look.light === "dark" && {
      lamp: { ...base.lamp, intensity: 0 },
      streetLamp: { ...base.streetLamp, intensity: 0 },
    }),
    ...(day && { strength: BY_DAY, grade: { asphalt: [1, 1, 1], paving: [1, 1, 1] } }),
  };
}

const FIRE: Rgb = [1, 0.52, 0.18];
/** The same for a room: what is lit in it, how far in front of itself, how wide and how
 * strongly it lights the floor. */
const ROOM_THINGS: Partial<
  Record<EnvironmentArt, { out: number; radius: number; color: Rgb; intensity: number; z: number }>
> = {
  furnace: { out: 1.5, radius: 4.6, color: FIRE, intensity: 0.85, z: 0.8 },
  altar: { out: 0.7, radius: 4.2, color: [1, 0.72, 0.38], intensity: 0.6, z: 1.3 },
  tub: { out: 0, radius: 2.8, color: [0.42, 0.92, 0.96], intensity: 0.34, z: 0.6 },
  cooler: { out: 1.2, radius: 2.8, color: [0.74, 0.92, 1], intensity: 0.42, z: 1.1 },
  tv: { out: 1.2, radius: 2.6, color: [0.56, 0.74, 1], intensity: 0.32, z: 1.1 },
  console: { out: 0.9, radius: 2.4, color: [0.5, 0.86, 0.9], intensity: 0.26, z: 1.3 },
  arcade: { out: 1.2, radius: 2.4, color: [0.9, 0.6, 1], intensity: 0.34, z: 1.3 },
  capsule: { out: 1.3, radius: 2.5, color: [1, 0.86, 0.62], intensity: 0.24, z: 1 },
};
function roomThingLights(arena: Arena): GroundLight[] {
  const env = arena.environment!;
  const rooms = env.zones.filter((z) => !z.floorUse && z.kind !== "doorway");
  return env.props.flatMap((prop): GroundLight[] => {
    const light = ROOM_THINGS[prop.art];
    const r = light && arena.cover?.find((c) => c.id === prop.coverId)?.rect;
    if (!light || !r) return [];
    const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    const room = rooms.find(({ rect: z }) => rectInside(r, z));
    return [
      {
        kind: "pool",
        centre:
          prop.rotation === 90 ? { x: c.x + light.out, y: c.y } : { x: c.x, y: c.y - light.out },
        radius: light.radius,
        color: light.color,
        intensity: light.intensity,
        sourceZ: light.z,
        ...(room && { bounds: room.rect }),
      },
    ];
  });
}
/** What the things standing about give off: a fire, a machine's front, somebody's lantern. */
export function thingLights(arena: Arena): GroundLight[] {
  const env = arena.environment!;
  if (env.interior) return roomThingLights(arena);
  if (!env.outdoors) return [];
  const wet = env.outdoors.weather !== "dry";
  return env.props.flatMap((prop): GroundLight[] => {
    const r = arena.cover?.find((c) => c.id === prop.coverId)?.rect;
    if (!r) return [];
    // How far in front of it the light lands.
    const front = (out: number) => {
      const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      return prop.rotation === 90 ? { x: c.x + out, y: c.y } : { x: c.x, y: c.y - out };
    };
    const shine = wet && ({ finish: "wet" } as const);
    if (prop.art === "fire-drum")
      return [
        {
          kind: "pool",
          centre: front(0),
          radius: 6.2,
          color: FIRE,
          intensity: 1.15,
          sourceZ: 1.3,
          ...shine,
        },
      ];
    if (prop.art === "vending")
      return [
        {
          kind: "pool",
          centre: front(1.1),
          radius: 2.7,
          color: [0.72, 0.84, 1],
          intensity: 0.5,
          sourceZ: 1.2,
        },
      ];
    if (prop.art === "junction-box")
      return [
        {
          kind: "pool",
          centre: front(0.8),
          radius: 2.9,
          color: [1, 0.8, 0.5],
          intensity: 0.6,
          sourceZ: 1.35,
        },
      ];
    if (prop.art === "shelter")
      return [
        {
          kind: "pool",
          centre: front(0.6),
          radius: 2.1,
          color: [1, 0.68, 0.36],
          intensity: 0.4,
          sourceZ: 0.6,
        },
      ];
    return [];
  });
}
/** A fire is bright enough to light the walls it stands against. */
export const fires = (lights: readonly GroundLight[]) =>
  lights.flatMap((l) =>
    l.kind === "pool" && l.color === FIRE
      ? [
          {
            at: l.centre,
            z: l.sourceZ!,
            radius: l.radius * 0.95,
            color: l.color,
            intensity: l.intensity * 0.8,
          },
        ]
      : [],
  );

/** The lamps along a street are out. */
export const unlit = (look: OutdoorLook | undefined) => look?.light === "dark";
/** Anything the ground is wet for: not when the Game Master said it was dry. */
export const isWet = (look: OutdoorLook | undefined) => look?.weather !== "dry";
