/** bun tools/scenes/art-coverage.ts
 * Count saved 2 m cover sections, not pixels, buildings, furniture groups or entire venues.
 * Use the rendering keys for intact sections, including rotation-specific replacements. */
import { existsSync } from "node:fs";
import { ARENAS, composeScene, sceneRecipeForArena } from "../../src/engine";
import { scenicTheme } from "../../src/features/play/courtyard/scenicPresentation";
import { propTexture } from "../../src/features/play/courtyard/propPresentation";
import { isInteriorProp } from "../../src/features/play/courtyard/interiorPropArt";
import { streetPropFiles } from "../../src/features/play/courtyard/streetPropArt";
import { MATERIAL_KEYS, materialUrl } from "../../src/features/play/courtyard/surfaceMaterials";

const missing = new Set<string>();
function present(url: string) {
  if (existsSync("public" + url)) return true;
  missing.add(url);
  return false;
}
for (const key of MATERIAL_KEYS) present(materialUrl(key));
console.table(
  ARENAS.map((arena) => ({
    arena: arena.key,
    saved: scenicTheme(arena) ?? "diagram",
    adventureDefault: sceneRecipeForArena(arena.key) ?? "authored",
  })),
);
const recipes = [
  "nightclub",
  "warehouse",
  "garage",
  "intersection",
  "alley",
  "office",
  "residential",
] as const;
console.table(
  recipes.map((recipe) => {
    const arenas = [4, 5, 7].map((seed) => composeScene(recipe, seed).layout.arena);
    const props = arenas.flatMap((a) => a.environment!.props);
    const textures = new Set(
      streetPropFiles(props.map((p) => p.art))
        .filter((f) => present(f.url))
        .flatMap((f) => f.textures),
    );
    let painted = 0,
      kit = 0,
      atlas = 0;
    for (const { art, rotation } of props) {
      const drawn = isInteriorProp(art);
      const key = propTexture(art, "intact") + (drawn && rotation === 90 ? "-90" : "");
      if (textures.has(key)) painted++;
      else if (drawn) kit++;
      else atlas++;
    }
    return {
      recipe,
      scenic: arenas.filter((a) => scenicTheme(a) === "composed").length,
      sections: props.length,
      painted,
      kit,
      atlas,
    };
  }),
);
if (missing.size)
  throw new Error("Missing material or replacement files " + [...missing].join(", "));
