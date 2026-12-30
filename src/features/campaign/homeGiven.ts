/** What the campaign has given them for their home: a trophy for everything its record says
 * happened, and their Role's own piece at the Rank they are (`engine/homeRoom/trophies.ts`). */
import {
  calledBy,
  everyMatter,
  isPlayersWord,
  nightDocs,
  nightFixers,
  nightFlames,
  nightFoes,
  nightFriends,
  nightLandlords,
  ownOf,
  whoseNight,
  WEAPONS,
  type SheetItem,
} from "@/engine";
import { rolePiece, trophiesFor, withGiven, type Given } from "@/engine/homeRoom";
import type {
  Campaign,
  CampaignEvent,
  CampaignFlag,
  CampaignInventoryItem,
  CampaignNpc,
  FullCharacter,
} from "@/lib/backend";
import { arcPeopleFor } from "./arcs";
import { nightsThere } from "./closer";
import type { LivedIn } from "./homeRoom";
import { peopleIn } from "./people";
import { kitRecord, type ShopContext } from "./shopping";
import { tallyFrom } from "./tally";
import { readTheDead } from "./theDead";

type From = {
  campaign: Campaign;
  character: FullCharacter;
  npcs: CampaignNpc[];
  flags: CampaignFlag[];
  /** Rows of `TROPHY_EVENTS`, the news and every settled job. */
  events: CampaignEvent[];
  memories: CampaignEvent[];
  sheet: SheetItem[];
  reputation: number;
  truths: number;
  places: number;
};
/** What kind of thing it is, by whose it was. */
const whichOf = (name: string) => {
  const role = whoseNight(name) ?? "friend";
  const all = {
    friend: nightFriends,
    fixer: nightFixers,
    ripperdoc: nightDocs,
    landlord: nightLandlords,
    old_flame: nightFlames,
    enemy: nightFoes,
  }[role];
  return { role, kind: Math.max(0, all.indexOf(name)) };
};
export function givenFrom({ campaign, character, npcs, flags, ...from }: From): Given[] {
  const { name, handle, role } = character.character;
  const dead = readTheDead(flags);
  const called = (who: string) => npcs.find((n) => n.npc_id === who)?.name;
  const piece = rolePiece(role, character.roleAbility?.rank ?? 0);
  return [
    ...(piece ? [piece] : []),
    ...trophiesFor({
      ...from,
      name,
      handle: handle?.trim() || name,
      day: campaign.day,
      bodies: tallyFrom(flags).bodies,
      // Nobody lights a candle for somebody they could not stand.
      lost: dead.filter((d) =>
        npcs.some((n) => n.disposition > 0 && (n.npc_id === d.id || n.name === d.name)),
      ),
      kept: everyMatter(peopleIn(from.memories))
        .filter((m) => isPlayersWord(m.kind) && m.how === "kept")
        .map((m) => ({ name: called(m.who) ?? m.name, day: m.day })),
      nights: nightsThere(from.events).map(({ friend, day }) => ({
        name: calledBy(friend.name),
        ...whichOf(friend.name),
        says: ownOf(friend.name)?.gift ?? "",
        day,
      })),
      through: arcPeopleFor(npcs, campaign.id).filter((p) => p.state.branch === "involved"),
    }),
  ];
}
/** Every weapon they own, dearest first, for a rack: which it is, and what it has been through
 * once that has been read. */
export const gunsOf = (
  inventory: readonly CampaignInventoryItem[],
  been?: Pick<ShopContext, "events" | "history">,
) =>
  inventory
    .flatMap((row) => {
      const gun = row.quantity > 0 && WEAPONS.find((w) => w.id === row.item_id);
      return gun ? [{ row, gun }] : [];
    })
    .sort((a, b) => b.gun.cost - a.gun.cost || a.gun.name.localeCompare(b.gun.name))
    .flatMap(({ row, gun: { id, name } }) =>
      Array.from({ length: row.quantity }, () => ({
        id,
        name,
        says: been ? kitRecord(been, row, name) : null,
      })),
    );
export function givenTo(home: LivedIn, from: From): LivedIn {
  const room = withGiven(home.room, givenFrom(from));
  return room === home.room ? home : { ...home, room };
}
