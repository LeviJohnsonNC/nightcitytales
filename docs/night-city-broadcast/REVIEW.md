# Night City Broadcast

[Watch the 24-second reel](evidence/broadcast.mp4) · [Compare apartment and street frames](#before-and-after) · [Measurements](#measurements) · [Reproduce the checks](#reproduce-the-checks)

Vellum sells an executive cyberhand with the line _Your name. On everything._
Ratwire freezes the picture, circles the clause that keeps the signature
rights and asks _Who owns your name?_ At home the picture cuts to NC8. Club
Atlantis has locked down. The station knows exactly as much as the paper.

![NC8 on a powered wall screen at Evergreen Apartments](evidence/home-news.webp)

## Try it in two campaigns

From this branch with the frozen Bun install, a current Node with TypeScript
stripping and Playwright Chromium, run `node tools/night-city-broadcast/visit.mjs`.
Keep loopback port 5815 free. It starts its own local Vite server and opens
the actual Life screen over an in-memory backend. Close that browser to finish.
No account, saved campaign or paid call is involved.

1. The first apartment has a CRT and a wall screen. Let Vellum run for eight
   seconds, or choose **TV → City desk**. Look at the light on the cabinet.
   **Read cutting** pauses the picture and opens _Somebody signed off on Club
   Atlantis_. The source is the day 8 lockdown at Club Atlantis.
2. Press **Escape** twice, then **Leave**. Open full status on the Agent.
   Expand **More status and tools** if folded. Choose **Screamsheet → Read
   cutting** on the lockdown. The same key resolves to the same words. Close
   the cutting to return to its link. Dismissing the paper marks the paper read.
3. Press **Alt/Option + 2** to switch to a second campaign, even with the
   cutting open. Open full status and **Screamsheet** again. It is empty.
   Dismiss it and open **Broadcast**. The sponsors, Ratwire and traffic still
   play. There is no City desk. Reload to restore the first campaign.

In ordinary play, check Life’s Screamsheet after a public place change, fight
or job. Return to **Your place** with an owned, placed, powered TV or wall
screen. **Broadcast** on the Agent also works without a set. Left and right
arrows change programmes. Pause holds the picture. With reduced motion, tune
between composed stills or press Play deliberately. The broadcast adds no audio.

| The story on the set                                           | The same cutting on the Agent                              |
| -------------------------------------------------------------- | ---------------------------------------------------------- |
| ![NC8 reads the lockdown](evidence/desk.webp)                  | ![Screamsheet lockdown](evidence/cutting.webp)             |
| **Second campaign**                                            | **Programming without a news slot**                        |
| ![The second campaign has an empty paper](evidence/empty.webp) | ![Sleepwalk airs without a news slot](evidence/quiet.webp) |

## What can go on air

Life supplies the existing `bundle.sheet` in `AtHome` and `ScreamsheetSheet`.
The [adapter](../../src/features/broadcast/feed.ts) retains only the stable key,
kicker, headline, deck, place name and day. Keys are internal. The engine
already decided what got out. The first published item for today or yesterday
gets the slot. Otherwise the first available item is labelled **Archive**.
Missing dates stay **Earlier**. A blank edition drops the slot entirely.
The masthead, rotating wire globe and studio colours carry no incident information.

The normal paper keeps its date groups, first-visit baseline and explicit
dismissal watermark. Tuning, switching surfaces, opening a cutting and leaving
the TV alone never mark the paper read. A fresh edition retires the old
texture, even if the room is held still behind the viewer. The viewer
continues to accept keyboard input. Changing campaigns closes the old
surface and its selection.

| Local source                             | Result on TV and paper                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| A leaked file from a generated job       | The paper names its public subject. No sender, inferred address, private reason or character handle is added. |
| Named job and a separate fame fixture    | The engine names Sable. Both the headline and deck are copied as printed.                                     |
| A locked door and a witnessed fight      | The featured place change and the fight have their own cuttings.                                              |
| A clean job, or an empty second campaign | No incident, lead or placeholder headline.                                                                    |
| Undated and older editions               | Archive label. No guessed time or date.                                                                       |
| A headline of more than 120 characters   | The viewer and cutting carry the complete text, including at 320 px.                                          |
| New publication while reading            | The new key replaces the old selection. A campaign switch removes the old dialogs.                            |

The optional `bun tools/night-city-broadcast/coverage.ts` audit checks the
adapter against the engine for 203 venues in 24 districts, 10 flags set or
cleared, four day values and four event keys. Of **64,960 synthetic cases**,
11,368 had current news, 11,368 had an archive item and 42,224 had no story.
The audit supplies each published item twice, checks the exact six retained
fields and verifies that another receiving district and hour give the same
story. All 128 clean job seeds stayed off air. The 20 investigation seeds
also ran with an explicit leak, each with an anonymous sender. These are
engine and adapter comparisons. They do not count as browser visits.

Only the intermissions use the receiving district and light. Traffic is a
separate programme using the game's public day and night skylines. The combat
board has no editorial feed. Its tiny screens show wordless station marks,
sponsor art and the pirate stencil.

## The sponsors and the interruption

| Vellum · executive cyberhand                                                  | Ratwire · pirate takeover                                       |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Gold signatures moving under a polished nib](evidence/vellum.webp)          | ![The rat skull and stolen fine print](evidence/ratwire.webp)   |
| **Sunspit · citrus soda**                                                     | **Sleepwalk · dream cassettes**                                 |
| ![An orange reactor bursting through a shower of soda](evidence/sunspit.webp) | ![A luminous moth with cassette reels](evidence/sleepwalk.webp) |

