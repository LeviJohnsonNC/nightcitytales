import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, MapPin, Moon, Sun } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { describePosition } from "@/engine/geography";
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

const REDUCED = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  const [reduce, setReduce] = useState(() => window.matchMedia(REDUCED).matches);
  useEffect(() => {
    const media = window.matchMedia(REDUCED);
    const update = () => setReduce(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduce;
}

type Controls = {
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
  onTravel,
  travelBusy,
}: Controls & { session: MapSession }) {
  const { clock, from } = session;
  const planner = useMapPlanner(session, open);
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
  } = planner;
  const [dossier, setDossier] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [flat, setFlat] = useState(false);
  const prefersReduced = useReducedMotion();
  const [paused, setPaused] = useState<boolean | null>(null);
  const animate = !(paused ?? prefersReduced);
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

  const pick = (key: string) => {
    setExpanded(false);
    planner.pick(key);
  };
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
          data-expanded={expanded || undefined}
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
          <header className="nc-bar">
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
          <div className="nc-main">
            {open && (
              <MapViewport
                {...{ from, focus, entries, trace, selected, visible, flat, expanded, animate }}
                overlay={overlay}
                minute={clock.minute}
                stops={stops.map((s) => s.key)}
                onFocus={planner.setFocus}
                frameResults={planner.frameResults}
                onPick={pick}
                onFlat={setFlat}
                onPause={() => setPaused(animate)}
                onExpand={() => setExpanded(!expanded)}
              />
            )}
            <aside
              className="nc-sidebar"
              aria-label="City directory and trip"
              inert={departing || undefined}
            >
              <div className="nc-scroll" ref={sidebar} tabIndex={-1}>
                {selected ? (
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
                  <>
                    {inserting && (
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
                    )}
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
                      changing={inserting}
                      onPick={pick}
                      onSurprise={planner.surprise}
                      clear={planner.clearFilters}
                    >
                      {tripTools}
                    </DirectoryPanel>
                  </>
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
                    <p>Route preview · Travel resumes in Life</p>
                  ) : (
                    <button
                      className="nc-go"
                      disabled={departing || travelBusy}
                      onClick={() => void planner.depart(onTravel, () => onOpenChange(false))}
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
