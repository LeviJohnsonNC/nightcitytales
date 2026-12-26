# Night City After Dark

The moving battlefield and apartment share the same player. This pass puts that player
in the light of the place they are in. All review routes below use the local, unsaved
fixtures. Campaign state, available actions and the meaning of cover stay the same.

## Lighting and contact

- Try `/test-fight?fight=club&seed=5&who=solo`. Choose one team, press 1 and then Enter.
  The light from the muzzle catches the side of a nearby object as the round leaves.
  An intact cabinet cuts that light. An open line above a low crate can still light a
  face. Break the lighting rack to lose the show and keep the base light.
- Try `/test-fight?fight=yard&seed=5&who=solo`. Look at a boot as it leaves the ground.
  The small shadow under it widens and fades. A fighter's longer projected shadow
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

The district loads alongside the room finishes. The glass uses the same window
coordinates for both versions. With a slow connection, the painted skyline can
give way to the district without replacing the window. If the skyline is ready
and there are no printed decorations, the 2048 × 2048 picture sheet can stay
off the GPU. Turning the room reuses any pictures already there.

In the fixture, the cube faces the broken rail line and the container faces the refinery.
Look for the koi in the studio, the harbour from a two-bedroom or upscale home, and
sky gardens around the corporate suite or penthouse. In a campaign the district
sets the view. [Source artwork, built-in image generation prompts and export settings](after-dark/exteriors.json).

## Material and reflection

The floor in the apartment uses the battlefield's room grain. The same oak grain
runs across repainted metres. Raked light catches the ribs and fasteners on the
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
the mixing desk has platters and sliders, and cables run into the rack. As they
take a hit the lights break, then die with their owner. Bar service alternates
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

On wet ground a boot leaves a split tread where the lower foot lands. A slide
into cover leaves a short scuff, ending at the resting spot. In a puddle look
for a small ring. Tracks fade after five seconds. The last 28 prints reuse
the floor sheet, or 12 under load. Drones leave none.

Look at the crate during the slide. When the view tilts even a fraction of
a degree, the index selecting the picture in a batch can drift off an integer
between two corners in WebGL 1. The board rounds that index in the fragment
shader so pieces of the object keep their paint through the tilt.

## A stable view

The apartment keeps a continuous view along each wall. A vehicle crosses the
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