A belt feeds signatures under a fixed nib. A glint travels down the chrome.
The pirate interruption steals the same plate with a ragged splice
before the stencil settles. Sunspit punches through a citrus aperture with
arcing droplets. Sleepwalk turns its spools under two breathing eyespots.
NC8 gets a separate [traffic camera](evidence/traffic.webp) with distant and
near aircars. All lettering, drawings, motion and transitions run locally.

## Before and after

The same actual apartment and paper, then two real districts at two light
values. Select a frame for full resolution. Street stills omit the developer
controls above the canvas. Compare the [full room](evidence/room.webp) to see
the CRT and the wall-mounted set together.

| Original display                                                   | Broadcast                                                                   |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| ![Evergreen Apartments at 10 pm before](evidence/home-before.webp) | ![At 10 pm Vellum lights the cabinet red](evidence/home-ad.webp)            |
| ![Apartment in daylight before](evidence/noon-before.webp)         | ![Apartment in daylight with the hand](evidence/noon.webp)                  |
| ![Original Screamsheet](evidence/paper-before.webp)                | ![The same paper with direct links to the cuttings](evidence/paper.webp)    |
| **Kabuki · Ganymede Street Market**                                | **Wide displays**                                                           |
| ![Market by day before](evidence/kabuki-day-before.webp)           | ![Daytime market with Vellum and Sunspit](evidence/kabuki-day.webp)         |
| ![Market by night before](evidence/kabuki-night-before.webp)       | ![Market after dark with Ratwire and Sleepwalk](evidence/kabuki-night.webp) |
| **The Glen · Night City Plaza**                                    | **Tower and wide display**                                                  |
| ![Plaza by day before](evidence/plaza-day-before.webp)             | ![Daytime tower with vertical chrome hand](evidence/plaza-day.webp)         |
| ![Plaza by night before](evidence/plaza-night-before.webp)         | ![Vellum beside the Sleepwalk tower after dark](evidence/plaza-night.webp)  |

The street path still starts in `hangScreens` and the original back-wall
painting pass. A station mark stays on the cached facade. Only the exposed
glass gets a small affine overlay, capped at 224 pixels on its long edge. The
display shares wall visibility, sort order and lifetime. It adds no lights,
geometry, collision, cover or targets. A sign changes programme every
6.9–9.15 seconds. A short 14-step reflection runs on large enough signs.
The same spot has a separate vertical composition. The ad never carries
the player's name, incident footage or a headline onto a tactical board.

For a live comparison with the local Vite server running, open either address in
a fresh browser tab. Change `hour=day` to `hour=night` for the same camera
after sunset. These are the game's existing scenery-only review controls.

