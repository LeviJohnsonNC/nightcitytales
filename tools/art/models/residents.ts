/** Review the real cast against the existing portrait files. No campaign access. */
import drawn from "../../../src/data/cast/people-drawn.json";
import atlas from "../../../src/data/atlas/place-shops.json";
import { NPC_DIRECTORY } from "../../../src/features/cast/npcDirectory";
import { venuePeople } from "../../../src/features/life/faces/identity";
import { keeperImage } from "../../../src/features/life/shop/keeperArt";
import { opponents, type Opponent } from "../../../src/features/play/people/opponents";
import { personAppearance } from "../../../src/features/play/people/appearance";

export const residents = [...venuePeople.map((p) => p.id), ...Object.keys(drawn.cast)];

export function residentOf(key: string) {
  const office = NPC_DIRECTORY.find((p) => p.id === key);
  const venue = venuePeople.find((p) => p.id === key);
  const keeper = atlas.shops.find((s) => s.vendor + "@" + s.place === key)?.keeper;
  const name = venue?.name ?? office?.name ?? keeper?.name;
  if (!name) throw Error("Unknown face " + key);
  const image = venue
    ? ["lenora", "ayu", "winnie", "zuzu"].includes(key)
      ? "/images/life-wave-two-v1/venue-" + venue.at + "-" + key + "-primary-512.webp"
      : "/images/life-pilot-v1/" + name.toLowerCase().replace(" ", "-") + "-512.webp"
    : keeper
      ? keeperImage(key)
      : "/images/cast/" + key + "-512.webp";
  const enemy = Object.hasOwn(opponents, key) ? opponents[key as Opponent] : null;
  const identity = enemy ? enemy.profile + "_" + enemy.number : key;
  return { name, image, appearance: personAppearance({ key: identity, name }) };
}
