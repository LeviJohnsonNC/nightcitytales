import {
  coffeePlaces,
  goodOf,
  type HomeRoom,
  type Seating,
  type Shared,
  type Use,
} from "@/engine/homeRoom";

type Solo = Extract<
  Use,
  "shower" | "wash" | "soak" | "read" | "water" | "play" | "keys" | "game" | "punch" | "sleep"
>;
export type HomeAction = {
  activity: Shared | Solo;
  with?: string;
  seat?: Seating;
  /** The housemate prepared this and is handing the player their portion. */
  hosted?: true;
  /** A short line actually said by this person in this passage. */
  reply?: string;
  shout?: boolean;
};

/** Don't advertise an action whose prop isn't in this room. The final
 * positions and paths are chosen by the stage, after the actors load. */
export function canShow(home: HomeRoom, activity: HomeAction["activity"]) {
  switch (activity) {
    case "coffee":
      return home.items.some((it) => coffeePlaces.some((good) => good === it.good));
    case "dinner":
    case "sit":
    case "talk":
      return true;
    default:
      return home.items.some((it) => goodOf(it.good)?.uses?.includes(activity));
  }
}
