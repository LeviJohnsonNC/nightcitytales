# Dressing for Night City

[Player appearance](character-likeness.md) · Milestones 5 and 6 · [Equipment](player-equipment.md) · [Cyberware](player-cyberware.md)

Your character wears **Home** clothes in the apartment unless you saved a different outfit.
Open **Wardrobe** with the shirt button. You can also walk over and use a wardrobe or mirror if you have one. When your character wanders over alone, the room stays open.

![Three characters in their home clothes, out on the street and ready for combat](character-models/wardrobe.webp)

Each group shows the same person at home, in street clothes and in combat gear. These are renders from the game’s mirror.

## Make the look yours

1. Choose **Gear**, **Street** or **Home**. Gear shows the kit you actually carry. Street puts armor and weapons away. Home leaves your arms bare so you can see your ink and chrome.
2. Try a street cut or keep your clothes. **Shuffle** previews a new combination. Choose **Role** for your signature print, pick a different design or remove the ink with **None**. Use **Flip** to see the back.
3. Drag to turn. Try **Close-up**, then switch between Studio, Neon, Amber and Frost. Choose an attitude to change the way you carry yourself. Play or pause at any angle. When your system requests reduced motion the mirror starts paused.
4. Choose **Combat** to preview your gear. Use **Preview weapon** when available to draw a weapon you carry or go back to free hands. **Idle** and **Walk** return to your selected apartment outfit.
5. **Wear this** keeps your choices for this campaign, including after a move. **Reset** returns to the saved outfit. Closing the mirror discards unconfirmed changes. Lighting, pose and the weapon in your hand are for the preview only.

![The wardrobe on desktop and phone](character-models/mirror.webp)

Fights and the equipment inspector always use equipped armor and carried gear. Fabric, trim and ink can carry over. A heavy shell can hide the clothing beneath it, and a helmet can cover your hair. Nothing here buys anything, changes an item, alters a roll, advances time or edits your portrait.

## Ink, chrome and light

![Ember in Studio, Neon, Amber and Frost above the four back prints](character-models/ink.webp)

The Jackal, Wings, Eclipse and Serpent prints share the same linework in the buttons and on the cloth. Try a silver braid under Neon, then rotate a lighter jacket under Studio lighting. The raised collar, hardware and the sheen on the sleeves change as you turn.

## See what moves

![Ten Role gestures caught on the same beat](character-models/roles.webp)

The first row shows the Solo, Netrunner, Tech, Medtech and Rockerboy. The second shows the Media, Lawman, Exec, Fixer and Nomad. Leave them standing for a few seconds. Watch the hand that checks a pulse or the fingers tapping on a palm. In a fight the gestures get smaller so you can still read the target and weapon. Injuries change how the character stands and steps. A hurt arm interrupts the flourish.

![Ember, Rook and Echo at home and in a fight at Air](character-models/scenes.webp)

Read down each column. The same character moves from street clothes at home into their combat gear. The top row uses the Follow camera.

The same joints drive all three views. Each side of the coat follows a leg. When the player kneels, one panel lifts over the raised knee while the other folds back over the shin. A braid trails a turn and a pendant settles against the chest. The renderer lights cloth, skin, hair and metal separately. The garment print follows the original fabric as the character bends. A combat draw uses the existing weapon exchange time. The mirror slows it down to make the change of grip easier to see.

## Try it locally

Start `bun run dev` and open these paths on the local origin. The test apartment keeps a play-money room in this browser. An explicit outfit in the URL overrides the saved look on entry. To test a reload, omit the styling parameters. The test fight is self-contained.

- **Try three draws** · `/test-home?model=ember&who=solo&wear=equipped&body=heavy_armorjack&guns=heavy_pistol,assault_rifle,heavy_melee&chrome=cyberarm,superchrome_covering,wolvers,cybereye,light_tattoo`
- **Watch a coat move** · `/test-home?model=rook&who=nomad&wear=street&cut=duster&dye=ice&guns=assault_rifle,heavy_pistol,heavy_melee&chrome=` · Add `&injury=leg` to compare the walk.
- **Inspect the fingers** · `/test-home?model=echo&who=netrunner&wear=street&cut=tailored&dye=bone&chrome=cyberarm,cybereye`
- **On guard** · `/test-fight?at=g6&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=nomad&model=rook&guns=assault_rifle,heavy_pistol,heavy_melee&cut=duster&dye=ice&chrome=&carry=` · Use the weapon button to cycle through the pistol, sword and rifle.

## Implementation and checks

The room stores five optional cosmetic choices as one validated `wardrobe` object. Rooms without a saved outfit use **Home**, including older saves. An explicit **Street** or **Gear** choice still applies. Both destinations read the current inventory and installed cyberware. Role, attitude, physical load, injury and the existing body clock drive the motion. No new campaign transaction, model call or remote art dependency is involved.

The [cast guide](character-models/REVIEW.md#reproduce-the-checks) covers the 3D model files, the smaller meshes and the source measurements. The earlier garment files remain available as fallbacks.

### Rendering cost

The character meshes carry a separate set of indices for the shadow pass. The
renderer draws the full figure for the camera and the smaller silhouette for each
light. The [earlier shadow measurements](https://github.com/LeviJohnsonNC/nightcitytales/blob/f908d0fb/docs/player-style.md#rendering-cost)
describe the previous meshes.

The apartment pauses behind the mirror while it loads. Automatic motion in the mirror is capped at 30 updates per second. An idle editor can pause on a very slow renderer. Dragging, changing light or selecting clothes still updates a paused view. Inspect on a physical phone to check heat, memory and sustained frame rate.

### Regression coverage

- `e2e/wardrobe.spec.ts` checks the mirror, a pause during a step, gear preview, cancel, save and reload. On the emulated phone it also rotates to 568 × 320 and checks camera and save access.
- `src/features/life/__tests__/homeRoom.test.ts` runs an outfit through the campaign room keeper, save and reload with a simulated backend. It checks the money, clock and ledger.
- The likeness and skirmish tests cover equipment separation, saved choices, complete limb chains, all ten signatures in motion, injury, the weapon handoff, reduced motion, slow frames and the shadow mesh.
- `src/features/skirmish/figures/__tests__/coat.test.ts` uses the skin weights in both long-coat files to check clearance around the legs with a pistol, rifle and sword, standing and behind cover.
- For a live review, change an outfit at home, return after travelling, then fight in the same gear. Confirm the expected armor condition and weapons after reopening the encounter. Choose **Free hands** in the mirror and compare with a long gun, then view the same street outfit in daylight and after dark.
