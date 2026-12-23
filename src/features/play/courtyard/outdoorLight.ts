/** The hour, the weather and the light the Game Master gave a spot outside, as numbers the
 * board already paints with. Nothing here changes what anybody can see or hit. */
import { rectInside, type Arena, type EnvironmentArt, type OutdoorLook } from "@/engine";
import type { GroundLight, NightLighting, Rgb } from "./nightLighting";
import { gleams, isDead, openAt } from "./openFloor";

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
  // More sky over open ground than there is between two walls.
  const more = openAt(look) ? 1.16 : 1;
  const [r, g, b] = NIGHT[look.light];
  const sky: Rgb = [r * more, g * more, b * more];
  return {
    ...base,
    ambient: day ? DAY[look.weather] : sky,
    // Paving, planks and dirt are all paler than the road a street lamp was set for.
    ...(more > 1 && { streetLamp: { ...base.streetLamp, intensity: 0.56, radius: 6 } }),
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
const WARM: Rgb = [1, 0.76, 0.46];
/** The same out of doors. */
const OUTDOOR_THINGS: typeof ROOM_THINGS = {
  "fire-drum": { out: 0, radius: 6.2, color: FIRE, intensity: 1.15, z: 1.3 },
  campfire: { out: 0, radius: 7.4, color: FIRE, intensity: 1.2, z: 0.8 },
  vending: { out: 1.1, radius: 2.7, color: [0.72, 0.84, 1], intensity: 0.5, z: 1.2 },
  "junction-box": { out: 0.8, radius: 2.9, color: [1, 0.8, 0.5], intensity: 0.6, z: 1.35 },
  shelter: { out: 0.6, radius: 2.1, color: [1, 0.68, 0.36], intensity: 0.4, z: 0.6 },
  "stall-tech": { out: 1, radius: 3.2, color: [0.46, 0.86, 1], intensity: 0.5, z: 1.9 },
  "stall-greens": { out: 1, radius: 3.2, color: WARM, intensity: 0.6, z: 1.9 },
  "stall-cloth": { out: 1, radius: 3.2, color: [1, 0.56, 0.76], intensity: 0.5, z: 1.9 },
  tent: { out: 0.9, radius: 2.4, color: [1, 0.62, 0.32], intensity: 0.5, z: 0.7 },
  "camper-b": { out: 1.3, radius: 3, color: WARM, intensity: 0.6, z: 1.4 },
  fountain: { out: 0, radius: 3.8, color: [0.3, 0.82, 1], intensity: 0.5, z: 0.8 },
  "garden-bed": { out: 0.2, radius: 2.3, color: [1, 0.42, 0.86], intensity: 0.4, z: 1.3 },
  graves: { out: 0.3, radius: 1.7, color: FIRE, intensity: 0.3, z: 0.2 },
  "park-bench": { out: 0.3, radius: 1.5, color: [0.44, 0.88, 1], intensity: 0.3, z: 0.3 },
  "fuel-pump": { out: 1, radius: 3, color: [0.86, 0.9, 0.86], intensity: 0.5, z: 1.8 },
  skylight: { out: 0, radius: 2.9, color: WARM, intensity: 0.5, z: 0.6 },
  tree: { out: 0, radius: 3, color: WARM, intensity: 0.45, z: 0.4 },
};
/** A tree is lit from its foot where somebody looks after it, or sells something near it. */
function treeLight(look: OutdoorLook, seed: number): Rgb | undefined {
  if (look.light === "neon")
    return (
      [
        [1, 0.3, 0.6],
        [0.24, 0.86, 1],
        [0.74, 0.44, 1],
        [0.34, 1, 0.72],
      ] as const satisfies readonly Rgb[]
    )[seed % 4]!;
  return look.state === "kept" && look.light !== "dark" ? WARM : undefined;
}
/** What the things standing about give off: a fire, a machine's front, somebody's lantern. */
export function thingLights(arena: Arena): GroundLight[] {
  const env = arena.environment!;
  if (env.interior) return roomThingLights(arena);
  if (!env.outdoors) return [];
  const wet = gleams(env.outdoors);
  return env.props.flatMap((prop): GroundLight[] => {
    const r = arena.cover?.find((c) => c.id === prop.coverId)?.rect;
    if (!r) return [];
    // How far in front of it the light lands.
    const front = (out: number) => {
      const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      return prop.rotation === 90 ? { x: c.x + out, y: c.y } : { x: c.x, y: c.y - out };
    };
    const given = OUTDOOR_THINGS[prop.art];
    if (!given || isDead(env.outdoors, prop.art)) return [];
    const tint = prop.art === "tree" ? treeLight(env.outdoors!, env.seed % 9973) : given.color;
    if (!tint) return [];
    return [
      {
        kind: "pool",
        centre: front(given.out),
        radius: given.radius,
        color: tint,
        intensity: given.intensity,
        sourceZ: given.z,
        ...(wet && given.color === FIRE && { finish: "wet" as const }),
      },
    ];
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
