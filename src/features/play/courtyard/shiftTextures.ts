import type { ShiftLook } from "../lastCallAppearance";
import { CHARACTER_FRAME } from "./sceneArtMetrics";
import { RUN_FRAMES, runStart, shiftFrame } from "./shiftAnimation";
import { paintSurface } from "./staticTexture";

type Brush = CanvasRenderingContext2D;
const size = CHARACTER_FRAME.size;
const ink = (ctx: Brush, color: string, d: string) => {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
};

/** Draw against the same contact point for the figure and its shadow. */
function atCell(ctx: Brush, frame: number, paint: () => void) {
  const x = (frame % (ctx.canvas.width / size)) * size;
  const y = Math.floor(frame / (ctx.canvas.width / size)) * size;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.clip();
  paint();
  ctx.restore();
}

// Registered at the crown of the normalized head, once per animation cell.
// Include the recoil and flinch, whose head offsets differ from the gait.
const crowns = [
  [
    [65, 34],
    [65, 36],
    [66, 35],
    [65, 35],
    [65, 36],
    [65, 36],
    [70, 38],
  ],
  [
    [62, 34],
    [63, 37],
    [63, 35],
    [63, 35],
    [64, 36],
    [62, 34],
    [73, 43],
  ],
] as const;

/** Build both pairs of costume rows from the registered base. Nothing in
 * here changes frame contact, hit areas, lighting or the timing of an act. */
export function* paintOpposition(ctx: Brush, opponents: readonly ShiftLook[]) {
  for (const look of opponents) {
    // Copy the registered pair once. A self-blit per pose can make Canvas
    // snapshot the entire sheet 32 times during scene startup.
    const top = (shiftFrame(16, look) / 8) * size;
    ctx.drawImage(ctx.canvas, 0, 2 * size, 8 * size, 2 * size, 0, top, 8 * size, 2 * size);
    for (let row = 0; row < crowns.length; row++) {
      for (let col = 0; col < 8; col++) {
        const base = (row + 2) * 8 + col;
        atCell(ctx, shiftFrame(base, look), () => {
          // The wide firing crop catches a few pixels of the next pose
          // on its extreme right. They become bright dots after rim lighting.
          if (col === 5) ctx.clearRect(96, 0, 32, size);
          const crown = crowns[row]![col];
          if (!crown) {
            // Keep the prone pose low. Only the jacket patch shows.
            ctx.globalCompositeOperation = "source-atop";
            ctx.globalAlpha = 0.65;
            ink(ctx, look.seam, "M48 102L65 99L69 111L56 117L47 113Z");
            ink(ctx, look.color, "M46 107L51 103L62 101L62 105L53 108L48 113Z");
            return;
          }
          const [x, y] = crown;
          ctx.translate(x, y);
          if (look.id === "enforcer") {
            // Wide, stepped pauldrons catch the red of the helmet.
            ink(ctx, "#200f1b", "M-11 16L3 8L15 11L22 23L15 32L1 29L-3 23L-13 22Z");
            ink(ctx, look.seam, "M-9 16L5 10L14 12L20 23L14 30L2 27L-2 20L-10 20Z");
            ink(ctx, look.color, "M-1 16L5 11L13 12L19 19L7 22ZM5 25L18 21L12 27Z");
            ink(ctx, "#ffcd8c", "M-3 16L5 10L13 12L16 16L7 14L1 18Z");
            ink(ctx, "#351426", "M1 19L8 21L18 17L19 20L8 24Z");
            ink(ctx, "#fff0bd", "M4 17L8 18L15 15L9 21Z");
            ink(ctx, "#ffac7c", "M15 12L21 21L20 23L16 17ZM1 26L13 29L7 30Z");
          } else if (look.id === "lookout") {
            // A long scarf catches the air during the four walking poses.
            const tip = [25, 20, 16, 21, 15, 24, 26][col]!;
            ink(ctx, look.seam, `M0 10L12 12L30 ${tip}L25 ${tip + 2}L31 ${tip + 9}L12 23L-6 16Z`);
            ink(ctx, look.color, `M-5 14L11 11L30 ${tip}L17 ${tip - 1}L23 ${tip + 6}L9 18Z`);
            ink(ctx, "#a49ab0", "M-3 15L9 13L15 21L11 28L8 20L-2 17Z");
            ink(ctx, "#fff4e7", "M-4 15L8 13L14 19L9 18Z");
            ink(ctx, "#ffbad4", `M9 11L16 12L29 ${tip}L22 ${tip - 2}Z`);
          } else {
            // Dispatch guard jackets share a security cut. The ivory cap,
            // violet cross and brass tabs read from either side of the room.
            ink(ctx, "#1c1526", "M-5 15L5 11L14 14L18 24L10 29L-1 26Z");
            ink(ctx, look.seam, "M-3 16L6 12L13 15L16 23L10 27L1 24Z");
            if (look.id === "arc") {
              ink(ctx, "#faf5e2", "M-4 17L6 11L14 14L17 19L8 17L2 21Z");
              ink(ctx, look.color, "M2 22L9 19L16 21L10 25Z");
            } else if (look.id === "cross") {
              ink(
                ctx,
                look.color,
                "M-3 13L6 17L13 11L16 15L10 20L16 26L12 28L6 22L0 26L-2 22L3 20Z",
              );
              ink(ctx, "#ffeaf7", "M-1 22L13 12L15 14L2 24Z");
            } else {
              ink(ctx, look.color, "M0 15L11 12L14 16L3 19ZM4 21L14 18L16 21L6 25Z");
              ink(ctx, "#fff6c5", "M0 15L11 12L7 15L1 17Z");
            }
          }
          ctx.translate(-11, -3);
          ctx.scale(0.62, 0.62);
          for (const [fill, d] of look.head) ink(ctx, fill, d);
        });
      }
      yield;
    }
  }
}

