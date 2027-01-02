# Night City Tales

A solo Cyberpunk RED game for the web. You make a character by the book, then
live with them in Night City: pay rent, keep an armored jacket that is two
firefights from useless, take work from a fixer who may stop calling, and find
out what the city does back.

An AI narrates and reads intent. It does not decide anything. Dice, checks,
damage, money, time, positions, pressure and every phase transition belong to
deterministic TypeScript in `src/engine/`, and the model is never handed the
vocabulary to overrule them. `PRODUCT.md` explains why that line sits exactly
where it does.

## The two halves

**Character creation** is [a sit-down with a fixer](docs/character-creation-plan.md), in
fifteen short scenes: who you are, what you do and how you do it, how you look, where you
come from and who knows you, the worst night of your life, and then the ripperdoc's chair,
what you carry and which door is yours. One lit button moves it along, any scene can be left
to the dice, and it is the book's own character underneath: its Roles, points, Skills, prices
and Humanity. What you answer is used. Your friend, your enemy, whoever pays you and the shop
that knows you are all there on the first day. Drafts save themselves, and making somebody
over starts a new draft rather than changing the one on file. `/test-create` is the same thing
with no account and nothing kept.

**[Night One](docs/night-one.md)** follows a light on the city map to the window
of the home you picked. Inside, ask your fixer for work, call someone you know,
stay home or follow a Role instinct. Your first reply opens in Life, with room
to type whatever you do next. Asking about a job leaves you free to pass.

**The campaign** is a loop of four explicit phases:

```
LIFE → HOOK → JOB → AFTERMATH → LIFE
```

- **Life** is the foundation rather than the corridor between missions. A
  turn-based city layer where a concrete situation arrives and the player spends
  limited time, money, attention, goodwill and risk on it. Shopping, ripperdoc
  visits, downtime and travel all happen here. [One Game Master](docs/one-gm.md)
  runs it: you type what you do, all of it happens, and you roll when something
  is at stake. [Faces of Night City](docs/faces-of-night-city/README.md) gives
  22 speakers brief, silent performances, including [all six fixers and all
  six ripperdocs](docs/faces-of-night-city/wave-two/README.md). You can type
  while they move or expand the original portrait.
- **Hook** is an offer. Ask about the terms, press for a better deal, pass or
  say yes. You can head out in the same breath or stay where you are.
