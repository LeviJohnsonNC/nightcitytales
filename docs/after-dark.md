# Night City After Dark

[![Ember firing a rifle in Totentanz, the Solo running to cover at the docks and Ember at home](after-dark/action-view.webp)](after-dark/action-view.webp)

The first and last frames show Ember on the dance floor and at home. In the
middle, the Solo runs for cover at Heywood Docks. These are close crops from
the local game. Campaign state, available actions and the meaning of cover
stay the same.

## Compare the same scene

The left column comes from `d4a693ed` on main. The right column uses the
same setup on `f4e10528`. Open each image for a closer look. The loadout
and camera controls match within each pair. Idle poses, moving lights and
reflections can change between frames.

[![The container at night and corporate conapt by day, before and after](after-dark/home-view.webp)](after-dark/home-view.webp)

We used the same zoom and stray cat in both versions of each home. We furnished
the container for this comparison. The gun rack uses loaned weapons from the test
room. The corporate apartment has its move-in furniture.

[![The club counter and two pieces of freight at Heywood, before and after](after-dark/battle-view.webp)](after-dark/battle-view.webp)

[![Shop awnings and the hardware on a rooftop, before and after](after-dark/street-view.webp)](after-dark/street-view.webp)

## Lighting and contact

- Try `/test-fight?fight=club&seed=5&who=solo`. Choose **One team**, press 1 and then Enter.
  The light from the muzzle catches the side of a nearby object as the round leaves.
  An intact cabinet cuts that light. An open line above a low crate can still light a
  face. Break the lighting rack to lose the show and keep the base light.
- Try `/test-fight?fight=yard&seed=5&who=solo`. Look at a boot as it leaves the ground.
  Its shadow widens and fades. A fighter's longer projected shadow
  weakens if the overhead light is blocked.
- Try `/test-home`. Change the time by the window. The bars in the morning light come
  from the blind pitch and the window opening. At night, coloured light returns from
  each reveal. Move a wardrobe and undo the move to check both the floor and the person.

The board tests the height of a ray past a box in metres. The cabinet, the wreck left
in its place and the table someone is sitting at have different effects. The same calculation
shades the person in the room, where the furniture already casts shadow maps. The approximation
leaves out thin frames, the glass shower and plants. The light on scenery during a flash uses
at most ten pooled images borrowing existing art. Reduced motion skips that extra burst.

## The view across town

There are [five district sheets](../public/images/after-dark), with matched night and
daylight views. The room requests its own sheet in the background. The window and
distant view share the same texture and time of day. The existing procedural city
stays available if the sheet is missing. Each file is below 200 KiB.

The skyline loads alongside the room finishes. The glass uses the same window
coordinates for both versions. With a slow connection, the painted skyline can
give way to the district without replacing the window. If the skyline is ready
and there are no printed decorations, the 2048 × 2048 picture sheet can stay
off the GPU. Turning the room reuses any pictures already there.

In the fixture, the cube faces the broken rail line and the container faces the refinery.
Look for the koi in the studio, the harbour from a two-bedroom or upscale home, and
sky gardens around the corporate suite or penthouse. In a campaign the district
sets the view. [Source artwork, built-in image generation prompts and export settings](after-dark/exteriors.json).

## Material and reflection

The floor in the apartment uses the battlefield's room grain. You can follow an oak grain
across adjacent floor tiles. Raked light catches the ribs and fasteners on the
container and the raised tread on each plate. Wood, woven cloth, leather, rubbed
metal and chrome respond differently as the view turns. Try the penthouse floor,
a studio at night and the corporate bedroom by day.

The moving battlefield reflects the actual coloured prop and its lights below
its front edge. This is a softened screen-space approximation. It uses the existing
painted art, an alpha search for the foot of each column and one floor texture at
most 720 pixels across, rebuilt on cover changes. Compare a container on wet asphalt
and dry ground, a speaker by the dance floor and a booth on the carpet. Watch for the
twin tyre tracks and the marker lights along the pier at Heywood.

## Passing lights and weather

Stand near a window in the evening. Look for the small aircraft crossing the city
and the sweep from its lamps on the floor, clothes and chrome. A blind breaks up
the light. Furniture can cut it off. In daylight the room keeps the sun instead.
The new pass uses the room's first window shadow map and the existing screen
pass. The view and the beads on the glass have a static reduced motion state.

