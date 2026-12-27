/** Wordless station art for the distant street. Only an existing screen's
 * public seed, proportions, hour and elapsed display time reach this reel. */
import { plate, type Artwork, type Spot } from "./catalog";
import { disc, flare, TAU, type Pen } from "./graphics";

type Frame = Spot | "ident";
const order: readonly Frame[] = ["vellum", "ratwire", "sunspit", "sleepwalk", "ident"];
const day: readonly Spot[] = ["sleepwalk", "vellum", "sunspit", "ratwire"];
const night: readonly Spot[] = ["vellum", "ratwire", "sleepwalk", "sunspit"];

export const glassSize = (tall: boolean) => (tall ? ([180, 341] as const) : ([480, 240] as const));

/** Stagger adjacent signs using the wall seed. The defacement
 * immediately follows the corporate hand. No timers, no strings to set. */
export function reel(n: number, tall: boolean, daylight: boolean) {
  const start = (daylight ? day : night)[(n + (tall ? (daylight ? 1 : 2) : 0)) % 4]!;
  const first = order.indexOf(start);
  const length = 6900 + (n % 9) * 281;
  return (ms: number) => {
    const show = order[(first + Math.floor(ms / length)) % order.length]!;
    const age = ms % length;
    // A narrow reflection runs across the glass, then nothing moves.
    const sweep = age > 1350 && age < 3550 ? Math.floor((age - 1350) / 160) : -1;
    return { show, sweep };
  };
}

/** Two linked rings and the slashes of the NC8 bug. Kept painted under
 * the glass so even an undecodable or late plate has a station. */
export function ident(c: Pen, w: number, h: number) {
  c.fillStyle = "#071e2b";
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h / 2);
  const u = Math.min(w, h);
  c.scale(u, u);
  c.transform(1, 0, -0.17, 1, 0, 0);
  c.fillStyle = "#e72724";
  c.fillRect(-0.58, -1, 1.05, 2);
  c.fillStyle = "#fff2d6";
  c.fillRect(0.53, -1, 0.07, 2);
  c.fillRect(0.66, -1, 0.03, 2);
  c.lineWidth = 0.126;
  c.strokeStyle = "#fff2d6";
  for (const y of [-0.183, 0.183]) {
    c.beginPath();
    c.ellipse(-0.05, y, 0.233, 0.19, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
}

function emblem(c: Pen, show: Spot) {
  if (show === "vellum") {
    c.fillStyle = "#ffe4a2";
    c.beginPath();
    c.moveTo(38, 68);
    c.lineTo(70, 68);
    c.lineTo(108, 155);
    c.lineTo(97, 179);
    c.closePath();
    c.moveTo(81, 68);
    c.lineTo(113, 68);
    c.lineTo(128, 104);
    c.lineTo(112, 130);
    c.closePath();
    c.moveTo(134, 68);
    c.lineTo(151, 68);
    c.lineTo(106, 166);
    c.fill();
  } else if (show === "sunspit") {
    c.save();
    c.translate(89, 120);
    disc(c, 0, 0, 57, "#ffeeba");
    disc(c, 0, 0, 48, "#ff5014");
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8);
      c.fillStyle = "#ffecb0";
      c.fillRect(-3, 0, 6, 75);
    }
    disc(c, 0, 0, 12, "#fff5db");
    c.restore();
  } else {
    disc(c, 92, 122, 50, "#c0ffff");
    disc(c, 115, 103, 48, "#0e1132");
    flare(c, 144, 57, 31, "#ed95fa");
    flare(c, 63, 46, 14, "#fffdeb");
    flare(c, 105, 115, 22, "#fffdeb");
  }
}

export function billboard(
  c: Pen,
  art: Artwork,
  show: Frame,
  sweep: number,
  tall: boolean,
  daylight: boolean,
  rim: string,
) {
  const [w, h] = glassSize(tall);
  const product = show === "ratwire" ? "vellum" : show;
  const hero =
    product !== "ident" &&
    art.get(
      tall ? "/images/night-city-broadcast/" + product + "-tower.webp" : plate(product, true),
    );
  const pirate = show === "ratwire" && art.get(plate("ratwire", true));
  if (!hero) ident(c, w, h);
  else {
    if (tall) c.drawImage(hero, -6, 0, 192, h);
    else {
      // Preserve the pen tip and the entire silhouette against the bezel.
      c.drawImage(hero, 0, 0, w, h);
      emblem(c, product);
    }
    if (pirate) {
      c.fillStyle = "#0a0f207d";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#daff13";
      c.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.lineWidth = i % 2 ? 11 : 5;
        c.moveTo(-8, h * 0.88 - i * 24);
        c.lineTo(w + 6, h * 0.61 - i * 30);
        c.stroke();
      }
      if (tall) c.drawImage(pirate, -3, 68, 187, 187);
      else c.drawImage(pirate, 52, -13, 270, 270);
    }
  }
  // Glass, never a strip of possible text or a tactical indicator.
  // The bezel's own coloured tubes are the ones already lighting the wall.
  c.strokeStyle = rim + (daylight ? "55" : "99");
  c.lineWidth = 8;
  c.strokeRect(0, 0, w, h);
  c.fillStyle = rim + "15";
  c.fillRect(0, 0, w, h);
  const x = sweep === -1 ? -30 : (sweep / 13) * (w + (2 * h) / 3) - h / 3;
  const shine = c.createLinearGradient(x, 0, x + h / 3, h / 8);
  shine.addColorStop(0, "#fff0");
  shine.addColorStop(0.65, daylight ? "#dcffff44" : "#dcffff28");
  shine.addColorStop(0.67, "#ffffff0c");
  shine.addColorStop(1, "#fff0");
  c.fillStyle = shine;
  c.fillRect(0, 0, w, h);
  c.fillStyle = daylight ? "#07162928" : "#04032815";
  for (let y = 0; y < h; y += 12) c.fillRect(0, y, w, 3);
}
