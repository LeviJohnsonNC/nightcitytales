# Faces of Night City

Life cuts from the room to the speaker established by the last exchange. Type at any time. The room, item, caller or next person can interrupt a gesture. Expand still opens the original full illustration with the name the player has heard.

![Gio looks up from a citrus twist. Merle leans in, her braid following. Harlan taps a bell with his left thumb. Ilsa’s left lens adjusts before a blink.](acting.webp)

## Watch the hands

- At Club Atlantis, the pick and peel turn together between Gio’s fingers. His eyes find you before his chin comes up. The blue reflection crosses the other cuff while he listens.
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
