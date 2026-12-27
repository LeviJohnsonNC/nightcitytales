import { type Artwork } from "./catalog";
import { dayLabel, type Programme } from "./feed";
import { TAU, disc, ease, glass, heavy, label, mono, type Pen } from "./graphics";
import { spot } from "./spots";

const red = "#ef302a",
  paper = "#fbf5e8",
  black = "#0b151c";
function bug(c: Pen, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -0.12, 1, 0, 0);
  c.fillStyle = red;
  c.fillRect(0, 0, 202, 86);
  label(c, "NC8", 12, 69, `1000 74px ${heavy}`, "#fff", -5, 172);
  c.fillStyle = paper;
  c.fillRect(209, 0, 9, 86);
  c.fillRect(224, 0, 4, 86);
  c.restore();
}

function traffic(c: Pen, art: Artwork, p: Extract<Programme, { show: "traffic" }>, t: number) {
  c.fillStyle = black;
  c.fillRect(0, 0, 1280, 720);
  // Reuse the two halves of the public After Dark skyline. Never a backdrop
  // for a story. The mild pan stays strictly inside the selected half.
  const city = art.get("/images/after-dark/" + p.view + ".webp");
  if (city) {
    const h = city.height / 2;
    c.drawImage(city, 18 + t * 11, p.daylight ? h : 0, (h * 16) / 9 - 17, h - 10, 0, 0, 1280, 720);
  }
  const x = -250 + t * 239,
    y = 385 - t * 16;
  c.save();
  c.translate(x, y);
  c.rotate(-0.067);
  const wake = c.createLinearGradient(-230, 0, 0, 0);
  wake.addColorStop(0, "#67feff00");
  wake.addColorStop(1, "#72fff9");
  c.fillStyle = wake;
  c.fillRect(-230, 4, 225, 3);
  c.fillStyle = black;
  c.beginPath();
  c.moveTo(0, 10);
  c.lineTo(-8, -13);
  c.lineTo(26, -6);
  c.lineTo(73, -6);
  c.lineTo(96, 7);
  c.lineTo(46, 13);
  c.fill();
  c.fillStyle = "#aae5e5";
  c.fillRect(42, -3, 30, 4);
  disc(c, 2, 5, 4, "#ff5f45");
  c.restore();
  bug(c, 70, 52);
  c.fillStyle = black;
  c.fillRect(58, 554, 554, 106);
  c.fillStyle = red;
  c.fillRect(58, 554, 15, 106);
  label(c, "TRAFFIC CAM", 99, 629, `1000 67px ${heavy}`, paper, -1, 485);
}

/** Abstract rotating wire cage in the studio. No maps or incident footage. */
function studio(c: Pen, t: number) {
  c.fillStyle = paper;
  c.fillRect(0, 0, 1280, 720);
  c.fillStyle = black;
  c.fillRect(0, 0, 1280, 119);
  c.fillStyle = red;
  c.fillRect(0, 119, 1280, 10);
  c.beginPath();
  c.moveTo(1116, 0);
  c.lineTo(1280, 0);
  c.lineTo(1280, 720);
  c.lineTo(943, 720);
  c.fill();
  c.save();
  c.translate(1247, 413);
  c.rotate(0.39);
  const r = 253;
  disc(c, 0, 0, r, black);
  c.strokeStyle = "#ff5142";
  c.lineWidth = 2;
  for (let k = 0; k < 19; k++) {
    const a = (k / 19) * Math.PI + t * 0.19;
    c.beginPath();
    c.ellipse(0, 0, Math.abs(Math.sin(a)) * r, r, 0, 0, TAU);
    c.stroke();
  }
  for (let i = -10; i <= 10; i++) {
    const y = i * 23,
      span = Math.sqrt(r * r - y * y);
    c.fillStyle = "#fd6256";
    c.fillRect(-span, y, span * 2, 2);
  }
  c.strokeStyle = black;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(0, 0, r + 17, 0, TAU);
  c.stroke();
  c.rotate(-t * 0.17);
  for (let i = 0; i < 64; i++) {
    c.rotate(TAU / 64);
    c.fillStyle = black;
    c.fillRect(r + 23, 0, i % 8 === 0 ? 36 : 10, 3);
  }
  c.restore();
  c.fillStyle = black;
  c.fillRect(0, 615, 1280, 105);
  c.fillStyle = red;
  c.fillRect(0, 615, 24 + 190 * ease(t / 0.8), 105);
  bug(c, 53, 17);
  label(c, "CITY DESK", 315, 86, `1000 66px ${heavy}`, paper, 1, 485);
}

function wallHeadline(c: Pen, p: Extract<Programme, { show: "desk" }>) {
  const { item } = p;
  label(c, item.kicker, 60, 211, `bold 50px ${mono}`, "#bc1d18", 3, 855);
  let size = 105,
    lines: string[] = [];
  do {
    c.font = `1000 ${size}px ${heavy}`;
    lines = [];
    for (const word of item.headline.split(" ")) {
      const last = lines.at(-1);
      if (!last || c.measureText(last + " " + word).width > 861) lines.push(word);
      else lines[lines.length - 1] = last + " " + word;
    }
    if (lines.length * size <= 362 || size <= 33) break;
    size -= 4;
  } while (size >= 30);
  // A distant receiver can only carry the headline. Never abbreviate
  // a long one into a different assertion. Inspect for the full cutting.
  c.fillStyle = black;
  if (lines.length * size <= 362)
    lines.forEach((line, i) => c.fillText(line, 56, 236 + size * (i + 0.93), 869));
  else label(c, "SCREAMSHEET", 56, 443, `1000 92px ${heavy}`, black, 0, 860);
  label(c, p.archive ? "ARCHIVE" : "IN PRINT", 27, 680, `bold 33px ${mono}`, "#fff", 1, 163);
  label(
    c,
    [dayLabel(item.day), item.placeName].filter(Boolean).join("  /  "),
    248,
    682,
    `bold 41px ${mono}`,
    paper,
    0,
    975,
  );
}

export function paintFrame(c: Pen, art: Artwork, programme: Programme, t: number, small: boolean) {
  c.save();
  try {
    c.setTransform(c.canvas.width / 1280, 0, 0, c.canvas.height / 720, 0, 0);
    if (programme.show === "desk") {
      studio(c, t);
      // In the viewer the print is real, selectable type over the studio.
      if (small) wallHeadline(c, programme);
    } else if (programme.show === "traffic") traffic(c, art, programme, t);
    else spot(c, art, programme.show, t, small);
    if (programme.show !== "desk") glass(c);
  } finally {
    c.restore();
  }
}
