# The combat camera

Open `/test-fight?fight=club&seed=1&who=tech`, pick **One team** and press **1**,
then **Enter**. Leave the shotgun on Saint's body at 30%. The Tech shoulders the gun.
A 10 comes up. The blast catches Saint for 31, the sword leaves their hand and the
camera drops with them. Look for the extra action when the room comes back.

![Ember shoulders a rifle, a sniper fires at Continental Brands, Saint draws back and the shotgun connects](combat-cinematography/angles.webp)

Change the seed to `2` and take the same shot. This time the pellets fly past.
The windup is the same either way. The first eligible gunshot and the first
eligible close duel each get one cut per round. Fire again and the camera stays
on the board. Fitted guns, rotary fire and reactions keep the wider view.

## Try the other moves

Start each row in a fresh **One team** fight. These are local test fights with no
account or campaign save. The arrows below count from the initial cursor position.

| Path                                                       | First turn                                                                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `/test-fight?fight=tower&seed=1&who=solo&gun=sniper_rifle` | Shoot Oracle in the body. Watch the kick, follow the round across the floor and see the die settle at contact.                        |
| `/test-fight?fight=yard&seed=5&who=solo&gun=railgun`       | Shoot Ox. Watch the charge travel along the barrel before the beam lights the containers.                                             |
| `/test-fight?fight=club&seed=5&who=solo`                   | Press Backspace to end the turn. Watch from the defender's shoulder as Saint raises the sword.                                        |
| Same Solo, fresh start                                     | Activate **Sandevistan**. Move five right and two up, then press Enter. The afterimages follow earlier strides and clear as you stop. |
| Same Solo, fresh start                                     | Press **5**, move four right and one up, then press Enter. Follow the grenade from release to the blast by the speaker.               |
| `/test-fight?fight=club&seed=5&who=tech`                   | Move four right and one up. Press Enter. Once beside Saint, choose **Throw them** and confirm. The view follows Saint to the landing. |
| `/test-fight?fight=club&seed=1&who=rockerboy`              | Make the same move. Use **Wolvers**. Both claws leave trails, with one damage result and a single flash on the finishing stroke.      |

![An accelerated run, a hydraulic throw, the second claw stroke and a grenade taking out the speaker](combat-cinematography/motion.webp)

To see a dressed character, try
`/test-fight?at=g2&seed=5&who=solo&fight=Door%20guard:pistol,Lookout:fists&guns=assault_rifle&model=rook&crowd=few`.
Shoot once at Air, then try `at=v7` for Woodchipper's Garage or `at=h7` for The Paper Lantern.
The shoulder view uses the same moving figure, weapon and room as the board.

## On a narrow screen

![Portrait view of the shotgun shot, muzzle flash, 31 damage and the fall](combat-cinematography/portrait.webp)

The lens opens wide enough for the gun or the two people. The roll sits below the
close-up and moves beside the target. The critical label and damage stay together.
Hold the board or Space during playback to hurry through it. Zoom with the wheel
to take over the view. With system reduced motion, the close-ups, speed changes,
extra camera roll and impact flash drop out. The result still appears.

## Where it runs

- [The director](../src/features/skirmish/stage/director.ts) plays resolved events.
  [Close-ups](../src/features/skirmish/stage/closeUp.ts) use the live rig and borrow
  the figure renderer's WebGL canvas. The board keeps running behind it.
- On a long shot, [the round](../src/features/skirmish/stage/flight.ts) and the
  camera use one playback clock. [Throws](../src/features/skirmish/stage/toss.ts)
  follow the hand, arc and landing. On a fall the camera follows the moving chest
  and hips, slowing at separation and accelerating toward the floor.
- Jobs with map objectives and fights already on the [original board](skirmish.md#in-the-game)
  keep their own playback. A saved attack frames both ends. The weapon trail and
  [contact](../src/features/play/courtyard/attackEffects.ts) use the strike pose
  and recorded hit flag. Manual camera and reaction shots take priority. The
  diagram uses the same result. Skip and Instant still work.
- All of this is presentation. The engine still owns rolls, cover, damage, positions,
  actions and turns. No new save fields, art requests or audio assets.

## Timing and checks

Run `node tools/scenes/skirmish-shot.mjs http://localhost:5199 --metal` against
the dev server, substituting its port. For software rendering omit `--metal`.
Use `--retina` to double the pixel ratio. The timing runs from Enter to the first
enabled enemy button after the seed 5 Solo rifle shot. It hit Saint for 6 and left
one action in each run.

| Chromium viewport |   Before | With camera | Figure updates/s before | Figure updates/s with camera |
| ----------------- | -------: | ----------: | ----------------------: | ---------------------------: |
| 1440 × 900        | 1,382 ms |    1,377 ms |                  118.87 |                       116.38 |
| 390 × 844         | 1,381 ms |    1,377 ms |                  119.00 |                       117.82 |

One run per size at pixel ratio 1 on an M1 Pro with Metal, comparing `b1070ea0`
and `90eb348f`. At pixel ratio 2 the new build returned control in 1,377 and
1,375 ms respectively. These are spot checks on one Mac. The update counter
measures submitted figure draws and cannot measure displayed frame rate.

Chromium checks covered both boards at desktop and phone widths, including
reduced motion, interruption, follow-up fire, rotation and the diagram fallback.
The captures use unsaved fights with a stepped browser clock, separate from the
real-time measurements. A physical phone, a signed-in campaign and the live sound
mix still need a playthrough.
