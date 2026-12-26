# The player at home and in combat

Open **Appearance** on a saved character's sheet, or **Customize appearance** during Identity.
The final review also has the editor. Use **Match description** to apply the parts the game
recognizes, then change anything by hand. Saving keeps the features you can see in the preview.
Drag left or right to turn, inspect the whole figure and try the neon lighting. A portrait,
when available, stays visible as a reference. The editor spends no portrait attempts.

![Ember, Rook and Echo shown in close-up and at full height](character-likeness/figures.webp)

## Try it without a campaign

Use the same model name in each route. These are temporary examples. Changes made in the test
apartment last until the page reloads and do not change the test fight.

| Model | What to look for                                                                         | Apartment                |
| ----- | ---------------------------------------------------------------------------------------- | ------------------------ |
| Ember | Athletic, 174 cm, dark brown skin, silver braids, cyan highlights, amber cybernetic eyes | `/test-home?model=ember` |
| Rook  | Broad, 190 cm, tan skin, a broken nose, brow scar, beard and red-tipped mohawk           | `/test-home?model=rook`  |
| Echo  | Lean, 163 cm, pale skin, freckles, a pink and violet bob, septum ring and face tattoo    | `/test-home?model=echo`  |

For the same fight at Air, change only the last word to `rook` or `echo`.

```text
/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember
```

![The same three people in their apartment and in combat at Air](character-likeness/scenes.webp)

The phone editor keeps the preview visible as you change features. Here Ember switches from
braids to a red mohawk with cyan highlights under neon.

![The phone editor in close-up, full body and after matching new text](character-likeness/editor.webp)

## What carries over

- A new character starts with the existing figure's frame and palette, the portrait's stable face
  cues, Lifepath hairstyle and affectation, age and build. The written description can override
  these suggestions. Text matching uses a local list of cues. It can miss unusual wording.
  Manual choices take precedence and persist. There is no image analysis or portrait redraw.
- The wizard stores the look on its draft. Saving the character stores a versioned set of traits
  and the description at `character_lifepath.general.likeness`. Older files keep their previous
  figure until the player saves a look. The dedicated roster action updates the shared character
  in place. Ordinary editing and duplication still create new drafts. The owner policy on the
  existing table applies. A revision check rejects a stale appearance save.
- Only validated visual traits travel with a combatant. On a resumed moving fight the current
  file supplies the player's face. The encounter identifies the armor and weapons in use and
  keeps its wounds and turn. Reopen the adventure after making a change in a different tab.
- The preview, apartment and moving board use a common head mesh attached to the head bone.
  The renderer reuses the mesh, attaches individual locks and accessories and shades skin, fabric,
  metal and hair under the scene's lights. Hair movement follows turns. Height and build affect
  only the drawing. Sleeve tattoos appear on exposed arms. Visual optics confer no abilities.
- [Player equipment](player-equipment.md) adds worn armor, clothing and carried weapons to the
  moving board and apartment. Use **Inspect equipment** at home to see the dressed character.
  The older fixed-pose board uses the nearest available hair, headgear and outfit drawings.
  [Installed cyberware](player-cyberware.md) uses the moving figure. Under **Details**, set
  which side gets the first implant of each type. Preferences also apply to future installs.
- In the [wardrobe](player-style.md), see this face in four lights and try the same coat at
  rest, in motion and with the gear you take into a fight.

![All fourteen haircuts viewed from two angles](character-likeness/hair.webp)

## Verification

The focused tests cover both frames, all cuts, mesh bounds, spring settling, invalid saved data,
custom text, drafts, conflicting saves and resuming a fight. The Playwright roster test in
`e2e/likeness.spec.ts` uses simulated account and database requests. It checks a description
match followed by a manual override, save, reload and cancel, and fails on a portrait request.

For hosted review, use a test character. Save a recognizable change, reload the character sheet,
enter the apartment and resume an existing fight. Compare against the preview under both lights.
Check that the portrait, injury, remaining armor and current turn stay the same. Try it on a
physical phone as well. The screenshots here are from local Chromium, using software WebGL.
