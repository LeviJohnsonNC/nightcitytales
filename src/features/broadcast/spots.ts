import { plate, type Artwork, type Spot } from "./catalog";
import { TAU, clamp, disc, ease, flare, heavy, label, mono, type Pen } from "./graphics";

const ivory = "#fff2d6",
  gold = "#ffd488",
  ink = "#07141f",
  acid = "#e0fa12";
const licence = "Signature rights retained by Vellum.";

/** A contract belt passes a stationary nib. Shift the stock, not the hand.
 * Each stroke ends at the pen tip even while the close camera pulls out. */
function signatures(c: Pen, t: number) {
  const travel = 410 * t + 90;
  c.save();
  c.translate(675, 617);
  c.transform(1, 0, -0.7, 0.49, 0, 0);
  c.beginPath();
  c.rect(-760, -100, 761, 180);
  c.clip();
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(i * 300 - (travel % 300) - 600, 0);
    c.strokeStyle = "#ffa1408c";
    c.lineWidth = 2;
    c.strokeRect(0, -73, 284, 123);
    c.fillStyle = "#fde9c77a";
    for (let j = 0; j < 4; j++) c.fillRect(8, 14 + j * 8, 65 + (j % 3) * 65, 2);
    c.strokeStyle = gold;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(25, -23);
    c.bezierCurveTo(-4, -63, 84, -115, 61, -20);
    c.bezierCurveTo(47, 45, 126, -115, 105, -53);
    c.bezierCurveTo(75, 20, 125, 3, 168, -35);
    c.bezierCurveTo(93, 54, 222, -88, 199, -28);
    c.lineTo(248, -51);
    c.bezierCurveTo(264, -29, 120, 12, 42, 4);
    c.lineTo(278, -5);
    c.stroke();
    c.restore();
  }
  c.restore();
  flare(c, 675, 617, 8 + 6 * Math.cos(t * 11), ivory);
}

function vellum(c: Pen, photo: HTMLImageElement | null, t: number, small: boolean) {
  c.fillStyle = "#2d0005";
  c.fillRect(0, 0, 1280, 720);
  if (!photo) disc(c, 860, 322, 315, "#e02414");
  c.save();
  // Macro shot, then the wide product reveal.
  const shot = t < 1.38 ? 1.84 - t * 0.23 : 1;
  c.translate(675, 582);
  c.scale(shot, shot);
  c.translate(-675, -582);
  if (photo) c.drawImage(photo, 0, 0, 1280, 720);
  signatures(c, t);
  // The gilt ferrule and chrome finger catch a single narrow light.
  // The specular travels down the barrel into the nib, then goes dark.
  if (photo && t > 1.8 && t < 4.9) {
    const v = (t - 1.8) / 3.1;
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = Math.sin(v * Math.PI) * 0.74;
    const x = 981 - v * 303,
      y = 105 + v * 502;
    flare(c, x, y, 10 + Math.cos(v * 12) * 5, "#ffdb9b");
    const glow = c.createRadialGradient(x, y, 0, x, y, 33);
    glow.addColorStop(0, "#ffb553b3");
    glow.addColorStop(1, "#ff9d1500");
    c.fillStyle = glow;
    c.fillRect(x - 33, y - 33, 66, 66);
  }
  c.restore();
  const reveal = ease((t - 1.38) / 0.82);
  c.save();
  c.translate(0, (1 - reveal) * 32);
  if (t < 1.38) {
    label(c, "Sign here.", 72, 360, "italic 108px Georgia, serif", ivory, -2);
  } else {
    const rule = c.createLinearGradient(70, 0, 480, 0);
    rule.addColorStop(0, "#ce863f");
    rule.addColorStop(clamp((t - 1) / 7), "#fff8db");
    rule.addColorStop(1, "#e2925e");
    c.fillStyle = rule;
    c.beginPath();
    c.moveTo(75, 134);
    c.lineTo(104, 134);
    c.lineTo(139, 210);
    c.lineTo(129, 231);
    c.closePath();
    c.moveTo(116, 134);
    c.lineTo(145, 134);
    c.lineTo(160, 167);
    c.lineTo(149, 188);
    c.closePath();
    c.moveTo(167, 134);
    c.lineTo(180, 134);
    c.lineTo(138, 225);
    c.closePath();
    c.fill();
    c.fillRect(76, 362, 404 * reveal, 2);
    label(c, "VELLUM", 68, 336, "100px Georgia, serif", ivory, 1, 460);
    if (!small) label(c, "EXECUTIVE CYBERHAND", 76, 405, `bold 24px ${mono}`, gold, 4);
    const first = ease((t - 2.4) / 0.65),
      second = ease((t - 3.18) / 0.65);
    c.globalAlpha = first;
    label(c, "Your name.", 76, 493, "italic 53px Georgia, serif", ivory);
    c.globalAlpha = second;
    label(c, "On everything.", 76, 549, "italic 53px Georgia, serif", ivory);
    if (!small) label(c, licence, 76, 681, `24px ${mono}`, ivory, 0, 530);
  }
  c.restore();
}

