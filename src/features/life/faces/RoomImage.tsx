import { useState, type CSSProperties } from "react";
import type { SceneArt } from "../sceneArt";

/** Key this on the room art. The decoded room can stay behind the speaker
 * only until we leave it. A visit that starts on a speaker needs at most
 * the small backdrop on narrow screens. */
export function RoomImage({
  art,
  alt,
  sizes,
  position,
  behind,
  onFail,
}: {
  art: NonNullable<SceneArt["artwork"]>;
  alt: string;
  sizes: string;
  position: string | undefined;
  behind: boolean;
  onFail: (src: string) => void;
}) {
  const [painted, setPainted] = useState(false);
  if (behind && !painted) {
    const room = art.srcSet?.match(/(\/images\/[^ ,]+) 512w/)?.[1] ?? art.src;
    return room.startsWith("/images/") ? (
      <div
        className="faces-room"
        aria-hidden="true"
        style={{ "--room": `url("${room}")` } as CSSProperties}
      />
    ) : null;
  }
  return (
    <img
      className={behind ? "faces-room" : undefined}
      aria-hidden={behind || undefined}
      src={art.src}
      srcSet={art.srcSet || undefined}
      sizes={sizes}
      fetchPriority="high"
      alt={behind ? "" : alt}
      onLoad={() => setPainted(true)}
      onError={() => onFail(art.src)}
      style={{ objectPosition: position }}
    />
  );
}
