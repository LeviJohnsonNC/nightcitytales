import {
  hourAt,
  placeKeyOf,
  readGmNotes,
  readNarrationPlace,
  readPurchaseEventData,
  resolveItemKind,
  shopsAt,
  type Mission,
} from "@/engine";
import { inventoryRequestOf } from "@/features/campaign/chatInventory";
import { keeperOf, type Dead } from "@/features/campaign/theDead";
import { itemArt, sceneArt as catalogArt } from "@/features/chargen/art";
import { nameFor } from "@/features/play/carriedKit";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import type { SceneFace } from "./sceneFaceModel";
import type { SceneArt } from "./sceneArt";
import { isOutdoorSceneArea } from "./sceneArea";
import { arrivalScene, environmentScene } from "./sceneEnvironment";
import {
  currentWhereabouts,
  lastSceneWhereabouts,
  ownInterior,
  reportedWhereabouts,
  type SceneWhereabouts,
} from "./sceneWhereabouts";
import { pilotKnownName, pilotOutcome, pilotPerson, pilotRoomArt } from "./scenePilot";
import {
  portraitOfCastName,
  portraitOfContact,
  portraitOfFace,
  portraitOfKeeper,
  speakingPortrait,
  type ScenePortrait,
} from "./scenePortrait";

export type ItemMoment = { name: string; role: string; artwork: ScenePortrait["artwork"] };

const boundaries = new Set([
  "travelled",
  "neighborhood_action",
  "encounter_started",
  "encounter_ended",
  "life_fight_settled",
  "phase_changed",
  "mission_started",
  "mission_completed",
  "moved_house",
  "day_began",
  "rested",
  "agent_call_ended",
]);

/** A missing room illustration falls back to the venue or district view. */
function sceneAt(
  location: string,
  minute: number | undefined,
  where: SceneWhereabouts | undefined,
  described = false,
): SceneArt {
  if (!where || "ground" in where || "indoors" in where)
    return environmentScene(location, minute, {
      ground: where && "ground" in where ? where.ground : undefined,
      indoors: !!where && "indoors" in where,
      described,
    });

  const exactArea = "area" in where;
  const base = environmentScene(location, minute, {
    indoors: !exactArea || !isOutdoorSceneArea(location, where.area.id),
    described: true,
  });
  // A time-of-day caption alone would label the whole venue as this room.
  // Keep the room heading, but identify the wider view even after a load error.
  const wider =
    base.artwork &&
    (!base.viewCaption || (base.precision === "place" && !base.viewCaption.startsWith("View of ")))
      ? { ...base, viewCaption: `View of ${base.title}` }
      : base;
  const name = exactArea
    ? where.area.name[0]!.toUpperCase() + where.area.name.slice(1)
    : where.room.name;
  const slot = exactArea
    ? `life.area.${placeKeyOf(location) ?? location}.${where.area.id}`
    : `life.room.${where.room.kind}`;
  const timed =
    exactArea && minute !== undefined ? catalogArt(`${slot}.${hourAt(minute)}`, name) : null;
  const picture = timed?.src
    ? timed
    : (!exactArea && pilotRoomArt(where.room)) || catalogArt(slot, name);
  return {
    ...wider,
    title: name,
    subtitle: base.title,
    ...(picture.src
      ? {
          artwork: { src: picture.src, srcSet: picture.srcSet ?? "" },
          alt: picture.alt,
          focalPoint: picture.focalPoint,
          viewCaption: exactArea ? undefined : "Room illustration",
          fallback: wider,
        }
      : {}),
  };
}

function localSceneNotes(location: string, event: CampaignEvent | undefined) {
  if (!event || readNarrationPlace(event.data) !== location) return null;
  const notes = readGmNotes(event.data);
  return notes?.view && notes.view.at !== location ? null : notes;
}

export function roomScene(
  location: string,
  event: CampaignEvent | undefined,
  atHome = false,
  minute?: number,
): SceneArt {
  const notes = localSceneNotes(location, event);
  return sceneAt(location, minute, reportedWhereabouts(location, notes, atHome), !!notes?.where);
}

