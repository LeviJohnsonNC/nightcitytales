import { outfit, TOPPED, headOf, type HeadName } from "@/features/play/people/costumes";
import profiles from "./profiles.json";
import { loadout } from "./loadout";
import { accessories } from "./accessories";
import { protection } from "./protection";
import { dressSitting, fittedPiece, sittingFor } from "./sittings";
import { role } from "./casting";
import { resident } from "./residents";
import { stranger } from "./stranger";
import { haircut } from "./styling";
import { headwear } from "./headwear";
import { garment } from "./wardrobe";
import { fittedCostume } from "./fittings";
import { BASE_FACE, type Likeness } from "@/engine/likeness";
import { hex, PLAIN } from "@/features/play/people/peoplePaint";
import { BUILT, type FigurePart } from "@/features/play/people/figureParts";
import type { Look } from "@/features/skirmish/skirmishCast";

import { PLATES, type Plate } from "./plates";
export { PLATES, type Plate } from "./plates";

// Additional projection in millimetres from the paired profile. Bridge,
// chin, lips and orbital spacing. Apply before skinning, including to the
// attachment points for eyewear, piercings and synthetic jaws.
const contours: Record<Plate, readonly [number, number, number, number]> = {
  aiko: [-3.2, -2.4, 0.2, 1.7],
  shen: [1.3, 1.5, -1.5, -1.1],
  alba: [2.7, 2, -0.9, 1],
  jules: [2.9, 0.5, -0.3, -0.6],
  alto: [7, 2.2, -1, -1.4],
  serge: [4.5, 6, -0.9, 2.6],
  pia: [-0.8, 1.4, 1.8, 0.7],
  elias: [3.6, 2, 1.3, 0.1],
  sita: [1, 0, 2.5, 1.9],
  onyx: [-4.6, 3.5, 2.7, 1.8],
  nuri: [-1.5, -0.4, 1, 0.4],
  lilac: [-1.5, -2, 1.4, 1.6],
  zuri: [-6, 1.5, 3.3, 1.7],
  rio: [-4, 2, 2, 1.1],
  neel: [2, -1, 1, -0.5],
  iris: [-4.2, -2, 2.7, 1.4],
  cross: [-0.5, -1, 1, -0.4],
  marc: [6.4, 1, -0.9, 0.3],
  sage: [-4.4, 0.6, 2.4, 2.4],
  snow: [-0.2, -1, 1, 0.4],
  sable: [5.5, 2.2, -1.5, 0.9],
  vex: [0, 0, 0, 0],
  park: [-3, 1, -1, 1],
  ari: [2, -2, 1, 0.3],
  koa: [-5, 1, 1.6, 2],
  raya: [-5, -1, 3, 2],
  nia: [-0.5, -2, 2, 1.4],
  dane: [2.6, -2.5, -0.8, 0.4],
  sol: [2, 1, 0, -0.4],
  jax: [-5, 2, 2.2, 1.9],
  kai: [-3, 0, 0.6, -1],
  oscar: [3.6, 2, -1.1, 1.4],
  kaia: [-5, 0, 2.5, 1.8],
  ren: [-2, -2, 1.5, 0.2],
  vera: [2.2, -1.2, 0, 1],
  ada: [-2.3, -1, 1.2, 1.3],
  rusk: [-7.8, 6.4, 1.4, 2.5],
  canyon: [-1, 1, 0, 0.6],
  morrow: [-6, 4.6, 0.5, 3.4],
  maya: [-4.1, -0.9, 2.4, 1.8],
  vann: [-5.1, 2, 1.2, 1.4],
  cy: [2, -0.8, -0.7, -0.6],
  mari: [-3, -2, 1.8, 1.8],
  indigo: [-1.5, -2.9, 2.7, 0.8],
};

