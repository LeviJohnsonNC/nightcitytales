import { DoorOpen, FileText, Shield } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ManifestCommand, ManifestRouteKind, manifestRoutes } from "@/engine";

function approachLabel(
  name: string,
  route: NonNullable<ReturnType<typeof manifestRoutes>["pickup"]>,
  pickupAvailable: boolean,
) {
  const exposure = route.stopExposed ? "exposed" : "out of sight";
  return (
    <span className="combat-manifest-approach">
      {name}
      <small>
        {route.cost} sq · {route.arrivesThisMove ? "this Move" : "later Move"}
      </small>
      {route.stopExposed !== null && (
        <small className={route.stopExposed ? "is-exposed" : undefined}>
          {route.arrivesThisMove ? `On arrival · ${exposure}` : `First stop ${exposure}`}
          {pickupAvailable && " · Pickup available"}
        </small>
      )}
    </span>
  );
}

export function ManifestControls({
  taken,
  pickup,
  atExit,
  finish,
  busy,
  shutter,
  pickupAtStop,
  guard,
  routes,
  selected,
  onCommand,
  onRoute,
  error,
  onDismiss,
}: {
  taken: boolean;
  pickup: boolean;
  atExit: boolean;
  finish: boolean;
  busy: boolean;
  shutter?: ReactNode;
  pickupAtStop: (kind: "pickup" | "screened") => boolean;
  guard: { name: string; spotted: boolean } | undefined;
  routes: ReturnType<typeof manifestRoutes> | null;
  selected: ManifestRouteKind | undefined;
  onCommand: ((command: ManifestCommand) => void) | undefined;
  onRoute: (destination: ManifestRouteKind) => void;
  error: string | undefined;
  onDismiss: (() => void) | undefined;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="combat-manifest" aria-label="Warehouse objective">
      <div className="combat-manifest-status" aria-live="polite">
        <strong>{taken ? "Manifest in hand" : "Recover the manifest"}</strong>
        <span>{taken ? "Extract at the loading door" : "Pickup costs one Action"}</span>
        {guard && (
          <span className={guard.spotted ? "combat-manifest-alert" : undefined}>
            {guard.spotted
              ? `${guard.name} spotted the manifest and is covering the exit`
              : `${guard.name} is guarding the rack`}
          </span>
        )}
      </div>
      {!taken && (
        <button
          type="button"
          disabled={busy}
          aria-pressed={pickup && onCommand ? undefined : selected === "pickup"}
          onClick={() => (pickup && onCommand ? onCommand("pickup") : onRoute("pickup"))}
        >
          <FileText size={15} />{" "}
          {pickup && onCommand
            ? "Take manifest"
            : routes?.pickup?.cost
              ? approachLabel(
                  routes.screened ? "Closest pickup" : "Manifest rack",
                  routes.pickup,
                  pickupAtStop("pickup"),
                )
              : "Manifest rack"}
        </button>
      )}
      {!taken && routes?.screened && (
        <button
          type="button"
          disabled={busy}
          aria-pressed={selected === "screened"}
          onClick={() => onRoute("screened")}
          title="The pickup is out of sight from where the guard stands now"
        >
          <Shield size={15} />{" "}
          {approachLabel("Pickup out of sight", routes.screened, pickupAtStop("screened"))}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        aria-pressed={atExit && onCommand ? undefined : selected === "exit"}
        onClick={() => {
          if (atExit && onCommand) setConfirm(true);
          else onRoute("exit");
        }}
      >
        <DoorOpen size={15} />{" "}
        {atExit && onCommand ? (taken ? "Extract" : "Withdraw") : "Loading exit"}
      </button>
      {shutter}
      {finish && onCommand && (
        <button type="button" disabled={busy} onClick={() => onCommand("finish")}>
          Finish recovery
        </button>
      )}
      {confirm && atExit && onCommand && (
        <div className="combat-manifest-message">
          <span>
            {taken ? "Leave with the manifest?" : "Leave empty-handed and forfeit the fee?"}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setConfirm(false);
              onCommand(taken ? "extract" : "withdraw");
            }}
          >
            {taken ? "Confirm extraction" : "Confirm withdrawal"}
          </button>
          <button type="button" onClick={() => setConfirm(false)}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <div className="combat-manifest-message" role="alert">
          {error} <button onClick={onDismiss}>Dismiss</button>
        </div>
      )}
    </section>
  );
}
