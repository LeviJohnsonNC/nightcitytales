/** What the fixer across the table says, given what they have been told. */
import { fixerVoice } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { ROLE_NAME } from "./roleCards";
import type { PageId, Showing } from "./scenes";

/** Before anybody has been picked there is nobody to say it. */
const ROOM =
  "Three people in Night City will take a meeting with a stranger. Who are you here to see?";

/** What is said, and which line it is: a name typed into one does not make it a new line. */
export type Line = { text: string; key: string };

export function fixerLine(
  page: PageId,
  state: ChargenState,
  showing: Showing & {
    /** They have turned to a Role, so the answer to the question is on the table. */
    turned: boolean;
    /** The picture is up and nobody has kept it yet. */
    looking: boolean;
  },
): Line {
  const voice = fixerVoice(state.castPlan?.picks.fixer);
  if (!voice) return { text: ROOM, key: "room" };
  const { sitdown } = voice;
  const say = (line: string): Line => ({
    key: line,
    text: line
      .replaceAll("{handle}", state.handle.trim())
      .replaceAll("{role}", ROLE_NAME[state.roleId ?? ""] ?? ""),
  });
  switch (page) {
    case "meet":
      return say(sitdown.hello);
    case "who":
      return state.handle.trim() && state.sex ? say(sitdown.named) : say(sitdown.who);
    case "role":
      return say((showing.turned && voice.roles[showing.role]) || voice.ask.role || "");
    case "way":
      return say(sitdown.way);
    case "look":
      return say(showing.looking ? sitdown.photo : sitdown.look);
    case "end":
      return say(sitdown.end);
  }
}
