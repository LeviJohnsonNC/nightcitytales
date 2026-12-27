# Faces of Night City

Life cuts from the room to the speaker established by the last exchange. Type at any time. The room, item, caller or next person can interrupt a gesture. Expand still opens the original full illustration with the name the player has heard.

![Gio looks up from a citrus twist. Merle leans in, her braid following. Harlan taps a bell with his left thumb. Ilsa’s left lens adjusts before a blink.](acting.webp)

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

The original paintings supply the likeness, clothes, texture and hand silhouettes. The [offline renderer](../../tools/faces-of-night-city/stage.ts) projects textured surfaces through a fixed camera, resolves their depth, and samples their motion at 24 frames a second. The actor files specify each sitting’s silhouette, eye line, joints and pace. Moving props have their own geometry. The [background and occlusion plates](../../tools/faces-of-night-city/plates/) are original ImageGen edits of project art. Each WebP has a same-named JSON file with its exact references and prompt. No generation, rig data or extra runtime libraries ship with the client.

Use Bun from this checkout and FFmpeg with libvpx-vp9. The last arguments below are times in seconds. Leave them off to encode the complete silent WebM. Use a local output directory when experimenting.

```sh
DRAFT=1 bun tools/faces-of-night-city/bake.ts harlan-day faces.local/check 0 0.42 0.75 1.8
bun tools/faces-of-night-city/bake.ts merle faces.local/check
```

[Before on desktop](before-1366-gio.webp) · [Before on phone](before-390-gio.webp) · [Original likeness board](before-board.webp) · [Progress](PROGRESS.md)

## What performs

The room gets the first turn when the player enters a newly pictured space. On an established shot, the saved Life speaker, place and painting must agree. The venue-wide view also works. A change of area or a return to a similar room elsewhere cannot put a person's workplace in the wrong place. A matched cast closeup can follow a local contact. An active call stays in the voice strip.

| Person                                            | Life closeup                                                                                                       | Contact and guest card                                                                   | Guest and fight drawing                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Gio Katz                                          | At the bar, curl and look up. On the next day, a turn over folded sleeves.                                         | Original bartender portrait                                                              | White shirt, dark waistcoat and tousled hair     |
| Tavi Yoo                                          | On the floor, a step through the moving light, then a hanging beat. Two poses.                                     | Original dance tech portrait                                                             | Dark jacket and brown shoulder strap             |
| Lenora Winn                                       | In the alcove, a breath against a planted hand or a pause over the back of the seat.                               | Original alcove portrait                                                                 | Plum suit and swept fair hair                    |
| Merle Cade                                        | At the rail or rinkside bar, a long look over a planted arm or folded arms.                                        | Original rail portrait                                                                   | Silver braid, dark jacket and knee pads          |
| Olin Soto                                         | At the bar, two different fingertip rhythms at the drip tray.                                                      | Original tap portrait                                                                    | Sleeveless cream and burgundy, dark hair         |
| Winnie Jet                                        | At the rail, two quick pickups into a planted elbow.                                                               | Original skater portrait                                                                 | Cropped hair, ochre and dark leather             |
| Zuzu Max                                          | At the booth, the loose wheel turns against her palm in both poses.                                                | Original booth portrait                                                                  | Gold jacket, dark undercut                       |
| Harlan Poe                                        | On the stoop, a pluck and release. In the nearer pose, a resting wrist and a glance up. Two light passes for each. | Original stoop portrait                                                                  | Faded poncho and silver on the left hand         |
| Inez Solano                                       | In the bodega, a glance above the rims or a pause with fingers already at the frame.                               | Original cook portrait                                                                   | Pale apron and purple frames                     |
| Ayu Lin                                           | In the courtyard, the hat and its shadow dip together. Two poses in both sun and lamplight.                        | Original garden portrait                                                                 | Brimmed hat, braid and coveralls                 |
| Kit Mwangi                                        | A glove catches the vest. In two seated views, the cheek rests against a metal hand.                               | Original directory portrait                                                              | Existing undercut and orange hoodie              |
| Ilsa Bräun                                        | A small change of focus through three portraits.                                                                   | Original directory portrait                                                              | Existing silver crop and long coat               |
| Other 34 standing cast                            | Shared framing and edge light on all three original stills                                                         | Directory portrait                                                                       | Existing catalog model on both ID formats        |
| Shopkeepers                                       | Shared light on 26 illustrated keepers and both of their later portraits                                           | Matched keeper image for 26. Initials for six without art.                               | Existing keeper models                           |
| Walk-ons                                          | Shared framing on the selected still. 107 original faces and 48 matching second views.                             | Life keeps the illustrated contact. A guest without a confirmed portrait keeps initials. | Existing look from the encounter or acquaintance |
| Unknown identity, missing art or unsupported room | Original still if available, then the existing room fallback                                                       | Existing initials or image                                                               | Existing drawing                                 |

All cards stay still. The comparison uses the names the fixture earned. In play the label can be a role, first name or full name. No guest invitation, story, fight, disposition or rule is created by these drawings. Low-resolution character models use existing parts. The drawings can suggest a jacket, glasses or silver hair. Their geometry cannot reproduce the exact fingertip chrome, cut of a sleeve or aperture of a single eye in the paintings.

[After on saved campaign keys](likeness.webp) · [Before on saved campaign keys](before-recurring.webp) · [Painting sources, prompt recipes and sizes for all 30 exports](ASSETS.md)