- **Job** keeps [Life's Game Master](docs/one-gm.md), room, radio and reply field.
  The current goal and travel time stay in view. The **Job file** keeps your
  notes, people and destinations. On a quick retrieval, the deadline is for
  picking up the item. The broker gives you a meeting place for the handoff.
  Nine [written stories](docs/one-gm.md#the-big-jobs) include _A Night at the Opera_.
  Others grow out of [twelve plots](docs/one-gm.md#the-ones-the-game-puts-together)
  and people you know. A friend can also call for help. If a check goes
  wrong, a tool you brought or a person beside you might give you another
  way in. The people you meet can remember the trouble you caused even if
  you got paid in full. [How a job follows you home](docs/jobs-in-life/REVIEW.md#back-in-life).
- Every fight is on [one board](docs/skirmish.md): two actions a turn, the chance shown before the shot,
  moving figures, and one injury that lasts until a ripperdoc sees to it. What is standing about can be shot,
  set alight or pushed over on people, by either side. Luck can go on a shot, somebody quiet can slip out of
  sight, and the last one standing can be talked into giving up. What they carry and what is fitted to them
  counts, from a road flare to a hand on a cable. `/test-fight` is the same thing by itself, with no account
  and nothing saved. [Two Fingers of Chrome](docs/totentanz-standoff/REVIEW.md) at
  `/test-fight?standoff=totentanz` adds one playable confrontation at the bar before the fight.
  The [combat camera](docs/combat-cinematography.md) looks over your shoulder, follows
  a round across the room and slows down for a finishing blow. Hold Space or press
  and hold the board to hurry through playback. The gauge beside sound opens
  [Graphics](docs/mobile-performance/REVIEW.md) for both combat and the apartment.
  Auto adjusts detail as you play. Performance and Quality keep your preference on this device.
- [After Hours](docs/netrun.md) at `/test-netrun` is a standalone Netrunner trial.
  Take the lock and leave, or risk the Hunter for a way past the guards. It needs
  no account and makes no changes to a campaign. In Life, take a Netrunner to
  [Eagle Rock Stadium](docs/netrun.md#the-stadium-in-life) or an
  [eligible retrieval](docs/netrun.md#milestone-2--one-live-retrieval).
  Type `scan for access points` to inspect the reader or `jack in` to connect.
  Each move saves HP and progress before showing the dice.
- Open the [living character sheet](docs/character-sheet/LIVING.md) from the roster,
  Life or Aftermath. The keyring opens the character's first address, job history and
  changes since creation. Follow an injury or implant into the anatomical scan.
  The [second tab](docs/character-sheet/ROLES.md) belongs to the character’s Role.
  Test a program, open the family garage or look back at the shows you played.
  In person compares the starting kit with what the character wears today.
  On the roster, select the day to switch between the adventure and the saved character.
  Print follows the displayed sheet. Copies and JSON export use the saved character.
- [Preview cyberware](docs/character-sheet/CYBERWARE.md) from an empty slot or the
  Cyberware tab. Compare the scan, check missing parts, try the lenses and pin
  an estimate on this device. The creator shows the set's cost in cash and
  Humanity. In Life, the ripperdoc checks the clinic, prices the next operation
  from the current adventure and shows the actual rolls after surgery.
- [Character appearance](docs/character-likeness.md) carries a player's face, hair, complexion and
  build into the apartment and the moving combat board. Create a look during character creation
  or edit it from an existing character's sheet without starting another adventure.
  Your character wears **Home** clothes in the apartment by default. Choose **Gear** in the
  wardrobe to see [worn armor and carried gear](docs/player-equipment.md) at home.
  [Installed cyberware](docs/player-cyberware.md) follows the same figure. Use the shield button
  at home to check armor condition and preview concealed weapons. Set the first arm, leg,
  eye or ear under Appearance → Details. Open the [wardrobe](docs/player-style.md) with
  the shirt button to try street clothes, change your stance and watch your Role's
  [idle gesture](docs/character-performance/ROLES.md). The moving combat board uses your equipped gear. The
  [3D cast](docs/character-cast/REVIEW.md) shows what carries between the mirror,
  the apartment, the people you meet and the close-ups in a fight.
- [Night City After Dark](docs/after-dark.md) lights the moving board and the apartment.
  Follow the flash of a shot across nearby cover or watch a passing vehicle light the room.
  At home, press F or use the focus button to follow your character. Hide the controls to
  save a picture of the room on your device. Try the lighting and camera in `/test-home`.
- A [home to walk about in, furnish and paint](docs/home.md) the player's own way, with money they earned: seven
  kinds, from a cube hotel to a penthouse, rented or bought. They pick the first one when they make a
  character. Life shows the furnished room. Switch to **Your place** to continue a conversation
  there with your reply still in the box. With [A Home Together](docs/home.md#a-home-together), type
  “I make us both coffee and sit down with Yuri” while Yuri is there, then watch the two of you
  share a drink in your own room. Invite friends to stay for breakfast, give one a spare key
  or ask a trusted friend to move in. [A housemate](docs/home.md#a-home-together-part-2)
  brings their own belongings, follows a daily routine and invites you to join in.
  Share something on different days and it can become a tradition.
  [Pull up a chair](docs/home.md#a-home-together-part-3) for up to three friends. Invite
  someone in, ask a friend to stretch dinner to three and switch off the neon cat in
  one Life turn. Deal cards, take a photo of everyone and hang it on your wall.
  The best furniture is out in the city, in six shops that never have the same things two weeks running, and
  what nobody sells turns up in a box by the door when something worth remembering happens. Nights there give back some of the Humanity chrome took, and one thing done there before a job helps once on it. A stray cat turns up at the door, and there is a robot dog for sale. People who like them come over, sit down and have opinions about the place. `/test-home` is the same thing with play money and no account.
- [Go shopping](docs/shopping-pilot/REVIEW.md) from Life. Follow a tip across town, ask The Swap
  what helps a pinned friend, try a rifle against your current gun at Toggle’s Temple or see a lamp
  in your own apartment at Steve’s Shed. Check stock for free. Try **Talk the price down** in
  your own words and revise before rolling. A deposit reserves one item at the agreed price.
  At any retail counter, talk to the keeper for quick questions. Sending your own
  words takes a Life turn. **Bookmarks** saves items to find again. **Orders** shows recent receipts,
  your paid hold and the way into your inventory. Furniture showrooms show available stock,
  rare finds and the seller’s collection. Compare a piece with the current room before paying.
  After delivery, its box and item card remember where and when you bought it.
  The Swap and Dragon’s Tooth Pawn make different offers on gear. Review the
  payout and any equipment you’ll lose before selling, then read the receipt.
- **Aftermath** opens on what happened, who it affected and the money that
  changed hands. Head back to the street, or open the details for advancement,
  downtime and the full receipt. Unspent advancement is still available in Life.
  When a job leaves a closing frame, the ledger supplies that moment and one
  open thread for the next Life screen until you act or put it away.
- **The Screamsheet** is what the city prints about what you did: a market the
  law has been through, a building that changed its badges, a job that left
  bodies, a Reputation Level earned. It is derived from the ledger and never
  stored, says nothing the engine did not record, and names the character only
  when the engine says somebody said their name. A dock tile on Life carries
  what you have not read, a turn that sets a headline off says so in its
  receipts, and Aftermath shows the cutting for the job just finished.
- **Night City Broadcast** puts the Screamsheet on your TV. Between a
  corporate spot and a pirate interruption, NC8 runs a public story. Choose
  **City desk → Read cutting** to see the same words on paper. A quiet job
  stays quiet. Watch from a powered set at home or open **Broadcast** on
  your Agent. Street screens carry the ads and station marks.
- **The Rap Sheet** is your file as a card you can post — hand-drawn on a canvas
  in two shapes (4:5 and 9:16), coloured by Role, with the stats, the people in
  your life, and for a campaign its record. Made on the device from your own
  character; nothing is uploaded and nothing about the account is on it. Reach it
  from a saved character, the Life Record sheet, or the obituary (a FLATLINED
  card).
- **Goodwill can be spent.** A place that has taken to you will, once a day, go
  out on a limb: get patched up (a day of rest's healing in two hours) or lie low
  (the NCPD heat eases). It buys time and a hand, never a die; it costs goodwill
  the dial keeps hidden, so the Favours tile on Life speaks in words and only
  turns up where you are welcome.
- **A death** ends in an obituary, not a box: the hit that did it and the Death
  Save that failed, set down like receipts, what the player last had the
  character do, who is left and how they felt, and what the run amounted to.
- A check shows the stakes, odds and what one more point of Luck would buy.
  On a job you can take back a misunderstood check before rolling. Your
  [glass die](docs/glass-rolls/REVIEW.md) lands beside the total. A natural
  10 or 1 brings out the second die. Open **Roll details** to see how the
  numbers add up.

The GM can interpret a reply. Only the player's own agreement starts a job.
The engine checks what the character can do and owns the result.

## The city is a system, not scenery

`src/data/atlas/night-city.json` is the published atlas — 24 districts, 156
locations, 9 landmarks, 31 streets — and is never edited. Everything that makes
those places playable sits beside it as house rules, each flagged
`houseRule: true`, and each with an engine module that reads it:

| Module            | What it answers                                              |
| ----------------- | ------------------------------------------------------------ |
| `geography.ts`    | What the publisher printed                                   |
| `mapTravel.ts`    | Arrival times, stops and confirmation before departure       |
| `places.ts`       | Tags, district profiles, who responds when it goes loud      |
| `placeBeats.ts`   | What a location can put in front of you                      |
| `placeActions.ts` | What there is to do there on a quiet afternoon               |
| `placeSignals.ts` | What a pin on the map is allowed to say                      |
| `placeState.ts`   | What a place has become, in this campaign                    |
| `placeIntel.ts`   | What knowing it buys you — information, never a die modifier |
| `haunts.ts`       | Where the recurring cast and people you met are, and when    |

Two rules hold this together. Most of it is **derived, not stored**: beats,
haunts and signals are pure functions of campaign, day and part of day, so
nothing is written to make a city feel alive. And what _is_ stored is **sparse**:
a place a campaign has never touched has no row, and the engine reads its
authored starting condition instead.

Open **Map** from Life or play to explore 24 districts and 203 venues including
the house-rule addresses. A WebGL 2 view loads on demand. The flat illustration
and searchable directory support the same trips. Compare modes, set an arrival
time and plan a stop before a meeting. Only Life can confirm a departure, one
leg at a time. The [six map layers](docs/map-layers.md) let you find regular
haunts, search public stock, filter shops by district security and trace a
disclosed lead. [Your Night City](docs/your-night-city.md) collects favorites,
past events and hard-earned intel. Try **Surprise me** before a meeting or open
the hologram at home to plan from the apartment. [City in Motion](docs/city-in-motion.md)
follows each confirmed leg through its crossings to an arrival at the right
hour. Skip the ride at any time or make travel instant. Use Map settings for
optional location sound and 3D detail. The flat view also works at home.
During your turn in a campaign fight, the map is available for inspection.
[Night City on your Agent](docs/city-map.md) covers the controls and how the
city model is built.

## Stack

React 19 and TypeScript on TanStack Start, Tailwind v4 with shadcn/ui, Zustand
for the character being made, Supabase (via Lovable Cloud) for auth and persistence, the direct
OpenAI API for narration and portraits, and Vitest
for tests. Phaser 4 draws the painted ground and buildings a fight stands on, with the moving figures over them.
Bun is the package manager — `bun.lock` is what CI installs from.

## Layout

```
src/engine/      pure TypeScript rules engine — no React, no Supabase, no features
src/data/rules/  published RED values as JSON
src/data/atlas/  the printed atlas, plus the house rules built on it
src/features/    chargen, roster, play, life, climb, gm, campaign, scenes, atlas, cast,
                 downtime, items, landing, dev
src/lib/backend/ the only place the Supabase client is touched
src/routes/      file-based routes; routeTree.gen.ts is generated
supabase/        migrations
tools/atlas/     regenerates the derived atlas data
```

The one architectural rule worth stating here: **nothing in `src/engine/` may
import React, a feature module, or the backend.** It takes plain objects and
returns plain objects, and it is the only place dice are rolled or character math
is done. `src/__tests__/boundaries.test.ts` enforces it, along with the other two rules
about what may import what.

## Running it

```sh
bun install
bun run dev
```

Set `OPENAI_API_KEY` in the app server's runtime secrets (Lovable Cloud → Secrets
for the hosted app, or the git-ignored `.env` locally). Use a key from the funded
OpenAI API project that should pay for play. Before publishing, clear any old
gateway model IDs in `GM_MODEL`, `LIFE_MODEL` and `OPENING_MODEL`, or replace
them with direct OpenAI IDs. The defaults are `gpt-5.6-sol` at low reasoning
effort for text and `gpt-image-2.6-flare` at low quality for portraits.
To select another image model allowed by that project, set the server-only
`OPENAI_IMAGE_MODEL` to its OpenAI model ID.
After publishing, play a turn and generate a portrait, then check that project's
[OpenAI usage](https://platform.openai.com/usage).

The checks CI runs:

```sh
bun run lint
bun run typecheck
bun run test
```

Migrations live in `supabase/migrations/` and are forward-only. A new one has to
be applied before the features that depend on it will load.

### Campaign transcripts

In Life, open **Journal → Export campaign log** to download a private text
transcript. For one campaign’s text or JSONL from the command line, see
[Reading one campaign](evals/README.md#reading-one-campaign).

## The documents

- **`PRODUCT.md`** — the compass. What the game is for, where the line between
  engine and model sits, and what to do when a design request is ambiguous. Its
  "Before you build" section is the checklist any new abstraction has to answer
  first.
- **`AGENTS.md`** — the contributor and agent guide. Architecture boundaries,
  the database contract, the AI contract, and an honest list of known gaps.
- **`ROADMAP.md`** — what is shipped, what is next, and the standing debts.
- **`README.md`** — this file.

## Build with Lovable

This project is connected to [Lovable](https://lovable.dev) and can be developed
in the [Lovable editor](https://lovable.dev/projects/2cad9dff-eecd-46d8-8b1f-749f46c6f3c6).
Changes made there commit straight to this repository, and pushes to `main` sync
back. Avoid rewriting published history on the connected branch.

How the places were built up, for whoever works on the art: [composition](docs/scene-composition.md) and its
[quality pass](docs/composition-quality.md).

The [spatial organization checkpoint](docs/spatial-organization.md) introduces compact office programs, distinct intersection corners and structure-only scene review.

[Office checkpoint 1A](docs/office-topologies.md) adds spine, loop and open-core plans, protected arrival landings and shared interior thresholds.

[Intersection checkpoint 1B](docs/intersection-networks.md) coordinates street proportions, frontage and a protected pedestrian network.

[Checkpoint 1](docs/checkpoint-one.md) is approved and complete: corner silhouettes, office frames, three distinct office topologies and furnished preservation.

[Checkpoint 2B](docs/checkpoint-two-b.md) develops coordinated office pods, reception/waiting, conference and support groups, plus readable commercial/customer and workshop handling areas. [Checkpoint 2C](docs/checkpoint-two-c.md) adds staffed bars, lounge arrangements and service stock. Checkpoint 2 implementation is ready for final visual acceptance.
