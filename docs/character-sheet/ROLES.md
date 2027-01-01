# A tab for every Role

Open a character from the roster, from **Character** in Life or from the
sheet in Aftermath. The tab beside **Overview** belongs to their Role.
A character with an active adventure can compare it with the original file
using the day switch on the roster sheet.

## What to try

| Role      | Tab       | First thing to try                                                                                                                                                   |
| --------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Netrunner | Cyberdeck | Pick a cartridge and run **Test program**. Scrub the result, replay it at half speed or roll again. The yellow key still has the first address.                      |
| Nomad     | Garage    | Browse the Family Motorpool. Find No. 17, get inside and tap the dashboard photograph. The garage shows which ride is out and which ones require a higher Moto rank. |
| Solo      | Armory    | Select a weapon. Take a supported ranged weapon to the paper range, change the distance and fire. Compare the dice with the preview.                                 |
| Tech      | Workshop  | Pull the slider to separate the grapple from its spool. Open the plans for the material cost, time and difficulty. Past attempts appear beside the example plans.    |
| Medtech   | Medkit    | Inspect the crane inside the lid. Compare doses in the case with the formulas you can synthesize and the specialties you chose.                                      |
| Rockerboy | Gigs      | Choose ink for a first poster. After a performance, page through past shows and enlarge a poster bearing your own face and handle.                                   |
| Fixer     | Network   | Bring a face to the center, find someone by name or review outstanding promises and debts. Look for the other half of ticket 001.                                    |
| Media     | Stories   | Read a clipping from the city archive. Check your own bylines and see how much evidence you’ve gathered since you last published about a faction.                    |
| Lawman    | Service   | Listen to a dispatch or read the transcript. Compare the number in the photograph with the Media’s clipping. Check your Backup tier, notable deeds and incident log. |
| Exec      | Team      | Select a hire to see their class and Loyalty. Preview a specialty in a vacant position. Take a closer look at the badge on the desk.                                 |

## Screens from the game

These are Chromium captures of the production build using offline example
characters and campaign records. Select a picture to see it at full size.

| Zero · Cyberdeck                                                                | Jax · Garage                                                              |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [![Zero selects Sword on her deck](roles/netrunner.webp)](roles/netrunner.webp) | [![Jax browses the family fleet](roles/nomad.webp)](roles/nomad.webp)     |
| [Offline test](roles/test.webp) · [Phone](roles/netrunner-phone.webp)           | [Inside No. 17](roles/cabin.webp) · [Photograph](roles/nomad-detail.webp) |

| Echo · Gigs                                                                 | Silk · Network                                                          |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [![Echo's poster at Totentanz](roles/rockerboy.webp)](roles/rockerboy.webp) | [![Silk looks up a backstage pass](roles/fixer.webp)](roles/fixer.webp) |

| Rook · Armory                                                        | Patch · Medkit                                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [![Rook examines the inlaid grip](roles/solo.webp)](roles/solo.webp) | [![Patch checks the remaining doses](roles/medtech.webp)](roles/medtech.webp) |

| Pip · Workshop                                                                  | Vale · Team                                                   |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [![Pip separates the parts of a grapple gun](roles/tech.webp)](roles/tech.webp) | [![Vale reviews two hires](roles/exec.webp)](roles/exec.webp) |

| Iris · Stories                                                            | Cruz · Service                                                                  |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [![The clipping on the Media’s desk](roles/media.webp)](roles/media.webp) | [![The dispatch and evidence photograph](roles/lawman.webp)](roles/lawman.webp) |

[Paper range](roles/range.webp) · [Vale’s first ID](roles/exec-detail.webp) ·
[Network on a phone](roles/fixer-phone.webp) · [Workshop on a phone](roles/tech-phone.webp)

## What belongs to the save

The [sheet](../../src/features/roster/sheet/SheetTabs.tsx) opens the Role
panel on demand. It reads the same inventory, people and Role state as
the rest of the game. Only a live file can request extra history. Those
reads are scoped to the character, campaign and event types. They page
back through earlier records. The Media uses discovery dates to assess
evidence, just as Life does.

The Gig Wall pairs a resolved player check with its own local booking.
A show that did poorly still happened. An offer alone, repair work for a
club or a tip for taking a photograph leaves the wall untouched. The Fixer
uses the campaign’s rules for people met by chance, closed obligations and
the dead. The Exec’s class pictures illustrate specialties. Staff names,
STAT rolls and Loyalty come from the hires on file.

The keepsakes are part of the [art](../art-style.md#the-role-tab). The
Lot 61 newspaper and recorded dispatch are two views of an archive piece.
They add no job, discovery, publication or evidence. The dispatch uses an
original spoken line made with Sound and the game’s radio click. Playback
starts on request and stops on leaving it. A transcript works without audio.

## Practice

The [NET exercise](../../src/engine/netrun/practice.ts) runs the program
against a disposable encounter at the character’s Interface rank. A practice
deck is available when programs are missing. **Replay** shows the same
result. **Roll again** runs another attempt.

The [paper range](../../src/engine/rangePractice.ts) uses the single-shot
range table, the character’s skill base and assigned accuracy effects. It
shows raw damage dice on a hit. It has no opponent, armor or live encounter
effects. Neither exercise spends time, ammunition, HP or other resources.
Make loadout, purchase and staffing changes in Life.

## Reviewing the sheet

Run `bun run test:browser e2e/role-sheets.spec.ts e2e/character-sheet.spec.ts --workers=1`
with Chromium installed. These checks use the real routes with local responses
for the player and save data. They include desktop and phone layouts,
keyboard navigation and accessibility checks. They flag unexpected save
requests. A file with an unfamiliar Role can still show its six common tabs
and print its general history.

For a signed-in check, open a character with an active adventure. Compare
the Role tab in the saved character and the current adventure, then open it
from Life. Try a keepsake and press Escape. The sheet should remain open
on the same tab. Close it and confirm the same scene is still waiting.

[Role browser checks](../../e2e/role-sheets.spec.ts) · [Living sheet](LIVING.md)
