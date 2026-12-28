import { outfit, TOPPED, headOf, type HeadName } from "@/features/play/people/costumes";
import { accessories } from "./accessories";
import { protection } from "./protection";
import { role } from "./casting";
import { headwear } from "./headwear";
import { garment } from "./wardrobe";
import { BASE_FACE, type Likeness } from "@/engine/likeness";
import { hex, PLAIN } from "@/features/play/people/peoplePaint";
import { BUILT, type FigurePart } from "@/features/play/people/figureParts";
import type { Look } from "@/features/skirmish/skirmishCast";

/** Plate registration in 1774 x 887 source pixels. Per shot: eye line and
 * spacing, nose, mouth, chin, then the profile's nose and ear. Skin is a
 * cheek sample used for white balance, never a restriction on the palette. */
export const PLATES = {
  park: [433, 357, 103, 503, 605, 748, 998, 1484, 425, "#b57957"],
  ari: [429, 369, 104, 510, 606, 755, 972, 1467, 424, "#bd856c"],
  koa: [431, 373, 112, 501, 611, 795, 962, 1469, 436, "#91583e"],
  raya: [430, 377, 115, 500, 617, 784, 982, 1460, 437, "#985c43"],
  nia: [432, 393, 108, 517, 625, 753, 996, 1468, 432, "#b07557"],
  dane: [424, 375, 108, 512, 621, 751, 992, 1463, 428, "#c7907b"],
  vex: [447.5, 402, 97.5, 515, 612, 767, 980, 1447, 443, "#97624c"],
  sol: [423, 369, 105, 510, 610, 780, 959, 1464, 424, "#a3694c"],
  jax: [439, 358, 107, 494, 600, 767, 982, 1483, 414, "#7b513e"],
  kai: [430, 373, 102, 509, 609, 758, 991, 1445, 414, "#b27d64"],
  oscar: [436, 364, 109, 512, 612, 780, 967, 1460, 427, "#b07c6a"],
  kaia: [421, 376, 112, 523, 616, 756, 990, 1467, 419, "#925e49"],
  ren: [429, 378, 103, 531, 617, 750, 993, 1443, 422, "#be9075"],
  vera: [433, 382, 106, 516, 615, 760, 981, 1475, 430, "#bb836c"],
  ada: [430, 394, 108, 527, 623, 768, 972, 1455, 431, "#c38f7c"],
} as const;
export type Plate = keyof typeof PLATES;

function plateFor(f: Likeness, woman: boolean): Plate {
  // The facial structure picks the reference, independent of haircut,
  // pigment, implants, ink or the current change of clothes.
  const older = f.age !== "smooth";
  const hooded = f.eyes === "hooded" || f.eyes === "narrow";
  if (f.age === "weathered") {
    if (f.face === "round" || f.nose === "wide") return woman ? "raya" : "koa";
    if (hooded && !woman) return "park";
    return woman ? "vera" : "oscar";
  }
  if (f.nose === "wide") {
    if (f.face === "round" || f.brow === "heavy" || older) return woman ? "raya" : "koa";
    return woman ? "kaia" : "jax";
  }
  if (hooded) return woman ? (older ? "dane" : "ren") : older ? "park" : "kai";
  if (woman) {
    if (f.face === "round") return older ? "raya" : "ada";
    if (f.face === "long" || f.nose === "narrow") return "dane";
    if (older || f.face === "square") return "vera";
    if (f.face === "heart") return f.brow === "arched" ? "nia" : "ada";
    return f.face === "angular" ? "kaia" : "nia";
  }
  if (f.face === "round" || (f.face === "square" && f.build === "broad")) return "koa";
  if (f.face === "heart" || f.nose === "narrow" || f.brow === "fine") return "ari";
  if (older && f.face === "long") return "oscar";
  if (f.face === "oval" && f.eyes === "wide") return "jax";
  return older ? "park" : "sol";
}

/** Stock looks carry a head and a palette. The same head is available to
 * a player as independent choices, including optics and facial hair. */
