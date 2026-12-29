import { districtOfPlace, getDistrict, getPlace, type ShelfThing } from "@/engine";
import rolesData from "@/data/rules/roles.json";
import { campaignHome } from "@/features/campaign/home";
import { roomPicture } from "@/features/campaign/homeArt";
import type { OpeningBundle } from "../openingOps";
import { hourWords } from "../openingContext";
import { windowArt } from "./windows";

const ROLE_NAMES = rolesData.roles as Record<string, { name: string }>;

/** Only details the player should see on the way home. No demographic profile. */
export function buildDescentFacts(bundle: Pick<OpeningBundle, "campaign" | "character" | "plan">) {
  const { campaign, character, plan } = bundle;
  const home = campaignHome(campaign, character);
  return factsForHome({
    ...character.character,
    key: home.placeKey ?? campaign.location_key,
    kind: home.housingId,
    hour: hourWords(campaign.minute ?? 0),
    shelf: plan?.shelf ?? null,
  });
}

export function factsForHome({
  key,
  kind,
  name,
  handle,
  role,
  portrait_path,
  hour,
  shelf,
}: {
  key: string | null;
  kind: string;
  name: string;
  handle: string | null;
  role: string | null;
  portrait_path?: string | null;
  hour?: string;
  shelf: ShelfThing | null;
}) {
  const place = key ? getPlace(key) : null;
  const district = key ? (districtOfPlace(key) ?? getDistrict(key)) : null;
  return {
    name: handle?.trim() || name?.trim() || "You",
    role: role ? (ROLE_NAMES[role]?.name ?? role) : null,
    placeKey: place?.key ?? null,
    placeName: place?.name ?? null,
    districtKey: district?.key ?? null,
    districtName: district?.name ?? null,
    portraitPath: portrait_path ?? null,
    hour,
    exterior: windowArt(place?.key ?? null),
    interior: roomPicture(kind),
    shelf,
  };
}
export type DescentFacts = ReturnType<typeof buildDescentFacts>;
