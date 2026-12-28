/** One shared, short-lived WebGL surface for Life, the apartment button and
 * both combat badges. Only the small image is retained between visits. */
import type { Look } from "@/features/skirmish/skirmishCast";
import { photograph, sitterForCard } from "@/features/skirmish/figures/portrait";
import { Studio } from "@/features/skirmish/figures/studio";

const width = 168,
  height = 192;
let current: Studio | undefined;
let retire: ReturnType<typeof setTimeout> | undefined;
let drawing = 0;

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