function fromHead(look: Look): Likeness {
  const { head, colors } = look;
  const color = colors.hair ?? PLAIN.hair;
  const woman = look.build === "w";
  const pattern = headOf(Object.hasOwn(TOPPED, head) ? (head as HeadName) : "short", woman);
  const eyes = ["optics", "visor", "jaw", "riot"].includes(head);
  const age = ["thinning", "baldbeard"].includes(head) ? "weathered" : "smooth";
  const styles = {
    buzz: "buzz",
    fade: "fade",
    mohawk: "mohawk",
    locs: "braids",
    braid: "braids",
    long: "long",
    undercut: "undercut",
    bun: "bun",
    ponytail: "ponytail",
    bob: "bob",
    afro: "afro",
    messy: "spikes",
    bald: "bald",
    thinning: "buzz",
    swept: "undercut",
    short: "crop",
  } as const;
  const variant =
    [...hex(color), ...hex(colors.skin ?? PLAIN.skin)].reduce((a, b) => (a * 31 + b) >>> 0, 0) % 6;
  const face = (["angular", "square", "heart", "round", "long", "oval"] as const)[variant]!;
  return {
    ...BASE_FACE,
    frame: look.build === "w" ? "curved" : "straight",
    skin: colors.skin ?? PLAIN.skin,
    color,
    hair: styles[pattern.hair],
    face,
    beard: pattern.beard === "moustache" ? "mustache" : (pattern.beard ?? "none"),
    age,
    eyes: variant === 5 ? "hooded" : "almond",
    optics: pattern.face === "shades" ? "mirrorshades" : eyes ? "cybernetic" : "natural",
    iris: eyes ? (colors.glow ?? PLAIN.glow) : variant === 3 ? "#658980" : "#8c5635",
  };
}
const rgb = (c: string) => hex(c).map((n) => n / 255);
const cache = new WeakMap<Look, Design>();
export type Design = ReturnType<typeof cut>;
export function design(look: Look) {
  let result = cache.get(look);
  if (!result) cache.set(look, (result = cut(look)));
  return result;
}
function cut(look: Look) {
  const { chrome, kit, likeness } = look;
  const actor = likeness ? undefined : role(look);
  const f =
    likeness ?? (actor ? { ...fromHead(look), face: actor[1], ...actor[2] } : fromHead(look));
  const woman = look.build === "w";
  const vex = actor?.[0] === "vex";
  const plate = vex ? "vex" : (actor?.[0] ?? plateFor(f, woman));
  const [x, y, half, nose, mouth, chin, profile, ear, row, sample] = PLATES[plate];
  const wear = kit?.layer ?? look.wear;
  const line = BUILT[("body-" + wear + "-" + look.build) as FigurePart];
  const clothes = { ...PLAIN, ...look.colors };
  const shape = (
    {
      oval: [-0.014, 0, 0, 0],
      angular: [-0.033, 0.054, -0.077, 0],
      square: [0.128, 0.012, 0.027, -0.023],
      round: [0.103, 0.096, 0.138, -0.117],
      heart: [-0.102, 0.063, -0.005, -0.064],
      long: [-0.065, -0.052, -0.029, 0.079],
    } as const
  )[f.face];
  const bulk = likeness
    ? { lean: -0.12, regular: 0, athletic: 0.12, broad: 0.19 }[f.build]
    : (line?.build ?? 1) - 1;
  // A costume can specify artificial limbs on the authored cast. The
  // player's installed hardware, including an empty loadout, always wins.
  const costume =
    !look.style && !likeness && !kit && !chrome && !vex ? outfit(look.wear, woman) : undefined;
  const extras = new Set(costume?.extras);
  const hand = (side: "left" | "right") =>
    chrome?.sites.find((l) => l.side === side && l.site === "arm")?.finish;
  const metal = (side: "left" | "right") =>
    extras.has("chromeArms") ||
    (extras.has("chromeArm") && side === "right") ||
    (vex && side === "left") ||
    (!!hand(side) && hand(side) !== "realskinn_covering");
  const eye = (side: string) => chrome?.sites.find((l) => l.site === "eye" && l.side === side);
  const parts = new Set(["head", vex ? "solo" : "base"]);
  for (const side of ["right", "left"] as const) {
    const id = side === "right" ? "R" : "L";
    const fingers = metal(side) || (id === "L" && extras.has("chromeHand"));
    if (metal(side)) parts.add("metal" + id);
    parts.add((fingers ? "alloyHand" : extras.has("gloves") ? "glove" : "hand") + id);
  }
  const clothesCut = garment(
    wear,
    actor ? look.signature : undefined,
    parts,
    metal("left"),
    metal("right"),
    costume,
  );
  const armor = protection(look, parts, !!costume, extras.has("kneepads"));
  const utility = accessories(
    costume,
    parts,
    armor && !parts.has("coat-field") && costume?.top === "plate" ? armor.sheet : clothesCut.cloth,
  );
  if (kit?.bag || kit?.weapons.some((w) => w.mount === "sling")) {
    const panel = kit.body?.id === "kevlar" ? "kevlar" : (armor?.sheet ?? clothesCut.cloth);
    parts.add("sling-" + panel);
  }
  const cover = headwear(look, f, parts);
  if (vex || f.metal === "earrings" || f.metal === "both") parts.add("earrings");
  if (!vex && !cover.covered && f.hair !== "bald") parts.add("hair-" + f.hair);
  if (!vex && (f.metal === "septum" || f.metal === "both")) parts.add("septum");
  if (!vex && !cover.headFit[2] && f.beard !== "none") {
    parts.add("beard-" + f.beard);
    if (["goatee", "full"].includes(f.beard)) parts.add("beard-mustache");
  }
  if (vex) {
    parts.add("vex");
    parts.add("bridge");
  }
  if (!eye("left") && !eye("right") && f.optics === "cybernetic") {
    parts.add("opticR");
    parts.add("opticL");
  }
  const limbs = new Float32Array(4);
  function replaceLeg(id: string) {
    parts.delete("shoes" + id);
    parts.delete("boots" + id);
    parts.delete("calf-" + clothesCut.trousers + id);
    parts.add("leg" + id);
  }
  if (metal("left") || extras.has("chromeHand")) limbs[1] = 1;
  if (metal("right")) limbs[0] = 1;
  if (extras.has("chromeLeg")) {
    limbs[3] = 1;
    replaceLeg("L");
  }
  if (chrome?.threading) parts.add("seams");
  if (chrome?.tattoo) parts.add("tattoo");
  for (const limb of chrome?.sites ?? []) {
    const id = limb.side === "right" ? "R" : "L";
    if ((limb.site === "arm" || limb.site === "leg") && limb.finish !== "realskinn_covering") {
      const leg = limb.site === "leg";
      limbs[(leg ? 2 : 0) + (id === "L" ? 1 : 0)] = {
        alloy: 1,
        plastic_covering: 2,
        superchrome_covering: 3,
      }[limb.finish];
      if (leg) {
        replaceLeg(id);
        if (limb.options.includes("skate_foot")) parts.add("skate" + id);
        if (limb.options.includes("jump_booster")) parts.add("thruster" + id);
      } else if (!chrome?.metalgear) {
        parts.add("seal" + id);
        if (
          limb.options.some(
            (option) => option.includes("scanner") || option === "cyberarm_cyberdeck",
          )
        )
          parts.add("reader" + id);
      }
    }
    if (limb.site === "eye") {
      parts.add("optic" + id);
      parts.add("eye" + id);
      if (limb.options.includes("targeting_scope") || limb.options.includes("cybereye_dartgun"))
        parts.add("scope" + id);
    }
    if (limb.site === "ear" && !kit?.head) {
      parts.add("ear" + id);
      if (limb.options.includes("sensor_array")) parts.add("array" + id);
    }
  }
  const skin = rgb(f.skin),
    base = rgb(sample);
  const multi = skin.map((s, i) => (s * 0.78 + base[i]! * 0.22) / Math.max(base[i]!, 0.06));
  return {
    f,
    plate,
    limbs,
    ...clothesCut,
    armor,
    utility,
    ...cover,
    marks: new Float32Array([
      cover.covered || f.hair === "bald"
        ? 0
        : f.hair === "buzz"
          ? 2
          : ["fade", "mohawk", "undercut"].includes(f.hair)
            ? 3
            : 1,
      { none: 0, stubble: 1, goatee: 2, mustache: 3, full: 4 }[f.beard],
      { natural: 0, luminous: 1, cybernetic: 2, mirrorshades: 0 }[f.optics],
      0,
      { none: 0, liner: 1, crimson: 2, plum: 3 }[f.makeup],
      { none: 0, brow: 1, cheek: 2 }[f.scar],
      { none: 0, teardrop: 1, circuit: 2, sleeves: 3 }[f.ink],
      0,
      Number(f.freckles),
      Number(!!chrome?.tattoo),
      { smooth: 0, mature: 1, weathered: 2 }[f.age],
      Number(!!chrome?.chemskin),
      Number(!!eye("right")),
      Number(!!eye("left")),
      0,
      0,
    ]),
    hair: new Float32Array([
      f.length === "shorter" ? -1 : f.length === "longer" ? 1 : 0,
      f.accent ? 1 : 0,
      chrome?.techhair ? 1 : 0,
      f.hair === "braids" ? 1 : 0,
    ]),
    parts,
    wear,
    look,
    registration: new Float32Array([
      x,
      y,
      half,
      nose,
      mouth,
      chin,
      profile,
      ear,
      row,
      vex ? 1 : 0,
      woman ? 1 : 0,
      bulk,
    ]),
    shape: new Float32Array(vex ? [0, 0, 0, 0] : shape),
    nose: new Float32Array([
      { straight: 0, wide: 0.18, narrow: -0.14, crooked: 0.03 }[f.nose],
      f.nose === "crooked" ? 1 : 0,
      { natural: 0, fine: -1, heavy: 1, arched: 0.55 }[f.brow],
      { almond: 0, narrow: -0.24, wide: 0.2, hooded: -0.11 }[f.eyes],
    ]),
    palette: new Float32Array([
      ...(vex ? [1, 1, 1] : multi),
      ...skin,
      ...rgb(f.iris),
      ...rgb(f.color),
      ...rgb(f.accent ?? f.color),
      ...rgb(clothes.top),
      ...rgb(clothes.inner),
      ...rgb(clothes.bottom),
      ...rgb(clothes.trim),
      ...rgb(chrome?.color ?? clothes.glow),
      ...rgb(clothes.metal),
      ...rgb(clothes.extra),
      ...rgb(clothes.shoes),
    ]),
  };
}