```text
http://127.0.0.1:5815/scene-review?at=o3&outside=here&hour=day&weather=rain&cam=-355,-113,2.6
http://127.0.0.1:5815/scene-review?at=g11&outside=here&hour=day&weather=rain&cam=-395,-195,2.3
```

Run `bun tools/night-city-broadcast/coverage.ts --streets` for a layout check.
On the venues' own maps, **21 venues in 15 districts** have an exposed sign.
Counting day and night separately gives 90 landscape and 24 portrait surfaces.
All 4,060 combinations of 203 places, ten ground choices and two hours in
rain respected the original four-sign limit. They included 3,898 exposed
surfaces, of which 946 were tall. Nearby ground choices can reuse a map.
These are possible placements before camera and lighting checks. The pictures
above and the board test show actual rendered displays.

### Phone review

| At home                                 | NC8                                     | The cutting                                 | Long edition                                 |
| --------------------------------------- | --------------------------------------- | ------------------------------------------- | -------------------------------------------- |
| ![Phone room](evidence/phone-home.webp) | ![Phone desk](evidence/phone-desk.webp) | ![Phone print](evidence/phone-cutting.webp) | ![Phone long text](evidence/phone-long.webp) |

The [phone reel](evidence/phone.mp4) includes all three products, the
interruption, traffic, the apartment and both routes to the cutting. It ends
with an empty paper and independent programming in the second campaign.
These are local Chromium captures at 390×844. The automated suite also uses Pixel 7 emulation.

At 568×320 the landscape layout keeps the sponsor’s fine print legible
below the picture. A long headline or a 51-character venue name leaves
the title, tuning controls and **Read cutting** in view.

| Sponsor caption                                                        | Long edition                                                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| ![Vellum with a readable signature clause](evidence/landscape-ad.webp) | ![NC8 and the cutting control on a short screen](evidence/landscape-desk.webp) |

## Artwork and sizes

The [illustration log](art.json) records the seven original OpenAI built-in
Imagegen compositions, full prompts, references from Night City Tales and
export settings. Lettering, sponsor copy, station marks, news studio,
light and effects are rendered in code. No runtime generation, external
media requests or added soundtrack. The existing 800×800 day/night pairs
in [After Dark](../../public/images/after-dark) supply the traffic plate.

| [Runtime WebP files](../../public/images/night-city-broadcast) | Full, bytes | Panel, bytes |           Tower, bytes |
| -------------------------------------------------------------- | ----------: | -----------: | ---------------------: |
| Vellum                                                         |      75,140 |       12,254 |                  8,176 |
| Sunspit                                                        |     220,520 |       34,332 |                 22,866 |
| Sleepwalk                                                      |      82,510 |       13,604 |                 12,724 |
| Ratwire overlay                                                |      79,694 |       20,784 | Uses the panel stencil |

The three product sizes are 1280×720, 480×270 and 180×320. The transparent
stencil is 512×512 or 224×224. Total **582,604 bytes** across 11 files. The
stills and the two silent H.264 reels in this guide are review evidence only.

## Measurements

[Sample data](measurements.json) · Chromium on an Apple M1 Pro with Metal,
local Vite, 1440×900 unless noted. The comparison server supplies the eight
original display modules from `bfc761da` to the same fixtures and Vite transforms.
All eight loads were verified and baseline art transfers were zero. The
comparison is scoped to those modules. It is a local performance sample, with
no claim about a physical phone, a hosted session or GPU memory consumption.

