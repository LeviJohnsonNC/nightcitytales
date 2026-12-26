import type { GameClock } from "./campaign";
import { advanceClock, MINUTES_PER_DAY } from "./clock";
import { DEFAULT_START, getDistrict, getPlace, travelTrip, type TravelModeRule } from "./geography";

/** A plan is a what-if. Only its first leg can become a travel command. */
export type Ride = "cab" | "foot" | "vehicle";
export type Stop = {
  key: string;
  /** Time the player wants to allow here. Never charged or turned into an action. */
  stay?: number;
};
export type TripRequest = {
  from: string;
  to: string;
  ride: Ride;
  depart: GameClock;
  minutes: number;
  /** A vehicle can change between displaying a quote and pressing Travel. */
  mode: string;
};

export function drivingMode(ride: Ride, vehicle?: TravelModeRule | null) {
  return ride === "vehicle" ? (vehicle ?? null) : ride;
}

export function minutesUntil(now: GameClock, target: GameClock): number {
  return (target.day - now.day) * MINUTES_PER_DAY + target.minute - now.minute;
}

/** A clock time earlier than now means the next day. Equal means right now. */
export function nextTime(now: GameClock, hhmm: string): GameClock | null {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return null;
  const minute = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  return { day: now.day + (minute < now.minute ? 1 : 0), minute };
}

export function clockDigits({ minute }: GameClock): string {
  return [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export type RouteStart = {
  from: string;
  clock: GameClock;
  ride: Ride;
  vehicle?: TravelModeRule | null | undefined;
  by?: GameClock | null | undefined;
};

/** Only the map's named addresses. Street positions and precise points are valid origins. */
export function mapAddress(key: string): boolean {
  return getPlace(key)?.key === key || getDistrict(key)?.key === key;
}

export function planRoute(start: RouteStart, stops: readonly Stop[]) {
  const { ride, vehicle, by } = start;
  const mode = drivingMode(ride, vehicle);
  if (!mode) throw new Error("That vehicle is no longer available.");
  let from = start.from || DEFAULT_START;
  let depart = start.clock;
  let driving = 0;
  const legs = stops.map(({ key: to, stay = 0 }, i) => {
    if (!mapAddress(to)) throw new Error("Choose a destination on the map.");
    if (!Number.isSafeInteger(stay) || stay < 0 || stay >= MINUTES_PER_DAY)
      throw new Error("Choose how long to allow at this stop.");
    const { minutes, route, mode: name } = travelTrip(from, to, mode);
    const arrival = advanceClock(depart, minutes);
    const request: TripRequest = {
      from,
      to,
      ride,
      depart: { day: depart.day, minute: depart.minute },
      minutes,
      mode: name,
    };
    driving += minutes;
    from = to;
    // A pause is for a connection. Arrival at the final address ends the trip.
    const pause = i === stops.length - 1 ? 0 : stay;
    depart = advanceClock(arrival, pause);
    return { request, arrival, route, pause };
  });
  return {
    legs,
    arrival: depart,
    travelMinutes: driving,
    minutes: minutesUntil(start.clock, depart),
    margin: by ? minutesUntil(depart, by) : null,
  };
}
export type RoutePlan = ReturnType<typeof planRoute>;

/** Reprice from the live character. Never accept a speed, a stale clock or a time charge from the view. */
export function confirmedLeg(request: TripRequest, now: Omit<RouteStart, "ride" | "by">) {
  const { ride, to } = request;
  if (
    (ride !== "cab" && ride !== "foot" && ride !== "vehicle") ||
    !mapAddress(to) ||
    request.from !== now.from ||
    now.from === to ||
    minutesUntil(now.clock, request.depart) !== 0
  )
    return null;
  const mode = drivingMode(ride, now.vehicle);
  if (!mode) return null;
  const trip = travelTrip(now.from, to, mode);
  return trip.mode === request.mode && trip.minutes === request.minutes
    ? { to, mode, minutes: trip.minutes }
    : null;
}
