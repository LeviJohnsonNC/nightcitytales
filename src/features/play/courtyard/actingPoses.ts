import type Phaser from "phaser";
import type { ShiftLook } from "../lastCallAppearance";
import type { ActingBeat } from "../combatBeat";
import { WALK_FRAME_MS } from "./characterAnimation";
import { CHARACTER_FRAME } from "./sceneArtMetrics";
import { paintSurface, uploadPoses } from "./staticTexture";

// Three-quarter views registered to a common planted foot. Positions in the
// arm table are elbow and wrist pairs, far then near. The palm opens during
// speech, comes up to the ear for radio and clears the shoulder on surrender.
const gestures = {
  ready: [48, 62, 42, 72, 80, 64, 71, 73],
  pause: [46, 60, 45, 73, 79, 62, 61, 60],
  offer: [45, 62, 36, 56, 71, 62, 56, 57],
  speak: [44, 59, 31, 50, 75, 62, 63, 68],
  point: [43, 54, 27, 48, 77, 64, 66, 62],
  radio: [47, 62, 46, 73, 82, 54, 69, 43],
  up: [43, 54, 37, 39, 89, 54, 91, 38],
  back: [45, 58, 35, 46, 85, 56, 89, 44],
  hold: [49, 63, 54, 55, 75, 64, 59, 61],
  stepLeft: [44, 59, 34, 54, 87, 62, 82, 73],
  passLeft: [50, 62, 42, 65, 81, 64, 70, 73],
  stepRight: [63, 61, 55, 71, 65, 63, 49, 56],
  passRight: [50, 62, 41, 67, 75, 64, 66, 70],
} as const;
type Pose = keyof typeof gestures;
const poses = Object.keys(gestures) as Pose[];

export function actingCell(beat: ActingBeat | undefined, elapsed: number) {
  let pose: Pose = "ready";
  const start = elapsed < 130;
  if (beat?.kind === "withdraw") pose = start || elapsed > 600 ? "back" : "up";
  else if (beat?.kind === "signal" || beat?.kind === "escape") pose = start ? "pause" : "radio";
  else if (beat?.kind === "divert" || beat?.kind === "intercept") pose = start ? "radio" : "point";
  else if (beat?.kind === "recover" || beat?.kind === "handoff")
    pose = elapsed < 300 ? "hold" : "offer";
  else if (beat?.kind === "doubt") pose = elapsed < 340 ? "back" : "pause";
  else if (beat?.kind === "carry") pose = "hold";
  else if (beat)
    pose = start || elapsed > 1250 ? "pause" : elapsed < 510 || elapsed > 840 ? "speak" : "offer";
  return poses.indexOf(pose);
}

const stride = ["stepLeft", "passLeft", "stepRight", "passRight"] as const;
export function strideCell(elapsed: number) {
  return poses.indexOf(stride[Math.floor(Math.max(0, elapsed) / WALK_FRAME_MS) % stride.length]!);
}

export function costumeKey(look: ShiftLook) {
  return "acting-" + look.id + (look.trim ?? "");
}

/** One small sheet per costume. No readback, asset fetch, filter or per-tick
 * painting. The original impact and combat sheets share its pivot. */
export function createActingAtlas(scene: Phaser.Scene, look: ShiftLook) {
  const key = costumeKey(look);
  if (scene.textures.exists(key)) return;
  const size = CHARACTER_FRAME.size;
  const { canvas, context: ctx } = paintSurface(poses.length * size, size);
  poses.forEach((pose, i) => {
    ctx.save();
    ctx.translate(size * i, 0);
    paintGesture(ctx, look, pose);
    ctx.restore();
  });
  uploadPoses(scene, key, canvas, size);
}

