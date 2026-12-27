/**
 * The map pin that lives in the play headers. Shows where you are and opens the
 * city map on tap.
 */
import { Suspense, lazy, memo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DEFAULT_START, describePosition } from "@/engine";
import type { MapCampaign } from "./campaignAtlas";
import type { TripRequest } from "@/engine/mapTravel";

/**
 * Loaded on first open. The modal carries the map warp fit and the dossier
 * corpus behind it, and this pin sits in the header of every play and Life
 * screen — so eagerly mounting it put both in the bundle for everyone who
 * never opened the map.
 *
 * The type import above is erased at build time and costs nothing.
 */
const MapModal = lazy(async () => {
  const { CampaignMap } = await import("./MapModal");
  // Retain the plan across openings without repricing 227 addresses on every
  // closed turn. Always refresh the campaign when the player reopens it.
  return { default: memo(CampaignMap, (before, next) => !before.open && !next.open) };
});

type Trip = (request: TripRequest) => Promise<void>;
export type MapProps = {
  bundle: MapCampaign | null | undefined;
  className?: string | undefined;
  onTravel?: Trip;
  travelBusy?: boolean | undefined;
  compact?: boolean;
  tactical?: boolean;
  loadFailed?: boolean;
  open?: boolean | undefined;
  onOpenChange?: ((v: boolean) => void) | undefined;
};

/** Life has two entrances to the same map. Mount the dialog in the same
 * spot in both screens so the remaining itinerary survives leaving home. */
export function useCityMap({
  bundle,
  className,
  onTravel,
  travelBusy,
  compact = false,
  tactical = false,
  loadFailed = false,
  open: openProp,
  onOpenChange,
}: MapProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  // Keep the session-local itinerary when the player closes the map.
  const [everOpened, setEverOpened] = useState(false);
  const mounted = everOpened || open;
  const trigger = useRef<HTMLButtonElement>(null);
  const source = useRef<HTMLButtonElement | null>(null);
  const cancelled = useRef(false);
  function returnFocus() {
    const target = source.current?.isConnected ? source.current : trigger.current;
    target?.focus({ preventScroll: true });
    source.current = null;
  }
  const [request, setRequest] = useState<{
    fromHome: Trip;
    address: string | null;
    bearing: number;
  } | null>(null);
  function show(
    button: HTMLButtonElement,
    fromHome: Trip | null = null,
    address: string | null = null,
    bearing = -22,
  ) {
    cancelled.current = false;
    source.current = button;
    setRequest(fromHome ? { fromHome, address, bearing } : null);
    setEverOpened(true);
    setOpen(true);
  }
  function change(next: boolean) {
    if (!next) {
      cancelled.current = true;
      setRequest(null);
    }
    setOpen(next);
  }
  const pin = (tactical || bundle) && (
    <button
      ref={trigger}
      type="button"
      onClick={(e) => show(e.currentTarget)}
      aria-label="Open the map of Night City"
      className={`flex min-h-11 items-center gap-1.5 rounded-md border border-hairline px-2.5 py-1.5 text-left transition-colors hover:border-accent hover:text-accent ${className ?? ""}`}
    >
      <MapPin className="h-4 w-4 shrink-0 text-accent" />
      <span className="max-w-[9rem] truncate font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:max-w-[16rem]">
        {compact || !bundle
          ? "Map"
          : describePosition(bundle.campaign.location_key ?? DEFAULT_START)}
      </span>
    </button>
  );
  const loading = (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          // A resolved lazy import hands focus directly to the full map.
          // Only an explicit dismissal should focus its launch button.
          e.preventDefault();
          if (cancelled.current) returnFocus();
        }}
        className="w-[min(320px,88vw)] border-cyan-300/50 bg-[#071628] text-cyan-200"
      >
        <DialogTitle className="flex items-center gap-3 font-mono text-xs uppercase tracking-widest">
          <MapPin size={18} />
          <span role="status">
            {loadFailed ? "Map unavailable. Close to return to combat." : "Loading Night City…"}
          </span>
        </DialogTitle>
      </DialogContent>
    </Dialog>
  );
  const dialog =
    mounted && bundle ? (
      <Suspense fallback={loading}>
        <MapModal
          open={open}
          returnFocus={returnFocus}
          onOpenChange={change}
          key={bundle.campaign.id}
          bundle={bundle}
          entrance={tactical ? "combat" : request?.bearing}
          onTravel={tactical ? undefined : (request?.fromHome ?? onTravel)}
          address={request?.address ?? null}
          travelBusy={travelBusy}
        />
      </Suspense>
    ) : tactical && open ? (
      loading
    ) : null;
  return { pin, dialog, open, show };
}