At Heywood look for rain breaking up on exposed patches of standing water and
drifting spray outside the quay. In the club look at the projection under the
lights. During aim it recedes, during slow motion it slows and with the rig down
it disappears. Streets use their own drains, signs and weather. Passing lights
need a road or a garage bay. The board shares one 256 × 512 stamp sheet and
reuses its sprites. Under frame pressure the beam drops out, the spray thins,
and the board draws at most seven ripples. Reduced motion keeps a still light
print and removes moving rain, mist, motes and traffic.

## Apartment fittings

Rotate the room. The service rails leave with the cutaway. Below the cargo room
look for doors, shipping locks, a window and a ventilation box. Other buildings
have their own blinds, lit windows and services. The folds in the bedding are
geometry. The units in the kitchen have vents on the ends, controls on the
front and a sink with a bowl below its rim. Drinks, packaging and litter still
use the same picks and one cleanup per mess.

Try a wall screen, a Tech workbench, a gun rack and a vending machine. The
traffic feed reuses the loaded view outside. A compact weapon can go on the
Tech's work mat. Weapons on a mounted rack stay on that rack even when the
wall cuts away. Without a suitable weapon, the work mat has a stripped
chassis. No weapon, household item, money or upgrade is granted by the art.

## On the floor, the quay and the street

Look behind the player at Totentanz. The drivers have luminous segmented rings,
the mixing desk has platters and sliders, and cables run into the rack. Damage breaks the lights
one at a time. They go dark when the fixture is destroyed. Bar service alternates
glasses, taps, bottles and a till. Their light still belongs to the counter.

At Heywood find the seals, rods and manifests on the ends of the freight,
worn fenders on the edge of the quay and water draining through grates.
Follow the same shipping marks inland. The vending machines have illustrated
product panels. In Woodchipper's Garage look at the new vents, running lights
and ceramic roof on each car. Damage is still separate on each half. A broken
headlamp and cracked panel lead to a scorched body with no working hardware.

At Short Circuit, follow the test leads from the two boards across the work mat.
Look at the fasteners on the file cabinets at Woodchipper's and the different
displays and coffee cups on alternating office desks. Details stay at that
station when the one beside it is wrecked.

## A close look at home

Choose the focus icon beside the camera controls, or press F. Walk, turn with
Q and E, sit, play with a pet or talk to a guest. The view follows the person,
including the other speaker during conversation. Turn focus off for the last
manual view. Dragging, pinching, zooming and panning take control immediately.
Decorating goes back to a manual camera. With reduced motion, changes of view
are immediate. The close camera starts off on every visit.

Choose **Hide everything but the room**. The camera icon saves a PNG of the
actual frame at canvas resolution, without labels, selection, hover outlines
or bars. The eye or Escape brings the controls back. The file stays local and
the Life thumbnail is separate. Try this with the city behind a room at night.

A present brought on a first visit comes wrapped, with a tied ribbon and a
card. Earned pieces have a locking case and things from a move still come in
cardboard. The most recent six are shown, with one pick for the whole stack.
Nothing is inferred from notes or names.

## Where the camera looks in combat

At Heywood, move to the far side of the first crate, back to the orange
container. The camera looks around the turn in the route and eases back at
the end. A manual pan takes over. Reduced motion leaves off the extra drift,
lean and shake. A long shot opens up a little space on the incoming side.
When cover stops it, the target and the strike on the object share the frame.
The time to take an action and the path itself stay the same.
On a long shot, watch the die roll beside the target as the round arrives.
On a phone, the roll can change sides so the target stays visible.
Turn on reduced motion. The number above the health bar should stay legible
until it disappears. Try it with the phone held sideways, too.

On short screens, **Back** underneath the target closes the card and brings
back the action row. No action is spent. Switch targets and open the chance
breakdown. With a short line of fire, the camera can keep both people in view
above the card. A long line stays on the person you are aiming at.

The short-screen test caught most of the card above the top edge. This
comparison shows the same shot on `d2e9abb7` and `f4e10528` with reduced
motion and a 568 × 320 viewport.

[![The aiming card before and after the landscape fix](after-dark/phone-view.webp)](after-dark/phone-view.webp)

At Heywood Docks, try the Solo with **One team** and seed 5 at 1440 × 900.
From the start, run to column 3, row 5 (counting from zero).
This is between the pallet and the crate, behind the navy container.
Aim at Ox and fire. The player stays behind the faded container at the
flash. Running to column 3, row 9 instead gives full cover with no shot.

