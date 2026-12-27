import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, MapPin, Moon, Sun } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { describePosition, resolvePosition } from "@/engine/geography";
import { partOfDay } from "@/engine/clock";
import { clockDigits, type TripRequest } from "@/engine/mapTravel";
import { campaignAtlas, type MapCampaign, type MapSession } from "./campaignAtlas";
import { stopName } from "./directory";
import { PlaceDossier } from "./PlaceDossier";
import { DirectoryPanel, PlacePanel } from "./PlacePanels";
import { MapViewport } from "./MapViewport";
import { LayerBar } from "./LayerControls";
import { Allowance, Deadline, Itinerary, Modes } from "./TravelTools";
import { useMapPlanner } from "./useMapPlanner";
import "./cityMap.css";
import "./personalMap.css";
import "./mapLayers.css";
import "./motion.css";
import { useMapSettings } from "./mapSettings";
import { useJourney } from "./useJourney";
import { useMapSound } from "./useMapSound";

import { useReducedMotion } from "./useReducedMotion";

type Controls = {
  entrance?: number | "combat" | undefined;
  address?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus?: () => void;
  onTravel?: ((request: TripRequest) => Promise<void>) | undefined;
  travelBusy?: boolean | undefined;
};

export function CampaignMap({ bundle, ...controls }: Controls & { bundle: MapCampaign }) {
  const session = useMemo(() => campaignAtlas(bundle), [bundle]);
  return <MapModal {...controls} session={session} />;
}

