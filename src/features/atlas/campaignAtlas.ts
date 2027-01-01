import { homeTurf } from "@/features/campaign/you";
import {
  DEFAULT_START,
  cityBeats,
  districtOfPlace,
  flagMeaning,
  formatDuration,
  getPlace,
  peopleAtHaunts,
  placeActions,
  placeKeyOf,
  placeSignals,
  whoIsAt,
  type GameClock,
  type TravelModeRule,
} from "@/engine";
import { CLINIC_PLACE, clinicDescription } from "@/engine/neighborhood";
import { whereTheyAre } from "@/features/campaign/feud";
import { homeOf } from "@/features/campaign/home";
import { placeHistory } from "@/features/campaign/placeState";
import { knownDistrictsOf, knownPlacesOf, type LifeBundle } from "@/features/life/lifeBundleOps";
import { hauntPeople } from "@/features/life/lifeModel";
import type { PlayBundle } from "@/features/play/playBundleOps";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import type { PlaceHere } from "./PlaceDossier";
import { directory, isClosed, type Entry } from "./directory";
import { knowledgeOf, type PlaceKnowledge } from "./personalMap";
import type { CampaignEvent } from "@/lib/backend";
import { mapLayers, type LayerIndex } from "./mapLayers";

export type MapCampaign = Pick<
  PlayBundle,
  "campaign" | "character" | "places" | "neighborhood" | "events" | "npcs"
> &
  Partial<Pick<LifeBundle, "job" | "story" | "memories" | "dead" | "situations" | "feud">> &
  Partial<Pick<PlayBundle, "favoritePlaces" | "mapEvents">>;
export type MapSession = {
  campaignId: string;
  favorites: string[];
  knowledge: Map<string, PlaceKnowledge>;
  records: CampaignEvent[];
  entries: Map<string, Entry>;
  layers: () => LayerIndex;
  from: string;
  clock: GameClock;
  vehicle: TravelModeRule | null;
  placeHere: (key: string) => PlaceHere | undefined;
};

/** Both the read-only job atlas and Life see the same earned information.
 * Resolve one venue on demand. Only Life supplies a departure handler. */
export function campaignAtlas(bundle: MapCampaign): MapSession {
  const { campaign, places, character, npcs, events, neighborhood } = bundle;
  const people = whereTheyAre(
    hauntPeople(npcs, campaign, homeTurf(character), places),
    bundle.feud,
    campaign.day,
  );
  const clock = { day: campaign.day, minute: campaign.minute };
  const clinicOpen = !!neighborhood.lease;
  const from = campaign.location_key ?? DEFAULT_START;

  // One budget across the ordinary map and all its layers. Keep the known
  // district test ahead of the cap so unseen activity cannot displace a lead.
  const known = knownDistrictsOf(campaign);
  const now = { ...clock, seed: campaign.id };
  const signals = placeSignals({
    peopleAt: peopleAtHaunts({ people, ...now }).filter(({ placeKey }) => {
      const district = districtOfPlace(placeKey);
      return district && known.has(district.key) && !isClosed(placeKey, places);
    }),
    situations: [
      ...(bundle.situations ?? []).filter(({ data }) => {
        const key = data?.["placeKey"];
        // A persisted market can predate the flag that shut its doors.
        return (
          data?.["signal"] !== "market" ||
          typeof key !== "string" ||
          !getPlace(key) ||
          !isClosed(key, places)
        );
      }),
      ...cityBeats({ districtKeys: [...known], ...now, places }),
    ],
  });
  const entries = directory({
    signals,
    clinicOpen,
    states: places,
    home: homeOf(bundle).at,
    knownPlaces: [
      ...knownPlacesOf(campaign),
      ...Object.keys(places).filter((key) => places[key]!.visits > 0),
    ],
    practice: people.find((p) => p.role === "ripperdoc")?.haunts ?? [],
  });
  return {
    campaignId: campaign.id,
    favorites: bundle.favoritePlaces ?? [],
    knowledge: knowledgeOf(entries, places, character),
    records: [...(bundle.mapEvents ?? []), ...(bundle.memories ?? []), ...events],
    from,
    clock,
    entries,
    layers: () => mapLayers(bundle, entries, people),
    vehicle: liveVehicleRule(campaign, character),
    placeHere(key) {
      const state = places[key];
      // Looking at distant dossiers must not turn into a second people radar.
      const met = key === placeKeyOf(from) ? whoIsAt({ placeKey: key, people, ...now }) : null;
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