The two frames below show the same shot on `f4e10528` and `f3ee0a6d`.
The camera zoom needed a larger texture for the fighters. The renderer
replaced the sprites but kept the old drawing order. That briefly put
the shooter on the roof. The board now sorts replacement sprites even
when the fighters have not moved. In this replay the texture grew from
512 × 256 to 512 × 512 and the covering panels stayed at 40% opacity.

[![The shooter stays behind cover during a muzzle flash](after-dark/cover-view.webp)](after-dark/cover-view.webp)

On wet ground a boot leaves a split tread where the lower foot lands. A slide
into cover leaves a short scuff, ending at the resting spot. In a puddle look
for a small ring. Tracks fade after five seconds. The last 28 prints reuse
the floor sheet, or 12 under load. Drones leave none.

Look at the crate during the slide. When the view tilts even a fraction of
a degree, the index selecting the picture in a batch can drift off an integer
between two corners in WebGL 1. The board rounds the index in the fragment
shader so pieces of the object keep their paint through the tilt.

## A stable view

Each window looks onto the same stretch of city. A vehicle crosses the
gaps between windows. The skyline, lamps and joints in the floor stay in place
as the camera turns. If the frame rate stays low, the renderer samples each moving person's
shadow three times per light instead of five. Pets go from three to two. This keeps
the width and combined opacity of the shadow. Taking a photo restores the full
sample count for that frame. Combat uses the same measure of sustained load to
reduce secondary effects.

For a repeatable check, run a local dev server and use the two scripts below
one at a time. The first waits for all 28 room refinements, then measures 30
frame intervals. The second measures one exchange from the same point in
Totentanz. Both use a desktop and phone viewport on the same computer.

```sh
node tools/scenes/home-view.mjs http://localhost:5199
node tools/scenes/skirmish-shot.mjs http://localhost:5199 /tmp/shot-check
```

`e2e/home-camera.spec.ts` checks the light on the floor in a real photo,
checks PNG size against the drawing buffer and exercises the controls with
mouse and touch. A day view must light the floor in front of the window more
strongly than the same floor beyond the edge of the frame.

### Paired timings

