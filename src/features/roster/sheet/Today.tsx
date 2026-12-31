import { useMemo } from "react";
import { withChrome } from "@/features/likeness/chrome";
import { equippedLook } from "@/features/likeness/equipment";
import Turntable from "@/features/likeness/Turntable";
import { playerAppearance } from "@/features/play/people/appearance";
import type { SheetFile } from "./living";

export default function Today({
  file,
  live,
}: {
  file: SheetFile;
  live: NonNullable<SheetFile["live"]>;
}) {
  const { model } = file;
  const look = useMemo(
    () =>
      withChrome(
        equippedLook(
          playerAppearance(model.name, { ...model.look, likeness: model.traits }),
          live.inventory,
        ),
        model.implants,
      ),
    [live, model],
  );
  return <Turntable look={look} injury={live.injury?.part} lighting="neon" />;
}
