# Combat gear

Try these with the sound off. All three paths open unsaved test fights. Choose **One team**.

## Totentanz

Open `/test-fight?seed=5&fight=club&who=solo`. Look at Vex in the picker. In the fight,
press 1 to raise the rifle. The cuff on the supporting arm catches a strip of light as
the wrist turns. Run past the planter and the two branches of the jacket seam meet at
the spine. Three pale stitches hold the replacement shoulder in place.

[See the target preview at phone width](combat-gear/aim.webp).

Vex on the left, Bulwark on the right. The upper row shows the earlier figures. The lower
row shows the new ones. These are close views from the figure renderer under matching
lights. At room scale, look for the V on the jacket and the raised edges of the plates.

![Two angles each of Vex and Bulwark before and after](combat-gear/fittings.webp)

## Continental Brands

Open `/test-fight?seed=12&fight=tower&who=netrunner`. Choose **Hack**, then **Turn them**.
Take the Magpie 12 metres away. Watch the visor while the fans recover. The gun and the
eye turn together, a fraction behind the chassis. The shadow uses the same pose.
Check **Yours**, then end the turn. Control expires in round two.

![The split visor after takeover](combat-gear/visor.webp)

## Heywood Docks

Open `/test-fight?seed=3&fight=yard&who=solo`. End the first turn. Shoot Vesper in the
body, then end the turn again. Ox steps back and bends his knees before the first burst.
Watch the light track the six barrel tips. In round three the heat starts at the breech.
End the turn again and it retreats to the muzzle.

![Ox firing over the pallets](combat-gear/burst.webp)

[The earlier mark at 390 × 844](combat-gear/phone.webp) shows the same encounter at phone width.

## Production notes

- These are replacements in the existing [moving figure library](../public/images/people/figures).
  The number of files per character stays the same. The biggest rebuilt figure is 242,593 bytes compressed.
  The gear follows the existing costume and weapon meshes. Cosmetic plates do not indicate an
  armor value. No purchase, combat result, targeting rule or save format changed.
- [The studio](../src/features/skirmish/figures/studio.ts) selects the ceramic finish for
  plated outfits only. A gun or sleeve keeps its own material even when the colors match.
  The active room supplies the rim colors on polished metal.
- The Magpie uses the head bone for the housing and its original two switchable lights.
  Fast playback and reduced motion skip the added swivel lag. Idle targeting still follows
  the existing plan. The muzzle and heat glow use the same rotary gun axis as the model.
- Regenerate only these eight figures from the repository root.

```sh
bun tools/art/people/bakeMesh.ts body-runner-m body-runner-w body-merc-m body-merc-w body-breacher-m body-hauler-m held-gatling thing-hunter
```

Local Chromium with software WebGL covered the Solo picker and aim preview, the takeover through expiry
and the Docks through round four (18 HP). The Fire button stayed fully within the 390 × 844 viewport. The [figure tests](../src/features/skirmish/figures/__tests__/figures.test.ts)
cover gun and visor rotation, mid-turn placement, crash, foot contact, recoil and file sizes.
The local music URL returned 404. Signed-in play and physical device timing remain open.
