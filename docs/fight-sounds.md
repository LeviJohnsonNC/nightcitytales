# The new fight's sounds

`public/audio/skirmish/` holds 134 short recordings, about 1.6 MB together, for the
[new fight](skirmish.md). `src/features/skirmish/sound/skirmishSound.ts` names them and says how
many takes each has; a test holds the folder to that list.

The first impact of a player attack uses `glassLand.mp3` from the shared dice mix.
This short contact comes from an original Sound effect mixed with a wooden tray
resonance. It follows both the dice and combat sound switches. The fight still
sets the timing for every hit.

[Heywood Docks](heywood.md) adds a synthesized rain loop on the ambience bus. The six-second
stereo buffer in `src/features/skirmish/sound/rain.ts` uses its own seeded noise and short
impacts. Vesper marking the player lowers the rain to 22% of its usual gain. Losing or firing
the shot brings it back. The fight's mute control covers the rain.

During a [Sandevistan sprint](physical-combat.md), the ambience bus drops to 18% of its usual
level. Rain, fire and the room echo recede together. Footfalls and warnings stay clear. When the
runner plants, the bus returns to full gain, preserving any drop in rain from Vesper's mark.
A shotgun gets a 3 dB low shelf at 165 Hz. The surface supplies its own impact sound.

Most of the clips are real recordings, all in the public domain (CC0), so no credit is required. These are the
people to thank all the same, all on [OpenGameArt](https://opengameart.org). The low thumps, the
alarm, the heartbeat, the two turn notes, the amplifier, the drones, the engine, the tires, the siren,
the laser, the steam, the fire, the arcing current, the flamethrower, the railgun, the microwaver, the
shrieker, the bow and the air pistol are made in the script.

| Folder     | Source                                                                                                   | By                 | Used for                                          |
| ---------- | -------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------- |
| `guns`     | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library)         | uploaded by bart   | every gunshot                                     |
| `reload`   | [2 Gun Reloads](https://opengameart.org/content/2-gun-reloads)                                           | StarNinjas         | reloading                                         |
| `dl`       | [Gun Reload Sound Effects](https://opengameart.org/content/gun-reload-sound-effects)                     | BMacZero           | cocking a gun                                     |
| `dl`       | [Muffled Distant Explosion](https://opengameart.org/content/muffled-distant-explosion)                   | NenadSimic         | the grenade                                       |
| `dl`       | [Female Hurt Grunts & Groans](https://opengameart.org/content/female-hurt-grunts-groans)                 | Nocturnal_Vanguard | higher voices                                     |
| `dl`       | [grunts of male death and pain](https://opengameart.org/content/grunts-male-death-and-pain)              | thebardofblasphemy | a lower voice                                     |
| `hit5`     | [5 Hit Sounds + Dying](https://opengameart.org/content/5-hit-sounds-dying)                               | TinyWorlds         | lower voices                                      |
| `punches`  | [37 hits/punches](https://opengameart.org/content/37-hitspunches)                                        | Independent.nu     | hits, falls, staggers                             |
| `splat`    | [2 wooden squish splatter sequences](https://opengameart.org/content/2-wooden-squish-splatter-sequences) | Independent.nu     | hits and blades                                   |
| `rpg`      | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx)                                         | rubberduck         | blades                                            |
| `ding`     | [4 Metal Dings/Rings](https://opengameart.org/content/4-metal-dingsrings)                                | StarNinjas         | ricochets, a drawn blade                          |
| `breaking` | [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx)   | rubberduck         | cover hit and broken, falls                       |
| `cc0a`     | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx)                                               | rubberduck         | the door, the grenade, clicks, the case, the leap |
| `cc0b`     | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2)                                          | rubberduck         | footsteps, cloth, a swing                         |
| `scifi`    | [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx)                                   | rubberduck         | the Sandevistan, the hacks, the turret, the noise |

## Making them again

Unpack each source into a folder with the name above, all inside one folder. The loose files go in
`dl` as `boomfar.wav`, `death.wav`, `female.ogg`, `clip1.wav` and `clip2.wav`. Then:

```sh
python3 -I tools/sound/fight_sounds.py <that folder> public/audio/skirmish
```

It needs numpy and ffmpeg, takes about 20 seconds and makes the same files every time. Add names
at the end to make only those.

## What has and has not been checked

They were made by an assistant that cannot hear. Length, loudness, how fast each one starts and its
balance of low and high were measured; nobody has judged them by ear yet. The owner's ear decides.
The music is the game's own `neon-storm-front`, which only plays on the hosted site.
