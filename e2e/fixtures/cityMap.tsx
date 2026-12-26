import { useState } from "react";
import { MapButton } from "@/features/atlas/MapButton";
import type { MapCampaign } from "@/features/atlas/campaignAtlas";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { advanceClock } from "@/engine/clock";
import type { TripRequest } from "@/engine/mapTravel";

// Playwright substitutes this module only on the browser's scene review.
// One in-memory campaign and a receipt, with no backend calls or extra route.
export function SceneReview() {
  const params = new URLSearchParams(window.location.search);
  const [bundle, setBundle] = useState<MapCampaign>(() => {
    const { campaign, character, events, npcs } = freshDb({
      location: params.get("from") ?? "heywood_docks",
    });
    campaign.minute = Number(params.get("minute") ?? 1230);
    campaign.known_places = ["s1", "g6", "d4"];
    if (params.has("nomad")) {
      character.character.role = "nomad";
      character.roleAbility = { ...character.roleAbility!, rank: 7, ability_id: "moto" };
    }
    return {
      campaign,
      character,
      events,
      npcs,
      places: {},
      neighborhood: params.has("clinic") ? { lease: "residents" } : {},
    };
  });
  const [trips, setTrips] = useState<TripRequest[]>([]);
  const depart = async (request: TripRequest) => {
    if (params.has("stale"))
      throw new Error("The trip changed. Check your route and departure time again.");
    setTrips((previous) => [...previous, request]);
    setBundle((previous) => ({
      ...previous,
      campaign: {
        ...previous.campaign,
        location_key: request.to,
        ...advanceClock(request.depart, request.minutes),
      },
    }));
  };
  return (
    <main>
      <MapButton
        bundle={bundle}
        travelBusy={params.has("busy")}
        {...(params.has("job") ? {} : { onTravel: depart })}
        signals={
          params.has("news")
            ? [
                {
                  kind: "meeting",
                  placeKey: "d4",
                  placeName: "Totentanz",
                  districtKey: "the_hot_zone",
                  icon: "+",
                  label: "Meet on the roof",
                  source: "fixture",
                },
              ]
            : []
        }
      />
      <output>{JSON.stringify(trips)}</output>
    </main>
  );
}
