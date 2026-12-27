/** Where a fight can be had, and who has been sent there: everything about each of the three
 * that is not a rule. */
import { SETUPS, setupOf, type FloorId, type SetupId } from "@/engine/skirmish";

type Place = {
  name: string;
  /** Its painting. */
  picture: string;
  /** Who is waiting there. */
  who: string;
  /** While the room is being got ready. */
  when: string;
  /** What somebody at a desk had to say about it. */
  order: string;
  /** What more of them come in by, and what a friend does. */
  door: string;
  street: string;
  /** The place off the atlas whose finish it wears. The yard's look is saved with its map. */
  look?: string;
};
const at = (file: string) => `/images/places/${file}-640.webp`;
export const PLACES: Record<FloorId, Place> = {
  club: {
    name: "Totentanz",
    picture: at("totentanz"),
    who: "A gang that does collections. They like it close.",
    when: "Totentanz, a little after two",
    order: "Recover the item undamaged. The container is not required.",
    door: "service door",
    street: "street door",
    look: "d4",
  },
  tower: {
    name: "Continental Brands",
    picture: at("continental-brands-offices"),
    who: "Corporate security. A shield, two drones, and somebody after your chrome.",
    when: "Continental Brands, ground floor, after hours",
    order: "The container has entered a client's offices. Recover the item, and mind the desks.",
    door: "back stairs",
    street: "front doors",
    look: "c2",
  },
  yard: {
    name: "Heywood Docks",
    picture: at("heywood-docks"),
    who: "Bounty hunters. One of them is a long way off, and patient.",
    when: "Heywood Docks, the container yard, raining",
    order: "Recovery has gone out to tender. Paid on receipt of the item, in any condition.",
    door: "yard gate",
    street: "road",
  },
};
export const FLOORS = Object.keys(PLACES) as FloorId[];
export const floorOf = (setup: SetupId): FloorId => setupOf(setup).floor;
export const placeOf = (setup: SetupId): Place => PLACES[floorOf(setup)];
/** The fights there are to have in a place: the ordinary one first. */
export const fightsAt = (floor: FloorId): SetupId[] =>
  SETUPS.filter((id) => floorOf(id) === floor).sort(
    (a, b) =>
      +!!setupOf(a).goal - +!!setupOf(b).goal || +!!setupOf(a).waves[0] - +!!setupOf(b).waves[0],
  );

const COUNT = ["None", "One", "Two", "Three", "Four", "Five", "Six"];
/** The ones that are about something. */
const ABOUT: Partial<Record<SetupId, { name: string; words: string }>> = {
  hold: {
    name: "Hold out",
    words: "Seven rounds until your ride. They keep coming. Ash is with you.",
  },
  maestro: { name: "The Maestro", words: "He runs everybody in the room. Rook is with you." },
  feed: { name: "Off the air", words: "Five rounds to pull the plug on something." },
  walkout: { name: "Get her out", words: "Noor saw something. The far gate, alive." },
  runner: { name: "The courier", words: "He is not here to fight. Don't let him reach the gate." },
  meathook: { name: "Meathook", words: "One of them. Watch the floor. Rook is with you." },
};
export const fightWords = (setup: SetupId) => {
  const about = ABOUT[setup];
  if (about) return about;
  const {
    foes,
    waves: [second],
  } = setupOf(setup);
  const many = COUNT[foes.length]!;
  return second
    ? {
        name: "A bad night",
        words: `${many}, then ${COUNT[second.foes.length]!.toLowerCase()} more.`,
      }
    : { name: "One team", words: `${many} of them. About five minutes.` };
};
