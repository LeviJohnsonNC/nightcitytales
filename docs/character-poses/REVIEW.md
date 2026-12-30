# How the cast carries itself

Each pair shows **before on the left and after on the right**. Koa and Echo are matching crops of the game. The cast, furniture and guard studies use closer inspection cameras with the same angle on both sides.

## Creator · Koa

![Koa in Asia Pop, first with his hand hanging in front of his belt, then with his thumb hooked into a pocket](creator.webp)

Follow the belt line up to the shoulders. One boot takes most of Koa’s weight. The other steps forward a little, the chest turns back and the head stays level. The pocket opens around the hand. The elbow can fall behind the wrist without pushing the whole arm out to the side.

## The rest of the cast

![Six pairs showing a bartender, a woman in evening wear, a medic, a Solo, a Lawman and a fighter in heavy armor](cast.webp)

- **Top row** · Gio Katz settles one hand over the other. Meiling Zhou rests a hand at her waist. Mercy hooks her fingers on her apron strap.
- **Bottom row** · Vex catches a pocket in the open jacket. Harker folds his arms across his coat. Ox stands with space for the armor and forearm plates.

The review covers the 135 human entries across the cast, residents and opponent looks, plus three custom player examples. Magpie is a drone. The seven studies per person show the front, turn and profile, an apartment rest and stride, and a combat stance at both levels of detail. The guard studies use representative weapons to test the silhouettes. Saved equipment and combat choices still come from the game.

## Check the fit

![Vex and Ember in the inspection view, with Asia Pop and Nomad Leathers outfit cards below](inspection.webp)

In the top row, Vex and Ember shift onto one leg while keeping both wrists clear. Turn Ember sideways to see where the blade ends. In the front view, the eyes stay level for the close-up. These pairs isolate the last change to the inspection pose, after the shoulder and hand work.

The bottom row shows the previous and current outfit pictures. The creator uses the same relaxed pose for all ten outfits on each frame so it’s easier to compare the cut of a jacket. These stills also stand in when the device cannot draw a 3D character.

## Apartment · Ember, Echo and Koa

![Ember on a sofa, Echo on a beanbag, Koa playing guitar and Ember at a piano](apartment.webp)

Look at the distance from elbow to knee in the top row. The shoulders come forward as the hips sink into the seat. When the player interrupts a sit or a lie-down, the character gets up from that point in the movement. Below, Koa strums over the strings and Ember reaches across the keys. Hands follow the instrument as the shoulders move.

## Combat · Echo

![Echo brings her cheek closer to the stock and looks down the rifle sight](combat.webp)

The support hand comes under the fore-end. The firing shoulder draws back, the cheek comes down to the stock and the front elbow drops under the barrel. The counter on screen is part of the rolling die animation. Combat resolution and hit timing are unchanged.

![Wisp with a blade, Rivet with a long gun, Sterling with a pistol and Aegis behind a shield](guards.webp)

Wisp brings the blade across her body. Rivet carries the rifle across her chest, Sterling brings the pistol in and Aegis gets behind the shield. Watch the free arm as a fighter goes into cover, switches weapons or runs. A padded sleeve can still brush the stock in a fast transition. Cloth and gear use fitted shapes and joint motion, with no full cloth simulation.

## Try it locally

Run `bun run dev`. These three fixtures work without a saved campaign.

1. In `/test-create`, choose Tech and Asia Pop. Turn the figure, wait for the wrist check and compare the full view with Hair. Try Netrunner to see the projected keys.
2. In `/test-home?model=ember&who=netrunner&chrome=cyberarm`, follow the character. Sit on the crate. Click a clear spot on the floor as the character starts to sit. Open Wardrobe and alternate between Walk and Combat. In Inspect equipment, pause and turn the figure to see the stance with both hands free.
3. In `/test-fight?seed=5&fight=club&who=solo`, start the fight, aim at two different people and fire. Check the close-up and the return to the board. Repeat with reduced motion.

You can also compare Vex, Null and Rivet in front, three-quarter and side views. Run this against the Vite URL on your machine with Playwright’s Chromium installed.

```sh
node tools/scenes/cast-study.mjs http://127.0.0.1:8080 /tmp/cast-idle full pose=idle size=420 angles=0,38,92 list=named-solo,named-netrunner,named-tech light=neon
```

Change `pose=idle` to `pose=still` and use a second output directory to see the equipment view.

## Regenerate the models and pictures

For the shared body and footwear, run `bun tools/art/models/bake.ts common`. To refresh the stills, run `node tools/creator/outfits.mjs` and `node tools/scenes/skirmish-faces.mjs` with the local server URL as the first argument. Both capture the live renderer with Playwright’s Chromium. The outfit script also needs ImageMagick.

## What to check on a device

The comparisons use local fixtures. On a physical phone, look at the resting hand from the side, start a sit and walk away partway through, then fire and return to the board. Check the first turn after the close-up for a hitch. In a signed-in campaign, revisit the apartment and compare an existing outfit and its weapons with the mirror. The local editor test used a simulated saved character.

[Implementation and verification record](PROGRESS.md)
