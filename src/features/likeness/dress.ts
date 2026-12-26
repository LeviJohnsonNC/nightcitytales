import type { Likeness } from "@/engine/likeness";
import type { Appearance } from "../play/people/appearance";
import { hex } from "../play/people/peoplePaint";
import type { Dressed } from "../skirmish/figures/studio";
import { artwork } from "./style";
import { printPlate } from "./prints";
import { alloyColors } from "./hardware";
import { shellColors } from "./armor";
import { storedPart, type Equipment, type Mount } from "./equipment";
import type { FigurePart, HeldKind } from "../play/people/figureParts";

const tint = (color: string, factor: number) =>
  "#" +
  hex(color)
    .map((n) =>
      Math.round(Math.min(255, n * factor))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const palettes = new WeakMap<Likeness, Appearance["colors"]>();
export function faceColors(f: Likeness) {
  const table = palettes.get(f);
  if (table) return table;
  const dark = tint(f.color, 0.52);
  const result = {
    skin: f.skin,
    hair: f.color,
    trim: f.accent ?? f.color,
    top: f.iris,
    inner: "#e7ded3",
    bottom: dark,
    dark: "#170f1b",
    glow: f.iris,
    metal: "#7498ac",
    extra: tint(f.skin, 0.73),
    leather: "#423136",
    ...(["crimson", "plum"].includes(f.makeup)
      ? { lip: f.makeup === "crimson" ? "#b71832" : "#5d1b49" }
      : {}),
  };
  palettes.set(f, result);
  return result;
}
export function clothing(
  look: Pick<Appearance, "colors" | "hat" | "likeness" | "kit" | "chrome" | "style">,
  body: FigurePart,
  head: FigurePart,
  active: HeldKind | null = null,
  struck = 0,
): Dressed[] {
  const { colors, hat, likeness, kit, chrome, style } = look;
  const print =
    style && kit
      ? {
          tile: printPlate(artwork(style)),
          layer: kit.layer,
          woman: kit.woman,
          armored: !!kit.body,
          dye: hex(colors.glow ?? "#65efff").map((v) => v / 255),
        }
      : undefined;
  const face = likeness ? faceColors(likeness) : { ...colors, ...hat };
  const layers: Dressed[] = [
    { part: body, colors, likeness, chrome, print },
    {
      part: head,
      colors: chrome
        ? {
            ...face,
            ...(chrome.tattoo || chrome.sites.some((l) => l.site === "ear" || l.site === "eye")
              ? { glow: chrome.color }
              : {}),
            ...(chrome.techhair && { trim: chrome.color }),
          }
        : face,
      chrome,
      likeness,
      covered: !!kit?.head,
    },
  ];
  if (chrome) {
    const finish = alloyColors(chrome);
    if (
      chrome.sites.some((l) => l.site === "arm" || l.site === "leg") ||
      chrome.devices.length ||
      chrome.watch ||
      chrome.links
    ) {
      layers.push({ part: body, colors: finish, likeness, hardware: chrome });
      for (const device of chrome.devices)
        layers.push({ part: body, colors: finish, device, extension: 0 });
    }
  }
  if (!kit) return layers;
  if (style) layers.push({ part: body, colors, likeness, chrome, tailor: kit });
  if (
    kit.body ||
    kit.head ||
    kit.glasses ||
    kit.bag ||
    kit.deck ||
    kit.mask ||
    kit.radio ||
    kit.tools ||
    kit.weapons.length ||
    kit.shield
  )
    layers.push({
      part: body,
      colors: shellColors(kit),
      armor: kit,
      likeness,
      struck,
      print: kit.body ? print : undefined,
    });
  return layers.concat(stowed(kit, active, colors));
}

/** One physical item per mount. A drawn or dropped weapon never appears
 * twice, even while the swap animation still has the old gun in hand. */
export function stowed(
  kit: Equipment,
  active: HeldKind | null,
  colors: Appearance["colors"],
): Dressed[] {
  const occupied = new Set<Mount>();
  const parts: Dressed[] = [];
  for (const weapon of kit.weapons) {
    if (weapon.kind === active || occupied.has(weapon.mount)) continue;
    occupied.add(weapon.mount);
    parts.push({ part: storedPart(weapon), colors, mount: weapon.mount, carrier: kit });
  }
  return parts;
}
