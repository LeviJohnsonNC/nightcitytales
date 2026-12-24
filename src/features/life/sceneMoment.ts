import {
  placeKeyOf,
  readGmNotes,
  readNarrationPlace,
  readPurchaseEventData,
  resolveItemKind,
  shopsAt,
} from "@/engine";
import { inventoryRequestOf } from "@/features/campaign/chatInventory";
import { keeperOf, type Dead } from "@/features/campaign/theDead";
import { itemArt, sceneArt as catalogArt } from "@/features/chargen/art";
import { nameFor } from "@/features/play/carriedKit";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import type { SceneFace } from "./sceneFaceModel";
import type { SceneArt } from "./sceneArt";
import { savedPilotArea } from "./sceneArea";
import { arrivalScene, environmentScene } from "./sceneEnvironment";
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

/** Room slots are additive entries in the existing art manifest. A missing slot
 * retains the actual venue/district art, with a caption naming the view. */
export function roomScene(
  location: string,
  event: CampaignEvent | undefined,
  atHome = false,
  minute?: number,
): SceneArt {
  const base = environmentScene(location, minute);
  const notes = readGmNotes(event?.data);
  if (
    !notes ||
    !event ||
    readNarrationPlace(event.data) !== location ||
    (notes.view && notes.view.at !== location)
  )
    return base;
  const room = notes.room;
  const savedArea =
    notes.view?.area ?? (!room ? savedPilotArea(location, base.title, notes.where) : undefined);
  const area = savedArea?.id === "home-workbench" && !atHome ? undefined : savedArea;
  if (!room && !area) return environmentScene(location, minute, notes.where);
  const exactArea = area && (!room || area.id === "home-workbench");
  const name = exactArea ? area.name[0]!.toUpperCase() + area.name.slice(1) : room!.name;
  const picture = exactArea
    ? catalogArt(`life.area.${placeKeyOf(location) ?? location}.${area.id}`, name)
    : (pilotRoomArt(room!) ?? catalogArt(`life.room.${room!.kind}`, name));
  return {
    ...base,
    title: name,
    subtitle: base.title,
    ...(picture.src
      ? {
          artwork: { src: picture.src, srcSet: picture.srcSet ?? "" },
          alt: picture.alt,
          focalPoint: picture.focalPoint,
          viewCaption: exactArea ? undefined : "Room illustration",
          fallback: base,
        }
      : {
          viewCaption: base.artwork ? (base.viewCaption ?? `View of ${base.title}`) : undefined,
          fallback: base.fallback,
        }),
  };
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

/** On entry, show the new illustrated area once before a conversational
 * close-up can take over. A follow-up in the same room may feature its speaker. */
function enteredIllustratedArea(
  events: readonly CampaignEvent[],
  current: CampaignEvent,
  location: string,
  scene: SceneArt,
  atHome = false,
  minute?: number,
): boolean {
  if (!scene.artwork || scene.artwork.src === environmentScene(location, minute).artwork?.src)
    return false;
  const before = [...events]
    .reverse()
    .find(
      (event) =>
        event.seq < current.seq && (event.type === "life_narration" || boundaries.has(event.type)),
    );
  if (!before || boundaries.has(before.type)) return true;
  const last = roomScene(location, before, atHome, minute);
  return last.title !== scene.title || last.artwork?.src !== scene.artwork.src;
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
  blocked: boolean;
  checking: boolean;
}): { scene: SceneArt; portrait: ScenePortrait | null; item: ItemMoment | null } {
  const { location, events, faces, contacts, narration, blocked, checking } = input;
  const current =
    narration?.type === "life_narration" &&
    !events.some((event) => event.seq > narration.seq && boundaries.has(event.type)) &&
    (!readNarrationPlace(narration.data) || readNarrationPlace(narration.data) === location)
      ? narration
      : undefined;
  const notes = readGmNotes(current?.data);
  const scene = roomScene(location, current, input.atHome, input.minute);
  const plain = { scene, portrait: null, item: null };
  if (blocked) return plain;
  const item = itemMoment(events, location, input.day, current);
  if (item && !checking) return { ...plain, item };
  if (checking) return plain;
  const start = [...events]
    .reverse()
    .find((event) => boundaries.has(event.type) || event.type === "player_input");
  const arrival = arrivalScene(location, input.minute, start, scene);
  if (!current) return arrival ? { ...plain, scene: arrival } : plain;
  const result = pilotOutcome({ events, start, narration: current, scene, day: input.day });
  if (result) return { ...plain, scene: result };
  if (enteredIllustratedArea(events, current, location, scene, input.atHome, input.minute))
    return plain;
  if (arrival && !notes?.view?.speaker && !notes?.room && !notes?.view?.area)
    return { ...plain, scene: arrival };

  const keepers = notes?.room
    ? []
    : shopsAt(location).flatMap((shop) => {
        const keeper = keeperOf(shop, input.dead);
        const portrait = keeper && portraitOfKeeper(shop.id, keeper.name, input.day);
        return portrait ? [{ id: shop.id, portrait }] : [];
      });
  const speaker = notes?.view?.at === location ? notes.view.speaker : undefined;
  if (notes?.view) {
    if (!speaker) return plain;
    if (speaker.kind === "contact") {
      const contact = contacts.find((npc) => (npc.npc_id ?? npc.name) === speaker.id);
      if (contact)
        return { ...plain, portrait: portraitOfContact(input.campaignId, contact, input.day) };
      const local = input.localPerson?.key === speaker.id ? input.localPerson : null;
      return { ...plain, portrait: local ? portraitOfCastName(local.name, input.day) : null };
    }
    const keeper = speaker.kind === "person" && keepers.find((person) => person.id === speaker.id);
    if (keeper) return { ...plain, portrait: keeper.portrait };
    if (speaker.kind === "person" && !notes.room) {
      const portrait = pilotPerson(
        location,
        speaker.id,
        input.day,
        pilotKnownName(location, speaker.id, events, contacts),
      );
      if (portrait) return { ...plain, portrait };
    }
    const walkon = faces.find((face) => face.kind === "walkon" && face.subject === speaker.id);
    return { ...plain, portrait: walkon ? portraitOfFace(walkon, true, input.day) : null };
  }
  const candidates = [
    ...keepers.map(({ portrait }) => portrait),
    ...faces.flatMap((face) => {
      const portrait = portraitOfFace(face, false, input.day);
      return portrait ? [portrait] : [];
    }),
  ];
  const distinct = candidates.filter(
    (portrait, index) =>
      candidates.findIndex((candidate) => candidate.name === portrait.name) === index,
  );
  return { ...plain, portrait: speakingPortrait(distinct, input.player, current.summary ?? "") };
}