// Select by bone structure and age. The rest of the player's choices,
// including build, pigment and all cosmetics, travel with that face.
export function plateFor(f: Likeness, woman: boolean): Plate {
  const { face, nose, eyes, brow, age } = f;
  const older = age === "mature";
  const hooded = eyes === "hooded" || eyes === "narrow";
  const broad = face === "round" || face === "square";
  if (woman) {
    if (age === "weathered") {
      if (face === "round") return hooded ? "aiko" : "pia";
      if (face === "square" || nose === "crooked") return "alba";
      if (nose === "wide" || brow === "heavy") return "sage";
      return hooded ? "nuri" : "jules";
    }
    if (older && eyes === "wide") return "sita";
    if (nose === "wide") {
      if (older) return hooded ? "raya" : "maya";
      if (broad || brow === "heavy") return "zuri";
      return eyes === "wide" || face === "heart" ? "iris" : "kaia";
    }
    if (face === "round") return older ? "raya" : "mari";
    if (hooded) return older ? "dane" : brow === "arched" ? "snow" : "ren";
    if (face === "long" || nose === "narrow") return older ? "vera" : "dane";
    if (face === "square") return older ? "maya" : "zuri";
    if (face === "heart") return eyes === "wide" ? "iris" : brow === "arched" ? "nia" : "lilac";
    if (brow === "arched" || older) return "indigo";
    if (face === "angular") return "kaia";
    return eyes === "wide" ? "nia" : "ada";
  }
  if (age === "weathered") {
    if (face === "round") return "serge";
    if (nose === "wide") return "rusk";
    if (eyes === "narrow" || face === "oval") return "shen";
    if (face === "long") return "alto";
    if (hooded || brow === "heavy") return "sable";
    return face === "square" ? "oscar" : "marc";
  }
  if (nose === "wide") {
    if (older && face === "round") return "onyx";
    if (broad || brow === "heavy") return older ? "morrow" : "koa";
    if (face === "angular" || eyes === "wide") return "jax";
    return older ? "canyon" : "rio";
  }
  if (older) {
    if (face === "heart" || eyes === "wide") return "elias";
    if (broad) return brow === "heavy" ? "morrow" : "vann";
    if (hooded) return "park";
    if (face === "long" || nose === "narrow") return "oscar";
    return nose === "crooked" ? "canyon" : "vann";
  }
  if (face === "long") return "cross";
  if (hooded) return nose === "narrow" ? "cy" : "kai";
  if (broad) return brow === "heavy" || face === "round" ? "koa" : "sol";
  if (face === "heart" || brow === "fine") return "neel";
  if (nose === "narrow" || brow === "arched") return "ari";
  if (eyes === "wide") return "jax";
  return face === "angular" ? "cy" : "sol";
}

/** Stock looks carry a head and a palette. The same head is available to
 * a player as independent choices, including optics and facial hair. */
function fromHead(look: Look, pattern: ReturnType<typeof headOf>, lit: boolean): Likeness {
  const { head, colors } = look;
  const color = colors.hair ?? PLAIN.hair;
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
  const person = look.signature || look.sitter?.portrait ? undefined : stranger(look.sitter, age);
  return {
    ...BASE_FACE,
    frame: look.build === "w" ? "curved" : "straight",
    skin: colors.skin ?? PLAIN.skin,
    color,
    hair: look.sitter?.curls && pattern.hair === "messy" ? "curls" : styles[pattern.hair],
    beard: pattern.beard === "moustache" ? "mustache" : (pattern.beard ?? "none"),
    age,
    ...person,
    optics:
      pattern.face === "shades"
        ? "mirrorshades"
        : eyes
          ? "cybernetic"
          : lit
            ? "luminous"
            : "natural",
    iris: eyes || lit ? (colors.glow ?? PLAIN.glow) : (person?.iris ?? "#8c5635"),
  };
}
const rgb = (c: string) => hex(c).map((n) => n / 255);
// Where this style leaves stubble on the shaved side, or casts a
// shadow on the forehead. The authored Solo carries his own hairline.
function hairline(style: string) {
  if (style === "fade" || style === "spikes") return 1;
  if (style === "mohawk") return 2;
  if (style === "fall") return 3;
  if (style === "undercut") return 4;
  if (style === "bob" || style === "long") return 5;
  if (style === "buzz") return 6;
  if (style === "braids" || style === "ponytail" || style === "bun") return 7;
  return 0;
}