The [Mac GPU comparison](#on-the-mac-gpu) below includes the final lighting change.
These earlier timings are from local Chromium development builds on the same computer with SwiftShader
software rendering and a pixel ratio of one. Each cell shows the medians of three
paired runs, with `d4a693ed` on the left and `f4e10528` on the right. We alternated
which version ran first. The smaller viewport simulates a phone's screen size.
A physical phone still needs a separate test.

| Measurement                                |    1440 × 900 |     390 × 844 |
| ------------------------------------------ | ------------: | ------------: |
| First apartment frame, seconds             |   4.32 → 4.93 |   3.99 → 4.54 |
| Apartment with all 28 refinements, seconds | 22.41 → 23.78 | 17.27 → 17.13 |
| Settled room updates per second            |   6.57 → 6.64 |   7.76 → 8.41 |
| Shot to return of control, seconds         |   4.52 → 4.61 |   2.24 → 2.23 |
| Figure updates per second during the shot  |   5.07 → 4.96 | 10.20 → 10.26 |

Room updates count animation frame callbacks after the light settles. We timed the first
visible room from navigation, before the light finished refining. The last
two rows follow a rifle shot at Saint, who took six damage in every run.

The first view of the apartment took about 0.6 seconds longer. In a separate
trace, the extra time came after the game submitted the first frame to the
software renderer. The room is usable while lighting continues to refine.
Once it settled, the update rates were close on desktop and improved at the
smaller size. The median return of control changed by less than a tenth of a
second in both sizes. These timings do not predict hardware frame rates.

### On the Mac GPU

The first set of three pairs on an M1 Pro caught a cost the software renderer missed.
At 1440 × 900 the rifle shot on `f3ee0a6d` drew about 60 figure updates
per second, down from about 115 on main in that comparison. The board switched
blend modes for each illuminated speaker, console and counter. Moving all
of their lights in front of the scenery would let light show through people.

We kept each light beside its prop in the drawing order. After applying
opacity and the four corner tints, the normal blend adds that light to
the surface below. Dust can cross the transparent edge of a camera filter.
It keeps the separate additive pass, as do weather and flashes. We compared
the old and new blends on the same frame, then turned the lights off to
check that they actually contributed. The RGB values matched in 17 views
on Metal, including the filter, faded cover, a rooftop and a market. Four
more matched on WebGL with one texture sampler.

On Metal we then held the camera still at each of the 203 starts. In
168 starts the renderer drew at least one light on a prop. Switching
between the two blends gave identical RGB values in all 168. Turning the
lights off changed the visible picture in 139.

A test filter exposed small differences in 21 locations. We reopened
each with the game's shot filter. At 20 of them, the old blend could
darken the background even under a transparent part of a light texture.
For example, look above the beds at Seafoam. On the new path all 30,947
pixels that differed across those frames matched the background with
the prop lights off. The largest difference was 8 levels out of 255 in
one colour channel.

Run the scripts above with `--metal` on a Mac with Playwright's full
Chromium. They check the renderer string. Add `--retina` to double the
pixel ratio. Each line shows the medians from three pairs on the same
computer. The version that ran first alternated. Here `d4a693ed` is on the
left and `157df85d` on the right.

| Viewport and pixel ratio | First home frame, ms | Settled home updates/s | Shot to control, ms | Figure updates/s during shot |
| ------------------------ | -------------------: | ---------------------: | ------------------: | ---------------------------: |
| 1440 × 900, 1×           |          1142 → 1313 |          119.7 → 120.0 |         1374 → 1376 |                117.9 → 117.9 |
| 390 × 844, 1×            |          1070 → 1131 |          120.1 → 119.6 |         1378 → 1377 |                118.7 → 119.6 |
| 1440 × 900, 2×           |          1230 → 1237 |          120.0 → 120.0 |         1376 → 1376 |                118.0 → 115.8 |
| 390 × 844, 2×            |          1078 → 1138 |          119.6 → 120.0 |         1378 → 1378 |                117.3 → 119.5 |

The two widths use the same GPU. These are browser callbacks at home
and submissions to the figure texture during the shot. Screens can
present fewer frames. The first frame includes loading the development build and varied
between runs.

## The markets and camps

All the local fight starts come from the same unsaved fixture. To repeat
one, set `at` to its atlas key. Try
`/test-fight?at=g11&outside=here&hour=day&weather=rain&seed=5&fight=Door%20guard:pistol,Lookout:fists`.
At Night City Plaza, look for drops on the paths and the circle under the
fountain. The grass between them stays matte. Dirt in the camps drinks
the rain. The Underground and Seral Grove keep their authored night
lighting even when the fixture asks for day.

- Open `/test-fight?at=f6&seed=5&fight=Door%20guard:pistol,Lookout:fists`.
  Follow the pinions, the eye and the harvest mark on the three types of
  awning. Look for little cabinets under the counter. Part of the fabric still
  lies on the ground after the stall comes down.
- Try `e1` for the water tanks and improvised roofs, `h3` for the camper with
  a strapped-down solar panel, `j4` for the boats, and `r1` for a rooftop.
  A light over a roof meets its actual height. Interior walls still stop a
  beam above the cutaway. A wire fence admits it.

The details go into the prop textures for each direction and damage state.
They add no layers to sort, no extra downloads and no new clickable areas.

## What was checked

The public `/test-fight` fixture opened all 203 atlas starts with a Solo
and two opponents. All three were on screen. Each opponent's label was
enabled and reachable. We reviewed the starts on both SwiftShader and
Metal. No scene reported a WebGL error. We repeated the outdoor scenes
in rain.

| Chromium setup                      | Starts | Coverage                                     |
| ----------------------------------- | -----: | -------------------------------------------- |
| 1024 × 640, SwiftShader             |    203 | 157 interiors and 46 exteriors               |
| 1024 × 640, Metal on `157df85d`     |    203 | Same places and seed, 406 opponents in view  |
| 1024 × 640, rain                    |     46 | 44 by day and two with a fixed night setting |
| 390 × 844, touch and reduced motion |     16 | All 13 kinds of setting                      |

These are starting views. When we sampled the scene, the renderer had
reduced secondary effects in 202 of 203 starts on SwiftShader and 34 of 203
on Metal. The largest floor reflection was 720 pixels wide. The busiest
rainy start allocated 31 sprites for atmosphere.

Separate runs covered power loss, a destroyed piece of cover, a running
turn, shots, return of control, visitors and both camera modes. The
fixtures kept their outfits, implants and equipment separate from saved
characters.

We also ran the built game locally with outside services blocked. The
apartment loaded the industrial view and saved a clean PNG at 1440 × 900
at night and 780 × 1688 by day. In Totentanz the Solo dealt six damage
to Saint and got the controls back at both 1440 × 900 and 568 × 320.
The local test had no hosted music or web fonts. A signed-in campaign
and a physical phone remain untested.
