import { expect, it } from "vitest";
import { paintBounds } from "../courtyard/paintBounds";

it("crops sparse paint and additive halo layers exactly like an exhaustive scan", () => {
  for (const width of [1, 2, 7, 128])
    for (const additive of [true, false]) {
      const height = 13;
      const data = new Uint8ClampedArray(width * height * 4);
      const bounds = () => paintBounds({ width, height, data }, additive);
      expect(bounds()).toBeNull();
      data.set([2, 2, 2, 255], 4);
      data.set([255, 255, 255, 5], 8);
      if (additive) expect(bounds()).toBeNull();
      const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      for (const step of cells) {
        const px = (17 + step * 179) % (width * height);
        data.set([1, 2, 4, 6], px * 4);
        const xs: number[] = [],
          ys: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3]! <= 5 || (additive && data[i]! + data[i + 1]! + data[i + 2]! <= 6))
            continue;
          xs.push((i / 4) % width);
          ys.push(Math.floor(i / 4 / width));
        }
        expect(bounds()).toEqual({
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        });
      }
    }
});
