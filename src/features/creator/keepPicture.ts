/**
 * The picture on the file, kept with the account.
 *
 * Whatever goes on the file is sent to the player's own pictures at once, so closing the page
 * loses nothing. One is sent at a time and the newest wins, and the draft only ever names one
 * that has arrived. On the test page there is no account and nothing is sent.
 */
import { useChargenStore } from "@/features/chargen/store";
import { uploadPortrait } from "@/lib/backend";
import { useSeat, type Photo } from "./seat";

/** The one still to be sent, and the picture it is of. */
let unsent: { photo: Photo; whole: Blob } | null = null;
let sending: Promise<void> = Promise.resolve();

async function send(): Promise<void> {
  const { account, photo } = useSeat.getState();
  const job = unsent;
  if (!job || !account || job.photo !== photo) return;
  const path = await uploadPortrait(account, useChargenStore.getState().draftId, job.whole);
  // They may have had another taken, or left, while it was on its way.
  if (unsent !== job || useSeat.getState().photo !== photo) return;
  unsent = null;
  const { src: _src, ...sitting } = photo;
  useChargenStore.getState().patch({ portraitPath: path, sitting });
}

export function keepPicture(photo: Photo, whole: Blob): void {
  unsent = { photo, whole };
  sending = sending
    .then(send)
    .catch((error: unknown) => console.error("[keepPicture] not sent:", error));
}

/** Done once the picture on the file is safe. It is tried once more, and then it says so. */
export async function pictureKept(): Promise<void> {
  await sending;
  await send();
}
