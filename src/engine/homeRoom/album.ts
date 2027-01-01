/** Small in-game prints stored with the room. Keep the bytes out of
 * event summaries, prompts, URLs and identity keys. */
import data from "@/data/rules/home-guests.json";
import { OCCASIONS, type Occasion } from "./evening";
import type { HomeRoom } from "./room";

export const FRAME_STYLES = ["walnut", "brass", "graphite"] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];
export type PrintWall = "back" | "left";
export type Photo = {
  id: string;
  day: number;
  minute: number;
  jpeg: string;
  people: { key: string; name: string }[];
  occasion?: Occasion;
  /** Only a typed camera request has a source turn. Reopening it never
   * puts two copies of the same print in the album. */
  source?: number;
  frame: FrameStyle;
  wall?: PrintWall;
};
export const ALBUM_SIZE = data.togetherAtHome.album;
export const IMAGE_LIMIT = 32768;
const whole = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const label = (s: unknown): s is string => typeof s === "string" && !!s.trim() && s.length <= 160;
export function readAlbum(value: unknown): Photo[] | undefined {
  if (!Array.isArray(value)) return;
  const read: Photo[] = [];
  for (const raw of value.slice(0, ALBUM_SIZE) as Photo[]) {
    if (
      !label(raw?.id) ||
      !/^[a-zA-Z0-9-]{1,48}$/.test(raw.id) ||
      read.some((p) => p.id === raw.id) ||
      !whole(raw.day) ||
      !whole(raw.minute) ||
      raw.minute >= 1440 ||
      typeof raw.jpeg !== "string" ||
      raw.jpeg.length > IMAGE_LIMIT ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(raw.jpeg) ||
      !Array.isArray(raw.people) ||
      raw.people.length > data.most ||
      raw.people.some((p) => !label(p?.name) || !label(p?.key))
    )
      continue;
    const { id, day, minute, jpeg, source, wall, frame } = raw;
    const occasion = OCCASIONS.find((o) => o === raw.occasion);
    read.push({
      id,
      day,
      minute,
      jpeg,
      people: raw.people.map(({ key, name }) => ({ key, name })),
      frame: FRAME_STYLES.includes(frame) ? frame : "walnut",
      ...(whole(source) && { source }),
      ...(occasion && { occasion }),
      ...((wall === "back" || wall === "left") && { wall }),
    });
  }
  return read.length ? read : undefined;
}
export function keepPhoto(home: HomeRoom, photo: Photo): HomeRoom {
  const album = home.album ?? [];
  if (
    album.length >= ALBUM_SIZE ||
    album.some(
      (p) => p.id === photo.id || (photo.source !== undefined && photo.source === p.source),
    )
  )
    return home;
  const valid = readAlbum([photo])?.[0];
  return valid ? { ...home, album: [valid, ...album] } : home;
}
export function framePhoto(
  home: HomeRoom,
  id: string,
  frame: FrameStyle,
  wall?: PrintWall,
): HomeRoom {
  if (!home.album?.some((p) => p.id === id)) return home;
  return {
    ...home,
    album: home.album.map((p) => {
      if (p.id !== id) return p;
      const { wall: _, ...rest } = p;
      return { ...rest, frame, ...(wall && { wall }) };
    }),
  };
}
export function putAway(album: Photo[]) {
  return album.map(({ wall: _, ...p }) => p);
}
export function discardPhoto(home: HomeRoom, id: string): HomeRoom {
  if (!home.album?.some((p) => p.id === id)) return home;
  const { album, ...room } = home;
  const rest = album.filter((p) => p.id !== id);
  return rest.length ? { ...room, album: rest } : room;
}
