import { useChargenStore } from "@/features/chargen/store";
import { uploadedAsset } from "@/features/chargen/art";
import { POLAROID_WINDOW, WINDOW_BLEED } from "@/features/chargen/polaroidCrop";
import { faceNow, outfitNow, youOf } from "./answers";
import { takePicture, useSignedIn } from "./camera";
import { filmLeft } from "./film";
import { Scrawl } from "./Name";
import { fixerPictures, outfitStill, rolePicture, THE_ROOM, wayPicture } from "./pictures";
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
 * Until it has been painted it is a print that has not come up yet: a shadow, and every
 * answer brings up more of what is behind it. First only the room, then their own outline,
 * then the work they do, then the way they do it. Nobody's face is ever in it, and never the
 * figure off the mirror. The painting comes up in its place.
 */
export function Photo({ bare }: { bare?: boolean }) {
  const state = useChargenStore();
  const photo = useSeat((s) => s.photo);
  const wet = useSeat((s) => s.painting !== null);
  const taken = isOf(photo, state) ? photo : null;
  const { roleId, castPlan } = state;
  const { way } = youOf(state);
  const known = !state.sex ? 0 : !roleId ? 1 : !way ? 2 : 3;
  const behind =
    roleId && way
      ? wayPicture(roleId, way)
      : roleId
        ? rolePicture(roleId)
        : { src: fixerPictures(castPlan?.picks.fixer).venue ?? THE_ROOM() ?? "" };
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
          <span className="photo-latent" data-known={known}>
            {behind.src && (
              <img
                key={behind.src}
                className="photo-behind"
                src={("small" in behind && behind.small) || behind.src}
                alt=""
              />
            )}
            <img
              className="photo-shape"
              src={outfitStill(outfitNow(state), faceNow(state).frame)}
              alt=""
            />
          </span>
        )}
      </span>
      {frame && <img className="photo-print" src={frame} alt="" />}
      {!bare && <Scrawl>{state.handle.trim() || "Who's this?"}</Scrawl>}
    </span>
  );
}

/** What the picture shows, for somebody who is told about it rather than seeing it. */
export function photoSays(painted: boolean, handle: string, wet: boolean): string {
  if (wet) return "Your picture, still developing";
  return painted ? `A picture of ${handle.trim() || "you"}` : "Only your outline. No picture yet";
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
          That's all the light there was.{" "}
          <a href="/login" target="_blank" rel="noreferrer">
            Sign in
          </a>{" "}
          to have your picture painted.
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
