# Characters in Night City

![Vex, Ember, Bulwark and Null in the new renderer and on the previous main branch](cast.webp)

The top row shows this update. The bottom row uses the appearance preview
from `f908d0fb`. Both use daylight, the same framing and a 22° turn. Vex is
the Solo from the original study. Picking Solo for your own character keeps
your face, hair, clothing and equipment.

[Open the full cast sheet](roster.webp) to see the ten roles, three player builds,
27 other named fighters, seven street crew looks, 91 people from the city and
four machine states. The 142 views include Magpie before and after capture.
The example player named Rook and the fighter called Rook are separate people.

## A five-minute review

Run `bun run dev` and append these paths to the local URL. The test scenes
use the game renderer without a login, a campaign write or a portrait charge.

| Open                                                                                                                                                                                                         | Try                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/test-home?model=ember&wear=street&cut=racer&dye=cinder&chrome=cyberarm,superchrome_covering,wolvers,cybereye&body=light_armorjack`                                                                         | Use **Follow my character** or **F**, tap the floor and watch her turn. Open **Inspect equipment**, rotate, deploy the Wolvers and compare the arms.    |
| `/test-home?model=rook&who=nomad&wear=street&cut=duster&dye=ice&print=wings&body=heavy_armorjack&head=light_armorjack&sp=5&guns=heavy_pistol,heavy_melee`                                                    | Rotate in the wardrobe, compare the street coat with combat gear and switch weapons. Check the helmet at 11 SP against the shell at 5 SP.               |
| `/test-home?model=echo&who=netrunner&wear=street&cut=vest&dye=violet&body=bodyweight_suit&chrome=cyberarm,superchrome_covering,cybereye,techhair&guns=smg,heavy_pistol`                                      | Compare the bob and freckles under Studio and Neon. Flip to see the back of the vest, then try walking and pausing.                                     |
| `/test-fight?seed=5&fight=club&who=solo`                                                                                                                                                                     | Start the fight, press **1** and switch between Saint and Bulwark. Fire at the body. Compare the mask on the target panel with the person on the floor. |
| `/test-fight?seed=5&fight=tower&who=netrunner`                                                                                                                                                               | Try **Turn them** and inspect the drone’s allegiance lights.                                                                                            |
| `/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember&body=light_armorjack&guns=assault_rifle,heavy_pistol&chrome=cyberarm,superchrome_covering,wolvers,cybereye` | A player build in a location fight. Compare Ember’s face and chrome with home. Cycle the weapons.                                                       |

**Try at home** previews a face until reload. **Wear this** can save an
outfit in the local test apartment. URL clothing options override it on entry.
The fight starts from its own URL. A live campaign is needed to test a saved
change across both scenes.

![Three player builds with street clothes and combat kit](player.webp)

## In play

Read down each column. Ember, Rook and Echo keep their faces, hair, chrome
and proportions when they switch from street clothes at home to combat gear.
The apartment shots use Follow. The firing controls show a picture of the
target, and the lower status strip shows the player.

![Ember, Rook and Echo in the apartment and at Air](scenes.webp)

The close-ups below use the same models during the action. At Totentanz,
Vex aims his rifle and Saint draws back for a cut. At Air, Ember has the
rifle, Rook has the heavy pistol and Echo has switched to the SMG.

![Vex and Saint at Totentanz and three equipped player builds at Air](action.webp)

![Targeting Saint at Totentanz and Magpie at Continental Brands](target.webp)

## What is shared

- [Appearance](../character-likeness.md) supplies the editable traits. The
  renderer fits a head to those choices, then adds hair, brows, eyes, markings,
  jewelry and chrome. A character without a custom look keeps their existing
  visual cues. There are 44 registered head surfaces. Many characters share a
  base and change its proportions, skin, hair and features.
- The ten Roles and other [fighters](../people.md) have stable looks. Friends
  visiting the apartment and people drawn from the city use their own identities.
  People without a cast entry get a repeatable appearance. Magpie, the Media’s
  camera drone and the Tech’s turret have mechanical models.
- The [wardrobe](../player-style.md), [gear](../player-equipment.md) and
  [implants](../player-cyberware.md) use the same joints at home and in
  [combat](../skirmish.md#the-people-move). Worn and carried items can obscure
  a sleeve, part of a haircut or a tattoo. Weapons share shapes by class. Packed
  items need not be visible.
- The apartment and the fight can draw a badge of the actual player. Target
  pictures use the selected fighter’s gear and face, or a machine in its
  current colors. A short landscape screen gives the space to the commands.
  Saved portraits and painted dialogue scenes keep their artwork.

## How the models work

The art in `public/images/people/models/` uses original generated textures
and face studies fitted to 3D geometry. The figures turn, take light and bend
in the game. The mesh definitions and joint bindings live under `tools/art/models/`.
No image generation happens as the player moves or equips a new item.

The code under `src/features/likeness/models/` chooses the surfaces and parts.
`plates.ts` registers the photographs. The offline `measure.ts`, `landmarks.ts` and `sittings.ts` fit the paired views. `design.ts` resolves a
look, `renderer.ts` binds it to the current pose, and `library.ts` keeps the
buffers and textures for each WebGL context. The apartment and board use
lighter assets where they can. The equipment mirror and action camera can
show closer detail. A separate row for the Deploy control keeps the name of
an implant clear of the head, even in a narrow inspection window. Missing art
can fall back to another mesh tier or a compact figure for the affected actor. Some props and effect markers
also use the existing `.fig` files.

## Cost in a small window

I opened each scene at `89b19ce1` in a fresh Chromium page at 390 × 764 CSS
pixels and 2× density. I summed the disk sizes of distinct files requested under
`/images/people/`. The sample includes the first ready view and a short idle
period. A change of outfit or a combat close-up can request more assets.

| Scene                             | Files |   MB |
| --------------------------------- | ----: | ---: |
| Apartment with Ember              |     7 | 2.29 |
| Default apartment                 |     9 | 2.39 |
| Totentanz with Solo               |    50 | 8.52 |
| Continental Brands with Netrunner |    48 | 7.92 |
| Totentanz with Lawman             |    55 | 8.72 |

These sizes exclude other scene art and HTTP compression. GPU allocations,
battery cost and sustained frame rate need separate device measurements.
In the role selector, the preview now draws into a canvas sized to the visible
figure and the board rests between selections. A two-second desktop capture
recorded 60 portrait draws and one board refresh. The fight starts the board
again. A reduced-motion preference keeps the role still.

## Reproduce the checks

With the local Vite server on port 5837 and Playwright Chromium installed,
run these commands from the repository root. The output directories hold
local screenshots and logs. On a Mac, add `--metal` to use the accelerated
renderer. `--webkit` uses the installed Playwright WebKit browser.

```sh
url=http://127.0.0.1:5837
out=$(mktemp -d)
node tools/scenes/cast-study.mjs "$url" "$out/heads" list=solo,ember,rook,echo,saint,bulwark angles=0,38,92
node tools/scenes/cast-home.mjs "$url" "$out/home" 'query=model=ember&wear=street&chrome=cyberarm' entrance follow walk
node tools/scenes/cast-fight.mjs "$url" "$out/targets" phone targets
node tools/scenes/cast-badges.mjs "$url" "$out/badges" model=ember
node tools/scenes/cast-cards.mjs "$url" "$out/cards"
node tools/scenes/cast-cards.mjs "$url" "$out/no-webgl" fallback
node tools/scenes/cast-recovery.mjs "$url" "$out/recovery"
node tools/scenes/cast-surfaces.mjs "$url" "$out/surfaces"
```

To regenerate model data after changing the source art or geometry, run
`bun tools/art/models/bake.ts` for the profiles and character meshes and `bun tools/art/models/room.ts` for room textures.
Review the resulting binary diff. With the dev server running, `node tools/scenes/skirmish-faces.mjs "$url"`
rebuilds the small Role pictures. These commands write tracked assets.

See the [verification record](PROGRESS.md) for tested revisions and limits.
A phone-sized browser checks composition and controls. A physical phone and
an authenticated campaign still need a live check.