export function MapModal({
  open,
  onOpenChange,
  returnFocus,
  session,
  entrance,
  address,
  onTravel,
  travelBusy,
}: Controls & { session: MapSession }) {
  const { clock, from } = session;
  const planner = useMapPlanner(session, open, address, entrance === "combat");
  const {
    overlay,
    selected,
    entries,
    visible,
    trace,
    stops,
    plan,
    picker,
    by,
    start,
    focus,
    departing,
    pick: selectAddress,
  } = planner;
  const [dossier, setDossier] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const settings = useMapSettings();
  const [fallback, setFallback] = useState(false);
  const flat = settings.options.flat || fallback;
  const prefersReduced = useReducedMotion();
  const [paused, setPaused] = useState<boolean | null>(null);
  const animate = !(paused ?? prefersReduced);
  const close = () => onOpenChange(false);
  const { journey: playing, afterTravel } = useJourney(
    open,
    animate && settings.options.travel,
    close,
  );
  // Radix retains the scene for its short exit fade. Keep the final shot
  // intact through that fade without retaining a GL context once it ends.
  const lastFrame = useRef(playing);
  useEffect(() => {
    if (open) lastFrame.current = playing;
  }, [open, playing]);
  const journey = open ? playing : lastFrame.current;
  const origin = resolvePosition(from);
  const soundTarget =
    journey?.leg.request.to ?? selected?.key ?? origin?.placeKey ?? origin?.districtKey ?? from;
  useMapSound(
    open,
    settings.options,
    entries.get(soundTarget),
    journey?.leg.arrival.minute ?? clock.minute,
    overlay?.active.join() ?? "",
    journey,
  );
  const sidebar = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const first = plan.legs[0];
  const choice = picker.insert;
  const inserting = choice !== null;
  const before = choice === null ? undefined : picker.stops[choice];
  const part = partOfDay(clock.minute);
  const Icon = part === "evening" || part === "night" ? Moon : Sun;
  useEffect(() => {
    if (!open) {
      setDossier(null);
      setExpanded(false);
    }
  }, [open]);
  useEffect(() => {
    sidebar.current?.scrollTo({ top: 0 });
    // Preserve the camera's keyboard focus during an orbit. After a directory
    // switch, provide a stable focus target if the old control disappeared.
    if (open && document.activeElement === document.body)
      sidebar.current?.focus({ preventScroll: true });
  }, [selected?.key, inserting, open, overlay?.active, planner.idea?.entry.key]);

  const pick = useCallback(
    (key: string) => {
      setExpanded(false);
      selectAddress(key);
    },
    [selectAddress],
  );
  const information = (key: string) => {
    const signal = entries.get(key)?.signal;
    const here = session.placeHere(key);
    return signal ? { ...here, signal } : here;
  };
  const tripTools = (
    <>
      <div className="nc-planning">
        {/* The directory quotes each result. A saved trip in the footer
            must not lend its duration to a different search result. */}
        <Modes start={start} stops={selected ? stops : []} onRide={planner.ride} />
        <Deadline clock={clock} by={by} onChange={planner.setBy} />
      </div>
      {selected && first && (
        <Itinerary
          plan={plan}
          day={clock.day}
          onAdd={planner.startAdding}
          onInspect={planner.show}
          onRemove={planner.remove}
          onStay={planner.updateStay}
          onClear={planner.clear}
          onRoute={planner.route}
        />
      )}
    </>
  );
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!departing) onOpenChange(next);
        }}
      >
        <DialogContent
          className="nc-atlas translate-x-0 translate-y-0"
          aria-describedby={undefined}
          data-expanded={expanded || !!journey || undefined}
          data-journey={journey ? journey.leg.request.ride : undefined}
          data-entrance={
            entrance === "combat" ? "combat" : entrance === undefined ? "city" : "home"
          }
          data-motion={animate ? "on" : "off"}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocus) {
              event.preventDefault();
              returnFocus();
            }
          }}
        >
          <header className="nc-bar" inert={departing || undefined}>
            <DialogTitle tabIndex={-1} ref={title}>
              <span className="sr-only">Map of </span>Night <em>City</em>
              <i />
            </DialogTitle>
            <button
              className="nc-location"
              aria-label={"Centre on " + describePosition(from)}
              onClick={() => planner.setFocus({ kind: "here" })}
            >
              <MapPin />
              <span title={describePosition(from)}>
                {entries.get(from)?.name ?? describePosition(from)}
              </span>
            </button>
            <LayerBar
              active={overlay?.active ?? []}
              disabled={departing}
              onToggle={planner.toggleLayer}
            />
            <div className="nc-clock">
              <Icon />
              <span>Day {clock.day}</span>
              <b>{clockDigits(clock)}</b>
            </div>
          </header>
          <div className="nc-main" aria-busy={departing || undefined}>
            <MapViewport
              departing={departing}
              entrance={entrance}
              {...{ from, focus, entries, trace, selected, visible, flat, expanded, animate }}
              overlay={overlay}
              minute={clock.minute}
              stops={(planner.idea ?? plan).legs.map((leg) => leg.request.to)}
              onFocus={planner.setFocus}
              frameResults={planner.frameResults}
              onPick={pick}
              settings={settings}
              journey={journey}
              onSkip={close}
              onFailure={() => setFallback(true)}
              onFlat={(next) => {
                setFallback(false);
                settings.update({ flat: next });
              }}
              onPause={() => setPaused(animate)}
              onExpand={() => setExpanded(!expanded)}
            />
            <aside
              className="nc-sidebar"
              aria-label="City directory and trip"
              inert={departing || undefined}
            >
              <div className="nc-scroll" ref={sidebar} tabIndex={-1}>
                {/* Never mount the hidden address list behind a journey. The
                    trip can advance the itinerary and reprice the whole city. */}
                {journey ? null : selected ? (
                  <>
                    <button className="nc-back" onClick={planner.browse}>
                      <ArrowLeft />
                      Explore
                    </button>
                    <PlacePanel
                      key={selected.key}
                      book={planner.personal}
                      overlay={overlay}
                      query={planner.query}
                      entry={selected}
                      here={information(selected.key)}
                      districtPlaces={planner.options.filter(
                        (m) => !m.entry.isDistrict && m.entry.district.key === selected.key,
                      )}
                      onPick={pick}
                      openDossier={() => setDossier(selected.key)}
                    >
                      {tripTools}
                    </PlacePanel>
                  </>
                ) : (
                  <DirectoryPanel
                    book={planner.personal}
                    onTab={planner.personalTab}
                    idea={planner.idea}
                    dismiss={planner.dismiss}
                    overlay={overlay}
                    matches={planner.matches}
                    query={planner.query}
                    onQuery={planner.setQuery}
                    need={planner.need}
                    onNeed={planner.setNeed}
                    districts={planner.districts}
                    onDistricts={planner.setDistricts}
                    filtered={planner.filtered}
                    onArea={planner.toggleArea}
                    deadline={!!by}
                    insertion={
                      inserting && (
                        <div className="nc-adding">
                          <div className="nc-inline">
                            <b>
                              {before
                                ? "Before " + stopName(before.key)
                                : "After " + stopName(stops.at(-1)!.key)}
                            </b>
                            <button className="nc-text" onClick={planner.cancelAdding}>
                              Cancel
                            </button>
                          </div>
                          {before && (
                            <label>
                              Time at new stop
                              <Allowance
                                label="Time at new stop"
                                value={picker.stay}
                                onChange={planner.allowance}
                              />
                            </label>
                          )}
                          <p>Times include the entire trip.</p>
                        </div>
                      )
                    }
                    onPick={pick}
                    onSurprise={planner.surprise}
                    clear={planner.clearFilters}
                  >
                    {tripTools}
                  </DirectoryPanel>
                )}
              </div>
              {planner.error && (
                <p className="nc-error" role="alert">
                  {planner.error}
                </p>
              )}
              {!selected && first && !inserting && (
                <div className="nc-depart nc-resume">
                  <button onClick={planner.cancelAdding}>
                    Trip to {stopName(stops.at(-1)!.key)}
                    <ChevronRight />
                  </button>
                  <button onClick={planner.clear}>Clear trip</button>
                </div>
              )}
              {selected && (
                <div className="nc-depart">
                  {!first ? (
                    <p>{inserting ? "Choose a different stop." : "You’re here"}</p>
                  ) : !onTravel ? (
                    <p>
                      {entrance === "combat"
                        ? "Combat · Route preview only"
                        : "Route preview · Travel resumes in Life"}
                    </p>
                  ) : (
                    <button
                      className="nc-go"
                      disabled={departing || travelBusy}
                      onClick={() => void planner.depart(onTravel, afterTravel(first))}
                    >
                      <strong>
                        {departing
                          ? "Travelling…"
                          : travelBusy
                            ? "Finish the current turn first"
                            : "Travel to " + stopName(first.request.to)}
                      </strong>
                      {!travelBusy && !departing && (
                        <>
                          <span>{first.request.minutes} min</span>
                          <ArrowRight />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </aside>
          </div>
          {departing && (
            <span className="sr-only" role="status">
              Confirming travel…
            </span>
          )}
        </DialogContent>
      </Dialog>
      {dossier && open && (
        <PlaceDossier
          targetKey={dossier}
          open
          onOpenChange={(v) => {
            if (!v) setDossier(null);
          }}
          rightNow={information}
          action={(key) => (
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                setDossier(null);
                pick(key);
              }}
            >
              Show on map
            </Button>
          )}
        />
      )}
    </>
  );
}
