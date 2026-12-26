# Dressing for Night City

[Player appearance](character-likeness.md) · Milestones 5 and 6 · [Equipment](player-equipment.md) · [Cyberware](player-cyberware.md)

Open **Wardrobe** with the shirt button in your apartment. You can also walk over and use a wardrobe or mirror if you have one. When your character wanders over alone, the room stays open.

![Three characters in their home clothes, out on the street and ready for combat](player-style/looks.webp)

From top to bottom, Ember, Rook and Echo. From left to right, the same person at home, in street clothes and with their gear. These are renders from the game's mirror.

## Make the look yours

1. Choose **Gear**, **Street** or **Home**. Gear shows the kit you actually carry. Street puts armor and weapons away. Home leaves your arms bare so you can see your ink and chrome.
2. Try a street cut or keep your clothes. **Shuffle** previews a new combination. Choose **Role** for your signature print, pick a different design or remove the ink with **None**. Use **Flip** to see the back.
3. Drag to turn. Try **Close-up**, then switch between Studio, Neon, Amber and Frost. Choose an attitude to change the way you carry yourself. Play or pause at any angle. When your system requests reduced motion the mirror starts paused.
4. Choose **Combat** to preview your gear. Use **Preview weapon** when available to draw a weapon you carry or go back to free hands. **Idle** and **Walk** return to your selected apartment outfit.
5. **Wear this** keeps your choices for this campaign, including after a move. **Reset** returns to the saved outfit. Closing the mirror discards unconfirmed changes. Lighting, pose and the weapon in your hand are for the preview only.

![The wardrobe on desktop and phone](player-style/mirror.webp)

Fights and the equipment inspector always use equipped armor and carried gear. Fabric, trim and ink can carry over. A heavy shell can hide the clothing beneath it, and a helmet can cover your hair. Nothing here buys anything, changes an item, alters a roll, advances time or edits your portrait. The older fixed-pose board still uses its nearest available drawings.

## Ink, chrome and light

![Ember, Echo and Rook in different lights above the four back prints](player-style/prints.webp)

The Jackal, Wings, Eclipse and Serpent prints share the same linework in the buttons and on the cloth. Try a silver braid under Neon, then rotate a lighter jacket under Studio lighting. The raised collar, hardware and the sheen on the sleeves change as you turn.

## See what moves

![Ten Role gestures caught on the same beat](player-style/roles.webp)

The first row shows the Solo, Netrunner, Tech, Medtech and Rockerboy. The second shows the Media, Lawman, Exec, Fixer and Nomad. Leave them standing for a few seconds. Watch the hand that checks a pulse or the fingers tapping on a palm. In a fight the gestures get smaller so you can still read the target and weapon. Injuries change how the character stands and steps. A hurt arm interrupts the flourish.

![Matched player crops in two apartments and in fights at Air, Club Atlantis and Totentanz](player-style/scenes.webp)

The top row uses the actual apartment renderer with the camera brought in and room controls hidden. The bottom row uses the zoomed moving board. From left to right, follow Ember's armor at Air, Rook's blue coat at Club Atlantis and Echo's red jacket at Totentanz. These are local fixtures. The middle pair shows the same Nomad in the same electric blue coat, walking at home and bracing the rifle under the club lights.

The same joints drive all three views. Each side of the coat follows a leg. When the player kneels, one panel lifts over the raised knee while the other folds back over the shin. A braid trails a turn and a pendant settles against the chest. The renderer lights cloth, skin, hair and metal separately. The garment print follows the original fabric as the character bends. A combat draw uses the existing weapon exchange time. The mirror slows it down to make the change of grip easier to see.

## Try it locally

Start `bun run dev` and open these paths on the local origin. The test apartment keeps a play-money room in this browser. An explicit outfit in the URL overrides the saved look on entry. To test a reload, omit the styling parameters. The test fight is self-contained.

- **Try three draws** · `/test-home?model=ember&who=solo&body=heavy_armorjack&guns=heavy_pistol,assault_rifle,heavy_melee&chrome=cyberarm,superchrome_covering,wolvers,cybereye,light_tattoo`
- **Watch a coat move** · `/test-home?model=rook&who=nomad&wear=street&cut=duster&dye=ice&guns=assault_rifle,heavy_pistol,heavy_melee&chrome=` · Add `&injury=leg` to compare the walk.
- **Inspect the fingers** · `/test-home?model=echo&who=netrunner&wear=street&cut=tailored&dye=bone&chrome=cyberarm,cybereye`
- **On guard** · `/test-fight?at=g6&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=nomad&model=rook&guns=assault_rifle,heavy_pistol,heavy_melee&cut=duster&dye=ice&chrome=&carry=` · Use the weapon button to cycle through the pistol, sword and rifle.

## Implementation and checks

The room stores five optional cosmetic choices as one validated `wardrobe` object. Old rooms use the original outfit. Both destinations read the current inventory and installed cyberware. Role, attitude, physical load, injury and the existing body clock drive the motion. No new campaign transaction, model call or remote art dependency is involved.

The eight revised player garments can be rebuilt with the existing mesh tools.

```sh
bun tools/art/people/bakeMesh.ts body-moto-w body-moto-m body-formal-w body-formal-m body-street-w body-street-m body-duster-w body-duster-m
```

### Rendering cost

The camera sees the full figure. For its projected shadow, the renderer collapses nearby vertices sharing a leading bone into a second index list. It reuses the same vertex buffers and pose. The apartment stops drawing behind the mirror. Animation in the mirror is capped at 30 updates per second when untouched, and a paused preview redraws on input.

The table counts triangles submitted for the player's shadows in a single apartment frame using WebGL `drawElements` on the local Chromium fixtures. Each lamp sample adds a shadow pass. The Before and With shadow index columns compare the same geometry before and after the shadow change. The last column includes subsequent hand and jacket revisions on `3f74ca2e`.

| Room and fixture                | Shadow samples |  Before | With shadow index |  Final |
| ------------------------------- | -------------: | ------: | ----------------: | -----: |
| Container, Ember in heavy armor |              5 | 563,085 |            57,750 | 58,260 |
| Container, Rook in long coat    |              5 | 321,635 |            42,855 | 42,020 |
| Studio, Echo in racer jacket    |             10 | 676,970 |            85,990 | 79,870 |

That is 87–90% fewer shadow triangles on these samples. These counts exclude room geometry. Frame rate, battery use and memory on a physical phone still need a device test.

### Regression coverage

- `e2e/wardrobe.spec.ts` checks the mirror, a pause during a step, gear preview, cancel, save and reload. On the emulated phone it also rotates to 568 × 320 and checks camera and save access.
- `src/features/life/__tests__/homeRoom.test.ts` runs an outfit through the campaign room keeper, save and reload with a simulated backend. It checks the money, clock and ledger.
- The likeness and skirmish tests cover equipment separation, saved choices, complete limb chains, all ten signatures in motion, injury, the weapon handoff, reduced motion, slow frames and the shadow mesh.
- `src/features/skirmish/figures/__tests__/coat.test.ts` uses the skin weights in both long-coat files to check clearance around the legs with a pistol, rifle and sword, standing and behind cover.
- For a live review, change an outfit at home, return after travelling, then fight in the same gear. Confirm the expected armor condition and weapons after reopening the encounter. Choose **Free hands** in the mirror and compare with a long gun, then view the same street outfit in daylight and after dark.
