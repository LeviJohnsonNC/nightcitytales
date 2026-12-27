/** Master coordinates for the 16:9 feed. Street panels have their own crops. */
export type Pen = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
export const mono = '"IBM Plex Mono", "Courier New", monospace';
export const heavy = '"Arial Black", "Archivo", Arial, sans-serif';

export function label(
  c: Pen,
  words: string,
  x: number,
  y: number,
  font: string,
  color: string,
  tracking = 0,
  width = 1280,
) {
  c.font = font;
  c.letterSpacing = tracking + "px";
  c.fillStyle = color;
  c.fillText(words, x, y, width);
  c.letterSpacing = "0px";
}

export function disc(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

export function flare(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      length = i % 2 ? r * 0.18 : r;
    c.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
  }
  c.closePath();
  c.fill();
}

/** A narrow reflection on the television glass. */
export function glass(c: Pen) {
  const rim = c.createLinearGradient(0, 0, 970, 720);
  rim.addColorStop(0, "#ffffff16");
  rim.addColorStop(0.3, "#ffffff04");
  rim.addColorStop(0.301, "#ffffff00");
  rim.addColorStop(1, "#0008191c");
  c.fillStyle = rim;
  c.fillRect(0, 0, 1280, 720);
}
