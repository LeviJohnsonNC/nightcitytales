/** Only the local /test-home inspection tool imports this adapter. It borrows
 * the room's GL context and the existing player's two draw calls (silhouette
 * and body). Everything else, including the path, is the actual game. */
import type { Body } from "@/features/skirmish/figures/body";
import type { Studio } from "@/features/skirmish/figures/studio";
import { renderer, sculpt } from "./renderer";
import { sheets } from "./sheets";
import { bearing } from "@/features/skirmish/figures/bearing";
import { badge } from "./badge";
import { lean } from "./pose";
import { AMBLE } from "@/features/skirmish/figures/stroll";
import { IDLE } from "@/features/home/stage/acts";

type Fixture = {
  painter: { gl: WebGL2RenderingContext };
  person: { studio: Studio; body: Body };
};

export async function fit(stage: Fixture, detail = false) {
  if (location.pathname !== "/test-home" || !import.meta.env.DEV)
    throw Error("Use the unsaved developer room");
  const { studio, body } = stage.person;
  const gl = stage.painter.gl;
  const images = await sheets();
  const start = performance.now();
  const mesh = sculpt(!detail);
  const sample = renderer(gl, images, mesh);
  const built = performance.now() - start;
  // Use the same 3D head for the test page's small role switcher. Restore
  // its preset portrait with the normal rig when the review is removed.
  const restore = badge(".hm-who > button img", images, mesh);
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
      restore();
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
    const brisk = body.brisk,
      resting = body.idleAt,
      originalPose = body.as;
    if (review.pocket && resting !== null && !body.sleeping) {
      body.as = lean(body.quiet ? 0 : resting);
      body.idleAt = null;
    } else if (body.strolls && !body.sleeping && originalPose === null && body.pace <= AMBLE) {
      // While pivoting, the path has already cleared the resting pose
      // but there isn't enough forward speed for a walk cycle yet. Lead
      // with the eyes and let the hands fall naturally out of the pose.
      const angle = body.face - body.heading;
      const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
      const lead = Math.tanh(turn);
      // A turn on the spot needs time to transfer weight before lifting
      // the second foot. Use the existing planted-foot solver throughout.
      body.brisk = Math.min(brisk, 4.85 / Math.max(0.1, Math.abs(turn)));
      body.as = {
        ...IDLE(0),
        head: [26 * lead, -5],
        yaw: 11 * lead,
        right: [0.246, 0.072 + 0.063 * lead, 0.909],
        left: [-0.246, 0.076 - 0.063 * lead, 0.9],
        aim: [0, 0.33, -1],
      };
    }
    try {
      update.call(body, ms);
    } finally {
      body.brisk = brisk;
      body.as = originalPose;
      body.idleAt = resting;
    }
  };
  return review;
}
