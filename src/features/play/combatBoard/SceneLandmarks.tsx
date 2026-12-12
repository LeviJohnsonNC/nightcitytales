import { DoorOpen, LocateFixed, Package, UserRound } from "lucide-react";
import type { Landmark } from "./landmarkModel";
import type { Project } from "./boardTypes";
import { points } from "./boardGeometry";

const icons = { person: UserRound, object: Package, entrance: DoorOpen };

export function SceneLandmarks({
  landmarks,
  selected,
  locate,
}: {
  landmarks: Landmark[];
  selected: Landmark | undefined;
  locate: (place: Landmark | undefined) => void;
}) {
  if (!landmarks.length) return null;
  return (
    <section className="combat-landmarks" aria-label="Scene landmarks">
      <span className="combat-eyebrow">
        <LocateFixed size={14} aria-hidden />
        Locate
      </span>
      {landmarks.map((place) => {
        const Icon = icons[place.kind];
        return (
          <button
            type="button"
            key={place.id}
            aria-pressed={selected === place}
            disabled={!place.areas.length}
            onClick={() => locate(selected === place ? undefined : place)}
          >
            <Icon aria-hidden size={15} />
            <span>{place.label}</span>
            <small>{place.detail}</small>
          </button>
        );
      })}
    </section>
  );
}

export function LandmarkOutline({ place, project }: { place: Landmark; project: Project }) {
  return (
    <g pointerEvents="none" aria-hidden="true" className="combat-landmark-outline">
      <title>{place.label}</title>
      {place.areas.map(({ x, y, width, height }, index) => {
        const path = points(
          [
            { x, y },
            { x: x + width, y },
            { x: x + width, y: y + height },
            { x, y: y + height },
          ].map(project),
        );
        return <polygon key={index} points={path} vectorEffect="non-scaling-stroke" />;
      })}
    </g>
  );
}
