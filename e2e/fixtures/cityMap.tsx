import { useState } from "react";
import { favoritePlaces } from "@/features/campaign/mapRecord";
import { flagsFor } from "./mapRecords";
import { MapButton } from "@/features/atlas/MapButton";
import type { MapCampaign } from "@/features/atlas/campaignAtlas";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { LEDGER_EVENTS } from "@/engine/ledger";
import { startMission } from "@/engine/mission";
import { generateJob } from "@/engine/missions/generator";
import { jobFile, openTheJob } from "@/engine/openJob";
import { startingState } from "@/engine/placeState";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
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
    if (params.has("second")) campaign.id = "campaign-b";
    campaign.minute = Number(params.get("minute") ?? 1230);
    campaign.known_places = ["s1", "g6", "d4"];
    if (params.has("nomad")) {
      character.character.role = "nomad";
      character.roleAbility = { ...character.roleAbility!, rank: 7, ability_id: "moto" };
    }
    const result: MapCampaign = {
      favoritePlaces: favoritePlaces(flagsFor(campaign.id)),
      campaign,
      character,
      events,
      npcs,
      places: {},
      situations: params.has("news")
        ? [
            {
              key: "roof",
              category: "opportunity",
              title: "Meet on the roof",
              summary: "Meet on the roof",
              severity: 5,
              status: "live",
              data: { placeKey: "d4", signal: "meeting" },
            },
          ]
        : [],
      neighborhood: params.has("clinic") ? { lease: "residents" } : {},
    };
    if (params.has("layers")) {
      campaign.home_place_key = "p4";
      campaign.known_places = ["s1", "g2", "g6", "g3", "g11", "d4", "o3"];
      character.finance = { ...character.finance!, home_district_key: "the_glen" };
      for (const [name, role] of [
        ["Nova", "fixer"],
        ["Lex", "friend"],
        ["Silk", "ripperdoc"],
      ]) {
        npcs.push({
          npc_id: name,
          name,
          status: "alive",
          disposition: 0,
          data: {
            role,
            standing: "",
            dossier: {
              wants: "out",
              fear: "the city",
              secret: "unrevealed",
              breakingPoint: "a name",
            },
          },
        } as unknown as CampaignNpc);
      }
      result.places = Object.fromEntries(
        ["g6", "s1", "d4"].map((key) => [
          key,
          {
            ...startingState(key),
            visits: key === "g6" ? 9 : 4,
            lastVisitDay: 2,
          },
        ]),
      );
      result.memories = [
        {
          id: "memory",
          seq: 1,
          type: LEDGER_EVENTS.peopleRemember,
          data: {
            people: {
              memories: [
                {
                  id: "concert",
                  who: "Nova",
                  name: "Nova",
                  at: "g6",
                  day: 2,
                  kind: "promise",
                  due: 4,
                  fact: "bring back the concert recording",
                },
              ],
            },
          },
        } as unknown as CampaignEvent,
      ];
      result.dead = [];
    }
    if (params.has("contract")) {
      const mission = generateJob(51);
      campaign.phase = "job";
      campaign.current_mission_id = mission.id;
      result.job = {
        mission,
        file: jobFile(mission)!,
        runtime: openTheJob(mission, startMission(mission)),
        moves: [{ missionId: mission.id, day: campaign.day }],
        broker: { key: "sable", name: "Sable" },
        payout: 500,
      };
    }
    return result;
  });
  const [trips, setTrips] = useState<TripRequest[]>([]);
  const depart = async (request: TripRequest) => {
    if (params.has("hold"))
      await new Promise<void>((resolve) =>
        window.addEventListener("fixture-arrived", () => resolve(), { once: true }),
      );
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
      />
      {/* Long receipts must not change the emulated phone's viewport on rotation. */}
      <output style={{ overflowWrap: "anywhere" }}>{JSON.stringify(trips)}</output>
    </main>
  );
}
