/** Metres along and UP. Adjacent pieces cut the same image into exact thirds. */
export function freightFace(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  orange: boolean,
  x: number,
  z: number,
  w: number,
  h: number,
  third?: number,
) {
  const width = image.naturalWidth / (third === undefined ? 1 : 3);
  const height = image.naturalHeight / 2;
  ctx.save();
  ctx.translate(x, z + h);
  ctx.scale(1, -1);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, (third ?? 0) * width, orange ? 0 : height, width, height, 0, 0, w, h);
  ctx.restore();
}
