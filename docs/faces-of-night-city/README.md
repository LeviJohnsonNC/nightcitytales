# Faces of Night City

Life cuts from the room to the speaker established by the last exchange. Type at any time. The room, item, caller or next person can interrupt a gesture. Expand still opens the original full illustration with the name the player has heard.

![Gio looks up from a citrus twist. Merle leans in, her braid following. Harlan taps a bell with his left thumb. Ilsa’s left lens adjusts before a blink.](acting.webp)

[Wave 2](wave-two/README.md) adds the other four fixers and all six ripperdocs. The two waves cover 22 people in 60 silent takes. [Watch the contacts in Life](wave-two/Life-desktop.mp4) or [compare the ten likenesses](wave-two/likeness.webp).

## Try a conversation

In the Life phase, go to Club Atlantis and ask to sit at the downstairs bar. Let the room appear first. On an odd campaign day, address the bartender directly. Try “I ask the bartender what he’s making.” Look for the strip of citrus on the steel pick. On even days he’s leaning on folded sleeves. He can still be labelled **Bartender** if he hasn’t introduced himself.

Start typing “I keep my voice low.” while he looks up. The typing never drives his mouth. Expand the painting, close it and keep typing. Submit “I look around.” on its own to see the room. To change speakers, move to the dance floor, establish that view and address the dance tech there. The camera follows the attributed reply. A request alone doesn't guarantee a particular answer.

On a short phone the browser may scroll the reply into view. A gesture waits while the bar at the top hides more than a quarter of the picture. Scroll back when you’re ready. The place name has [a small shadow to keep it readable](lettering.webp) even where a white sleeve crosses behind it.

[Desktop conversation reel](conversations.mp4) · [Phone conversation reel](conversations-phone.mp4) · [Contact and model comparison](likeness.webp) · [Timing and checks](PERFORMANCE.md)

The reels use the real Life screen and local, invented exchanges. The fixture changes Gio to Kit to the room while the same reply stays in progress. That interruption is a stress test. In play, submitting a reply ends the closeup. Both reels then visit Merle, Harlan by day and Mama Ishii, who keeps her painted portrait.

[Desktop before](before-1366-gio.webp) · [Desktop after](after-1366-gio.webp) · [Phone before](before-390-gio.webp) · [Phone after](after-390-gio.webp)

## From a conversation to the news

