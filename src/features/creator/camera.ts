/**
 * The camera over the fixer's door, and whoever paints what it saw.
 *
 * The shutter goes at once: a shot of the live figure, on this device, for nothing. For
 * somebody signed in that shot is only the negative. A real picture is painted from it, and
 * the print stays wet until it comes. Nobody has to wait: it arrives on the file wherever the
 * player has got to. If it never does, the shot off the door is what the file keeps.
 *
 * A painting costs money, so one is only ever asked for by a press of the button, and a
 * character has so many of them (`MAX_PORTRAIT_GENERATIONS`).
 */
import { useEffect, useState } from "react";
import { askForPortrait } from "@/features/chargen/portraitGeneration";
import { MAX_PORTRAIT_GENERATIONS, type PortraitMoment } from "@/features/chargen/portraitPrompt";
import { useChargenStore } from "@/features/chargen/store";
import { playShutter } from "@/features/dice/fx";
import { getAccessToken, onAuthChange } from "@/lib/backend";
import { faceNow, lookBasis, lookLike, outfitNow } from "./answers";
import { figureOfNow } from "./figureLook";
import { sitterFacts } from "./painting";
import { developed, forThePainter, PRINT, printed } from "./developPhoto";
import { fixerPictures, outfitStill } from "./pictures";
import { useSeat, type Sitting } from "./seat";
import { theStage } from "./stage";

/** Whether there is an account to paint for. Null until it is known. */
export function useSignedIn(): boolean | null {
  const [known, setKnown] = useState<boolean | null>(null);
  useEffect(() => onAuthChange((user) => setKnown(!!user)), []);
  return known;
}

export const filmLeft = (used: number): number => Math.max(0, MAX_PORTRAIT_GENERATIONS - used);

/** Done when there is a print on the table, wet or dry. */
export async function takePicture(moment: PortraitMoment): Promise<void> {
  // Whoever sits for the first one is who they are from here on, touched or not: until it is
  // written down, a face nobody has worked on is guessed from answers still to come.
  if (moment === "door") {
    const store = useChargenStore.getState();
    store.patch(lookLike(store));
  }
  const now = useChargenStore.getState();
  const basis = lookBasis(now);
  const stage = theStage();
  await stage?.dress(figureOfNow(now, moment));
  const up = stage?.state === "up" ? stage : null;
  const [src, signedIn] = await Promise.all([
    developed({
      moment,
      room: fixerPictures(now.castPlan?.picks.fixer).venue,
      figure: up?.shot(PRINT.width, PRINT.height) ?? null,
      still: outfitStill(outfitNow(now), faceNow(now).frame),
    }),
    getAccessToken().then(Boolean, () => false),
  ]);
  // The one before it is the best likeness there is, as long as it is still of them.
  const last = useSeat.getState().photo;
  const from =
    last?.painted && last.basis === basis && last.moment !== moment
      ? last.src
      : up && forThePainter(up.shot(640, 960));
  playShutter();
  const film = signedIn && filmLeft(now.portraitGenerations) > 0;
  const job = film ? { basis, moment } : null;
  useSeat.setState({
    photo: { src, basis, moment, painted: false },
    looking: true,
    painting: job,
    trouble:
      signedIn && !film ? "That was the last of the film. This is off the door camera." : null,
  });
  if (!job) return;
  now.patch({ portraitGenerations: now.portraitGenerations + 1 });
  void paint(job, { ...sitterFacts(now, moment), reference: from || null });
}

/** The painting, whenever it comes. Whoever it was of may have left, or had another taken, by then. */
async function paint(job: Sitting, facts: Parameters<typeof askForPortrait>[0]): Promise<void> {
  const wanted = () => useSeat.getState().painting === job;
  try {
    const src = await printed(await askForPortrait(facts));
    if (wanted()) useSeat.setState({ photo: { ...job, src, painted: true }, painting: null });
  } catch (error) {
    if (wanted())
      useSeat.setState({
        painting: null,
        trouble: error instanceof Error ? error.message : "The picture didn't come out.",
      });
  }
}
