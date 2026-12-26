import { getDistrict, getLandmark, resolvePosition } from "@/engine/geography";
import { planRoute, type RoutePlan, type RouteStart, type Stop } from "@/engine/mapTravel";
import { atAddress, modelPoint, type Point } from "./scene/camera";

/** While browsing a new address, the plan before and after that slot stays
 * pinned. Selecting another place normally replaces just the destination. */
export type Picker = {
  stops: Stop[];
  /** null = ordinary browsing. Otherwise the insertion point between stops. */
  insert: number | null;
  stay: number;
};
export const EMPTY_PICKER: Picker = { stops: [], insert: null, stay: 0 };

export function isHere(from: string, key: string) {
  const origin = resolvePosition(from);
  return from === key || origin?.districtKey === key || origin?.placeKey === key;
}

export function withAddress(
  from: string,
  { stops, insert, stay }: Picker,
  key: string,
): Stop[] | null {
  // Inspecting an existing stop should not reorder it or restart the trip.
  if (insert === null && stops.some((stop) => stop.key === key)) return stops;
  const index = insert ?? Math.max(0, stops.length - 1);
  const prefix = stops.slice(0, index);
  const suffix = insert === null ? [] : stops.slice(index);
  const origin = prefix.at(-1)?.key ?? from;
  if (isHere(origin, key) || suffix[0]?.key === key) return null;
  return [...prefix, { key, stay: suffix.length ? stay : 0 }, ...suffix];
}

/** When a stop is deleted or reached, an A → B → A loop can collapse. */
export function remainingStops(from: string, stops: Stop[]) {
  const keep: Stop[] = [];
  for (const stop of stops) {
    if (!isHere(keep.at(-1)?.key ?? from, stop.key)) keep.push(stop);
  }
  return keep;
}

export type RouteTrace = { points: Point[]; spans: { point: Point; name: string }[] };

/** The engine supplies district hops and named crossings, not turn-by-turn
 * driving directions. Include every bridge at the centre of the actual span. */
export function traceRoute(plan: RoutePlan): RouteTrace {
  const points: Point[] = [];
  const spans: RouteTrace["spans"] = [];
  const add = (p: Point | undefined) => {
    const last = points.at(-1);
    if (p && (!last || p.x !== last.x || p.z !== last.z)) points.push(p);
  };
  for (const { request, route } of plan.legs) {
    add(atAddress(request.from));
    route?.borders.forEach((border, i) => {
      const span = border.via ? getLandmark(border.via) : undefined;
      if (span) {
        const point = modelPoint(span.map);
        spans.push({ point, name: span.name });
        add(point);
      }
      const district = route.districts[i + 1];
      if (district && i + 1 < route.borders.length && getDistrict(district))
        add(atAddress(district));
    });
    add(atAddress(request.to));
  }
  return { points, spans };
}

/** Use exactly the same multi-leg forecast as the selected itinerary. */
export function quoteAddress(start: RouteStart, picker: Picker, key: string) {
  const stops = withAddress(start.from, picker, key);
  if (!stops) return;
  const plan = planRoute(start, stops);
  return { minutes: plan.minutes, arrival: plan.arrival, margin: plan.margin };
}
