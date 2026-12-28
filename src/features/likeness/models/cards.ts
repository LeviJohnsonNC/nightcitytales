/** One shared, short-lived WebGL surface for Life, the apartment button and
 * both combat badges. Only the small image is retained between visits. */
import { IDLE } from "@/features/home/stage/acts";
import { bonesOf, REST } from "@/features/play/people/bones";
import { BUILT } from "@/features/play/people/figureParts";
import { skeleton } from "@/features/play/people/skeleton";
import { figureOf, type Look } from "@/features/skirmish/skirmishCast";
import { leant, photograph } from "@/features/skirmish/figures/portrait";
import { Studio, type Sitter } from "@/features/skirmish/figures/studio";
import { clothing } from "../dress";

const width = 168,
  height = 192;
let current: Studio | undefined;
let retire: ReturnType<typeof setTimeout> | undefined;
let drawing = 0;

export function sitterForCard(look: Look): Sitter {
  const { body, head } = figureOf(look, null);
  const frame = BUILT[body]!;
  const heading = -Math.PI / 4 + 0.36;
  const bones = bonesOf(skeleton({ ...REST, ...IDLE(0), head: [-7, 2] }, frame));
  return {
    id: "card",
    parts: clothing(look, body, head),
    rest: bonesOf(skeleton(REST, frame)),
    heading,
    size: look.size,
    low: [0.92, 0.94, 1.02],
    high: [1.12, 1.049, 1.03],
    bones: leant(bones, heading, -0.501),
  };
}
export async function card(look: Look) {
  const studio = (current ??= new Studio(width * 2, height * 2, undefined, false));
  clearTimeout(retire);
  drawing++;
  try {
    const sitter = sitterForCard(look);
    await studio.load(
      sitter.parts.map((p) => p.part),
      [look],
      "room",
    );
    const portrait = photograph(studio, sitter, width, height);
    const pixels = portrait.getContext("2d")!.getImageData(0, 0, width, height);
    if (!pixels.data.some((n, i) => i % 4 === 3 && n > 120)) throw Error("Empty character card");
    return portrait.toDataURL("image/webp", 0.92);
  } finally {
    if (--drawing === 0)
      retire = setTimeout(() => {
        if (current === studio) current = undefined;
        studio.dispose();
      }, 8500);
  }
}