function sunspit(c: Pen, photo: HTMLImageElement | null, t: number, small: boolean) {
  c.fillStyle = "#06dbe1";
  c.fillRect(0, 0, 1280, 720);
  if (photo) c.drawImage(photo, 0, 0, 1280, 720);
  const burst = ease(t / 0.95);
  c.save();
  c.translate(969, 348);
  // Graphic cut through the reactor aperture.
  if (!photo || t < 0.95) {
    c.fillStyle = "#ffba13";
    c.beginPath();
    c.rect(-980, -360, 1300, 740);
    c.arc(0, 0, photo ? 1120 * burst : 0, 0, TAU, true);
    c.fill("evenodd");
  }
  c.rotate(t * 0.34);
  for (let i = 0; i < 32; i++) {
    c.rotate(TAU / 32);
    c.fillStyle = i % 2 ? "#fff7bb" : "#fffded85";
    c.fillRect(180 + 8 * Math.cos(i + t * 2), -2, i % 4 ? 18 : 44, i % 4 ? 3 : 6);
  }
  if (!photo) {
    disc(c, 0, 0, 164, "#ff6300");
    disc(c, 0, 0, 135, "#ffba13");
    flare(c, 0, 0, 127, ivory);
  }
  c.restore();
  // Curved ballistic spray. Repeated droplets are out of phase.
  for (let i = 1; i <= 40; i++) {
    const p = (t * 0.55 + i * 0.217) % 1;
    const x = 920 + (i % 2 ? 1 : -1) * (245 + (230 + (i % 5) * 56) * p);
    const y = 460 - 4 * p * (1 - p) * (290 + (i % 9) * 53) + p * p * 275;
    const radius = (4 + (i % 13)) * (1 - p * 0.36);
    disc(c, x, y, radius, i % 3 ? "#ff7804bf" : "#ffefbaaf");
    disc(c, x - radius * 0.25, y - radius * 0.45, radius * 0.27, "#fffee7");
  }
  c.save();
  c.translate(56, 0);
  c.transform(1, -0.094, -0.155, 1, 0, 0);
  const punch = ease((t - 0.09) / 0.55);
  c.translate(-460 * (1 - punch), 0);
  const block = (text: string, x: number, y: number, w: number) => {
    c.font = `1000 197px ${heavy}`;
    c.letterSpacing = "-10px";
    c.strokeStyle = ink;
    c.lineJoin = "round";
    c.lineWidth = 18;
    c.strokeText(text, x + 7, y + 12, w);
    c.strokeStyle = ivory;
    c.lineWidth = 13;
    c.strokeText(text, x, y, w);
    c.fillStyle = "#f33b09";
    c.fillText(text, x, y, w);
    c.letterSpacing = "0px";
  };
  block("SUN", 72, 299, 376);
  block("SPIT", 70, 457, 406);
  c.fillStyle = ink;
  c.fillRect(92, 488, 357, 52);
  label(c, "CITRUS SODA", 114, 527, `1000 37px ${heavy}`, ivory, 4, 310);
  c.restore();
  if (!small) {
    c.save();
    c.globalAlpha = ease((t - 3.2) / 0.6);
    label(c, "Contains no sun.", 68, 636, `bold 30px ${mono}`, ink);
    c.restore();
  }
}

