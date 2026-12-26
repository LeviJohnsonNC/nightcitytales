import {
  DEFAULT_START,
  districtOfPlace,
  flagMeaning,
  formatDuration,
  placeActions,
  whoIsAt,
  type GameClock,
  type PlaceSignal,
  type TravelModeRule,
} from "@/engine";
import { CLINIC_PLACE, clinicDescription } from "@/engine/neighborhood";
import { homeOf } from "@/features/campaign/home";
import { placeHistory } from "@/features/campaign/placeState";
import { hauntPeople } from "@/features/life/lifeModel";
import type { PlayBundle } from "@/features/play/playBundleOps";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import type { PlaceHere } from "./PlaceDossier";
import type { DirectoryContext } from "./directory";

export type MapCampaign = Pick<
  PlayBundle,
  "campaign" | "character" | "places" | "neighborhood" | "events" | "npcs"
>;
export type MapSession = DirectoryContext & {
  from: string;
  clock: GameClock;
  vehicle: TravelModeRule | null;
  placeHere: (key: string) => PlaceHere | undefined;
};

/** Both the read-only job atlas and Life see the same earned information.
 * Resolve one venue on demand. Only Life supplies a departure handler. */
export function campaignAtlas(bundle: MapCampaign, signals?: PlaceSignal[]): MapSession {
  const { campaign, places, character, npcs, events, neighborhood } = bundle;
  const people = hauntPeople(npcs, campaign, character.finance?.home_district_key, places);
  const clock = { day: campaign.day, minute: campaign.minute };
  const clinicOpen = !!neighborhood.lease;
  return {
    clock,
    signals,
    clinicOpen,
    states: places,
    home: homeOf(bundle).at,
    knownPlaces: Array.isArray(campaign.known_places)
      ? campaign.known_places.filter((k): k is string => typeof k === "string")
      : [],
    from: campaign.location_key ?? DEFAULT_START,
    practice: people.find((p) => p.role === "ripperdoc")?.haunts ?? [],
    vehicle: liveVehicleRule(campaign, character),
    placeHere(key) {
      const state = places[key];
      const met = whoIsAt({ placeKey: key, people, ...clock, seed: campaign.id });
      const district = districtOfPlace(key);
      const business = district
        ? placeActions({ districtKey: district.key, placeKey: key, places })
            .filter((a) => a.placeKey === key && !a.skillId)
            .map((a) => ({
              label: a.label,
              detail: formatDuration(a.minutes) + (a.cost ? " · " + a.cost + "eb" : ""),
            }))
        : [];
      const since = state?.lastVisitDay != null ? clock.day - state.lastVisitDay : null;
      return {
        conditions: [
          ...(state?.flags ?? []).map((flag) => flagMeaning(flag) ?? flag),
          ...(key === CLINIC_PLACE && clinicOpen ? [clinicDescription(neighborhood)] : []),
        ],
        people: met ? [met.name] : [],
        business,
        history: placeHistory(events, key),
        visits: state?.visits ?? 0,
        lastVisit:
          since === null
            ? undefined
            : since === 0
              ? "You were here today."
              : since === 1
                ? "Last visit: yesterday."
                : "Last visit: " + since + " days ago.",
      };
    },
  };
}
