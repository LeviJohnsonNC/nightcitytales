/** Inclusive bounds of a painted layer. An additive layer also needs colour,
 * since opaque black contributes nothing. Once both outer edges of a row
 * are known its interior cannot enlarge the crop. Keep DOM reads outside
 * the pixel loop (large storefronts have several million pixels per pass). */
export function paintBounds(
  { data, width, height }: Pick<ImageData, "data" | "width" | "height">,
  additive = false,
) {
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  const ink = (i: number) =>
    data[i + 3]! > 5 && (!additive || data[i]! + data[i + 1]! + data[i + 2]! > 6);
  const stride = width * 4;
  for (let y = 0, start = 0; y < height; y++, start += stride) {
    let x = 0;
    while (x < width && !ink(start + 4 * x)) x++;
    if (x === width) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    bottom = y;
    let end = width - 1;
    while (end > right && end > x && !ink(start + 4 * end)) end--;
    right = Math.max(right, end);
  }
  return right === -1 ? null : { left, right, top, bottom };
}
