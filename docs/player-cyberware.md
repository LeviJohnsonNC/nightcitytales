# Installed cyberware

[Player appearance](character-likeness.md) · Milestone 4 · [Armor and equipment](player-equipment.md) · [Wardrobe and motion](player-style.md)

Rook, before and after a visit to the ripperdoc. The same face carries the new optics, audio housing and lines of light. Ember and Echo show the effect in two different lights.

![Rook before and after installation, Ember in neon and Echo in daylight](player-cyberware/faces.webp)

## Check your work at home

1. Open **Appearance → Details** to pick which side gets the first arm, leg, eye or ear. A second matching implant takes the opposite side. Each option travels with its parent. Changing sides is cosmetic and never installs anything.
2. In the apartment, open the shield button, **Inspect equipment**. Scroll to **Installed cyberware** for the current list and sides. Rotate the figure and try **Close-up** and **Neon**. Check the exposed side first, then compare it with a helmet or a heavy sleeve.
3. Press **Deploy** to extend a concealed weapon. Press again to cycle through any others, then **Retract**. This preview spends no ammunition or actions and makes no changes to your campaign.

![Desktop equipment list beside the phone view with Wolvers deployed](player-cyberware/inspector.webp)

## Compare the finishes

The first two panels deliberately look alike. Realskinn hides the limb. In the third, Ember wears Superchrome on her left arm and plastic on her right leg. In the bottom row, watch the wrists and knees as the armor gets heavier. Metalgear covers the face and most of the limbs.

![Unmodified limbs, Realskinn, contrasting finishes, paired limbs, Heavy Armorjack and Metalgear](player-cyberware/limbs.webp)

## Follow the weapon

Wolvers, Rippers, Scratchers, Slice ’N Dice, the three popup weapons and the Talon Foot extend from the moving hand, arm or foot. Here are four of those mechanisms in the equipment preview.

![Wolvers, a popup blade, a popup gun and a grenade launcher extended](player-cyberware/weapons.webp)

In this fight Echo fires from her **left forearm** while keeping the heavy pistol in her right hand. The renderer plays the saved result and retracts the barrel. Damage, ammunition and hit location still come from the engine.

![Three crops of the same fight, from ready through deployment to follow-through](player-cyberware/fire.webp)

## Repeat the check

These local fixtures exercise the regular renderer without touching a campaign. Start `bun run dev` and append either path to the local origin.

- **Apartment** · Open the shield and try the Wolvers, then move the first arm to the right under Appearance and check the same weapon again.

  `/test-home?model=ember&guns=&chrome=cyberarm,superchrome_covering,wolvers,cyberleg,plastic_covering,cybereye,targeting_scope,cyberaudio_suite,light_tattoo,techhair,chemskin,emp_threading`

- **Combat** · Use **Items → Fire** for the popup weapon and target the Door guard. Follow the barrel and then check the pistol.

  `/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=echo&guns=heavy_pistol&carry=&chrome=cyberarm,popup_ranged,cybereye,cyberaudio_suite,techhair,light_tattoo`

For the live campaign review, check an existing character before and after an actual ripperdoc visit, reload at home and compare the next fight. Try one phone as well. The images here come from the local Chromium previews and combat playback.

## What determines the look

- The creator and saved character use their own installations. Once play starts, the campaign list takes precedence, even when empty. Options follow their foundation through the original and copied IDs. Older profiles default to left arm, right leg, right eye and left ear. Side choices use the existing appearance data.
- The standard figure has one pair of each site. Internal implants can appear in the list without a visible part. Some options share models. When combat reports the same knife profile for a carried knife and an implant, the carried knife takes priority. The fixed 2D board keeps its existing sprites.
- The implementation lives in [chrome.ts](../src/features/likeness/chrome.ts), [hardware.ts](../src/features/likeness/hardware.ts) and [troupe.ts](../src/features/skirmish/stage/troupe.ts). See the [installation and playback tests](../src/features/likeness/__tests__/chrome.test.ts) and [browser checks](../e2e/cyberware.spec.ts).