/** Keep the original crew's faces, hair, tool bag, crouches and uniforms.
 * These accessories follow the crown rather than the bottom of the cell. */
function workwear(ctx: Brush, look: ShiftLook, crouched: boolean) {
  const kit = look.id === "kit";
  ctx.save();
  ctx.translate(crouched ? (kit ? 71 : 69) : kit ? 65 : 68, crouched ? 72 : 34);
  if (kit) {
    ink(ctx, look.seam, "M-8 8L-6 1L2 -2L7 1L9 6L12 8L11 10L-8 10Z");
    ink(ctx, look.color, "M-7 8L-5 1L1 -1L6 1L7 6L12 8L3 7Z");
    ink(ctx, "#fff1bd", "M-4 6L-4 2L1 -1L0 3L-1 6L8 6L5 7Z");
  } else if (look.id === "dispatcher") {
    ink(ctx, "#122c39", "M-10 4L-3 -2L6 0L10 8L8 10L4 3L-4 3L-6 7L-4 11L-9 14L-12 9Z");
    ink(
      ctx,
      look.color,
      "M-8 3L-4 -1L4 0L7 3L-3 2ZM-11 5L-5 4L-3 10L-10 13ZM-8 11L3 14L6 12L8 15L2 16L-7 14Z",
    );
    ink(ctx, look.seam, "M-9 6H-6V10H-9Z");
    if (!crouched) {
      ink(ctx, "#22314a", "M-11 13L1 22L6 15L2 28L-2 30L-9 22Z");
      ink(ctx, look.color, "M-10 14L1 24L6 16L2 27H0Z");
      ink(ctx, "#fffaed", "M-2 26H4V33H-2Z");
    }
  } else if (look.id === "ren") {
    ink(ctx, "#14232e", "M-9 2L-2 -2L5 -1L9 4L7 7L3 2L-4 2L-5 5L-2 10L-7 14L-11 7Z");
    ink(ctx, look.color, "M-8 2L-3 -1L4 0L6 3L-2 1L-6 4ZM-10 5L-6 4L-3 7L-5 12L-9 10Z");
    ink(ctx, look.seam, "M-8 6H-5V9H-8Z");
  } else {
    ink(ctx, look.seam, "M-11 12L-10 3L-3 -2L6 0L9 6L2 10L0 16L-10 19L-14 16Z");
    ink(ctx, look.color, "M-12 13L-9 3L-3 -1L5 0L9 6L2 4L-3 8L-4 13L-1 15L-12 17Z");
    ink(ctx, "#f9e9ff", "M-10 9L-8 3L-3 0L3 1L-3 2Z");
  }
  ctx.restore();
}

