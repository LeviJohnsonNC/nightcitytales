/** The Life illustration is a still of the saved room. A campaign can start
 * here without ever opening the interactive apartment on this device. */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { districtOfPlace, hashed } from "@/engine";
import { lightAt, viewOver, type CityView, type HomeRoom } from "@/engine/homeRoom";
import { possessions } from "./stage/guests/things";
import { homeOf } from "@/features/campaign/home";
import { gunsOf } from "@/features/campaign/homeGiven";
import type { LifeBundle } from "@/features/life/lifeBundleOps";
import { lastSceneWhereabouts, ownInterior } from "@/features/life/sceneWhereabouts";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";

export type RoomPicture = {
  room: HomeRoom;
  outside: CityView;
  hour: "day" | "night";
  arms: string[];
  decor?: ReturnType<typeof possessions>;
};

/** A price change or a new shirt doesn't change the room. Earned
 * decorations can change it even when the saved revision is the same. */
export function pictureKey(at: string, { room, outside, hour, arms, decor }: RoomPicture) {
  const { plan, look, floors, walls, items, boxes, mess } = room;
  const frame = JSON.stringify([
    2,
    at,
    plan,
    look,
    floors,
    walls,
    items,
    boxes,
    mess,
    outside,
    hour,
    arms,
    decor,
    (room.album ?? []).filter((p) => p.wall).map(({ id, frame, wall }) => [id, frame, wall]),
  ]);
  // Only the image and an invalidation key belong in browser storage.
  // Keep the contents of boxes and lettering on trophies out of the key.
  return `room-${frame.length}-${hashed(frame)}`;
}

export function useHomePicture(bundle: LifeBundle | undefined | null) {
  const found = bundle?.homeRoom;
  const inventory = bundle?.inventory;
  const hour = lightAt(bundle?.clock.minute ?? 0);
  const address = bundle && homeOf(bundle).at;
  const outside = viewOver(address ? districtOfPlace(address)?.key : undefined);
  const { name, handle } = bundle?.character.character ?? {};
  const events = bundle?.events;
  const guests = bundle?.guests.kept;
  const day = bundle?.clock.day;
  const key = `home-picture/${bundle?.campaign.id}`;
  const source = useMemo(() => {
    if (!found || !inventory || !events || !address) return null;
    if (!ownInterior(lastSceneWhereabouts(events, address, true), [name ?? "", handle ?? ""]))
      return null;
    const arms = gunsOf(inventory).map((gun) => gun.id);
    const input = {
      room: found.room,
      hour,
      outside,
      arms,
      ...(guests && day !== undefined && { decor: possessions(found.room, guests, day, found.at) }),
    };
    return { input, stamp: pictureKey(found.at, input) };
  }, [found, inventory, hour, outside, events, address, name, handle, guests, day]);
  const picture = useQuery({
    queryKey: [key, source?.stamp],
    enabled: !!source,
    staleTime: Infinity,
    retry: false,
    initialData: () => {
      if (!source) return;
      // Don't flash an example while a valid local frame is available.
      // Old screenshots included people and private activities. Ignore them.
      const kept = remembered(key);
      if (kept?.startsWith(source.stamp + "|data:image/jpeg;base64,"))
        return kept.slice(source.stamp.length + 1);
      return undefined;
    },
    queryFn: async ({ signal }) => {
      if (!source) return null;
      const { input, stamp } = source;
      const { photographRoom } = await import("./stage/roomPhoto");
      const src = await photographRoom(input, signal);
      if (src && !signal.aborted) keep(key, stamp + "|" + src);
      return src;
    },
  });
  // A first render can take a moment. A device without WebGL can still
  // show the labelled layout for the correct type of apartment.
  return picture.data ?? (source ? `/images/homes/${source.input.room.plan}.webp` : null);
}
