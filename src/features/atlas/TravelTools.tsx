import { useLayoutEffect, useRef, useState } from "react";
import { CarFront, Clock3, Footprints, Plus, Route, CarTaxiFront, X } from "lucide-react";
import { advanceClock } from "@/engine/clock";
import type { GameClock } from "@/engine/campaign";
import { getDistrict, getLandmark } from "@/engine/geography";
import {
  clockDigits,
  minutesUntil,
  nextTime,
  planRoute,
  type Ride,
  type RoutePlan,
  type RouteStart,
  type Stop,
} from "@/engine/mapTravel";
import { stopName } from "./directory";

function timestamp(clock: GameClock, day: number) {
  return (clock.day !== day ? "D" + clock.day + " " : "") + clockDigits(clock);
}

export function Deadline({
  clock,
  by,
  onChange,
}: {
  clock: GameClock;
  by: GameClock | null;
  onChange: (next: GameClock | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  return (
    <div className="nc-deadline">
      <button
        className="nc-pill"
        aria-pressed={!!by}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Clock3 />
        {by ? "By " + timestamp(by, clock.day) : "Arrive by"}
      </button>
      {open && (
        <div className="nc-budget" ref={panel}>
          <div className="nc-actions">
            {[10, 20, 30, 60].map((n) => (
              <button
                key={n}
                onClick={() => {
                  onChange(advanceClock(clock, n));
                  setOpen(false);
                }}
                aria-pressed={by ? minutesUntil(clock, by) === n : false}
              >
                {n}m
              </button>
            ))}
          </div>
          <label>
            Arrive by{" "}
            <input
              type="time"
              value={by ? clockDigits(by) : ""}
              onChange={(e) => onChange(nextTime(clock, e.target.value))}
            />
          </label>
          <div className="nc-inline">
            <span>
              {by && by.day !== clock.day ? "Day " + by.day : "Day " + clock.day} ·{" "}
              {by ? minutesUntil(clock, by) + " min" : "Any time"}
            </span>
            <button
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              Clear
            </button>
            <button onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Modes({
  start,
  stops,
  onRide,
}: {
  start: RouteStart;
  stops: Stop[];
  onRide: (ride: Ride) => void;
}) {
  const choices: Ride[] = start.vehicle ? ["cab", "foot", "vehicle"] : ["cab", "foot"];
  return (
    <div className="nc-mobility" role="group" aria-label="Travel mode">
      {choices.map((ride) => {
        const label =
          ride === "cab"
            ? "Cab"
            : ride === "foot"
              ? "Walk"
              : start.vehicle!.label.replace(/^by /i, "");
        const minutes = stops.length ? planRoute({ ...start, ride }, stops).minutes : null;
        const Icon = ride === "cab" ? CarTaxiFront : ride === "foot" ? Footprints : CarFront;
        return (
          <button
            key={ride}
            aria-pressed={start.ride === ride}
            onClick={() => onRide(ride)}
            title={label}
            aria-label={label + (minutes !== null ? ", " + minutes + " min" : "")}
          >
            <span>
              <Icon />
              {label}
            </span>
            {minutes !== null && <strong>{minutes} min</strong>}
          </button>
        );
      })}
    </div>
  );
}

export function Allowance({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {[0, 5, 10, 15, 20, 30, 45, 60, 90, 120].map((n) => (
        <option key={n} value={n}>
          {n ? "+ " + n + " min" : "No pause"}
        </option>
      ))}
    </select>
  );
}

type TripProps = {
  plan: RoutePlan;
  day: number;
  onAdd: (at: number) => void;
  onInspect: (key: string) => void;
  onRemove: (i: number) => void;
  onStay: (i: number, minutes: number) => void;
  onClear: () => void;
  onRoute: () => void;
};

export function Itinerary({
  plan,
  day,
  onAdd,
  onInspect,
  onRemove,
  onStay,
  onClear,
  onRoute,
}: TripProps) {
  const { legs, minutes, margin } = plan;
  return (
    <div className="nc-itinerary">
      <div className="nc-inline">
        <h3>Itinerary</h3>
        <button className="nc-text" onClick={onRoute}>
          <Route />
          Show route
        </button>
        <button className="nc-text" onClick={onClear}>
          Clear trip
        </button>
      </div>
      <ol>
        {legs.map(({ request, arrival, route, pause }, i) => {
          const name = stopName(request.to);
          const spans = route?.spans.map((key) => getLandmark(key)?.name ?? key) ?? [];
          const via = route?.districts
            .slice(1, -1)
            .map((key) => getDistrict(key)?.name)
            .join(" › ");
          return (
            <li key={i + "-" + request.to}>
              <div className="nc-stop">
                <span>{i + 1}</span>
                <button onClick={() => onInspect(request.to)}>{name}</button>
                <time>{timestamp(arrival, day)}</time>
                <button
                  className="nc-delete"
                  aria-label={"Remove " + name}
                  onClick={() => onRemove(i)}
                >
                  <X />
                </button>
              </div>
              <div className="nc-leg">
                <span>
                  {request.minutes} min
                  {spans.length ? " · " + spans.join(" · ") : via ? " via " + via : ""}
                </span>
                {i < legs.length - 1 && (
                  <Allowance
                    label={"Time at " + name}
                    value={pause}
                    onChange={(n) => onStay(i, n)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="nc-inline nc-total" aria-live="polite">
        <strong>
          {minutes} min · {timestamp(plan.arrival, day)}
        </strong>
        {margin !== null && (
          <span data-late={margin < 0}>
            {margin === 0
              ? "On time"
              : Math.abs(margin) + " min " + (margin < 0 ? "late" : "to spare")}
          </span>
        )}
      </div>
      <div className="nc-actions">
        <button onClick={() => onAdd(legs.length - 1)}>
          <Plus />
          Stop on the way
        </button>
        <button onClick={() => onAdd(legs.length)}>
          <Plus />
          Add stop
        </button>
      </div>
      {legs.length > 1 && (
        <p className="nc-note">Pauses are estimates. Travel moves one stop at a time.</p>
      )}
    </div>
  );
}
