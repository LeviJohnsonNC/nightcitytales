import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { discoveryOptions, directoryTimes, searchDirectory, suggest, type Need } from "./directory";
import {
  EMPTY_PICKER,
  quoteAddress,
  remainingStops,
  traceRoute,
  withAddress,
  type Picker,
} from "./itinerary";
import { coverageOf, type Coverage } from "./mapSecurity";
import { usePersonalMap } from "./usePersonalMap";
import { activeLayers, type Layer, type PersonalTab } from "./mapLayers";
import type { Focus } from "./scene/framing";

/** Session-local route ideas survive closing the dialog but never write a
 * campaign event. Only the explicit departure below leaves this component. */
export function useMapPlanner(
  session: MapSession,
  open = true,
  address?: string | null,
  tactical = false,
) {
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
  const personal = usePersonalMap(session, open && active.includes("personal"), tactical);
  const { selection } = personal;
  const overlay = useMemo(
    () => index && activeLayers(index, active, area, selection),
    [index, active, area, selection],
  );
  const [preview, setPreview] = useState<string | null>(null);
  const drawn = useRef<string[]>([]);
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
  const candidates = useMemo(
    () => discoveryOptions(matches, from, picker.stops),
    [matches, from, picker.stops],
  );
  const idea = candidates.find((m) => m.entry.key === preview)?.entry;
  const estimate = useMemo(
    () => idea && quoteAddress(start, picker, idea.key),
    [idea, start, picker],
  );
  // Draw the proposed journey from the very quote on the card. The
  // footer and departure keep using the original plan until acceptance.
  const trace = useMemo(
    () => (idea && estimate ? { ...traceRoute(estimate), suggestion: idea.key } : traceRoute(plan)),
    [idea, estimate, plan],
  );
  const filtered = !!query.trim() || !!need || !!by || enabled;
  const visible = useMemo(() => {
    if (idea && estimate) return new Map([[idea.key, estimate.minutes]]);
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
  }, [selected, filtered, districts, options, matches, overlay, idea, estimate]);

  // Reframe once when the search narrows to a single address. A player can
  // still pan, orbit or return to City without fighting a repeated auto-zoom.
  const filtering = (filtered || !!idea) && !selected && !!visible?.size;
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
      setPreview(null);
      drawn.current = [];
      setPicker(EMPTY_PICKER);
      setKey(null);
      setFocus({ kind: "skyline" });
    }
    origin.current = from;
  }, [from]);

  // Opening the whole city resumes a plan. An explicit address from the
  // apartment is the same as picking that address in the directory.
  const openedAddress = useRef<string | null>(null);
  useLayoutEffect(() => {
    const next = open ? (address ?? null) : null;
    if (next === openedAddress.current) return;
    openedAddress.current = next;
    if (next) {
      resetSearch();
      pick(next);
    }
  });

  function toggleLayer(layer: Layer) {
    if (lock.current) return;
    const next = active.includes(layer) ? active.filter((l) => l !== layer) : [layer, ...active];
    setPreview(null);
    if (!next.includes("personal")) personal.setTab("stops");
    setActive(next);
    setKey(null);
    setError(null);
    setDistricts(false);
    if (!next.includes("business")) setNeed(null);
    if (!next.includes("security")) setArea(null);
    setFocus({ kind: next.length ? "results" : "skyline" });
  }
  function personalTab(tab: PersonalTab) {
    setPreview(null);
    if (!active.includes("personal")) toggleLayer("personal");
    personal.setTab(tab);
    setFocus({ kind: "results" });
  }
  function resetSearch() {
    setPreview(null);
    personal.setTab("stops");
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
  const show = useCallback(
    (address: string) => {
      setPreview(null);
      const district = entries.get(address)?.isDistrict;
      setKey(address);
      setFocus({ kind: district ? "district" : "place", key: address });
      setError(null);
    },
    [entries],
  );
  const pick = useCallback(
    (address: string) => {
      if (lock.current || !entries.has(address)) return;
      const entry = entries.get(address)!;
      if (!entry.isDistrict) {
        const route = withAddress(from, picker, address);
        if (route) setPicker({ ...EMPTY_PICKER, stops: route });
      }
      show(address);
    },
    [entries, from, picker, show],
  );
  function browse() {
    setPreview(null);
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
    const candidate = suggest(candidates, from, Math.random, drawn.current);
    if (!candidate) return;
    // Keep the itinerary intact until the player accepts the pick.
    if (drawn.current.includes(candidate.key)) drawn.current = drawn.current.slice(-1);
    drawn.current.push(candidate.key);
    setPreview(candidate.key);
    setFocus({ kind: "results" });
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
    setBy: (day: GameClock | null) => {
      setPreview(null);
      setBy(day);
    },
    ride: (v: Ride) => {
      setPreview(null);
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
    personal,
    personalTab,
    idea: idea && estimate ? { entry: idea, ...estimate } : null,
    dismiss: () => {
      setPreview(null);
      setFocus({ kind: filtered ? "results" : "skyline" });
    },
    toggleLayer,
    toggleArea: (value: Coverage) => {
      setPreview(null);
      setArea(value === area ? null : value);
      setFocus({ kind: "results" });
    },
    selected,
    error,
    departing,
    setQuery: (s: string) => {
      setPreview(null);
      setQuery(s);
      setDistricts(false);
    },
    setNeed: (n: Need | null) => {
      setPreview(null);
      setNeed(n);
      setDistricts(false);
    },
    setDistricts: (show: boolean) => {
      setPreview(null);
      setDistricts(show);
    },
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
    surprise: candidates.length && (!idea || candidates.length > 1) ? surprise : undefined,
  };
}