// The far leg and near arm follow one half-cycle ahead. Each row is a
// contact, passing or airborne phase with knee, ankle, elbow and wrist.
const stride = [
  [76, 87, 80, 107, 57, 63, 65, 72],
  [72, 91, 65, 107, 62, 66, 73, 65],
  [66, 89, 50, 104, 69, 66, 80, 59],
  [58, 89, 41, 97, 76, 62, 85, 51],
  [66, 90, 46, 87, 72, 64, 82, 55],
  [79, 83, 66, 98, 64, 65, 76, 68],
] as const;

function runningPose(ctx: Brush, look: ShiftLook, standing: HTMLCanvasElement, phase: number) {
  const bob = [0, 2, -1][phase % 3]!;
  const near = stride[phase]!,
    far = stride[(phase + 3) % stride.length]!;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const line = (color: string, width: number, d: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  };
  const limb = (leg: boolean, back: boolean) => {
    const [kx, ky, ax, ay, ex, ey, wx, wy] = back ? far : near;
    const x = leg ? ax : wx,
      y = leg ? ay : wy;
    const joint = leg ? `${kx} ${ky}` : `${ex} ${ey}`;
    const d = `M${leg ? 63 : 67} ${(leg ? 73 : 53) + bob}L${joint}L${x} ${y}`;
    const shade = back ? "#202737" : "#354451";
    line("#10121c", leg ? 11 : 9, d);
    line(shade, leg ? 9 : 7, d);
    if (leg) {
      line(back ? look.seam : look.color, 2, `M62 ${74 + bob}L${kx} ${ky - 3}`);
      line("#0f1524", 3, `M${kx} ${ky + 2}L${x + 1} ${y}`);
      line("#637281", 2, `M${kx - 2} ${ky + 1}L${x - 3} ${y - 1}`);
      line("#162231", 5, `M${kx - 2} ${ky}l5 -1`);
      line(look.seam, 2, `M${kx} ${ky}l2 -1`);
      ctx.save();
      // The trailing boot leaves the ground toe down.
      ctx.translate(x, y);
      ctx.rotate(x < 49 ? 0.95 : x < 56 ? 0.42 : 0);
      ink(ctx, "#111621", "M-5 -6L4 -6L5 -1L10 1L10 5L-5 5Z");
      ink(ctx, "#634941", "M-4 -4L3 -4L3 0L9 2L8 3L-3 2Z");
      ink(ctx, "#b1976f", "M-3 -4L2 -5L2 -3L-3 -1ZM3 0L8 1L9 2L4 2Z");
      line(back ? look.seam : look.color, 2, "M-4 -6L3 -6");
      ctx.restore();
    } else {
      line(look.seam, 6, `M67 ${53 + bob}L${joint}`);
      line(back ? shade : look.color, 3, `M65 ${53 + bob}L${ex - 1} ${ey - 2}`);
      line(back ? "#8e5743" : "#c8815d", 4, `M${joint}L${x} ${y}`);
      line("#efb486", 1.3, `M${ex - 1} ${ey - 1}L${x - 1} ${y - 1}`);
      line("#101620", 5, `M${x} ${y}l1 -2`);
      line("#844e47", 2.5, `M${x} ${y - 1}l1 -1`);
    }
  };
  limb(true, true);
  limb(false, true);
  limb(true, false);
  ctx.save();
  ctx.translate(0, bob);
  ctx.translate(64, 73);
  ctx.rotate(0.18);
  ctx.translate(-64, -73);
  // Mask out the standing arms and everything below the belt. The torso
  // retains its actual seams and jacket color through the running cycle.
  ctx.clip(new Path2D("M52 31H80L73 55L72 73L62 76L54 72L56 54Z"));
  ctx.drawImage(standing, 0, 0);
  ctx.restore();
  limb(false, false);
}

export function paintCrew(ctx: Brush, crew: readonly ShiftLook[]) {
  const standing = paintSurface(size, size);
  crew.forEach((look, index) => {
    atCell(ctx, 6 + index * 3, () => workwear(ctx, look, false));
    atCell(ctx, 7 + index * 3, () => workwear(ctx, look, true));
    standing.context.clearRect(0, 0, size, size);
    standing.context.drawImage(ctx.canvas, 0, (index + 2) * size, size, size, 0, 0, size, size);
    for (let phase = 0; phase < RUN_FRAMES; phase++)
      atCell(ctx, runStart(crew.length) + index * RUN_FRAMES + phase, () =>
        runningPose(ctx, look, standing.canvas, phase),
      );
  });
}
