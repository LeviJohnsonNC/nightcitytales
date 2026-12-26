# Physical combat

The heavy pistol kicks at the wrist. A shotgun drives the stock into the shoulder. In the flash,
chrome catches a sharp glint and the jacket takes a softer patch of light. Watch the muzzle come
back down before the camera leaves the shooter.

![Shotgun flash at Totentanz](physical-combat/shotgun.webp)

The engine decides what took the shot. The spray starts on the near face of that piece of cover.
Steel throws sparks, a booth sheds vinyl over its wooden frame, and a planter spits grit. Glass and
wood have their own fragments. A clean miss still reads “Miss”. When the planter goes, the label
sits on the rubble so you can see which lane opened.

![The planter breaks in front of Bulwark](physical-combat/planter.webp)

The Sandevistan leaves two fading poses along the route you took. Both clear on the final step.
Listen for the room coming back with that footfall. Reduced motion and fast playback skip the trail.

![Two earlier strides behind the runner](physical-combat/sprint.webp)

A leg injury shortens one side of the stride. The light step gets a scuff and a puff of dust.
The player keeps that gait when the fight resumes with a hurt leg. The campaign report reads
the same injury and still distinguishes a new injury from one brought into the fight.

## Replay the captures

Open each path on the preview and choose **One team**. These are unsaved fights at Totentanz.

| Fighter | Path                                        | First turn                                                                                                           |
| ------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Solo    | `/test-fight?fight=club&seed=5&who=solo`    | Activate Sandevistan. Press → five times, ↑ twice, then Enter. Watch the turn around the planter.                    |
| Tech    | `/test-fight?fight=club&seed=25&who=tech`   | Press → twice, then Enter. Use 1 and cycle with E to Bulwark if needed. Fire at the body at 10%. The planter breaks. |
| Medtech | `/test-fight?fight=club&seed=1&who=medtech` | Shoot Saint in the body at 100%. Watch the odds move from the shooter to Saint as the pistol kicks.                  |

<img src="physical-combat/pistol.webp" width="260" alt="The pistol lifts while the full roll stays inside a narrow screen">

## Verification

The [playback tests](../src/features/skirmish/__tests__/physical.test.ts) cover recoil and recovery,
materials, confirmed cover breaks, open shots, sprint paths, the [sound mix](fight-sounds.md)
and injury continuity. The shared skirmish renderer serves Life, ordinary job fights and the test
fight. Combat rules, saves and the older board are unchanged.

Local Chromium captures used software WebGL at 1440 × 900 and 390 × 844. The phone check measured
the roll's horizontal bounds throughout the shot. The browser clock stepped through the action for
frame review. Timing and performance on a physical phone still need playtesting. The local music
asset returned 404. The full mix and a signed-in campaign remain unverified.
