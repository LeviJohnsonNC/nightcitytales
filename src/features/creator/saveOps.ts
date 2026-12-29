/** Putting somebody on file for good, and walking them into the city. No React in here. */
import { saveCharacterFromState } from "@/features/chargen/saveCharacter";
import { assembledFromState, buildFromState } from "@/features/chargen/sheetModel";
import { useChargenStore } from "@/features/chargen/store";
import { pauseDraftSync, resumeDraftSync } from "@/features/chargen/useDraftSync";
import { startAdventure } from "@/features/play/startAdventure";
import { lookBasis } from "./answers";
import { developedLate } from "./camera";
import { inTheWay } from "./gate";
import { pictureKept } from "./keepPicture";
import { useSeat, type Photo } from "./seat";
import { asSaved } from "./street";

/** Where they went. `opens` is a campaign nobody has been in yet. */
export type Gone = { to: "play" | "roster"; id: string; opens: boolean };

/** The picture they have already been told would not go up. The next press goes without it. */
let without: Photo | null = null;

/** On file, and their id there. */
async function file(): Promise<{ id: string; name: string; handle: string }> {
  const { photo } = useSeat.getState();
  await pictureKept().catch(() => {
    if (without === photo) return;
    without = photo;
    throw new Error("Your picture didn't save. Press it again to go without the picture.");
  });
  // No autosave may land after this: filing them takes the draft away, and it would bring it back.
  await pauseDraftSync();
  try {
    const state = useChargenStore.getState();
    const theirs = state.sitting?.basis === lookBasis(state);
    const whole = { ...asSaved(state), portraitPath: theirs ? state.portraitPath : null };
    const id = await saveCharacterFromState(
      whole,
      buildFromState(whole),
      assembledFromState(whole),
    );
    return { id, name: whole.name, handle: whole.handle };
  } catch (error) {
    resumeDraftSync();
    throw error;
  }
}

export async function putOnFile(to: Gone["to"], onFiled?: () => void): Promise<Gone> {
  const [first] = inTheWay(useChargenStore.getState());
  if (first) throw new Error(first.why);
  const filing = file();
  // A picture still being painted goes on their file whenever it comes.
  const { painting } = useSeat.getState();
  if (painting) developedLate(painting, filing);
  const them = await filing;
  const { id } = them;
  if (to === "roster") return { to, id, opens: false };
  try {
    // The address is now on the saved sheet. The camera can move while
    // the campaign is created, stocked and opened.
    onFiled?.();
    const adventure = await startAdventure(them);
    return { to, id: adventure.id, opens: adventure.created };
  } catch (error) {
    // They are on file, and going again would file them twice. Their own page has the door.
    console.error("[putOnFile] filed, but the city would not open:", error);
    return { to: "roster", id, opens: false };
  }
}
