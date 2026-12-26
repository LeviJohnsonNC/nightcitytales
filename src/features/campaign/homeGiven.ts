/** What the campaign has given them for their home: a trophy for everything its record says
 * happened, and their Role's own piece at the Rank they are (`engine/homeRoom/trophies.ts`). */
import { everyMatter, isPlayersWord, type SheetItem } from "@/engine";
import { rolePiece, trophiesFor, withGiven, type Given } from "@/engine/homeRoom";
import type {
  Campaign,
  CampaignEvent,
  CampaignFlag,
  CampaignNpc,
  FullCharacter,
} from "@/lib/backend";
import { arcPeopleFor } from "./arcs";
import type { LivedIn } from "./homeRoom";
import { peopleIn } from "./people";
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
      through: arcPeopleFor(npcs, campaign.id).filter((p) => p.state.branch === "involved"),
    }),
  ];
}
export function givenTo(home: LivedIn, from: From): LivedIn {
  const room = withGiven(home.room, givenFrom(from));
  return room === home.room ? home : { ...home, room };
}
