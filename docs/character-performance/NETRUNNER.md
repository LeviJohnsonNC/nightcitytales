# Netrunner in character creation and the apartment

**Before is on the left. After is on the right.** The two rows show the same unsaved Netrunner in Asia Pop, first at rest in the creator, then entering a command at home. Each pair keeps the build, clothes, camera, lighting and clock fixed. The baseline is main at `6d8bd57a` and the revision is `2802108e`.

[Watch character creation](netrunner/creator.webp) · [Watch the apartment](netrunner/apartment.webp) · [Watch with gear](netrunner/equipped.webp)

![In the creator, the stacked wrists separate and the right thumb catches the pocket. In the apartment, the transparent keyboard tilts up from the left palm.](netrunner/comparison.webp)

## Character creation

Check the elbows against the body at rest. The right thumb stays at the pocket as the hips turn. The left arm hangs loose until the palm turns up. Watch the hand clear the belt and the chin drop toward the first key.

[Whole desktop screen](netrunner/creator-screen.webp) · [Phone view](netrunner/creator-phone.webp)

<details>
<summary>Play the reach and return in character creation</summary>

![The supporting palm rises before the tapping hand releases the pocket.](netrunner/creator.webp)

</details>

## Apartment

The high camera used to see the keyboard almost edge-on. The left palm now carries it. The index finger taps twice, lifts while the Netrunner reads, then confirms. At 3.57 s check the fingertip against the second key. Start walking during the gesture to see the keyboard disappear and the arms resume their swing.

[Whole desktop screen](netrunner/apartment-screen.webp) · [Phone view](netrunner/apartment-phone.webp)

<details>
<summary>Play the same gesture from the apartment camera</summary>

![The same Netrunner at the apartment entrance with the camera following.](netrunner/apartment.webp)

</details>

## With gear

A second Netrunner has a light armorjack, cyberarm and deck. The left hand rests against the strap. The right hand hangs outside the gear. Look for clearance past the belt on the way up and the way back down.

![The earlier arms overlap the torso. The new pose leaves the deck visible.](netrunner/gear.webp)

<details>
<summary>Play the equipped Netrunner</summary>

![A faster reach from a strapped stance in the apartment.](netrunner/equipped.webp)

</details>

## Try it in the game

Run `bun run dev` and use the following unsaved views. No account or campaign is required.

- In `/test-create`, choose Netrunner. On the appearance screen try Asia Pop and the Steady manner, then turn the figure. Change clothes while the hands are moving.
- Open `/test-home?model=echo&who=netrunner&wear=street&attitude=steady&guns=`. Choose **Follow my character** and wait at the entrance. Use **Wardrobe** to try a different attitude.
- For the equipped case open `/test-home?model=rook&who=netrunner&body=light_armorjack&carry=cyberdeck&chrome=cyberarm`. The model names select example builds. The Role is Netrunner in both rooms.
- With reduced motion enabled, check the resting pose. The automatic gesture stays off.

The matched pairs use the creator's exact appearance in the apartment renderer for comparison. The two URLs give repeatable example builds. The full screens were captured in Chromium at 1440 × 900 and Mac WebKit at 390 × 844 with touch emulation. The moving pairs above are cropped and sampled at 15 fps from the 30 fps recordings.

## How the movement works

The normal Netrunner idle in creation, the wardrobe and the apartment uses the game's existing rig. Blender supplies two wrist paths and a finger curve. The game's arm solver adjusts the reach to the body, the wrist springs blend into the next action and the eyes lead the taps. The projected highlight follows the solved index fingertip. The export is 3,155 bytes. No Blender runtime or new animation dependency ships.

The [Koa, Echo and Ember comparisons](REVIEW.md) remain opt-in. The Netrunner pass left visitors, arm injuries, close inspection, combat, other Roles, saved data and painted portraits on their existing paths.

### Edit the gesture

From the repository root with Blender 5.2 on the path, create an editable take and export a scratch copy.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/art/performance/keys.py -- --save /tmp/Keys.blend --out /tmp/keys.json
cmp /tmp/keys.json src/features/likeness/performance/keys.json
```

The timeline marks presentation, selection, routing, reading, confirmation and release. Adjust the two wrist paths and the Index property. The runtime keeps palm orientation and the panel's wrist offset fixed from the start of the take. Save the file and export the edited curves.

```sh
blender -b /tmp/Keys.blend --python-exit-code 1 -P tools/art/performance/keys.py -- --edited
bun run test src/features/likeness/__tests__/netrunner.test.ts
```

### Review status

[Verification record](NETRUNNER-PROGRESS.md) · [Pull request #643](https://github.com/LeviJohnsonNC/nightcitytales/pull/643)

The examples are unsaved. A physical iPhone and a signed-in campaign remain unverified. The owner approved this pass and #643 merged. See the [other nine Role comparisons](ROLES.md) for the follow-up.
