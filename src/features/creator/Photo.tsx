import { useChargenStore } from "@/features/chargen/store";
import { uploadedAsset } from "@/features/chargen/art";
import { POLAROID_WINDOW, WINDOW_BLEED } from "@/features/chargen/polaroidCrop";
import { faceNow, outfitNow, wayOf } from "./answers";
import { takePicture, useSignedIn } from "./camera";
import { filmLeft } from "./film";
import { outfitStill } from "./pictures";
import { isOf, useSeat } from "./seat";

const WINDOW = {
  top: `${POLAROID_WINDOW.top - WINDOW_BLEED}%`,
  left: `${POLAROID_WINDOW.left - WINDOW_BLEED}%`,
  width: `${POLAROID_WINDOW.width + 2 * WINDOW_BLEED}%`,
  height: `${POLAROID_WINDOW.height + 2 * WINDOW_BLEED}%`,
};

/**
 * The picture on the file.
 *
 * Until there is one it is a shape against a lit doorway, and every answer brings it
 * closer: nobody in particular, then their own outline, then what they came in wearing.
 * Once it has been taken the print is wet and dark until the painting comes up in it.
 */
export function Photo({ caption }: { caption?: string }) {
  const state = useChargenStore();
  const photo = useSeat((s) => s.photo);
  const wet = useSeat((s) => s.painting !== null);
  const taken = isOf(photo, state) ? photo : null;
  const known = !state.sex ? 0 : !state.roleId ? 1 : !wayOf(state) ? 2 : 3;
  const frame = uploadedAsset("file-polaroid");
  return (
    <span className="photo">
      <span className="photo-window" style={WINDOW}>
        {taken ? (
          <img
            key={taken.src}
            className="photo-shot"
            data-wet={wet || undefined}
            src={taken.src}
            alt=""
          />
        ) : (
          <img
            className="photo-shape"
            data-known={known}
            src={outfitStill(outfitNow(state), faceNow(state).frame)}
            alt=""
          />
        )}
      </span>
      {frame && <img className="photo-print" src={frame} alt="" />}
      {caption && <span className="photo-caption">{caption}</span>}
    </span>
  );
}

/** What the picture shows, for somebody who is told about it rather than seeing it. */
export function photoSays(taken: boolean, handle: string, wet: boolean): string {
  if (taken && wet) return "Your picture, still developing";
  return taken ? `A picture of ${handle.trim() || "you"}` : "Your outline. No picture yet.";
}

/** Where the painting has got to, and what can be done about it. */
export function Darkroom({ again }: { again?: () => void }) {
  const state = useChargenStore();
  const { photo, painting, trouble } = useSeat();
  const signedIn = useSignedIn();
  if (!isOf(photo, state)) return null;
  const left = filmLeft(state.portraitGenerations);
  if (painting)
    return (
      <p className="darkroom">
        Developing. <span>Carry on if you like. It'll turn up on your file.</span>
      </p>
    );
  return (
    <div className="darkroom">
      {trouble && <p>{trouble}</p>}
      {signedIn === false && !photo!.painted && (
        <p>
          That's only the door camera.{" "}
          <a href="/login" target="_blank" rel="noreferrer">
            Sign in
          </a>{" "}
          to have it painted.
        </p>
      )}
      {(again || (signedIn && !photo!.painted && left > 0)) && (
        <button
          type="button"
          className="quiet"
          onClick={again ?? (() => void takePicture(photo!.moment))}
        >
          {again ? "Take another" : "Have it painted"}
          {signedIn && <small>{left} left</small>}
        </button>
      )}
    </div>
  );
}