| Apartment, first 8.5 seconds sampled      |          Original |         Broadcast | Broadcast recheck |
| ----------------------------------------- | ----------------: | ----------------: | ----------------: |
| Animation frame intervals                 |               999 |             1,001 |               995 |
| Median / p95 / p99 in ms                  | 8.3 / 10.3 / 10.4 | 8.3 / 10.2 / 10.4 | 8.3 / 10.1 / 10.4 |
| Intervals above 17 ms                     |                 4 |                 3 |                 4 |
| Longest interval                          |          125.0 ms |          133.4 ms |          132.0 ms |
| First entry, click to ready and fully lit |          1,264 ms |          1,032 ms |          1,058 ms |
| Median of next five entries               |            661 ms |            680 ms |            660 ms |
| All dev-server bytes at first open        |        44,734,179 |        44,929,106 |        45,116,464 |
| Of those, new Broadcast art               |                 0 |            12,522 |            12,522 |
| V8 heap after GC at first open            |        55,484,848 |        55,648,516 |        55,643,936 |
| V8 heap after sixth exit and GC           |        59,031,308 |        59,089,260 |        59,337,168 |
| Backing storage after sixth exit          |        71,217,514 |        71,449,156 |        71,456,428 |
| JS listeners after each exit              |               349 |               350 |               350 |
| Remaining canvases after each exit        |                 0 |                 0 |                 0 |

The first two runs had their longest interval at 2.542 s. The recheck
on `c7528332` peaked at 2.567 s. Both Broadcast samples cut to the news
later, at 7.209 and 7.235 s. Neither cut had an interval over 17 ms.
Every exit included a visit to the paper. Each left zero canvases, with
the WebGL context lost on leaving the room. The sixth exit’s heap was
57,952 bytes above baseline in the first comparison and 305,860 bytes
above in the recheck. Heap size rose across visits in all three runs.
Six visits cannot establish a long-term bound.

Each Broadcast run also opened the viewer 18 times and visited the Agent
six times, switching channels, reading the news and returning by keyboard.
The viewer listener count returned to zero on every close. With the room
still mounted, total JS listeners stayed at 370 after 6, 12 and 18 openings.
Backing storage stayed at 71,287,486 bytes in the first run and 71,295,024
in the recheck. The last Agent exit returned to 350 listeners and zero
canvases. Watching never moved the clock, changed the read marker or
issued a campaign write. Dismissing the paper retains its normal local
read behaviour.

Network sizes come from Chromium’s encoded responses including headers.
Life fetched no Broadcast pictures before a screen was opened. The full stress run
requested 540,984 bytes of distinct Broadcast art and 3,815,702 including
repeats. Playwright routing disables the HTTP cache. Dev-server totals
include modules and unrelated game assets. These figures are separate from
the shipped WebP file sizes above.

### A closer look at the cut

One 384×216 mipmapped texture serves both sets. The room paints the signal at
4, 8 or 12 frames per second depending on projected size. The viewer paints
at most 24 distinct animation frames per second. Lighting changes with the
programme using the existing lamps, reach and shadows. Spreading just the TV
retint work keeps all 28 shadow samples. The first desktop zoom test saw a
25.4 ms interval near the cut. These follow-up runs each sampled 459 frames.

| Close zoom                  | Median / p95 in ms | Longest within 250 ms of cut | GL errors / writes |
| --------------------------- | -----------------: | ---------------------------: | -----------------: |
| Desktop                     |         8.3 / 10.1 |                      10.3 ms |              0 / 0 |
| 390×844 emulation           |          8.3 / 9.8 |                      18.4 ms |              0 / 0 |
| 390×844 with a long edition |         8.3 / 10.0 |                       9.2 ms |              0 / 0 |

The regular phone sample had one interval above 17 ms. Toolbar controls stayed
on one row with no off-screen buttons at 320, 338, 355, 360, 375, 412, 441,
568 and 844 pixels.

On `4480596f` the Agent viewer also ran through **431 viewport sizes** in
touch emulation for each of three editions. The long headline, long address
and Club Atlantis stories had zero horizontal or vertical overflow across
all 1,293 layouts. The picture never overlapped the title. The review waited
for the emulated rotation to settle before measuring. See `followUp` in the
[sample data](measurements.json) for dimensions and clearance.

### Street samples

Each static camera used 120 measured frame intervals. Every median was
8.3 ms. The glass is part of the shipped scene compositor. These measurements
use its scenery-only review mode. The browser spec separately checks actors,
the SVG grid and actual combat board controls.

