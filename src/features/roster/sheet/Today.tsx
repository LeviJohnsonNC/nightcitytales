import { useMemo, useState } from "react";
import { dwellerOf, visibleHurt } from "@/features/home/dweller";
import Turntable from "@/features/likeness/Turntable";
import { injuryName } from "@/features/campaign/injury";
import type { SheetFile } from "./living";

/** Redress the same figure in the same camera. A portrait and its likeness
 * remain the player's own even after they have been edited between jobs. */
export default function Today({
  file,
  live,
}: {
  file: SheetFile;
  live: NonNullable<SheetFile["live"]>;
}) {
  const [first, setFirst] = useState(false);
  const { data } = file;
  const look = useMemo(
    () => (first ? dwellerOf(data).look : dwellerOf(data, live.inventory, live.cyberware).look),
    [first, live, data],
  );
  return (
    <>
      <div role="group" aria-label="Compare equipment" className="cs-compare">
        <button type="button" aria-pressed={first} onClick={() => setFirst(true)}>
          Starting kit
        </button>
        <button type="button" aria-pressed={!first} onClick={() => setFirst(false)}>
          Day {live.campaign.day}
        </button>
      </div>
      <Turntable
        look={look}
        pose="idle"
        injury={first ? null : live.injury?.part}
        hurt={first ? 0 : visibleHurt(live.vitals)}
        lighting="neon"
      />
      <p className="cs-figure-status" role="status">
        {first ? data.cyberware.length : live.cyberware.length} installed
        {!first && live.injury && " · " + injuryName(live.injury)}
        {!first && " · " + live.vitals.hp_current + " / " + live.vitals.hp_max + " HP"}
      </p>
    </>
  );
}
