# Night One

The city singles out one light. It turns into a lit window in the building
the player chose. Inside is their room, the thing they kept, and something
small they can do about the sound outside.

## What to play

Choose **Enter Night City** on a finished character. Try the same address with
two different tenants. The fixtures in `e2e/night-one.spec.ts` use Relay, a
Media with a tape and recorder in a container at the Old Ironworks, and Static,
a Rockerboy with a neon cat and guitar in a studio there. Their writing is a
local example. The shipped game gets its prose from the opening request.

| After the press | When ready                                                      |
| --------------- | --------------------------------------------------------------- |
| 0–1.5 s         | See the city and the count. The lights thin as the count falls. |
| 1.5–3.2 s       | Read the handle, Role and address. Find the warm point.         |
| 3.2–4.6 s       | The same point sits on the building’s own painting.             |
| 4.6–6.9 s       | The room opens on one whole sentence.                           |
| By 7 s          | The whole passage and four live actions appear together.        |

A slow file holds the city wide. The saved address releases the camera as
the campaign opens. Late writing waits inside the home and the actions appear
on arrival. If opening the saved campaign fails, Try again repeats just the
read. Skip intro, Escape, Space and Enter bypass all remaining cuts.
Reduced motion goes straight to a still. The roster shortcut goes straight
to actions and skips the opening request.

Try every action on a fresh run.

- Ask the fixer for work. Check the face and name, ask a question, negotiate
  or pass. Taking the job takes a separate yes.
- Call someone. The name, portrait, contact key and outgoing call all belong
  to the same person. The composer lets you reply or hang up. An answered
  call leaves nothing due today.
- Stay home. Look for the keepsake and a quiet moment. Nothing new is due.
- Use a Role instinct. Take away the recorder or guitar on a different
  character. The invitation changes. Nothing is awarded for clicking it.

The first reply is already Life. The selected action stays in view. Try a
sentence of your own, ask for suggestions or open the full campaign. Bigger
text and long passages can scroll. Turn a short phone sideways to read the
passage alongside the actions.

## Where decisions live

`engine/opening.ts` selects people, a quiet activity and an available Role
action from the character, cast and inventory. `data/rules/night-one.json`
holds the invitations. `openingContext.ts` gives the writer that same plan.
One authenticated, metered request writes the room and three possible
replies. Its schema requires all three. A missing reply, timeout or rate
limit leaves the retry to the player. The fourth is an actual offer from
the existing hook system.

The tab keeps the unfinished writing over a refresh where session storage
is available. An interrupted request needs a deliberate retry. The draft
has no authority over actions, inventory, names or rules. It is discarded
on commitment. A roster restart and a new campaign have different IDs.

The first write in `openingOps.ts` reserves one event for this campaign using
`fileStartingEvent`. A second tap, another tab and a retry all read back
the same winner. Only the chosen reply enters the ledger. A contact uses
the existing Agent call data. Work uses the same offer row and event as a
later hook. The situation is inserted without overwriting a prior row,
then the phase if needed, then `opening_choice` and its existing trigger.
There is no migration. Normal Life reads the event, including the opening and
chosen action in the next turn’s context.

## Checking a change

Run `bun run test src/features/opening` for the timing, images, names, gear,
keepsakes and persistence checks. With Playwright Chromium installed, run
`bun run test:browser e2e/night-one.spec.ts --workers=1` for desktop and
phone. This drives the creator and campaign screens through an in-memory
backend. The fixture intercepts the writing endpoints and blocks external
requests. No account, hosted writes or paid calls are needed.

Watch the clock from the press. Check the seven-second target and the
300 ms maximum between a late response and usable buttons. Also try mute,
a held key, repeated taps, a failed save and a refresh during the decision.

For player review, show the same story readiness to five new players.
Ask what they remember from creation and what their choice did without
naming any possibilities. Aim for at least four clear answers to each
question and five people who know they can refuse work. Check a real phone
with the software keyboard open. Model quality needs a separate authorized
live review.