function itemMoment(
  events: readonly CampaignEvent[],
  location: string,
  day: number,
  narration: CampaignEvent | undefined,
): ItemMoment | null {
  const startingEvent = [...events]
    .reverse()
    .find((event) => boundaries.has(event.type) || event.type === "player_input");
  const start = startingEvent ? events.indexOf(startingEvent) : -1;
  const input = events[start];
  const request = input?.type === "player_input" ? inventoryRequestOf(input) : undefined;
  const receipts = events
    .slice(start + 1)
    .filter((event) => event.type === "inventory_changed" || event.type === "purchase");
  if (receipts.length !== 1) return null;
  const receipt = receipts[0]!;
  let itemId: string;
  let role: string;
  if (receipt.type === "inventory_changed") {
    const data = receipt.data as {
      request_id?: unknown;
      mode?: unknown;
      item_id?: unknown;
      quantity?: unknown;
    } | null;
    if (
      !request ||
      data?.request_id !== request ||
      !narration ||
      narration.seq <= input!.seq ||
      readNarrationPlace(narration.data) !== location ||
      data.quantity !== 1 ||
      typeof data.item_id !== "string" ||
      (data.mode !== "take" && data.mode !== "give")
    )
      return null;
    itemId = data.item_id;
    role = data.mode === "take" ? "Acquired" : "Given";
  } else {
    const data = readPurchaseEventData(receipt.data);
    if (
      !data ||
      data.quantity !== 1 ||
      data.day !== day ||
      !shopsAt(location).some((shop) => shop.id === data.vendorId) ||
      (narration && receipt.seq < narration.seq)
    )
      return null;
    itemId = data.itemId;
    role = "Purchased";
  }
  const kind = resolveItemKind(itemId);
  if (!kind || kind === "ammunition") return null;
  const name = nameFor(kind, itemId);
  const art = itemArt(`${kind}.${itemId}`, name);
  return art.src ? { name, role, artwork: { src: art.src, srcSet: art.srcSet ?? "" } } : null;
}

/** A room-focused action can still get an incidental line of dialogue.
 * Its portrait should yield to what the player is looking at. */