[Desktop](together-desktop.webp) · [Phone](together-phone.webp) · [Walkthrough and sound checks](PERFORMANCE.md#from-the-bar-to-the-map)

Read each board across, then down. Follow a draft from Gio through the trip home, the TV report, a matching Screamsheet cutting, the map and back to the composer. The paper draws on an earlier public event in the local fixture. At the end the player adds two words to the same draft.

## Watch the hands

[Closeups sampled from the shipped clips](gesture.webp) show the peel as it winds onto the steel, the pool of pink light on the braid, and the moment of contact at the bell.

- At Club Atlantis, Gio starts on the same eye line as his painting. His gaze drops to the peel a fraction ahead of his chin. The pick and peel turn together between his fingers. His eyes find you before his chin comes up. The blue reflection crosses the other cuff while he listens.
- At Xanadu, Merle’s elbow and braced knee stay planted. Her silver braid follows her shoulders, then swings past them. The pink reflection travels along the plait before she blinks.
- On the Woodland Park stoop the near end of the grip extends under Harlan’s hand. The row has a near bell within reach of his left thumb. Its clapper lags the shell. His fingers have gone still by the time he looks up.
- On Ilsa Bräun’s original portrait the blue lens is on her left, screen right. Only its aperture and highlight change. Her eyelid covers it.

## See the same moment at two hours

[Day on the left and night on the right](light.webp) shows the stoop at 11:44 a.m. and 9:55 p.m. and matched beats at the club and rink. The stoop uses two separately lit plates of the same street. Inside the club and rink the fixtures still dominate during the day. The edge light shifts without a tint across the eyes. A narrow screen keeps the setting beside the speaker. Very tall tablets keep both hands in view.

The comparison uses the shipping Life screen with a synthetic local ledger. The camera test seeks to fixed times **only for these stills**. Interaction checks use normal playback.

## How to inspect a take

The original paintings supply the likeness, clothes, texture and hand silhouettes. The [offline renderer](../../tools/faces-of-night-city/stage.ts) projects textured surfaces through a fixed camera, resolves their depth, and samples their motion at 24 frames a second. The actor files specify each sitting’s silhouette, eye line, joints and pace. A closeup can move very little. Olin and Winnie carry the beat in their hands at the lower left of the first sitting. [The desktop captions move to the opposite side for those two takes](rink.webp), keeping the fingers in view. Moving props have their own geometry. The [background and occlusion plates](../../tools/faces-of-night-city/plates/) are original ImageGen edits of project art. Each WebP has a same-named JSON file with its exact references and prompt. No generation, rig data or extra runtime libraries ship with the client.

Use Bun from this checkout and FFmpeg with libvpx-vp9. The last arguments below are times in seconds. Leave them off to encode the complete silent WebM. Use a local output directory when experimenting.

```sh
DRAFT=1 bun tools/faces-of-night-city/bake.ts harlan-day faces.local/check 0 0.42 0.75 1.8
bun tools/faces-of-night-city/bake.ts merle faces.local/check
```

[Original likeness board](before-board.webp) · [Progress](PROGRESS.md)

## What performs

The room gets the first turn when the player enters a newly pictured space. A decoded view stays behind a new speaker in that room. A complete portrait replaces the room in one cut so the furniture can't show through a face. If the player arrives directly on a speaker, the room’s light shows until the whole portrait is ready. A phone, tall tablet or wide composition can use the 512-pixel painting of the current room behind the speaker. On an established shot, the saved Life speaker, place and painting must agree. The venue-wide view also works. A change of area or a return to a similar room elsewhere cannot put a person's workplace in the wrong place. A matched cast closeup can follow a local contact. An active call stays in the voice strip.

| Person                                            | Life closeup                                                                                                       | Contact and guest card                                                                   | Guest and fight drawing                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Gio Katz                                          | At the bar, curl and look up. On the next day, a turn over folded sleeves.                                         | Original bartender portrait                                                              | White shirt, dark waistcoat and tousled hair     |
| Tavi Yoo                                          | On the floor, the last beat passes from the shoulder to the neck. A drop earring follows.                          | Original dance tech portrait                                                             | Dark jacket and brown shoulder strap             |
| Lenora Winn                                       | In the alcove, a breath against a planted hand or a pause over the back of the seat.                               | Original alcove portrait                                                                 | Plum suit and swept fair hair                    |
| Merle Cade                                        | At the rail or rinkside bar, a long look over a planted arm or folded arms.                                        | Original rail portrait                                                                   | Silver braid, dark jacket and knee pads          |
| Olin Soto                                         | Fingers tap the drip tray twice, wait, then tap again. In the second view the chin keeps time.                     | Original tap portrait                                                                    | Sleeveless cream and burgundy, dark hair         |
| Winnie Jet                                        | A bounce in the gloved wrist. On her next visit, a quick double beat in the shoulders.                             | Original skater portrait                                                                 | Cropped hair, ochre and dark leather             |
| Zuzu Max                                          | At the booth a loose wheel turns in her palm. In the second pose both arms rest as she tilts her head.             | Original booth portrait                                                                  | Gold jacket, dark undercut                       |
| Harlan Poe                                        | On the stoop, a pluck and release. In the nearer pose, a resting wrist and a glance up. Two light passes for each. | Original stoop portrait                                                                  | Faded poncho and silver on the left hand         |
| Inez Solano                                       | In the bodega, a glance above the rims or a pause with fingers already at the frame.                               | Original cook portrait                                                                   | Pale apron and purple frames                     |
| Ayu Lin                                           | In the courtyard, the hat and its shadow dip together. Two poses in both sun and lamplight.                        | Original garden portrait                                                                 | Brimmed hat, braid and coveralls                 |
| Kit Mwangi                                        | A glove catches the vest. In two seated views, the cheek rests against a metal hand.                               | Original directory portrait                                                              | Existing undercut and orange hoodie              |
| Ilsa Bräun                                        | A small change of focus through three portraits.                                                                   | Original directory portrait                                                              | Existing silver crop and long coat               |
| [More fixers](wave-two/README.md#the-fixers)      | Tally counts, Dinh taps ash, Rosalind holds your gaze and Yuri catches a chain. Three sittings apiece.             | Original directory portrait                                                              | Existing catalog model on both ID formats        |
| [Ripperdocs](wave-two/README.md#the-ripperdocs)   | Three performances each, from the sway of Ana’s loupes to the late curl of Ness’s fingers.                         | Original directory portrait                                                              | Existing catalog model on both ID formats        |
| Other 24 standing cast                            | Shared framing and edge light on all three original stills                                                         | Directory portrait                                                                       | Existing catalog model on both ID formats        |
| Shopkeepers                                       | Shared light on 26 illustrated keepers and both of their later portraits                                           | Matched keeper image for 26. Initials for six without art.                               | Existing keeper models                           |
| Walk-ons                                          | Shared framing on the selected still. 107 original faces and 48 matching second views.                             | Life keeps the illustrated contact. A guest without a confirmed portrait keeps initials. | Existing look from the encounter or acquaintance |
| Unknown identity, missing art or unsupported room | Original still if available, then the existing room fallback                                                       | Existing initials or image                                                               | Existing drawing                                 |

[At 320 pixels wide](wider.webp), the pair behind the counter share the frame. Both faces stay between the caption and Expand, even with the keyboard up. The original walk-on paintings use the centre of the contact crop. Their alternate paintings have their own framing. These samples exercise the layout with local test data. They don't put these people in the bar in a campaign.

All cards stay still. The comparison uses the names the fixture earned. In play the label can be a role, first name or full name. No guest invitation, story, fight, disposition or rule is created by these drawings. Low-resolution character models use existing parts. The drawings can suggest a jacket, glasses or silver hair. Their geometry cannot reproduce the exact fingertip chrome, cut of a sleeve or aperture of a single eye in the paintings.

[After on saved campaign keys](likeness.webp) · [Before on saved campaign keys](before-recurring.webp) · [First 30 takes and painting sources](ASSETS.md) · [Wave 2 sources and sizes](wave-two/ASSETS.md)

## Reproduce the review

The Playwright test substitutes a fresh, in-memory campaign at the dev scene-review entry. It uses LifeScreen, its actual query, the illustrated scene, the composer, the map and the normal portrait viewer. The ordinary submission path ends at a local turn stub. The fixture blocks nonlocal loads and network writes. No account or server keys are needed.

From the task checkout, install with `bun install --frozen-lockfile`. Use a free loopback port and one worker. Serialize builds, full suites and graphics measurements with the shared advisory lock when running alongside Broadcast.

```sh
PW_PORT=5814 bunx playwright test e2e/faces-of-night-city.spec.ts --workers=1
```

For optional captures, prefix the same command with one row below and add the matching grep argument. All paths are local scratch space ignored by Git.

| Environment                                      | Extra Playwright arguments                            | Result                                                                                                       |
| ------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `FACES_BOARD=faces.local/board.png`              | `--project=desktop -g 'reference board'`              | The campaign-key board using the existing Studio renderer                                                    |
| `FACES_LIGHT=faces.local/light`                  | `-g 'review the light'`                               | Hero crops and layout checks at eight sizes                                                                  |
| `FACES_CAST=faces.local/cast`                    | `-g 'keeps the sitting'`                              | Both device views of the portrait rotations                                                                  |
| `FACES_REEL=faces.local/reel`                    | `-g 'record the conversation reel'`                   | Live frames, playback quality and FFmpeg time lists                                                          |
| `FACES_REVIEW=faces.local/bench FACES_COMPARE=1` | `-g 'review the conversation camera' --repeat-each=5` | Matched baseline and candidate frames with JSON measurements. Requires the baseline commit in local history. |

This exports one recording as a silent desktop MP4 with the browser’s frame spacing and a 1.75 s hold on the final fallback.

```sh
duration=$(bun -e 'const {frames} = await Bun.file("faces.local/reel/desktop/quality.json").json(); console.log(frames.at(-1).stamp - frames[0].stamp + 1.75)')
ffmpeg -safe 0 -f concat -i faces.local/reel/desktop/reel.ffconcat \
  -vf 'fps=60,format=yuv420p' -t "$duration" \
  -an -c:v libx264 -crf 20 -preset slow -movflags +faststart faces.local/desktop.mp4
```
