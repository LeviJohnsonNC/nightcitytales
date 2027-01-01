import { useQuery } from "@tanstack/react-query";
import { generateJob, getMission, goodAt, storyOf, taleId, theirId, type GoodAt } from "@/engine";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { peopleRemember } from "@/features/campaign/people";
import { runWorldTick } from "@/features/campaign/worldTick";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { departInLife } from "@/features/life/mapDeparture";
import { loadLife } from "@/features/life/lifeBundleOps";
import { LifeScreen } from "@/features/life/LifeScreen";
import { PlayScreen } from "@/features/play/PlayScreen";
import { campaignScreen } from "@/features/play/campaignScreen";
import { CAMPAIGN_ID as id, equipNetrunner } from "@/features/life/__tests__/lifeTurnHarness";
import { chooseOpening, loadOpeningBundle } from "@/features/opening/openingOps";
import { postHookOffer } from "@/features/life/postHookOffer";
import { db, api } from "./jobsCampaign";

// Advance the clock between visits with a fixed 'somebody moves' die.
// No staged message, receipt or person. The campaign decides who calls.
async function tomorrow() {
  await api.setCampaignClock(id, { day: db.campaign.day + 1, minute: 600 });
  const b = await loadLife(id);
  const random = Math.random;
  try {
    Math.random = () => 0.93;
    return await runWorldTick({
      campaignId: id,
      day: b.clock.day,
      minute: b.clock.minute,
      npcs: b.npcs,
      situations: b.situations,
      people: peopleRemember(b),
      eurobucks: b.vitals.eurobucks,
      closer: b.closer,
      memories: b.memories,
      ties: b.ties,
    });
  } finally {
    Math.random = random;
  }
}
Object.assign(window, {
  jobsTomorrow: tomorrow,
  jobsTravel: async (place: string) => departInLife(await loadLife(id), place),
});

async function seed() {
  if (db.events.length) return;
  const pilot = new URL(location.href).searchParams.get("pilot");
  if (pilot === "stadium") {
    equipNetrunner(db);
    db.campaign.location_key = "x3";
    await api.appendCampaignEvent({
      campaign_id: id,
      type: "life_narration",
      summary: "The floodlights catch the south turnstiles. A cable hangs beside the gate.",
      data: { at: "x3", day: db.campaign.day, title: "Eagle Rock", actions: [] },
    });
    return;
  }
  if (pilot === "hotel" || pilot === "studio") {
    const studio = pilot === "studio";
    if (studio) {
      db.inventory.push({
        id: "camera",
        campaign_id: id,
        item_id: "agent",
        quantity: 1,
        equipped: true,
        kind: "gear",
        condition: "good",
        notes: null,
        ammo_loaded: null,
        current_sp: null,
        slot: null,
      });
    }
    await loadLife(id);
    const code = studio
      ? "story-popcorn-flavored-kibble"
      : taleId({ plot: "sickness", tier: 0, seed: 8421, edition: 2 });
    await postHookOffer(id, "life", getMission(code));
    return;
  }
  if (pilot === "personal" || pilot === "tale") {
    const { npcs, work } = await loadLife(id);
    const who = npcs.find((n) => castMemberFrom(n)?.role === "friend")!;
    const contact = castMemberFrom(who)!;
    const { key, name, role } = contact;
    const tie = work.ties.find((t) => t.key === key)!;
    const friend = { key, name, good: goodAt({ id: key, role, good: goodAtOf(who) }) as GoodAt };
    const code =
      pilot === "personal"
        ? theirId({ night: 1, tier: 0, seed: 8421, friend })
        : taleId({ plot: "parcel", tier: 0, seed: 8421, tie });
    if (pilot === "personal") {
      // The game chooses the friend. A real caller may already be at the
      // player's home, so derive the fixture's start from the agreed spot.
      const story = storyOf(code)!;
      const meeting = story.spots.find((spot) => spot.id === story.offer.spot)!.placeKey;
      db.campaign.location_key = new URL(location.href).searchParams.has("together")
        ? meeting
        : meeting === "u2"
          ? "o3"
          : "u2";
    }
    await postHookOffer(
      id,
      "life",
      getMission(code),
      undefined,
      pilot === "personal" ? contact : null,
    );
    return;
  }
  if (pilot === "quick" || pilot === "counter" || pilot === "retrieval") {
    if (pilot === "retrieval") {
      equipNetrunner(db);
      db.campaign.location_key = "c3";
    }
    if (pilot === "counter") db.campaign.location_key = "c2";
    await api.appendCampaignEvent({
      campaign_id: id,
      type: "life_narration",
      summary:
        pilot === "counter"
          ? "Your Agent rings while you’re at the counter."
          : "The kettle whistles just as your Agent rings.",
      data: { at: db.campaign.location_key, day: db.campaign.day, title: "Incoming", actions: [] },
    });
    await postHookOffer(id, "life", generateJob(pilot === "retrieval" ? 51 : 0x110));
  } else {
    await chooseOpening(await loadOpeningBundle(id), "take_work", {
      title: "Incoming",
      paragraphs: ["Something rattles inside the heater.", "Your Agent lights up."],
      replies: {
        see_someone: "Still up?",
        just_living: "You settle in.",
        role_action: "Anybody there?",
      },
    });
  }
}
let start: Promise<void> | undefined;
export function SceneReview() {
  const { data, error } = useQuery({
    queryKey: ["campaign-phase", id],
    queryFn: async () => {
      await (start ??= seed());
      return campaignScreen({ ...db.campaign, opening: false, combat: false });
    },
  });
  if (error) throw error;
  return !data ? null : data === "life" ? (
    <LifeScreen campaignId={id} />
  ) : (
    <PlayScreen campaignId={id} />
  );
}
