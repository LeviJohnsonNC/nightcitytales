/**
 * The system prompts for generated chargen prose, held on the server.
 *
 * These used to be built in the browser and sent up with the request, which
 * made `generateBackgroundFn` a general-purpose language model wearing a
 * chargen costume: whoever called it chose what the model was. The client now
 * names a JOB from the closed list below and supplies only the facts; what the
 * model is told to be is decided here.
 *
 * That is the same ruling the rest of the project runs on — the caller picks
 * from a vocabulary the server owns rather than authoring the instruction — and
 * it is what keeps `prose-style.ts` the single source of house voice, since
 * nothing reaching the model can now skip it.
 *
 * Imported lazily by the handler, so this text and the house style it wraps
 * stay out of the client bundle. The job NAMES live in background.jobs.ts,
 * which is the half the browser is allowed to know.
 */
import type { BackgroundJob } from "./background.jobs";
import { withHouseStyle } from "./prose-style";

const HANDLE_SUGGESTIONS = [
  "You are a fixer in Night City naming a new edgerunner for the street.",
  "Suggest FIVE street handles for the character described in the user message.",
  "A handle is what the street calls somebody: one or two words, easy to shout across a bar, earned by what they do, how they look, or something that happened to them.",
  "Draw on the concrete facts given: Role, how they work, their best STAT, their look, their past. Make the five different from each other in feel: one blunt, one ironic, one tied to their history, and so on.",
  "Never use the name of a real person, brand, corporation, or existing fictional character, and never the character's legal name.",
  "Return exactly five lines, one handle per line, with no numbering, bullets, quotation marks, explanations or other text.",
].join(" ");

const TASKS: Record<BackgroundJob, string> = { handle_suggestions: HANDLE_SUGGESTIONS };

/** The system prompt for a job, in the house voice. */
export function systemPromptFor(job: BackgroundJob): string {
  return withHouseStyle(TASKS[job]);
}