| Location                            | Light | Original p95 | Broadcast p95 | New art bytes |
| ----------------------------------- | ----- | -----------: | ------------: | ------------: |
| Ganymede Street Market, Kabuki      | Day   |      10.3 ms |       10.2 ms |        47,122 |
| Ganymede Street Market, Kabuki      | Night |      10.2 ms |        8.5 ms |        47,446 |
| Night City Plaza, The Glen          | Day   |       9.5 ms |       10.2 ms |        22,314 |
| Night City Plaza, The Glen          | Night |      10.3 ms |       10.3 ms |        25,514 |
| Jack ‘N’ the Green, Rancho Coronado | Day   |      10.0 ms |       10.2 ms |        43,366 |
| Jack ‘N’ the Green, Rancho Coronado | Night |      10.3 ms |       10.3 ms |        20,964 |

## Reproduce the checks

Start in the isolated worktree with the frozen install, Playwright Chromium
and a free loopback port. The scripts here ran with Bun 1.3.10 and Node
25.9.0. The interactive visit starts its own server. Close it before starting
a separate Vite process. The manual demo and automated checks both intercept
the local application's backend imports in the browser. The fixture blocks
requests outside loopback and browser writes to a server. The `--verify`
option checks the whole route from the powered TV to the matching Agent
cutting, switches campaigns with that cutting open, checks the empty
paper and remaining traffic programme, then reloads the first campaign.

```sh
export PW_PORT=5815
bun install --frozen-lockfile
node tools/night-city-broadcast/visit.mjs --verify
bun run test src/features/broadcast --maxWorkers=2
bunx playwright test e2e/night-city-broadcast.spec.ts --workers=1
```

The spec uses the real Life loop, Screamsheet engine, home painter, map
projector and combat renderer. It compares visible and accessible words,
runs axe on the viewer and cutting, exercises keyboard and touch layouts,
checks focus return, power, moves, packing, local reload, company, sleep,
decoration, map, slow and failed assets, missing canvas and failed GPU upload.
A board remount checks that the old textures and update handler are gone.

The spec exercises the document visibility signal deterministically.
A separate local Chromium check disabled Playwright’s forced focus in the
test process and brought a second tab to the front. The browser delivered
the visibility changes. The room stayed at 0.5417 s and the viewer at 0.2001 s
over their hidden intervals. Each resumed on return.

For matched captures, start `node tools/night-city-broadcast/base.mjs` in one
terminal. In another, run the first two capture commands below. Stop that
server, then use `bunx vite dev --host 127.0.0.1 --port 5815 --strictPort`
and run the remaining commands. Use fresh output paths outside the repository.
The `--metal` flag checks the Mac renderer. Omit it for a software review.
The reel tool requires FFmpeg. On this shared Mac the measurements, browser
runs, full test suite, lint, typecheck and production build each held the same
advisory lock at `/private/tmp/nct-visual-review-bfc761da.lock` for the duration
of one command.

```sh
export PW_PORT=5815
tools=tools/night-city-broadcast
out=$(mktemp -d)
node "$tools/review.mjs" "$out/base" --metal --close
node "$tools/measure.mjs" "$out/base" --metal --before

# Switch from the comparison server to the branch server here.
node "$tools/review.mjs" "$out/after" --metal --close
node "$tools/measure.mjs" "$out/after" --metal
node "$tools/receiver.mjs" "$out/desktop" --metal
node "$tools/receiver.mjs" "$out/phone" --metal --phone
node "$tools/receiver.mjs" "$out/long" --metal --phone --paper=long
node "$tools/reel.mjs" "$out/movie" --metal
node "$tools/reel.mjs" "$out/small" --metal --phone --full
```

Add `--home --day` to a review run in a separate directory for the noon
comparison. The two reels use Chromium’s actual frame captures at wall-clock
pace, encoded at 24 fps. The recording script selects shows with the real presets.
The home cut and street changes happen automatically. The recorder samples
the paused viewport on opening each cutting because Chromium can omit the
last still frame from its stream. The takes are joined and the street toolbar
cropped. The desktop clip is 1280×800, 24.38 seconds and 2,416,107 bytes.
The phone clip is 390×844, 36.29 seconds and 1,240,848 bytes.

For the tested revisions, regressions, CI and any limits, see the
[progress record](PROGRESS.md).
