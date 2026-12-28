/** Local inspection only. Let the unsaved fixture supply the camera, cast,
 * lighting, gun, firing insert and motion. No actor or encounter data changes. */
import { Studio, KEY, RIGHT, UP, TO, type Sitter } from "@/features/skirmish/figures/studio";
import { type V } from "@/features/play/people/frames";
import { renderer, sculpt } from "./renderer";
import { badge } from "./badge";
import { sheets } from "./sheets";

// The game doesn't expose a character plug-in interface. Confine this
// adapter to one instance of Studio in the test page, never a game import.
type Patch = {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  sit: (s: Sitter, rotate: (p: V) => V, view: readonly number[], fade: number) => void;
};
const board = { key: KEY, right: RIGHT, up: UP, to: TO };
function apply(studio: Studio, images: HTMLImageElement[], light: boolean) {
  const patch = studio as unknown as Patch;
  const { gl, sit } = patch;
  const closeUp = studio.closeUp;
  const start = performance.now();
  const mesh = sculpt(true, true);
  const model = renderer(gl, images, mesh, light ? undefined : sculpt(false, true));
  const restore = badge(".sk-face img", images, mesh);
  let close: Parameters<Studio["closeUp"]>[1] | null = null;
  const counts = {
    body: 0,
    gun: 0,
    shadows: 0,
    insert: 0,
    others: 0,
    built: Math.round(performance.now() - start),
  };
  studio.closeUp = (...args) => {
    close = args[1];
    try {
      closeUp.apply(studio, args);
    } finally {
      close = null;
    }
  };
  patch.sit = (who, rotate, view, fade) => {
    if ((who.id !== "you" && who.id !== "you shade") || who.only || who.gone?.size) {
      counts.others++;
      return sit.call(studio, who, rotate, view, fade);
    }
    if (who.falls) counts.shadows++;
    else if (close) counts.insert++;
    else counts.body++;
    model.rims = studio.rims;
    model.close = !!close;
    model.carry = who.parts.some((p) => p.part === "held-rifle");
    try {
      model.into(who, view, null, close ?? board, fade);
    } finally {
      gl.useProgram(patch.program);
    }
    const held = who.parts.filter((p) => p.part.startsWith("held-"));
    if (held.length) {
      counts.gun++;
      // Keep the stock silhouette for the low-resolution shadow. The
      // fitted rifle uses the same grip transform and muzzle position.
      const parts = who.falls ? held : held.filter((p) => p.part !== "held-rifle");
      if (parts.length) sit.call(studio, { ...who, parts }, rotate, view, fade);
    }
  };
  return {
    counts,
    model,
    gl,
    studio,
    close() {
      patch.sit = sit;
      studio.closeUp = closeUp;
      restore();
      model.dispose();
    },
  };
}

/** The prototype hook lives only until the fixture first submits its player.
 * Restore it immediately, including if the test fixture isn't available. */
export async function fitFight(light = false) {
  if (!import.meta.env.DEV || location.pathname !== "/test-fight")
    throw Error("Use the unsaved test fight");
  const images = await sheets();
  const draw = Studio.prototype.draw;
  return new Promise<ReturnType<typeof apply>>((resolve, reject) => {
    const restore = () => {
      if (Studio.prototype.draw === locate) Studio.prototype.draw = draw;
    };
    const timer = window.setTimeout(() => {
      restore();
      reject(Error("No player on the fixture's figure sheet"));
    }, 8000);
    const locate: Studio["draw"] = function (this: Studio, sitters, metre) {
      if (sitters.some((s) => s.id === "you")) {
        clearTimeout(timer);
        restore();
        try {
          resolve(apply(this, images, light));
        } catch (e) {
          reject(e);
        }
      }
      return draw.call(this, sitters, metre);
    };
    Studio.prototype.draw = locate;
  });
}