// Shape language follows the initiative insignia. A cutaway coat, hanging
// lanyard, flared pauldrons and a long scarf break the outline at board scale.
export function paintGesture(c: CanvasRenderingContext2D, look: ShiftLook, pose: Pose) {
  const { id, color, seam } = look,
    trim = look.trim ?? color;
  const plate = id === "arc" || id === "chief" || id === "enforcer";
  const coat = id === "runner" || id === "cross" || id === "lookout";
  const messenger = id === "dispatcher";
  const outline = "#080e1b",
    steel = "#638195",
    light = "#f5f5da";
  const draw = (fill: string, d: string) => {
    c.fillStyle = fill;
    c.fill(new Path2D(d));
  };
  const line = (stroke: string, w: number, d: string) => {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  };
  c.lineJoin = "round";
  c.lineCap = "round";
  const [fx, fy, fw, fh, nx, ny, nw, nh] = gestures[pose];
  const arm = (near: boolean) => {
    const [x, y, u, v] = near ? ([nx, ny, nw, nh] as const) : ([fx, fy, fw, fh] as const);
    const a = near ? 74 : 54;
    const upper = "M" + a + " 52L" + x + " " + y,
      lower = "M" + x + " " + y + "L" + u + " " + v;
    line(outline, 12, upper);
    line(near ? seam : "#2c3249", 9, upper);
    line(near ? color : steel, 2, "M" + (a - 2) + " 51L" + (x - 2) + " " + (y - 1));
    line(outline, 10, lower);
    line(near ? "#395466" : "#29344a", 7, lower);
    line(near ? trim : color, 2, "M" + (x - 1) + " " + (y - 2) + "L" + u + " " + (v - 2));
    c.save();
    c.translate(u, v);
    c.rotate(Math.atan2(v - y, u - x));
    draw(outline, "M-3 -5H4L7 -2V2L4 4H-3Z");
    draw(steel, "M-2 -4H3L5 -1H-2Z");
    draw(trim, "M-4 -5H-2V4H-4Z");
    if (pose === "up" || pose === "back" || (!near && (pose === "speak" || pose === "offer"))) {
      draw("#f2b289", "M1 -3L5 -5L5 -3L10 -2L9 2L2 3Z");
      line(outline, 0.8, "M6 0H10");
    }
    if (!near && pose === "point") line(light, 2.6, "M3 1H12");
    c.restore();
  };
  const stepping = pose === "stepLeft" || pose === "stepRight";
  const passing = pose === "passLeft" || pose === "passRight";
  if (stepping || passing) {
    // Opposite arm and leg reach together. In the passing cell only
    // the loaded leg is straight, the other boot clears the floor.
    function leg(near: boolean, forward: boolean) {
      const x = near ? 69 : 58;
      const knee = x + (stepping ? (forward ? -12 : 1) : forward ? -12 : -2);
      const heel = x + (stepping ? (forward ? -17 : 16) : forward ? 9 : 0);
      const y = (near ? 106 : 103) - (passing && forward ? 8 : 0);
      const path = "M" + x + " 71L" + knee + " 88L" + heel + " " + y;
      line(outline, 13, path);
      line(near ? "#465069" : "#253345", 9, path);
      line(near ? trim : steel, 3, "M" + (knee - 4) + " 86l6 2");
      line(steel, 2, "M" + (knee - 2) + " 92L" + (heel - 2) + " " + (y - 2));
      line(outline, 8, "M" + heel + " " + y + "l-11 2");
      line(near ? light : steel, 2, "M" + (heel - 10) + " " + y + "h6");
    }
    const left = pose === "stepLeft" || pose === "passLeft";
    leg(false, !left);
    leg(true, left);
  } else {
    // A planted far boot and a braced near knee. Dark ankle gaps keep the
    // limbs separate over warm floors as well as the emergency light.
    draw(outline, "M53 67L68 69L62 88L52 106L44 109L32 108L34 103L43 100L47 80Z");
    draw("#324154", "M54 72L63 76L58 88L51 100L45 99L50 82Z");
    draw(steel, "M53 73L59 74L50 85L46 99L44 99L48 81ZM34 105L44 101L46 104Z");
    draw(seam, "M49 85L59 88L56 94L47 92Z");
    draw(outline, "M57 72L74 67L82 89L80 110L70 112L57 111L58 107L68 103L66 90Z");
    draw("#465069", "M62 76L73 73L79 89L71 94L68 87Z");
    draw("#252b40", "M71 91L79 90L77 104L71 104Z");
    draw(steel, "M63 77L68 76L72 88L69 89ZM71 93L74 92L73 102L70 101ZM59 108L68 104L72 108Z");
    draw(trim, "M73 75L76 77L80 88L78 89ZM69 88L78 87L78 90L70 91ZM70 101L78 100L78 102L70 104Z");
    draw(light, "M77 92L79 91L78 98L76 99ZM65 109L71 108L71 110H63Z");
  }
  c.save();
  c.translate(64, passing ? 69 : 71);
  c.rotate(
    stepping || passing
      ? -0.14
      : pose === "pause"
        ? 0.09
        : pose === "point" || pose === "offer"
          ? -0.12
          : pose === "back"
            ? 0.14
            : 0,
  );
  c.translate(-64, -71);
  if (coat) {
    draw(outline, "M59 52L78 50L89 81L96 90L77 85L73 75L53 79Z");
    draw(seam, "M67 59L76 55L90 87L78 82Z");
    draw(trim, "M76 57L87 79L79 75ZM79 80L90 85L92 88L78 83Z");
  }
  arm(false);
  draw(outline, "M49 48L63 42L75 45L82 53L72 68L77 77L61 80L48 73L51 65L46 59Z");
  draw(messenger ? "#dadbcc" : "#283043", "M50 50L63 45L75 49L69 67L55 70L50 59Z");
  draw(seam, "M49 52L55 50L58 68L52 67ZM62 63L71 48L78 52L70 72L62 72Z");
  draw(color, "M49 50L54 49L54 60L51 57ZM63 64L68 48L72 51L65 66Z");
  draw("#9aabb0", "M56 57L65 54L62 58L56 60ZM57 62L63 60L62 63L57 65Z");
  draw("#131724", "M49 68L72 66L74 73L52 76Z");
  draw(steel, "M51 69H60V73H51ZM63 68H70V72H63Z");
  draw(trim, "M52 69H57V71H52ZM65 68H69V70H65Z");
  if (messenger || id === "kit") {
    draw("#192431", "M55 45L78 66L84 65L88 81L74 84L71 71L50 49Z");
    draw(trim, "M55 47L76 67L74 68L53 49ZM74 70L83 68L85 75L75 77Z");
    draw(light, "M52 52L55 50L59 61L55 60ZM54 60H60V67H54Z");
  }
  if (id === "lookout" || id === "crest") {
    draw(outline, "M59 45L84 49L104 44L99 52L110 57L81 58L65 54Z");
    draw(trim, "M62 47L82 51L101 47L93 53L107 55L79 56Z");
    draw(light, "M67 49L79 53L91 51L81 55Z");
  }
  arm(true);
  if (plate) {
    draw(outline, "M65 48L78 42L88 47L91 58L77 64L67 59Z");
    draw(seam, "M68 50L78 44L86 48L89 57L78 61L70 57Z");
    draw(id === "arc" ? light : color, "M68 49L79 44L86 48L85 52L79 50L69 54Z");
    draw(trim, "M74 57L88 53L87 56L78 60Z");
    draw(light, "M76 46L80 44L86 48L85 49Z");
  } else {
    draw(outline, "M66 48L78 45L84 56L74 61L67 57Z");
    draw(seam, "M68 49L76 46L82 55L75 59L69 56Z");
    draw(
      trim,
      id === "cross"
        ? "M69 49L75 51L79 47L81 50L78 53L82 56L79 58L75 55L71 58L69 56L72 53Z"
        : "M68 49L77 46L80 50L72 53ZM72 55L80 52L81 54L75 57Z",
    );
  }
  draw(outline, "M43 45L57 50L72 37L80 38L74 50L64 56L49 53Z");
  draw(color, "M46 46L59 51L76 39L73 45L61 54L49 51Z");
  c.translate(59, 42);
  c.rotate(pose === "pause" ? 0.21 : pose === "back" ? -0.22 : pose === "speak" ? -0.12 : 0);
  c.scale(0.62, 0.62);
  c.translate(-16, -16);
  for (const [fill, d] of look.head) draw(fill, d);
  if (look.trim) draw(trim, "M16 3L22 4L27 10L22 8L18 9L13 7Z");
  c.restore();
}
