import { camera, type Motion } from "./camera";
import { pictures, sculpt } from "./renderer";
import { clamp, lerp } from "./mesh";

async function study(canvas: HTMLCanvasElement, art: string[]) {
  return camera(
    canvas,
    await pictures(...art),
    sculpt(new URLSearchParams(location.search).has("room"), true),
  );
}
type Model = Awaited<ReturnType<typeof study>>;
declare global {
  interface Window {
    art: string[];
    model: Model;
  }
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("canvas");
const capture = new URLSearchParams(location.search).has("capture");
const actions = ["idle", "walk", "ready", "aim"] as const;
const moods = ["Studio", "Neon", "Day"];
const sizes = [0.466, 0.98, 2.375];
const centres = [1.586, 1.33, 0.853];
const aim = [1, 0.42, 0];

function view(model: Model) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const play = $("#play"),
    shades = $("#glasses"),
    light = $("#light"),
    pose = $("#pose"),
    reset = $("#reset");
  const frameButtons = [...document.querySelectorAll<HTMLButtonElement>("#focus button")];
  const contact = $("#floor");
  const floor = document.querySelectorAll<HTMLElement>("#floor i");
  let angle = 27,
    pitch = 3,
    mood = 0,
    wearing = false,
    action = 0,
    paused = reduced.matches;
  let zoom = 1,
    frame = 0,
    height = 0,
    centre = 0,
    track = 0,
    seconds = 0,
    stamp = 0,
    running = 0;
  const refresh = () => {
    document.body.dataset["light"] = String(mood);
    shades.setAttribute("aria-pressed", String(wearing));
    play.setAttribute("aria-label", paused ? "Play" : "Pause");
    const label = ["Idle", "Walk", "Guard", "Aim"][action]!;
    $("#pose span").textContent = label;
    pose.setAttribute("aria-label", "Pose · " + label);
    $("#light span").textContent = moods[mood]!;
    light.setAttribute("aria-label", "Lighting · " + moods[mood]);
    frameButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === frame)));
  };
  const request = () => {
    if (!running && !document.hidden) running = requestAnimationFrame(tick);
  };
  let meter = -1;
  function tick(now: number) {
    running = 0;
    const dt = stamp ? Math.max(0, Math.min(80, now - stamp)) : 0;
    stamp = now;
    const mobile = innerWidth < 590 && innerHeight > innerWidth;
    const goal =
      sizes[frame]! * zoom * (mobile ? (frame === 0 ? 1.19 : frame === 1 ? 1.15 : 1.08) : 1);
    const offset =
      centres[frame]! -
      (action === 3
        ? [0.018, 0.046, 0.04][frame]!
        : action === 2
          ? [0.095, 0.078, 0.038][frame]!
          : action === 1
            ? 0.032
            : 0);
    const target = aim[frame]!;
    const k = reduced.matches || !height ? 1 : 1 - Math.exp(-dt * 0.016);
    height = lerp(height, goal, k);
    centre = lerp(centre, offset, k);
    track = lerp(track, target, k);
    const elapsedMs = paused ? 0 : dt;
    seconds += elapsedMs * 0.001;
    const motion: Motion = actions[action]!;
    const feet = model.draw({
      angle,
      pitch,
      centre,
      height,
      glasses: wearing,
      light: mood,
      seconds,
      elapsedMs,
      motion,
      track,
    });
    const degrees = ((Math.round(angle) % 360) + 360) % 360;
    if (meter !== degrees) {
      $("#meter span").textContent = degrees.toString().padStart(3, "0") + "°";
      meter = degrees;
    }
    contact.hidden = height <= 1.4;
    if (height > 1.4) {
      floor.forEach((el, i) => {
        const { x, y, lift } = feet[i]!;
        const d = innerHeight / height;
        const w = d * (0.51 + lift),
          h = d * (0.086 + 0.35 * lift);
        el.style.transform =
          "translate(" +
          (x * innerWidth - w * 0.5) +
          "px," +
          (y * innerHeight - h * 0.37) +
          "px) scale(" +
          w / 192 +
          "," +
          h / 72 +
          ")";
        el.style.opacity = String(0.93 - 0.59 * clamp(lift * 9));
      });
    }
    const next =
      Math.abs(goal - height) + Math.abs(offset - centre) + Math.abs(target - track) > 0.0001;
    if (next || !paused) request();
    else stamp = 0;
  }
  function resize() {
    const density = Math.min(
      2,
      Math.max(1, devicePixelRatio * 1.35),
      Math.sqrt(3_900_000 / (innerWidth * innerHeight)),
    );
    canvas.width = Math.round(innerWidth * density);
    canvas.height = Math.round(innerHeight * density);
    height = 0;
    request();
  }
  const change = () => {
    refresh();
    request();
  };
  const frameTo = (i: number) => {
    frame = i;
    zoom = 1;
    pitch = i === 2 ? 9 : 3;
    change();
  };
  frameButtons.forEach((b, i) => (b.onclick = () => frameTo(i)));
  play.onclick = () => {
    paused = !paused;
    stamp = 0;
    change();
  };
  shades.onclick = () => {
    wearing = !wearing;
    change();
  };
  light.onclick = () => {
    mood = (mood + 1) % moods.length;
    change();
  };
  pose.onclick = () => {
    action = (action + 1) % actions.length;
    if (action === 3 && Math.abs(angle) < 35) angle = angle < 0 ? -56 : 56;
    frameTo(2);
  };
  reset.onclick = () => {
    angle = 27;
    pitch = 3;
    action = mood = 0;
    wearing = false;
    frameTo(0);
  };
  const scale = (by: number) => {
    zoom = clamp(zoom * by, 0.26 / sizes[frame]!, [1.18, 1.16, 1.23][frame]!);
    request();
  };
  const turn = (x: number, y: number) => {
    angle = (angle + x) % 360;
    pitch = clamp(pitch + y, frame === 2 ? 1 : -14, 45);
    request();
  };
  const fingers = new Map<number, { x: number; y: number }>();
  const distance = () => {
    const [a, b] = fingers.values();
    return a && b ? Math.max(4, Math.hypot(a.x - b.x, a.y - b.y)) : 0;
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const before = distance();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before) scale(before / distance());
    else turn((prev.x - e.clientX) * Math.min(0.53, 315 / innerWidth), (e.clientY - prev.y) * 0.21);
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        fingers.delete(e.pointerId);
      };
  canvas.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.0013));
  };
  canvas.ondblclick = () => frameTo((frame + 1) % 3);
  window.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "g") shades.click();
    else if (key === "l") light.click();
    else if (key === "r") reset.click();
    else if (key === "p") pose.click();
    else if (key === " " && !(e.target instanceof HTMLButtonElement)) play.click();
    else if (key === "arrowleft") turn(-10, 0);
    else if (key === "arrowright") turn(10, 0);
    else if (key === "arrowup") turn(0, 4);
    else if (key === "arrowdown") turn(0, -4);
    else if (key === "+" || key === "=") scale(0.9);
    else if (key === "-") scale(1 / 0.9);
    else if (["1", "2", "3"].includes(key)) frameTo(Number(key) - 1);
    else return;
    e.preventDefault();
  };
  window.onresize = resize;
  reduced.onchange = () => {
    if (reduced.matches) {
      paused = true;
      change();
    }
  };
  document.onvisibilitychange = () => {
    if (document.hidden) {
      cancelAnimationFrame(running);
      stamp = running = 0;
    } else request();
  };
  refresh();
  resize();
}

if (capture) document.body.classList.add("capture");
study(canvas, window.art)
  .then((m) => {
    if (capture) {
      canvas.width = innerWidth * 2;
      canvas.height = innerHeight * 2;
      m.draw();
    } else view(m);
    window.model = m;
    $("#notice").textContent = "";
  })
  .catch((e: unknown) => {
    $("#notice").textContent =
      "This preview needs WebGL 2. Open the file in a browser with hardware acceleration enabled.";
    console.error(e);
  });
