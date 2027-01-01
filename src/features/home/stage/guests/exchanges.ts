/** Only local small talk. A line from Life always comes first and the
 * actor turns to whoever it was addressed to. Nothing here enters the log. */
import type { Cue, HomeRoom } from "@/engine/homeRoom";
import { frameLocations } from "../../frameLocations";
import type { Reaction } from "./gestures";
import { shortName } from "../../guestWords";
import { occasionName } from "../../eveningChoices";

export type Line = { key: string; line?: string; to?: string; reaction?: Reaction };
type Who = { key: string; name: string };
/** Only a photograph visibly hanging in the room can catch someone's
 * eye when they come through the door. No journal or visit credit. */
export function noticesPicture(room: HomeRoom, key: string) {
  if (!room.album?.length) return;
  const frame = frameLocations(room).find(({ photo }) => photo.people.some((p) => p.key === key));
  if (!frame) return;
  const { photo } = frame;
  const words = {
    housewarming: "You kept that one from the housewarming. Look at us.",
    job: "Is that from after the job? I’d forgotten how tired we looked.",
    survived: "You hung that one up. We really did make it home.",
    friends: "Hey, that’s us on the wall. I like that one.",
  };
  return {
    at: { x: frame.x, y: frame.y },
    line: photo.occasion
      ? words[photo.occasion]
      : photo.people.length === 1
        ? "You framed the one of us? I’ve been meaning to ask for a copy."
        : "Look at us up there. You even got everybody in the shot.",
  };
}

export function exchange(cue: Cue, people: Who[], variant: number): Line[] {
  const shift = people.length ? variant % people.length : 0;
  const [a, b, c] = [...people.slice(shift), ...people.slice(0, shift)];
  if (!a) return [];
  const one = shortName(a.name);
  const other = b && shortName(b.name);
  if (cue.kind === "toast" && cue.occasion) {
    const toast = {
      housewarming: "To a door that locks. And opens for us.",
      job: "To having that one behind us.",
      survived: "To everybody still at this table.",
      friends: "To the people who show up.",
    };
    return [
      { key: a.key, line: toast[cue.occasion] },
      ...(b
        ? [
            {
              key: b.key,
              to: a.key,
              line: occasionName[cue.occasion] + "!",
              reaction: "smile" as const,
            },
          ]
        : []),
    ];
  }
  if (!b) return [];
  const say = (first: string, answer: string, reaction: Reaction = "talk"): Line[] => [
    { key: a.key, line: first, to: b.key },
    { key: b.key, line: answer, to: a.key, reaction },
  ];
  switch (cue.kind) {
    case "introduce":
      return [
        ...say("So you’re " + other + ".", "Depends. Who’s asking, " + one + "?", "laugh"),
        ...(c
          ? [{ key: c.key, line: "I’m " + shortName(c.name) + ". Save me a seat.", to: b.key }]
          : []),
      ];
    case "cards":
      return variant % 2
        ? say("You’re counting.", "I’ve seen your shuffle.", "shrug")
        : say("You blink when you’ve got a good hand.", "I blink. I’m organic.", "laugh");
    case "dinner":
      return variant % 2
        ? say("Easy on the chili, " + other + ".", "That’s the best bit.", "disagree")
        : say("Anybody want the last one?", "You were halfway through it when you asked.", "laugh");
    case "coffee":
      return say("You call this coffee?", "I call it a jump start.", "shrug");
    case "watch":
      return say(
        "That’s the guy from the elevator.",
        "Different guy. Same cheap chrome.",
        "disagree",
      );
    case "sit":
    case "talk":
      return say("You two always this quiet?", "We were waiting for you to stop.", "laugh");
    default:
      return [];
  }
}
