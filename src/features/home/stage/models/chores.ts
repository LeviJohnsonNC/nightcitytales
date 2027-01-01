/** Small props follow the wrists on the same rig as a shared mug. */
import type { Part } from "../guests/plan";
import { Builder } from "../build";
import { clay, cloth, enamel, plastic, wood } from "./kit";

function towel() {
  const b = new Builder();
  const cotton = cloth("#e7e7d2"),
    stripe = cloth("#13949a");
  for (const i of [-1, 0, 1]) {
    b.box(0, i * 0.048, -0.064 + Math.abs(i) * 0.006, 0.182, 0.057, 0.024, cotton, 0.008);
    b.box(-0.057, i * 0.048, -0.04 + Math.abs(i) * 0.006, 0.018, 0.057, 0.003, stripe);
  }
  b.box(0.081, 0, -0.11, 0.017, 0.137, 0.064, cotton, 0.007);
  return b.done();
}
function plate() {
  const b = new Builder();
  b.lathe(
    -0.051,
    -0.008,
    -0.04,
    [
      [0, 0],
      [0.084, 0],
      [0.128, 0.025],
      [0.128, 0.033],
      [0.081, 0.011],
      [0, 0.011],
    ],
    clay("#f7dfbd"),
    24,
  );
  b.lathe(
    -0.051,
    -0.008,
    -0.04,
    [
      [0.114, 0.027],
      [0.124, 0.032],
    ],
    enamel("#d84835"),
    24,
  );
  return b.done();
}
function bowl() {
  const b = new Builder();
  b.lathe(
    -0.08,
    0,
    -0.08,
    [
      [0, 0],
      [0.076, 0],
      [0.132, 0.086],
      [0.137, 0.103],
      [0.126, 0.104],
      [0.067, 0.013],
      [0, 0.013],
    ],
    enamel("#4db1a5"),
    20,
  );
  b.drum(-0.08, 0, -0.016, 0.109, 0.014, clay("#ffc569"));
  for (const s of [-1, 1]) b.ball(-0.08 + s * 0.054, -0.016, -0.004, 0.021, clay("#c3442e"), 0.44);
  return b.done();
}
function spoon() {
  const b = new Builder(),
    bamboo = wood("#bd8554");
  b.tube(
    [
      [0.034, -0.03, 0.043],
      [-0.012, 0, -0.2],
    ],
    0.011,
    bamboo,
  );
  b.ball(-0.012, 0, -0.196, 0.026, bamboo, 1.5);
  return b.done();
}
function mister() {
  const b = new Builder(),
    brass = enamel("#efbd65");
  b.ball(0, 0, -0.11, 0.077, enamel("#29858b"), 0.85);
  b.drum(0, 0, -0.06, 0.022, 0.071, brass);
  b.tube(
    [
      [0, 0, 0.005],
      [0, 0.12, 0.017],
    ],
    0.013,
    brass,
  );
  b.drum(0, 0, 0.018, 0.034, 0.009, brass);
  return b.done();
}
function toy() {
  const b = new Builder();
  b.tube(
    [
      [0, 0, 0],
      [0, 0.086, -0.048],
      [0, 0.141, -0.123],
    ],
    0.012,
    cloth("#72d5ff"),
  );
  b.ball(0, 0.141, -0.14, 0.05, cloth("#ff9b2f"));
  return b.done();
}
type Work = NonNullable<Part["work"]>;
export const helpers: Record<Work, { left?: typeof towel; right?: typeof towel }> = {
  stir: { left: bowl, right: spoon },
  scrub: { left: plate },
  dry: { left: plate, right: towel },
  wipe: { right: towel },
  care: { right: mister },
  play: { right: toy },
};
