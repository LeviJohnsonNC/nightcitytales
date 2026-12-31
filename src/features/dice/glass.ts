/**
 * The die is lit and ray traced offline. One sheet is a throw to one specific
 * face. Small dice share a low-resolution strip with all the possible endings.
 * The renderer only ever reads the face the engine has already picked.
 */
export const THROW_MS = 700;
export const EXTRA_MS = 380;
const FRAMES = 42;
const ORBIT = [9, 7, 5, 3, 1, 10, 8, 6, 4, 2];

export function reduceDiceMotion() {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

// Check the actual frame interval. Some software compositors spend most of
// the throw on live blurs. Keep the glass itself at full resolution.
export function watchGlassPaint(element: HTMLElement) {
  let last = performance.now();
  return (now: number) => {
    if (now - last > 1000 / 15 && !element.hasAttribute("data-slow-paint")) {
      element.setAttribute("data-slow-paint", "");
    }
    last = now;
  };
}

// In WebKit an image's load event can precede pixel decoding. Drawing at
// that point would clear the canvas and leave a transparent die until a roll.
function loadSheet(key: string) {
  const image = new Image();
  image.decoding = "async";
  image.src = `/dice/${key}.webp`;
  const decoded = image.decode
    ? image.decode()
    : new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = reject;
      });
  const sheet = {
    image,
    ready: false,
    decoded: decoded.then(
      () => {
        sheet.ready = true;
      },
      () => {
        /* Keep the legible fallback on a failed request. */
      },
    ),
  };
  return sheet;
}

function sheetCache(limit: number) {
  const sheets = new Map<string, ReturnType<typeof loadSheet>>();
  return (key: string) => {
    const sheet = sheets.get(key) ?? loadSheet(key);
    sheets.delete(key);
    sheets.set(key, sheet);
    if (sheets.size > limit) sheets.delete(sheets.keys().next().value!);
    return sheet;
  };
}

const resting = sheetCache(3);
const quick = sheetCache(3);
const throws = sheetCache(3);
const portraits = sheetCache(3);
const arcs = sheetCache(3);
const glass = (sides: number) => sides === 6 || sides === 8 || sides === 10;

export function prepareThrow(sides: number, face?: number, small = false) {
  if (!glass(sides) || typeof Image === "undefined") return;
  resting(`d${sides}/faces`);
  if (reduceDiceMotion()) return;
  quick(`d${sides}/quick`);
  if (!small && face && face <= sides) throws(`d${sides}/roll-${face}`);
}

function tile(canvas: HTMLCanvasElement, image: HTMLImageElement, cols: number, index: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = image.naturalWidth / cols;
  const n = canvas.width;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, n, n);
  ctx.drawImage(
    image,
    (index % cols) * size,
    Math.floor(index / cols) * size,
    size,
    size,
    0,
    0,
    n,
    n,
  );
}

// Lists with unusual side counts and offline players still see the real number.
function fallback(canvas: HTMLCanvasElement, face: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const n = canvas.width;
  ctx.clearRect(0, 0, n, n);
  const field = ctx.createLinearGradient(0, 0, n, n);
  field.addColorStop(0, "#38bada");
  field.addColorStop(0.49, "#163766");
  field.addColorStop(1, "#813da1");
  ctx.beginPath();
  for (const [x, y] of [
    [0.5, 0.06],
    [0.94, 0.46],
    [0.88, 0.69],
    [0.5, 0.92],
    [0.12, 0.69],
    [0.06, 0.46],
  ] as const) {
    ctx.lineTo(n * x, n * y);
  }
  ctx.closePath();
  ctx.fillStyle = field;
  ctx.fill();
  ctx.lineWidth = n * 0.015;
  ctx.strokeStyle = "#93efff";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${n * 0.4}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(face ? String(face) : "ϟ", n / 2, n * 0.65);
}

// A delayed decode must never overwrite a newer frame, skip or re-roll.
const painted = new WeakMap<HTMLCanvasElement, string>();
export function showFace(canvas: HTMLCanvasElement, sides: number, face: number) {
  // Changing a canvas dimension clears it, even if its face is unchanged.
  const key = `d${sides}/${face}@${canvas.width}`;
  if (painted.get(canvas) === key) return;
  painted.set(canvas, key);
  canvas.dataset["face"] = String(face);
  if (!glass(sides) || face < 0 || face > sides || typeof Image === "undefined")
    return fallback(canvas, face);
  const img = resting(`d${sides}/faces`);
  if (img.ready) return tile(canvas, img.image, 4, face);
  fallback(canvas, face);
  void img.decoded.then(() => {
    if (img.ready && painted.get(canvas) === key) tile(canvas, img.image, 4, face);
  });
}

