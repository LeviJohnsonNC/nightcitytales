import { UserRound } from "lucide-react";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { PortraitLightbox } from "@/features/chargen/PortraitLightbox";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";

export function CharacterPortrait({
  name,
  handle,
  portraitId,
  portraitPath,
}: {
  name: string;
  handle: string | null;
  portraitId: string | null;
  portraitPath: string | null;
}) {
  const preset = portraitId ? portraitById(portraitId) : undefined;
  const art = preset ? portraitArt(preset) : null;
  const generated = usePortraitUrl(portraitPath);
  const src = generated ?? art?.src;
  const [x, y] = generated ? [0.5, 0.28] : (art?.focalPoint ?? [0.5, 0.35]);

  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-surface-raised">
      {src ? (
        <PortraitLightbox
          src={src}
          alt={`${name} portrait`}
          subtitle={handle || undefined}
          className="absolute inset-0 h-full w-full"
        >
          <img
            src={src}
            srcSet={generated ? undefined : (art?.srcSet ?? undefined)}
            sizes="(min-width: 640px) 102px, 72px"
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
            style={{ objectPosition: `${x * 100}% ${y * 100}%` }}
          />
        </PortraitLightbox>
      ) : (
        <span className="absolute inset-0 grid place-items-center text-text-muted">
          <UserRound aria-hidden className="size-7" />
        </span>
      )}
    </div>
  );
}
