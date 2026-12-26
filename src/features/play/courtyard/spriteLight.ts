import type Phaser from "phaser";

// The fourth byte of the second tint is a per-quad mode. Phaser's built-in
// modes use 0–7. Leave those and all four corner colours alone.
const EMISSION = 255;
const GLOW = "CourtyardEmission";

function quadProgram(game: Phaser.Game) {
  const renderer = game.renderer;
  if (!("renderNodes" in renderer)) return null;
  const batch = renderer.renderNodes.getNode(
    "BatchHandlerQuad",
  ) as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | null;
  return batch?.programManager;
}

/** Register both operations before the first batch compiles. */
export function prepareSprites(game: Phaser.Game) {
  const shader = quadProgram(game);
  if (!shader) return;

  // Phaser 4 selects a texture by exact equality. In WebGL 1 a constant
  // varying can arrive a fraction off under camera roll, losing a whole
  // piece of cover. Snap the index before sampling, never the UVs.
  const { renderer } = game;
  if (
    "renderNodes" in renderer &&
    renderer.renderNodes.maxParallelTextureUnits > 1 &&
    !shader.getAddition("CourtyardTextureIndex")
  )
    shader.addAddition(
      {
        name: "CourtyardTextureIndex",
        additions: {
          fragmentHeader: `
float courtyardTextureIndex() {
  return floor(outTexDatum + 0.5);
}
#define outTexDatum courtyardTextureIndex()
`,
        },
      },
      0,
    );

  // On an opaque board ADD gives source + destination. The normal
  // premultiplied blend is source + destination * (1 - sourceAlpha).
  // Keep the light's already faded RGB and send zero alpha to get the
  // same sum without flushing the batch for each prop.
  // Run after Phaser's tint and alpha operations. Unrecognised tint
  // modes get texture and opacity only, so apply the four corner tints.
  if (!game.config.transparent && !shader.getAddition(GLOW))
    shader.addAddition({
      name: GLOW,
      additions: {
        fragmentProcess: `
if (outTintEffect.a > ${EMISSION - 0.5}) {
  fragColor = vec4(fragColor.rgb * outTint.bgr, 0.0);
}
`,
      },
    });
}

/** Use only for lights painted on the prop below them. Airborne effects
 * can cross transparent areas in a camera filter, so they keep ADD. */
export function propLight(image: Phaser.GameObjects.Image) {
  return quadProgram(image.scene.game)?.getAddition(GLOW)
    ? image.setTintMode(EMISSION)
    : image.setBlendMode("ADD");
}
