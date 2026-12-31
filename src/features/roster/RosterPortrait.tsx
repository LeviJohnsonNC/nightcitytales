import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { PHOTO_ANCHOR_Y } from "@/features/chargen/polaroidCrop";
import { PortraitLightbox } from "@/features/chargen/PortraitLightbox";
import { rolePicture } from "@/features/creator/pictures";
import { portraitUrl, type RosterEntry } from "@/lib/backend";

/** Share the signed URL between the card and the stage, even on first load. */
export function RosterPortrait({
  entry,
  hero = false,
}: {
  entry: Pick<RosterEntry, "portrait_path" | "portrait_id" | "name" | "handle" | "role">;
  hero?: boolean;
}) {
  const path = entry.portrait_path;
  const { data: signed, isLoading } = useQuery({
    queryKey: ["roster-portrait", path],
    queryFn: () => portraitUrl(path!),
    enabled: !!path,
    staleTime: 60_000,
    retry: false,
  });
  const [failed, setFailed] = useState<string>();
  const preset = entry.portrait_id && portraitById(entry.portrait_id);
  const art = preset ? portraitArt(preset) : null;
  const src = signed ?? art?.src;

  if (isLoading) return null;
  if (!src || failed === src) {
    const scene = rolePicture(entry.role);
    return (
      <img
        className="roster-image"
        src={scene.src}
        alt=""
        style={{ objectPosition: scene.focus }}
      />
    );
  }
  const image = (
    <img
      className="roster-image"
      src={src}
      alt=""
      style={{
        objectPosition: signed
          ? `50% ${PHOTO_ANCHOR_Y}%`
          : art?.focalPoint.map((n) => n * 100 + "%").join(" "),
      }}
      onError={() => setFailed(src)}
    />
  );
  return hero ? (
    <PortraitLightbox
      src={src}
      alt={`${entry.name} portrait`}
      subtitle={entry.handle || undefined}
      className="roster-zoom"
    >
      {image}
    </PortraitLightbox>
  ) : (
    image
  );
}
