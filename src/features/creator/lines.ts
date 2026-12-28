/** What is said to them: by the fixer across the table, and in the chair by whoever is over it. */
import voices from "@/data/cast/chair-voices.json";
import { jobDone, nightLeft, type JobId } from "@/engine";
import { fixerVoice } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { youOf } from "./answers";
import { docNow, peopleNow } from "./past";
import { CARDS } from "./readback";
import { ROLE_NAME } from "./roleCards";
import type { PageId, Showing } from "./scenes";
import { chromeNow, weigh } from "./street";

const DOCS = voices.docs as Record<string, Record<"hello" | "none" | JobId, string>>;
const FRIENDS = voices.friends as Record<string, string>;

/** Before anybody has been picked there is nobody to say it. */
const ROOM =
  "Three people in Night City will take a meeting with a stranger. Who are you here to see?";

/** What is said, and which line it is: a name typed into one does not make it a new line. */
export type Line = { text: string; key: string };

/** Who is talking: the fixer, or the ripperdoc once they are in the chair. */
export const sitterNow = (page: PageId, state: ChargenState): string | undefined =>
  page === "chrome" ? docNow(state)?.name : state.castPlan?.picks.fixer;

/** What the doc makes of it: the job they took, or how much of them is left. */
function docSays(state: ChargenState): string {
  const doc = DOCS[docNow(state)!.name]!;
  const chrome = chromeNow(state);
  if (!youOf(state).chair) return doc.hello;
  if (!chrome.length) return doc.none;
  const { toll, cold } = weigh(state);
  const like = toll.emp === state.stats.emp ? "soul" : cold ? "metal" : "some";
  return doc[jobDone(state.roleId, chrome) ?? like];
}
/** What their friend says once a lot of them has gone. */
export function friendSays(state: ChargenState): string | null {
  const { friend } = peopleNow(state);
  return (friend && weigh(state).cold && FRIENDS[friend]) || null;
}

export function saidTo(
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
    case "from":
    case "people":
    case "want":
    case "numbers":
    case "skills":
      return say(sitdown[page]);
    case "night":
      return say(
        nightLeft(youOf(state).night).over && !showing.came ? sitdown.morning : sitdown.night,
      );
    case "end":
      return say(showing.card < CARDS.length ? sitdown.read : sitdown.end);
    case "chrome":
      return say(docSays(state));
    case "carry":
      return say(showing.looking ? sitdown.filed : sitdown.carry);
    case "home":
    case "file":
      return say(sitdown[page]);
  }
}
