/**
 * Where this campaign's character lives, and what they eat.
 *
 * The campaign's own columns (`housing_id`, `lifestyle_id`, `home_place_key`)
 * once the character has moved; until then, what creation gave them — the
 * Role's starting housing and Lifestyle, and the building saved on the
 * character. A campaign that has never moved reads exactly as it always did.
 *
 * Only the HOME moves. Local Expert's "Your Home" and where the cast spend
 * their evenings still read the district the character grew up in
 * (`character_finance.home_district_key`): what you know about a neighbourhood
 * and who you know there do not come with you in the van.
 */
import {
  DEFAULT_START,
  districtOfPlace,
  FIRST_HOME_KEY,
  getPlace,
  housingById,
  lifestyleById,
  readFirstHome,
  readHousingText,
  resolveDestination,
  startingHomeOf,
  type Home,
} from "@/engine";
import type { Campaign, FullCharacter } from "@/lib/backend";

/** True once this campaign has a home of its own on file. */
export function hasMoved(campaign: Campaign): boolean {
  return Boolean(campaign.housing_id || campaign.lifestyle_id || campaign.home_place_key);
}

/** The kind of home they picked in creation, when it was not the one the book gives. */
export const firstHousing = (character: Pick<FullCharacter, "lifepath">) =>
  readFirstHome((character.lifepath?.general as Record<string, unknown> | null)?.[FIRST_HOME_KEY]);

export function campaignHome(campaign: Campaign, character: FullCharacter): Home {
  const start = startingHomeOf(
    character.character.role ?? null,
    character.finance?.home_place_key ?? null,
    firstHousing(character),
  );
  return {
    ...readHousingText(campaign.housing_id || start.housingId),
    lifestyleId: campaign.lifestyle_id || start.lifestyleId,
    placeKey: campaign.home_place_key || start.placeKey,
  };
}

/** A housing name is an address only when it refers to the character's own home. */
export function homeTravelDestination(
  campaign: Campaign,
  character: FullCharacter,
  destination: string | undefined,
): string | undefined {
  if (!destination || resolveDestination(destination)) return undefined;
  const normalize = (name: string) =>
    name
      .toLowerCase()
      .trim()
      .replace(/^(?:my|the|rented)\s+/, "")
      .replace(/^rented\s+/, "");
  const requested = normalize(destination);
  const home = campaignHome(campaign, character);
  const housing = housingById(home.housingId);
  if (requested === "home" || (housing && requested === normalize(housing.name))) {
    return (
      home.placeKey ?? resolveDestination(character.finance?.home_district_key) ?? DEFAULT_START
    );
  }
  return undefined;
}

/** Where home is on the map, and whether they are in it. */
export function homeOf({ campaign, character }: { campaign: Campaign; character: FullCharacter }) {
  const at = homeTravelDestination(campaign, character, "home")!;
  return { at, here: (campaign.location_key ?? DEFAULT_START) === at };
}

/**
 * The narrator's one line about home: the kind of place, the building and what
 * they eat. Names only — the rent is the engine's and never reaches the prose.
 */
export function homeLine(campaign: Campaign, character: FullCharacter): string {
  const home = campaignHome(campaign, character);
  const place = home.placeKey ? getPlace(home.placeKey) : undefined;
  const district = home.placeKey ? districtOfPlace(home.placeKey) : undefined;
  const housing = housingById(home.housingId)?.name ?? home.housingId;
  const lifestyle = lifestyleById(home.lifestyleId)?.name ?? home.lifestyleId;
  const at = place ? ` at ${place.name}${district ? ` (${district.name})` : ""}` : "";
  return `${housing}${at}${home.owned ? ", which they own" : ""}; eats ${lifestyle}`;
}