function flight(f: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (f - start) / (end - start)));
  return 4 * u * (1 - u);
}

export function drawThrow(
  canvas: HTMLCanvasElement,
  sides: number,
  face: number,
  t: number,
  small: boolean,
  ground?: HTMLElement,
) {
  if (t >= 1) {
    canvas.style.removeProperty("transform");
    if (ground)
      for (const prop of ["--shade", "--caustic", "--blur", "--drift"])
        ground.style.removeProperty(prop);
    showFace(canvas, sides, face);
    return;
  }
  const f = t * FRAMES;
  const height = 0.072 * flight(f, 0, 19) + 0.033 * flight(f, 19, 32) + 0.009 * flight(f, 32, 37);
  const drift = Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) * 2.35;
  if (ground) {
    const hit = Math.exp(-(((f - 32) / 3.8) ** 2)) + 0.43 * Math.exp(-(((f - 19) / 2.37) ** 2));
    ground.style.setProperty("--shade", String(0.99 - 9 * height));
    ground.style.setProperty("--caustic", String(1 + hit * 0.53));
    ground.style.setProperty("--blur", height * 21 + "px");
    ground.style.setProperty("--drift", drift * 0.57 + "%");
  }
  canvas.style.transform = `translate(${drift}%,${-100 * height}%) scale(${1 + height * 0.5})`;
  const index = Math.min(FRAMES - 1, Math.round(f));
  if (index && glass(sides) && face >= 1 && face <= sides) {
    const full = !small && throws(`d${sides}/roll-${face}`);
    const fast = quick(`d${sides}/quick`);
    if (full && full.ready) {
      painted.delete(canvas);
      return tile(canvas, full.image, 7, index);
    }
    if (fast.ready) {
      painted.delete(canvas);
      return tile(canvas, fast.image, 21, (face - 1) * 21 + Math.floor(index / 2));
    }
  }
  showFace(canvas, sides, 0);
  // Also carries the lightning face through a cold first throw on slow links.
  if (index) canvas.style.transform += ` rotate(${t * 720}deg)`;
}

export const orbitIndex = (value: number) => Math.max(0, ORBIT.indexOf(value));
export const orbitFace = (i: number) => ORBIT[((i % ORBIT.length) + ORBIT.length) % ORBIT.length]!;
export const orbitSteps = (i: number) => (orbitFace(i) <= 2 ? 25 : 15);

export function prepareOrbit(i: number) {
  portraits(`orbit/face-${orbitFace(i)}`);
  if (!reduceDiceMotion()) {
    arcs(`orbit/from-${orbitFace(i)}`);
    arcs(`orbit/from-${orbitFace(i - 1)}`);
  }
}

export function drawOrbit(canvas: HTMLCanvasElement, position: number) {
  const i = Math.floor(position);
  const steps = orbitSteps(i);
  const frame = Math.round((position - i) * steps);
  const face = orbitFace(Math.round(position));
  canvas.parentElement?.style.setProperty(
    "--ground-intensity",
    String(1 - 0.79 * Math.sin(Math.PI * (position - i))),
  );
  if (frame && frame < steps) {
    const sheet = arcs(`orbit/from-${orbitFace(i)}`);
    if (sheet.ready) {
      painted.delete(canvas);
      return tile(canvas, sheet.image, steps === 25 ? 5 : 4, frame - 1);
    }
  }
  const key = `orbit/face-${face}`;
  if (painted.get(canvas) === key) return;
  const img = portraits(key);
  if (img.ready) tile(canvas, img.image, 1, 0);
  else {
    const preview = resting("d10/faces");
    if (preview.ready) tile(canvas, preview.image, 4, face);
    else {
      fallback(canvas, face);
      void preview.decoded.then(() => {
        if (preview.ready && !img.ready && painted.get(canvas) === key)
          tile(canvas, preview.image, 4, face);
      });
    }
    void img.decoded.then(() => {
      if (img.ready && painted.get(canvas) === key) tile(canvas, img.image, 1, 0);
    });
  }
  painted.set(canvas, key);
}