const cache = new WeakMap<Look, Design>();
export type Design = ReturnType<typeof cut>;
export function design(look: Look) {
  let result = cache.get(look);
  if (!result) cache.set(look, (result = cut(look)));
  return result;
}
function cut(look: Look) {
  const { chrome, kit, likeness } = look;
  const actor = likeness ? undefined : (role(look) ?? resident(look));
  const woman = look.build === "w";
  const vex = actor?.[0] === "vex";
  const top = headOf(Object.hasOwn(TOPPED, look.head) ? (look.head as HeadName) : "short", woman);
  // A combatant's issued head drawing also specifies small implants.
  // Keep them off the illustrated residents and personal loadouts.
  const stock = !look.style && !likeness && !kit && !chrome && !vex;
  const fitting = stock && look.signature ? top.chrome : undefined;
  const baseFace = likeness ?? fromHead(look, top, fitting === "eyes");
  const f = actor ? { ...baseFace, face: actor[1], ...actor[2] } : baseFace;
  const plate = vex ? "vex" : (actor?.[0] ?? plateFor(f, woman));
  const sitting = sittingFor(look, plate);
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
  const bulk =
    likeness || actor?.[2]?.build
      ? { lean: -0.12, regular: 0, athletic: 0.12, broad: 0.19 }[f.build]
      : (line?.build ?? 1) - 1;
  // A costume can specify artificial limbs on the authored cast. The
  // player's installed hardware, including an empty loadout, always wins.
  const book = stock ? outfit(look.wear, woman) : undefined;
  const fitted =
    book && !look.signature && look.sitter?.portrait
      ? fittedCostume(book, look.sitter.portrait)
      : undefined;
  // The Exec's suit takes its matching pressed cloth. A saved
  // player's selected bottoms remain independent of this costume.
  const costume =
    sitting === "ren" && book && !kit
      ? { ...book, legs: "trousers" as const }
      : (fitted?.costume ?? book);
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
    { costume, special: fitted?.top, kit },
  );
  const armor = protection(look, parts, !!costume, extras.has("kneepads"));
  const utility = accessories(
    costume,
    parts,
    armor && !parts.has("coat-field") && costume?.top === "plate" ? armor.sheet : clothesCut.cloth,
  );
  if (kit?.bag || kit?.shield || kit?.weapons.some((w) => w.mount === "sling")) {
    const panel = kit.body?.id === "kevlar" ? "kevlar" : (armor?.sheet ?? clothesCut.cloth);
    parts.add("sling-" + panel);
  }
  if (kit?.jewellery && !kit.body) parts.add("chain");
  const cover = headwear(look, f, parts, fitted?.eyewear);
  if (fitting === "temple") parts.add("temples");
  if (fitting === "seams") parts.add("seams");
  if (fitting === "antenna") {
    parts.add("earR");
    parts.add("arrayR");
    if (look.signature === "boyd") parts.add("boom");
  }
  if (fitting === "jaw" && !parts.has("jaw") && !parts.has("mandible")) parts.add("jawBrace");
  if (fitting === "eyes" && look.signature === "deacon") {
    parts.add("opticR");
    parts.add("eyeR");
  }
  if (vex || f.metal === "earrings" || f.metal === "both") parts.add("earrings");
  const parting = haircut(look, f);
  const mirror = parting.endsWith("-reverse");
  const style = mirror ? parting.slice(0, -8) : parting;
  const sidepart = style === "sidecut" || style === "sidefall";
  if (!vex && !cover.covered && f.hair !== "bald") {
    if (style === "plait" || style === "knot") {
      parts.add("hair-pinned");
      parts.add(style);
    } else parts.add("hair-" + style);
  }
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
    parts.delete(clothesCut.shoes + id);
    parts.delete("light-" + clothesCut.shoes + id);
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
  // Let the socket replace the complete boot on its own side. The
  // other cuff and its buckles stay with the natural leg.
  for (const side of ["L", "R"]) {
    if (!parts.has("boots" + side)) continue;
    if (costume && extras.has("stripes") && clothesCut.trousers === "cargo")
      parts.add("reflector" + side);
    else if ((costume && wear === "nomad") || kit?.body?.id === "leathers" || kit?.ridingBoots)
      parts.add("riderBoot" + side);
  }
  const skin = rgb(f.skin),
    base = rgb(sample);
  const multi = skin.map((s, i) => (s * 0.78 + base[i]! * 0.22) / Math.max(base[i]!, 0.06));
  const rack = loadout(kit, parts, bulk);
  const surfaces = sitting
    ? new Set(Array.from(parts, (name) => fittedPiece(sitting, name) ?? name))
    : parts;
  if (sitting) dressSitting(surfaces, sitting, stock);
  return {
    f,
    plate,
    sitting,
    surfaces,
    limbs,
    ...clothesCut,
    trouserSheet: ({ cargo: null, pressed: "tailored", plain: "denim", slim: "carbon" } as const)[
      clothesCut.trousers
    ],
    footwear:
      (clothesCut.shoes === "trainers" || clothesCut.shoes === "shoes") &&
      (parts.has(clothesCut.shoes + "L") || parts.has(clothesCut.shoes + "R")),
    armor,
    utility: utility || !!(kit?.bag || kit?.tools || kit?.scanner),
    rack,
    ...cover,
    marks: new Float32Array([
      f.hair === "bald"
        ? 0
        : cover.covered || f.hair === "buzz"
          ? 2
          : sidepart ||
              ["fade", "mohawk", "undercut", "fall", "coils", "cascade", "spikes"].includes(style)
            ? 3
            : 1,
      { none: 0, stubble: 1, goatee: 2, mustache: 3, full: 4 }[f.beard],
      { natural: 0, luminous: 1, cybernetic: 2, mirrorshades: 0 }[f.optics],
      Number(sitting === "canyon" && f.beard === "goatee"),
      { none: 0, liner: 1, crimson: 2, plum: 3 }[f.makeup],
      { none: 0, brow: 1, cheek: 2 }[f.scar],
      { none: 0, teardrop: 1, circuit: 2, sleeves: 3 }[f.ink],
      actor?.[2]?.salt ?? 0,
      Number(f.freckles),
      Number(!!chrome?.tattoo),
      { smooth: 0, mature: 1, weathered: 2 }[f.age],
      Number(!!chrome?.chemskin),
      Number(parts.has("eyeR")),
      Number(parts.has("eyeL")),
      // A stable fraction from the actor’s registered eye line.
      ((Math.round(half * 7 + x + y * 3) + nose) % 37) / 37,
      cover.covered
        ? f.hair === "buzz" || f.hair === "fade"
          ? 6
          : 8
        : sidepart
          ? mirror
            ? 3
            : 4
          : hairline(style),
    ]),
    hair: new Float32Array([
      f.length === "shorter" ? -1 : f.length === "longer" ? 1 : 0,
      f.accent ? 1 : 0,
      chrome?.techhair ? 1 : 0,
      // Negative mirrors only the side part. Positive carries a full braid accent.
      mirror ? -1 : f.hair === "braids" ? 1 : 0,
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
      // Positive for the Solo, negative for a head shaped at bake time.
      vex ? 1 : sitting ? -1 : 0,
      woman ? 1 : 0,
      bulk,
    ]),
    contour: new Float32Array(contours[plate]),
    planes: new Float32Array(profiles[plate]),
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
