import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Box, X } from "lucide-react";
import type { HomeStage } from "./stage/stage";
import "./projector.css";

const City = lazy(() => import("../atlas/CityProjection"));

type Props = {
  stage: HomeStage;
  minute: number;
  disabled: boolean;
  planning?: boolean;
  from?: string | null | undefined;
  favorites?: string[] | undefined;
  onPlan?: (button: HTMLButtonElement, address: string | null, bearing: number) => void;
};

/** One projector in every floor plan. The standalone room can orbit
 * the city too, but only a campaign can supply pins or start a trip. */
export function CityProjector({
  stage,
  minute,
  disabled,
  planning,
  from,
  favorites,
  onPlan,
}: Props) {
  const [open, setOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const switching = useRef(false);
  useLayoutEffect(() => {
    if (!open && !planning) return;
    stage.projectCity(planning ? "planner" : "project");
    return () => stage.projectCity(null);
  }, [stage, open, planning]);
  function plan(address: string | null, bearing: number) {
    if (!launcher.current || !onPlan) return;
    switching.current = true;
    setOpen(false);
    onPlan(launcher.current, address, bearing);
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="hm-icon hm-project"
        ref={launcher}
        disabled={disabled}
        aria-label="Project Night City"
        title="Project Night City"
        onClick={() => {
          switching.current = false;
        }}
      >
        <Box aria-hidden />
        <span>Map</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="hm-shade" />
        <Dialog.Content
          className="hm-projection"
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            if (switching.current) e.preventDefault();
          }}
        >
          <Dialog.Title className="sr-only">Night City hologram</Dialog.Title>
          <Suspense
            fallback={
              <span className="hm-holo-boot" role="status">
                Loading Night City…
              </span>
            }
          >
            <City
              {...{ from, minute, favorites, closeButton }}
              onPlan={onPlan ? plan : undefined}
            />
          </Suspense>
          <Dialog.Close
            ref={closeButton}
            className="hm-unplug"
            aria-label="Close hologram"
            title="Close hologram"
          >
            <X aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
