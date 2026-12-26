import type { Wardrobe } from "@/engine/homeRoom/wardrobe";

export type Print = Exclude<Wardrobe["print"], "signature" | "none">;
/** Two screen-print plates, ink and reflective foil. The mirror uses the
 * actual cutting paths from the jacket. 100 by 100, even-odd fill. */
export const PRINTS: Record<Print, readonly [string, string]> = {
  jackal: [
    "M4 6 36 23 45 20 50 32 55 20 64 23 96 6 87 44 94 61 77 54 74 67 59 85 57 91 43 91 41 85 26 67 23 54 6 61 13 44Z M14 16 20 33 32 28Z M86 16 80 33 68 28Z M14 40 39 46 47 65 36 58 29 45Z M86 40 61 46 53 65 64 58 71 45Z M39 74 50 79 61 74 55 84 45 84Z",
    "M19 39 40 45 44 54 29 48Z M81 39 60 45 56 54 71 48Z M47 35 50 29 53 35 50 53Z M11 64 23 59 29 76Z M89 64 77 59 71 76Z M42 94H58L50 99Z",
  ],
  wings: [
    "M2 16 36 31 45 54 22 43 10 31 32 39 9 26Z M98 16 64 31 55 54 78 43 90 31 68 39 91 26Z M7 42 40 56 47 68 21 59Z M93 42 60 56 53 68 79 59Z M21 65 41 70 46 78 35 76Z M79 65 59 70 54 78 65 76Z M39 24 49 15 61 18 66 25 56 24 50 59Z",
    "M5 8 31 18 37 27 12 16Z M95 8 69 18 63 27 88 16Z M50 62 54 74 50 96 46 74Z M33 82 43 83 46 92Z M67 82 57 83 54 92Z",
  ],
  eclipse: [
    "M6 50A44 44 0 0 1 94 50H82V39H74V45H70V26H64V15H62V44H56V37H51V51H47V23H43V32H36V41H31V38H26V54H21V45H16V50Z M7 59H93L91 65H9Z M13 70H87L82 76H18Z M23 82H77L67 88H33Z M39 92H61L50 96Z",
    "M0 55H100L78 58H20Z M53 0 57 10 68 13 57 15 53 27 51 15 39 13 51 11Z M29 49H32V52H29Z M38 36H41V48H38Z M65 30H68V41H65Z",
  ],
  serpent: [
    "M74 27Q64 8 39 13Q20 17 23 30Q24 39 58 44Q89 48 86 69Q83 91 54 91L35 99 42 80 57 82Q75 80 73 69Q72 60 41 56Q9 50 10 28Q12 5 39 4Q73 0 84 19L97 19 88 39 65 38 59 31Z M20 19 25 17 19 27Z M25 46 37 42 33 47Z M67 58 76 56 73 61Z M67 85 75 77 78 78Z",
    "M69 28 82 26 79 31Z M89 39 94 49 89 46 84 51 86 41Z M17 57Q5 83 38 82L31 91Q0 86 17 57Z M35 31 54 33 63 40 41 38Z",
  ],
};

const plates = Object.keys(PRINTS) as Print[];
export const printPlate = (choice: Print | "none") =>
  choice === "none" ? -1 : plates.indexOf(choice);

/** One small mipmapped atlas, independent of the selected colors. Red
 * holds the ink, green the foil and blue the dark keyline. Leave an
 * unprinted border around each tile for trilinear filtering at distance. */
export function printAtlas(gl: WebGL2RenderingContext) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 512, 512);
  plates.forEach((plate, i) => {
    ctx.setTransform(2.24, 0, 0, 2.24, 16 + (i % 2) * 256, 16 + Math.floor(i / 2) * 256);
    const [ink, foil] = PRINTS[plate];
    const a = new Path2D(ink),
      b = new Path2D(foil);
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#00f";
    ctx.stroke(a);
    ctx.stroke(b);
    ctx.fillStyle = "#f00";
    ctx.fill(a, "evenodd");
    ctx.fillStyle = "#0f0";
    ctx.fill(b, "evenodd");
  });
  const tex = gl.createTexture();
  // The home renderer owns the low units. WebGL2 guarantees at least 16.
  gl.activeTexture(gl.TEXTURE15);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 6);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE0);
  return tex;
}
