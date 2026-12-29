/**
 * Drawing the descent: a field of lights over the neon map, a camera that
 * follows one light into a painted window.
 *
 * One canvas, one `draw(ms)` that is a pure function of the time into the
 * descent and the lights, so a remount, a skip or a reduced-motion still all
 * draw the same picture for the same moment. No React in here.
 */
import type { WindowArt } from "./windows";
import { warmPicture } from "../nightPictures";
import { MAP_PICTURE } from "@/features/atlas/mapWarp";
import { CITY_END_MS, DIVE_END_MS, SEARCH_END_MS, ease, ROOF_MS } from "./descentTimeline";
import { SEARCH_STEPS, survives, type City, type Hue } from "./cityLights";

/** The sign colours: cyan, violet, hot pink, amber. */
const HUES: Record<Hue, [number, number, number]> = {
  0: [64, 224, 255],
  1: [170, 110, 255],
  2: [255, 60, 150],
  3: [255, 176, 70],
};

const SPRITE = 64;

function sprite(rgb: [number, number, number]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE;
  const g = canvas.getContext("2d")!;
  const gradient = g.createRadialGradient(
    SPRITE / 2,
    SPRITE / 2,
    0,
    SPRITE / 2,
    SPRITE / 2,
    SPRITE / 2,
  );
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.18, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
  gradient.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.28)`);
  gradient.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
}

/** An out-of-focus light: a flat coloured disc with a brighter rim, never a white core. */
function bokehSprite(rgb: [number, number, number]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE;
  const g = canvas.getContext("2d")!;
  const gradient = g.createRadialGradient(
    SPRITE / 2,
    SPRITE / 2,
    0,
    SPRITE / 2,
    SPRITE / 2,
    SPRITE / 2,
  );
  gradient.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.34)`);
  gradient.addColorStop(0.7, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.46)`);
  gradient.addColorStop(0.9, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.78)`);
  gradient.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
}

/** The map and painting share this point. The glow holds still through
 * the cut even if the device is turned on its side. */
function target(width: number, height: number) {
  return width <= height
    ? { x: width * 0.54, y: height * 0.33 }
    : { x: width * 0.66, y: height * 0.316 };
}

export function cameraAt(ms: number, you: { u: number; v: number }, width: number, height: number) {
  const ratio = MAP_PICTURE.width / MAP_PICTURE.height;
  const tall = width <= height;
  const start = tall ? 1.21 * width : height * ratio * 1.33;
  const end = Math.max(start * 1.16, (tall ? 1.76 : 1.07) * width);
  const k = ease((ms - CITY_END_MS) / (SEARCH_END_MS - CITY_END_MS));
  const w =
    start + (end - start) * k + end * 0.07 * ease((ms - SEARCH_END_MS) / (ROOF_MS - SEARCH_END_MS));
  const h = w / ratio;
  const at = target(width, height);
  const left = (1 - k) * (width * (tall ? 0.52 : 0.69) - w * 0.5) + k * (at.x - you.u * w);
  const top = (1 - k) * (height * (tall ? 0.375 : 0.5) - h * 0.49) + k * (at.y - you.v * h);
  return { left, top, w, h };
}

/** Cover all four edges without stretching the painting or losing the light. */
export function paintingAt(
  ms: number,
  [u, v]: WindowArt["focus"],
  ratio: number,
  width: number,
  height: number,
) {
  const { x, y } = target(width, height);
  const cover = Math.max(
    (x * 100) / u,
    ((width - x) * 100) / (100 - u),
    (ratio * y * 100) / v,
    (ratio * (height - y) * 100) / (100 - v),
  );
  const push = ease((ms - ROOF_MS) / (DIVE_END_MS - ROOF_MS));
  const w =
    Math.max(cover, width <= height ? height * ratio * 1.71 : width * 1.52) * (1 + 0.12 * push);
  const h = w / ratio;
  return { left: x - (w * u) / 100, top: y - (h * v) / 100, w, h };
}

/** If the room can't be painted, keep the familiar out-of-focus lights. */
export function drawWindow(canvas: HTMLCanvasElement, city: City) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const circles = ([0, 1, 2, 3] as Hue[]).map((h) => bokehSprite(HUES[h]));
  const w = (canvas.width = canvas.clientWidth);
  const h = (canvas.height = canvas.clientHeight);
  const scale = Math.max(w, h);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.32;
  for (const light of city.lights) {
    if (!light.deep) continue;
    const x = w / 2 + (light.u - city.you.u) * scale * 20;
    const y = h / 2 + (light.v - city.you.v) * scale * 20;
    const r = light.size * scale * 0.024;
    ctx.drawImage(circles[light.hue]!, x - r, y - r, 2 * r, 2 * r);
  }
}

export function createRenderer(canvas: HTMLCanvasElement, initial: City, dprCap = 2) {
  const ctx = canvas.getContext("2d")!;
  const sprites = ([0, 1, 2, 3] as Hue[]).map((h) => sprite(HUES[h]));
  const map = warmPicture("map", MAP_PICTURE.src);
  let building: HTMLImageElement | null = null;
  let windowArt: WindowArt | null = null;
  let city = initial;
  let dropStep: Uint8Array;
  let width = 0,
    height = 0,
    dpr = 1;

  function setCity(next: City, home: WindowArt | null) {
    city = next;
    if (home && windowArt?.src !== home.src) building = warmPicture("building", home.src);
    windowArt = home;
    dropStep = new Uint8Array(city.lights.length);
    city.lights.forEach((light, i) => {
      for (let step = 1; step <= SEARCH_STEPS.length; step++) {
        if (!survives(light, step, city.you)) {
          dropStep[i] = step;
          break;
        }
      }
    });
  }
  setCity(initial, null);

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
  }
  function draw(ms: number) {
    if (width === 0) resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#060710";
    ctx.fillRect(0, 0, width, height);
    if (ms >= ROOF_MS && windowArt && building?.complete && building.naturalWidth) {
      const { left, top, w, h } = paintingAt(
        ms,
        windowArt.focus,
        building.naturalWidth / building.naturalHeight,
        width,
        height,
      );
      ctx.drawImage(building, left, top, w, h);
      return true;
    }
    const { left, top, w, h } = cameraAt(ms, city.you, width, height);
    if (map.complete && map.naturalWidth) {
      ctx.globalAlpha = 0.72 - 0.16 * ease((ms - CITY_END_MS) / (SEARCH_END_MS - CITY_END_MS));
      ctx.drawImage(map, left, top, w, h);
    }
    if (ms < SEARCH_END_MS) {
      ctx.globalCompositeOperation = "lighter";
      const stepSpan = (SEARCH_END_MS - CITY_END_MS) / (SEARCH_STEPS.length + 1);
      const t = ms / 1000;
      for (let i = 0; i < city.lights.length; i++) {
        const light = city.lights[i]!;
        if (light.deep) continue;
        const x = left + light.u * w;
        const y = top + light.v * h;
        if (x < 0 || x > width || y < 0 || y > height) continue;
        const step = dropStep[i] || SEARCH_STEPS.length + 1;
        const goes = CITY_END_MS + (step - 1) * stepSpan + light.r * 70;
        const alpha = light.you ? 1 : 1 - ease((ms - goes) / 135);
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha * (0.62 + 0.28 * Math.sin(t * light.speed + light.phase));
        const r = 1.4 + light.size * 1.55;
        ctx.drawImage(sprites[light.hue]!, x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return false;
  }
  return { setCity, resize, draw };
}
