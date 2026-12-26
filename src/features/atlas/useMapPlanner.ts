import { useEffect, useMemo, useRef, useState } from "react";
import {
  minutesUntil,
  planRoute,
  type Ride,
  type RouteStart,
  type Stop,
  type TripRequest,
} from "@/engine/mapTravel";
import type { GameClock } from "@/engine/campaign";
import type { MapSession } from "./campaignAtlas";
import { directoryTimes, searchDirectory, suggest, type Need } from "./directory";
import { EMPTY_PICKER, remainingStops, traceRoute, withAddress, type Picker } from "./itinerary";
import { coverageOf, type Coverage } from "./mapSecurity";
import { activeLayers, type Layer } from "./mapLayers";
import type { Focus } from "./scene/framing";

/** Session-local route ideas survive closing the dialog but never write a
 * campaign event. Only the explicit departure below leaves this component. */
export function useMapPlanner(session: MapSession) {
  const { from, clock, vehicle, entries } = session;
  const [choice, setChoice] = useState<Ride>(vehicle ? "vehicle" : "cab");
  const ride = choice === "vehicle" && !vehicle ? "cab" : choice;
  const [deadline, setBy] = useState<GameClock | null>(null);
  const by = deadline && minutesUntil(clock, deadline) >= 0 ? deadline : null;
  const start: RouteStart = useMemo(
    () => ({ clock, from, vehicle, ride, by }),
    [clock, from, vehicle, ride, by],
  );

  const [picker, setPicker] = useState<Picker>(EMPTY_PICKER);
  const [key, setKey] = useState<string | null>(null);
  const [focus, setFocus] = useState<Focus | { kind: "results" }>({ kind: "skyline" });
  const [query, setQuery] = useState("");
  const [need, setNeed] = useState<Need | null>(null);
  const [districts, setDistricts] = useState(false);
  const [active, setActive] = useState<Layer[]>([]);
  const [area, setArea] = useState<Coverage | null>(null);
  const enabled = active.length > 0;
  const index = useMemo(() => (enabled ? session.layers() : null), [session, enabled]);
  const overlay = useMemo(() => index && activeLayers(index, active, area), [index, active, area]);
  const [error, setError] = useState<string | null>(null);
  const [departing, setDeparting] = useState(false);
  const lock = useRef(false);
  const origin = useRef(from);
  const selected = key ? entries.get(key) : undefined;
  // A district doubles as a directory. Opening it to drill down never commits
  // an intermediate district stop in place of the address being sought.
  const stops = useMemo(() => {
    if (!selected) return picker.stops;
    if (selected.isDistrict) return withAddress(from, picker, selected.key) ?? [];
    return picker.stops.some((s) => s.key === selected.key) ? picker.stops : [];
  }, [selected, picker, from]);
  const plan = useMemo(() => planRoute(start, stops), [start, stops]);
  const trace = useMemo(() => traceRoute(plan), [plan]);
  const options = useMemo(() => directoryTimes(entries, start, picker), [entries, start, picker]);
  const matches = useMemo(() => {
    const found = new Set(
      searchDirectory(
        options.map((m) => m.entry),
        { query, need },
        overlay?.terms,
      ),
    );
    return options.filter(
      (m) => found.has(m.entry) && (!area || coverageOf(m.entry.district) === area),
    );
  }, [options, query, need, overlay, area]);
  const filtered = !!query.trim() || !!need || !!by || enabled;
  const visible = useMemo(() => {
    if (selected && !selected.isDistrict && !overlay) return null;
    if (!selected && !filtered && !districts) return null;
    const zones = districts || !matches.some((m) => !m.entry.isDistrict);
    // A district opens its own directory. A route preview keeps the
    // filtered layer pins, even when you pull back to look at the trip.
    const list = selected?.isDistrict
      ? options.filter((m) => m.entry.district.key === selected.key)
      : overlay
        ? matches
        : matches.filter((m) => m.entry.isDistrict === zones);
    // The insertion order is also the directory's travel-time order.
    return new Map(list.map((m) => [m.entry.key, m.minutes]));
  }, [selected, filtered, districts, options, matches, overlay]);

  // Reframe once when the search narrows to a single address. A player can
  // still pan, orbit or return to City without fighting a repeated auto-zoom.
  const filtering = filtered && !selected && !!visible?.size;
  const single = filtering && visible.size === 1 ? visible.keys().next().value : undefined;
  useEffect(() => {
    if (single) setFocus({ kind: "results" });
  }, [single]);
  const shot = useMemo<Focus>(() => {
    if (focus.kind !== "results") return focus;
    if (!filtering) return { kind: "skyline" };
    return { kind: "matches", points: Array.from(visible.keys(), (id) => entries.get(id)!.point) };
  }, [focus, filtering, entries, visible]);

  // Do not silently replay an itinerary against a new origin after a trip
  // outside the map. A successful in-map leg handles its own continuation.
  useEffect(() => {
    if (from !== origin.current && !lock.current) {
      setPicker(EMPTY_PICKER);
      setKey(null);
      setFocus({ kind: "skyline" });
    }
    origin.current = from;
  }, [from]);

  function toggleLayer(layer: Layer) {
    if (lock.current) return;
    const next = active.includes(layer) ? active.filter((l) => l !== layer) : [layer, ...active];
    setActive(next);
    setKey(null);
    setError(null);
    setDistricts(false);
    if (!next.includes("business")) setNeed(null);
    if (!next.includes("security")) setArea(null);
    setFocus({ kind: next.length ? "results" : "skyline" });
  }
  function resetSearch() {
    setArea(null);
    setActive([]);
    setQuery("");
    setNeed(null);
    setDistricts(false);
  }
  function clearFilters() {
    if (focus.kind === "results") setFocus({ kind: "skyline" });
    resetSearch();
    setBy(null);
  }
  function show(address: string) {
    const district = entries.get(address)?.isDistrict;
    setKey(address);
    setFocus({ kind: district ? "district" : "place", key: address });
    setError(null);
  }
  function pick(address: string) {
    if (lock.current || !entries.has(address)) return;
    const entry = entries.get(address)!;
    if (!entry.isDistrict) {
      const route = withAddress(from, picker, address);
      if (route) setPicker({ ...EMPTY_PICKER, stops: route });
    }
    show(address);
  }
  function browse() {
    setKey(null);
    setFocus({ kind: enabled ? "results" : "skyline" });
    setError(null);
  }
  function startAdding(insert: number) {
    setPicker({ stops, insert, stay: 0 });
    resetSearch();
    setKey(null);
    setFocus({ kind: "route", points: trace.points });
  }
  function resume(list: Stop[]) {
    setPicker({ ...EMPTY_PICKER, stops: list });
    const final = list.at(-1);
    if (final) show(final.key);
    else browse();
  }
  function updateStay(index: number, stay: number) {
    setPicker({ ...EMPTY_PICKER, stops: stops.map((s, i) => (i === index ? { ...s, stay } : s)) });
  }
  function remove(index: number) {
    resume(
      remainingStops(
        from,
        stops.filter((_, i) => i !== index),
      ),
    );
  }
  function surprise() {
    const candidate = suggest(matches, from);
    if (candidate) pick(candidate.key);
  }
  async function depart(travel: (trip: TripRequest) => Promise<void>, close: () => void) {
    const first = plan.legs[0]?.request;
    if (lock.current || !first) return;
    lock.current = true;
    setDeparting(true);
    setError(null);
    try {
      await travel(first);
      origin.current = first.to;
      resume(remainingStops(first.to, stops.slice(1)));
      resetSearch();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not confirm the trip. Check your position.");
    } finally {
      lock.current = false;
      setDeparting(false);
    }
  }
  return {
    entries,
    start,
    by,
    setBy,
    ride: (v: Ride) => {
      setChoice(v);
      setError(null);
    },
    picker,
    stops,
    plan,
    trace,
    options,
    matches,
    filtered,
    visible,
    focus: shot,
    setFocus,
    frameResults: filtering ? () => setFocus({ kind: "results" }) : undefined,
    query,
    need,
    districts,
    overlay,
    toggleLayer,
    toggleArea: (value: Coverage) => {
      setArea(value === area ? null : value);
      setFocus({ kind: "results" });
    },
    selected,
    error,
    departing,
    setQuery: (s: string) => {
      setQuery(s);
      setDistricts(false);
    },
    setNeed: (n: Need | null) => {
      setNeed(n);
      setDistricts(false);
    },
    setDistricts,
    pick,
    show,
    browse,
    clearFilters,
    startAdding,
    updateStay,
    remove,
    depart,
    allowance: (stay: number) => setPicker({ ...picker, stay }),
    cancelAdding: () => resume(picker.stops),
    clear: () => resume([]),
    route: () => setFocus({ kind: "route", points: trace.points }),
    surprise: matches.some(
      (m) => !m.entry.isDistrict && !m.entry.closed && m.entry.key !== from && m.minutes !== null,
    )
      ? surprise
      : undefined,
  };
}
