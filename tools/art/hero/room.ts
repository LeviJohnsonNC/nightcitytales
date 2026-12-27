/** Only the local /test-home inspection tool imports this adapter. It borrows
 * the room's GL context and the existing player's two draw calls (silhouette
 * and body). Everything else, including the path, is the actual game. */
import type { Body } from "@/features/skirmish/figures/body";
import type { Studio } from "@/features/skirmish/figures/studio";
import { renderer, pictures, sculpt } from "./renderer";
import { bearing } from "@/features/skirmish/figures/bearing";
import { camera } from "./camera";
import { lean } from "./pose";

type Fixture = {
  painter: { gl: WebGL2RenderingContext };
  person: { studio: Studio; body: Body };
};

export async function fit(stage: Fixture, detail = false) {
  if (location.pathname !== "/test-home" || !import.meta.env.DEV)
    throw Error("Use the unsaved developer room");
  const { studio, body } = stage.person;
  const gl = stage.painter.gl;
  const images = await pictures(
    new URL("./head.webp", import.meta.url).href,
    new URL("./outfit.webp", import.meta.url).href,
    new URL("./crown.webp", import.meta.url).href,
    new URL("./hide.webp", import.meta.url).href,
  );
  const start = performance.now();
  const mesh = sculpt(!detail);
  const sample = renderer(gl, images, mesh);
  const built = performance.now() - start;
  // Use the same 3D head for the test page's small role switcher. Restore
  // its preset portrait with the normal rig when the review is removed.
  const icon = document.querySelector<HTMLImageElement>(".hm-who > button img");
  const before = icon?.src;
  if (icon) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 184;
    const lens = camera(canvas, images, mesh);
    lens.draw({ angle: 26, pitch: 4, height: 0.405, centre: 1.621, glasses: true });
    icon.src = canvas.toDataURL();
    lens.close();
  }
  const original = studio.into;
  const manner = body.bearing;
  body.bearing = bearing("solo");
  const update = body.update;
  let count = 0,
    shadows = 0;
  const review = {
    built,
    get counts() {
      return {
        count,
        shadows,
        vertices: sample.count,
        triangles: sample.triangles,
        flat: sample.shadow,
      };
    },
    sample,
    pocket: true,
    close() {
      if (icon && before) icon.src = before;
      studio.into = original;
      body.bearing = manner;
      body.update = update;
      sample.dispose();
    },
  };
  studio.into = (...args) => {
    sample.rims = studio.rims;
    if (args[0].falls) shadows++;
    else count++;
    sample.into(...args);
  };
  body.update = (ms) => {
    const resting = body.idleAt;
    if (review.pocket && resting !== null && !body.sleeping) {
      body.as = lean(body.quiet ? 0 : resting);
      body.idleAt = null;
    }
    update.call(body, ms);
    body.idleAt = resting;
  };
  return review;
}