function sleepwalk(c: Pen, photo: HTMLImageElement | null, t: number, small: boolean) {
  c.fillStyle = "#090b28";
  c.fillRect(0, 0, 1280, 720);
  if (photo) c.drawImage(photo, 0, 0, 1280, 720);
  // Two spindles feeding a real length of tape.
  for (const x of [800, 946]) {
    c.save();
    c.translate(x, 305);
    c.rotate(t * (x === 800 ? 1.8 : 1.4));
    disc(c, 0, 0, 16, "#11112d");
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      c.fillStyle = "#dcddea";
      c.fillRect(12, -2, 6, 4);
    }
    c.restore();
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 95; i++) {
    const a = i * 2.4,
      r = 54 + 700 * ((t * 0.086 + i * 0.14) % 1);
    const x = 872 + Math.cos(a) * r,
      y = 305 + Math.sin(a) * r * 0.68;
    if (x < 410 && y > 120 && y < 570) continue;
    if (i % 8) disc(c, x, y, 1 + (i % 3) * 0.65, "#6dbccf88");
    else flare(c, x, y, 4 + 8 * (1 + Math.sin(i + t * 1.8)), "#ffd8fe");
  }
  // Twin eyespots breathe at the same slow rate.
  for (const x of [581, 1163]) {
    const glow = c.createRadialGradient(x, 193, 0, x, 193, 94);
    glow.addColorStop(0, `rgba(250,112,189,${0.23 + 0.18 * Math.cos(t * 1.6)})`);
    glow.addColorStop(1, "#ff60cb00");
    c.fillStyle = glow;
    c.fillRect(x - 95, 98, 190, 190);
  }
  c.restore();
  c.save();
  c.translate(59, 0);
  c.globalAlpha = 0.6 + 0.4 * ease(t / 0.9);
  const font = "italic 124px Georgia, serif";
  for (let j = 4; j >= 0; j--) {
    const drift = j * (2.3 + 6 * (1 - ease(t / 2)));
    const col = j === 0 ? "#f2fcff" : j === 1 ? "#ee8ed7" : "#6367e166";
    label(c, "Sleep", drift, 309 + drift, font, col, -4, 353);
    label(c, "walk", 72 + drift, 411 + drift, font, col, -4, 316);
  }
  flare(c, 373, 229, 31 + 6 * Math.sin(t * 2), "#fbceff");
  label(c, "DREAM CASSETTES", 15, 493, `bold 26px ${mono}`, "#adf8ff", 5, 375);
  if (!small) {
    c.globalAlpha = ease((t - 2) / 1.2);
    label(c, "SIDE B", 15, 594, `bold 22px ${mono}`, "#ffaddd", 4);
    label(c, "Somebody else’s summer.", 15, 641, "italic 36px Georgia, serif", "#fff3e8");
  }
  c.restore();
}

/** Ratwire steals only the sponsor's plate. Neither this routine nor a public
 * billboard takes text, IDs or an edition. */
function ratwire(c: Pen, art: Artwork, t: number, small: boolean) {
  vellum(c, art.get(plate("vellum", small)), 5.6, false);
  const rat = art.get(plate("ratwire", small));
  if (t < 0.76) return;
  c.save();
  // Tape dropouts run through separate strips, never a whole-field flash.
  for (let i = 0; i < 12; i++) {
    const y = (i * 191 + t * 48) % 720,
      h = i % 3 === 0 ? 7 : 2;
    c.fillStyle = i % 3 ? "#0b0d12af" : "#ff70cb8c";
    c.fillRect((i % 5) * 106, y, 627, h);
    c.fillStyle = "#b5ffff8a";
    c.fillRect(766, y + 2, 350, h);
  }
  const paint = ease((t - 0.76) / 0.48);
  c.globalAlpha = paint;
  c.fillStyle = "#150c1694";
  c.fillRect(0, 0, 1280, 720);
  c.save();
  c.translate(26, 125);
  c.rotate(-0.083);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(678, 18);
  c.lineTo(613, 495);
  c.lineTo(16, 463);
  c.fill();
  c.fillStyle = acid;
  c.fillRect(39, -62, 310, 69);
  label(c, "RATWIRE", 53, -9, `italic 1000 54px ${heavy}`, ink, -1, 281);
  label(c, "WHO OWNS", 39, 147, `italic 1000 113px ${heavy}`, ivory, -4, 560);
  label(c, "YOUR", 39, 270, `italic 1000 155px ${heavy}`, ivory, -4, 416);
  label(c, "NAME?", 39, 404, `italic 1000 168px ${heavy}`, acid, -6, 537);
  c.restore();
  if (rat) c.drawImage(rat, 625 + 44 * (1 - paint), 50, 628, 628);
  c.fillStyle = ink;
  c.fillRect(32, 601, 641, 83);
  label(c, licence, 58, 654, `bold 31px ${mono}`, ivory, 0, 593);
  c.lineCap = "round";
  c.strokeStyle = acid;
  for (let i = 0; i < 2; i++) {
    const arc = ease((t - 1.53 - i * 0.37) / 0.64);
    c.lineWidth = i === 0 ? 7 : 3;
    c.beginPath();
    c.ellipse(353, 642, 333 - i * 10, 53 + i * 9, i ? -0.034 : 0.018, -0.56, -0.56 + TAU * arc);
    c.stroke();
  }
  c.restore();
}

export function spot(c: Pen, art: Artwork, name: Spot, t: number, small: boolean) {
  switch (name) {
    case "vellum":
      return vellum(c, art.get(plate(name, small)), t, small);
    case "sunspit":
      return sunspit(c, art.get(plate(name, small)), t, small);
    case "sleepwalk":
      return sleepwalk(c, art.get(plate(name, small)), t, small);
    case "ratwire":
      return ratwire(c, art, t, small);
  }
}