const looksAround =
  /^(?:(?:i(?:['’]ll| will)?|let me|can i)\s+)?(?:(?:what (?:can|do) i see)|(?:(?:have|take|get) (?:a |another )?look|look|glance|peer|watch|gaze) (?:around|round|about|out|through)|(?:look at|scan|survey|study|inspect|examine|check|take in) (?:the |this |my )?(?:room|area|space|scene|surroundings|interior|window|alcove|booth|ceiling|walls?|floor|exits?))\b/i;

export function currentSceneNarration(
  location: string,
  events: readonly CampaignEvent[],
  narration: CampaignEvent | undefined,
) {
  return narration?.type === "life_narration" &&
    !events.some((event) => event.seq > narration.seq && boundaries.has(event.type)) &&
    (!readNarrationPlace(narration.data) || readNarrationPlace(narration.data) === location)
    ? narration
    : undefined;
}

export function lifeSceneMoment(input: {
  campaignId: string;
  location: string;
  day: number;
  minute?: number;
  events: readonly CampaignEvent[];
  narration?: CampaignEvent | undefined;
  faces: readonly SceneFace[];
  contacts: readonly CampaignNpc[];
  dead: readonly Dead[];
  localPerson?: { key: string; name: string } | null;
  player: string | null;
  atHome?: boolean;
  residents?: readonly string[];
  homePicture?: string | null;
  mission?: Mission | undefined;
  blocked: boolean;
  checking: boolean;
}): {
  scene: SceneArt;
  portrait: ScenePortrait | null;
  item: ItemMoment | null;
  storySpeaker?: Extract<SceneFace, { kind: "story" }>;
} {
  const { location, events, faces, contacts, narration, blocked, checking } = input;
  const current = currentSceneNarration(location, events, narration);
  const notes = localSceneNotes(location, current);
  const atHome = input.atHome ?? false;
  const reported = reportedWhereabouts(location, notes, atHome);
  const previous = lastSceneWhereabouts(events, location, atHome, current?.seq);
  const where = currentWhereabouts(location, reported, previous);
  const place = sceneAt(location, input.minute, where, !!notes?.where);
  // The street outside, an arrival and a saved apartment can all have the
  // same address. Preserve an explicit title like "Zero's container".
  const namedHome = !!where && ("room" in where || "area" in where);
  const example = input.homePicture?.startsWith("/images/homes/");
  const scene: SceneArt =
    atHome && input.homePicture && ownInterior(where, input.residents ?? [])
      ? {
          ...place,
          title: namedHome ? place.title : "Home",
          subtitle: namedHome
            ? place.subtitle
            : [place.title, place.subtitle].filter(Boolean).join(", "),
          artwork: { src: input.homePicture, srcSet: "" },
          precision: "place",
          alt: example
            ? "Example floor plan for this type of home"
            : "Your apartment with its current furniture and lighting",
          viewCaption: example ? "Example layout" : "Your place",
          focalPoint: undefined,
          fallback: place,
        }
      : place;
  const plain = { scene, portrait: null, item: null };
  if (blocked) return plain;
  const item = itemMoment(events, location, input.day, current);
  if (item && !checking) return { ...plain, item };
  if (checking) return plain;
  const start = [...events]
    .reverse()
    .find((event) => boundaries.has(event.type) || event.type === "player_input");
  const arrival = arrivalScene(location, input.minute, start, place);
  if (!current) return arrival ? { ...plain, scene: arrival } : plain;
  const result = pilotOutcome({
    events,
    start,
    narration: current,
    scene,
    day: input.day,
    mission: input.mission,
  });
  if (result) return { ...plain, scene: result };
  // Establish a newly pictured setting before focusing on someone in it.
  if (reported && place.artwork) {
    const prior = sceneAt(location, input.minute, previous);
    if (prior.title !== place.title || prior.artwork?.src !== place.artwork.src) return plain;
  }
  if (arrival && !notes?.view?.speaker && (!where || "ground" in where))
    return { ...plain, scene: arrival };
  if ((start && start.seq > current.seq) || looksAround.test(input.player?.trim() ?? ""))
    return plain;

  const inRoom = where && "room" in where;
  const keepers = inRoom
    ? []
    : shopsAt(location).flatMap((shop) => {
        const keeper = keeperOf(shop, input.dead);
        const portrait = keeper && portraitOfKeeper(shop.id, keeper.name, input.day);
        return portrait ? [{ id: shop.id, portrait }] : [];
      });
  const speaker = notes?.view?.at === location ? notes.view.speaker : undefined;
  if (notes?.view) {
    if (!speaker) return plain;
    if (speaker.kind === "story") {
      // This portrait is square. Keep the room in view, and reuse the
      // exact face from the file next to the reply instead of stretching it.
      const face = faces.find((f) => f.kind === "story" && f.id === speaker.id);
      return face?.kind === "story" ? { ...plain, storySpeaker: face } : plain;
    }
    if (speaker.kind === "contact") {
      const contact = contacts.find((npc) => (npc.npc_id ?? npc.name) === speaker.id);
      if (contact)
        return { ...plain, portrait: portraitOfContact(input.campaignId, contact, input.day) };
      const local = input.localPerson?.key === speaker.id ? input.localPerson : null;
      return {
        ...plain,
        portrait: local ? portraitOfCastName(local.name, input.day, local.key) : null,
      };
    }
    const keeper = speaker.kind === "person" && keepers.find((person) => person.id === speaker.id);
    if (keeper) return { ...plain, portrait: keeper.portrait };
    if (speaker.kind === "person" && !inRoom) {
      const portrait = pilotPerson(
        location,
        speaker.id,
        input.day,
        pilotKnownName(location, speaker.id, events, contacts),
      );
      if (portrait) return { ...plain, portrait };
    }
    if (speaker.kind !== "walkon") return plain;
    const walkon = faces.find((face) => face.kind === "walkon" && face.subject === speaker.id);
    return { ...plain, portrait: walkon ? portraitOfFace(walkon, true, input.day) : null };
  }
  const candidates = [
    ...keepers.map(({ portrait }) => portrait),
    ...faces.flatMap((face) => {
      const portrait = portraitOfFace(face, false, input.day, input.localPerson);
      return portrait ? [portrait] : [];
    }),
  ];
  const distinct = candidates.filter(
    (portrait, index) =>
      candidates.findIndex((candidate) => candidate.name === portrait.name) === index,
  );
  return { ...plain, portrait: speakingPortrait(distinct, input.player, current.summary ?? "") };
}
