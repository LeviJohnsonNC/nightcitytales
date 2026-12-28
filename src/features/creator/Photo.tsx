import { useChargenStore } from "@/features/chargen/store";
import { uploadedAsset } from "@/features/chargen/art";
import { POLAROID_WINDOW, WINDOW_BLEED } from "@/features/chargen/polaroidCrop";
import { faceNow, outfitNow, wayOf } from "./answers";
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
 */
export function Photo({ caption }: { caption?: string }) {
  const state = useChargenStore();
  const photo = useSeat((s) => s.photo);
  const taken = isOf(photo, state) ? photo : null;
  const known = !state.sex ? 0 : !state.roleId ? 1 : !wayOf(state) ? 2 : 3;
  const frame = uploadedAsset("file-polaroid");
  return (
    <span className="photo">
      <span className="photo-window" style={WINDOW}>
        {taken ? (
          <img key={taken.src} className="photo-shot" src={taken.src} alt="" />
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
export function photoSays(taken: boolean, handle: string): string {
  if (taken) return `${handle.trim() || "You"}, on the door camera`;
  return "Your outline. No picture yet.";
}
