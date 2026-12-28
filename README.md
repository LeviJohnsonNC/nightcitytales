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

**Character creation** implements the published creation methods — Streetrat,
Edgerunner and Complete Package — as a validated wizard told as a meet with a
fixer: you pick which of three fixers to see, and they ask every question after
that — Role, how you want to build (the method), Lifepath, STATs, Skills,
starting gear or cyberware, Gear & Armor, Lifestyle, Identity — before reading
the file back. The last screen shows the three people already waiting for you in
the city and walks you straight into the campaign; the fixer you picked is your
fixer there. Drafts autosave, so a refresh costs nothing. Editing a saved
character opens a new draft rather than mutating the original.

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
- **Hook** is an offer. `accept_hook` is the only door into a job, and only the
  player opens it: with the button, or by saying yes out loud.
- **Job** is played one of two ways. Bringing something back from somewhere is played
  [in Life, with the same Game Master](docs/one-gm.md): case the place, talk your way in,
  break in or fight for it, over as many days as the client will wait. So are the
  [big jobs](docs/one-gm.md#the-big-jobs), which are small worlds with something true in them
  that nobody says at the start, and several ways to end. Some are written by hand, and most of
  the work on offer is [put together by the game](docs/one-gm.md#the-ones-the-game-puts-together),
  partly out of who the character already knows. Every other kind
  runs a mission as a beat graph, with combat as a mode inside it rather
  than a phase of its own. Combat fills the screen with an angled battlefield on
  RED's 2 m battlemat grid — every square a Move Action reaches is lit, with the
  route into the one under the cursor — plus targeting previews and a persistent
  command bar; the journal
  and freeform intent stay within reach. Saved actions play in sequence with
  skippable movement and shot feedback; routine exchanges use engine-written
  reports without waiting for generated narration.
- Every fight in Life, and the ordinary ones on jobs, are fought on a [new board](docs/skirmish.md):
  two actions a turn, the chance shown before the shot, moving figures, and one injury that lasts
  until a ripperdoc sees to it. What is standing about can be shot, set alight or pushed over on
  people, by either side. Luck can go on a shot, somebody quiet can slip out of sight, and the last one
  standing can be talked into giving up. What they carry and what is fitted to them counts, from a
  road flare to a hand on a cable. Jobs with something of their own on the map still use the one above.
  `/test-fight` is the new one by itself, with no account and nothing saved.
  The [combat camera](docs/combat-cinematography.md) looks over your shoulder, follows
  a round across the room and slows down for a finishing blow. Hold Space or press
  and hold the board to hurry through playback.
- [Character appearance](docs/character-likeness.md) carries a player's face, hair, complexion and
  build into the apartment and the moving combat board. Create a look during character creation
  or edit it from an existing character's sheet without starting another adventure.
  [Worn armor and carried gear](docs/player-equipment.md) follow that character into both scenes.
  [Installed cyberware](docs/player-cyberware.md) follows the same figure. Use the shield button
  at home to check armor condition and preview concealed weapons. Set the first arm, leg,
  eye or ear under Appearance → Details. Open the [wardrobe](docs/player-style.md) with
  the shirt button to try street clothes, change your stance and watch your Role's idle
  gesture. The moving combat board uses your equipped gear.
- [Night City After Dark](docs/after-dark.md) lights the moving board and the apartment.
  Follow the flash of a shot across nearby cover or watch a passing vehicle light the room.
  At home, press F or use the focus button to follow your character. Hide the controls to
  save a picture of the room on your device. Try the lighting and camera in `/test-home`.
- A [home to walk about in, furnish and paint](docs/home.md) the player's own way, with money they earned: seven
  kinds, from a cube hotel to a penthouse, rented or bought. They pick the first one when they make a
  character. The best furniture is out in the city, in six shops that never have the same things two weeks running, and
  what nobody sells turns up in a box by the door when something worth remembering happens. Nights there give back some of the Humanity chrome took, and one thing done there before a job helps once on it. A stray cat turns up at the door, and there is a robot dog for sale. People who like them come over, sit down and have opinions about the place. `/test-home` is the same thing with play money and no account.
- In [Last Call](docs/last-call-opposition.md), a lookout watches three workers
  flee and guesses which pickup to cut off. Change their route over private
  radio or bluff the enforcer over the venue's PA. The field report remembers
  who got out and which call the opposition believed.
- In a generated **Quiet inquiry**, the source who calls from dispatch is at
  the transfer desk when you reach the office. If a fight starts, **Locate**
  shows the crew, source, desk and staff entrance on the battlefield. Returning
  to the site in Life brings up [what happened there](docs/adventure-composition.md).
  With [The Switch](docs/dispatch-switch.md), ask the dispatcher to carry
  the signed order while you show the guards an empty folder. A guard who saw
  the exchange can call your bluff. Try hiding the paperwork first, challenging
  the transfer or taking the file yourself. [Make Your Own Opening](docs/creative-openings.md)
  lets you keep the guards talking, pose as an inspector, sow doubt or
  arrange a signal with the dispatcher. Describe a longer idea, pin it
  while you move, then decide one Action at a time. [Combat Comes Alive](docs/combat-comes-alive.md)
  shows which guards can be fooled, follows their replies on the board and
  distinguishes a courier exit from getting the original back inside.
  [Think Like a Game Master](docs/think-like-a-game-master.md) lets you revise the
  idea in place, see how to protect an exposed handoff or try another tactic
  against the same exit. Pick Quick, Full or Instant playback in the combat
  header (under Tools on a phone). [Combat You Can Trust](docs/combat-trust.md)
  explains unavailable routes and ambiguous plans. A fixed check must beat
  its DV. A tie fails, and the preview includes that rule. Peaceful collection still works.
  Deliver it for the negotiated fee, leak it and read the clipping, or destroy
  it to protect the source. The source leaves a private number for the following
  week. All three choices settle the job.
  [Your Choices Matter](docs/your-choices-matter.md) makes the amber stop on a
  blocked rescue route a Move preview. [Play Your Way](docs/play-your-way.md)
  lets you cancel with Escape or the command bar. After switching views, the
  first tap selects the stop again. Open the safe count to read the crew’s
  replies again. Aftermath distinguishes your actions from the whole scene
  when you tally Improvement Points. [Tactical Freedom](docs/tactical-freedom.md)
  lets you divide a single Move around an Action or between attacks. Preview
  the cost of stepping back with **Move back**. [The Enemy Is Watching](docs/enemy-is-watching.md)
  lets you hold one attack for a later opponent. A striped area warns when
  an enemy has spent their own turn watching an objective. Preview the first
  dangerous step, stop short or risk crossing. [Close Contact](docs/close-contact.md)
  makes the next square matter. Pull a worker clear, shove an opponent out of
  a doorway, grab an interceptor or try to end a fight with everyone alive.
  [Make Your Own Play](docs/make-your-own-play.md) shows how your next
  step could help or block a civilian. [Think Like a Game Master II](docs/think-like-a-gm-ii.md)
  lets you answer a question about a plan, stage a call for one guard,
  receive the original under the desk or set the Staff door chime.
  In [The Living Game Master](docs/living-game-master.md), change your story
  mid-conversation, find a square to reach a particular listener and see
  who still believes you. Protect the dispatcher with an alibi, split the
  crew, plant a private lead or sign for the original in public.
  [Understand What I Mean](docs/understand-what-i-mean.md) keeps a guard
  mentioned in passing separate from the one you're addressing. Review
  your original pitch and decide whether to accept a change of speaker
  or approach before rolling. [The Game Master Listens](docs/the-game-master-listens.md)
  lets you study the room without distracting anyone and review a concrete
  compromise when your own method stretches the rules.
  [The Game Master Remembers](docs/the-game-master-remembers.md) lets you revise
  a listener or destination while reviewing a plan. See what would change
  before committing. Protection uses the same participant corrections in
  Quiet Inquiry and Last Call.
- [Open-ended combat](docs/open-ended-combat.md) adds **Scout from here**
  and a public appeal to walk away in scene fights. Check sightlines,
  preview a better position and decide whether to spend an Action on
  Persuasion. Each opponent who heard a successful appeal weighs it on
  their own turn. In **Try something**, **Review for free** or Enter
  opens a preview. See [how combat reviews work](docs/restore-ai-game-master.md)
  to check who can see whom, correct a proposal or restore the previous
  review. For an ordinary typed turn, choose **Use normal turn…** and
  confirm the exact wording. This can create a required check.
- [The Game Master Makes a Ruling](docs/game-master-ruling.md) lets you
  ask about the people and the room, read the opposition’s nerve, or
  buy time for yourself. A successful distraction draws one opponent
  toward where you called. A negotiated pause leaves them where they are.
  Review the consequences before spending an Action.
- [A Dependable Game Master](docs/dependable-gm.md) separates what you
  want from how you propose to do it. Ask for information in character,
  check what the scene already establishes, or correct one detail in a
  proposal. A public announcement needs the right speaker and audience.
- [The GM Lets Me Try](docs/gm-lets-me-try.md) lets you study someone’s
  composure or try to draw out a reaction. You can also ask one opponent
  to give ground if you keep your distance. Preview the actual stakes and
  correct the person or place before committing.
- [Revising a proposal](docs/gm-in-play.md) keeps conditions visible
  when you change who to study or what to offer. At the Counter, open
  **Talk the price down** and try a pitch in your own words. Review or
  revise it for free before you choose whether to roll.
- **Aftermath** is the receipt: what the job paid, what it cost, who noticed,
  and what is still bleeding — and it opens on one frame: the moment of the job
  that mattered most (the closest the character came to the end, or the loudest
  die) and the one thing still open (somebody who walked away, a clock pushed
  past halfway). The next Life screen opens on the same frame, as "Previously",
  until you act or put it away. Both are read from the ledger, never written by
  the model, and a quiet job gets neither.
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
- Every check shows its chance before the die — a word, a percentage and a gauge,
  and what one more point of Luck is worth — made of the modifiers the roll will
  use.

The Life response schema cannot express a job transition: only the player's own yes
starts one. The narrator is not asked to stay in its lane; it is not given the words to
leave it. Jobs that are not yet played in Life have a system prompt of their own.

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
for wizard state, Supabase (via Lovable Cloud) for auth and persistence, the direct
OpenAI API for narration and portraits, and Vitest
for tests. Phaser 4 supplies the optional Night Shift courtyard art layer; React/SVG
retains tactical controls and the pure engine retains all combat authority. The
courtyard includes animated units and independently destructible props, with
saved older layouts preserved. See
[the visual proof notes](docs/combat-visual-proof.md) for scope and how to test it.
Bun is the package manager — `bun.lock` is what CI installs from.

## Layout

```
src/engine/      pure TypeScript rules engine — no React, no Supabase, no features
src/data/rules/  published RED values as JSON
src/data/atlas/  the printed atlas, plus the house rules built on it
src/features/    chargen, roster, play, life, gm, campaign, scenes, atlas, cast,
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

The authored North Heywood proof can now be staged as a persistent text scene from
`/combat`, entered through the adventure screen, and revisited with its saved
combat aftermath. At that saved scene, direct commands such as “shoot the rifleman”
or “open fire” enter combat and retain the opening request through initiative.
This is an explicit test fixture and a narrow command vocabulary; general scene
generation and prose-to-combat interpretation are not enabled. See [the scene proof notes](docs/north-heywood-proof.md).

The `/combat` harness also offers composed intersection and service-alley proofs,
with semantic zones, reusable clusters, and permanent building geometry. They
use saved battlefield v2 and require migration `20261003010000`. See
[composition scope and playtest steps](docs/scene-composition.md). The [composition quality pass](docs/composition-quality.md) adds denser room furnishing, stepped exterior masses and thinner shared wall geometry.

The [spatial organization checkpoint](docs/spatial-organization.md) introduces compact office programs, distinct intersection corners and structure-only scene review.

[Office checkpoint 1A](docs/office-topologies.md) adds spine, loop and open-core plans, protected arrival landings and shared interior thresholds.

[Intersection checkpoint 1B](docs/intersection-networks.md) coordinates street proportions, frontage and a protected pedestrian network.

[Checkpoint 1](docs/checkpoint-one.md) is approved and complete: corner silhouettes, office frames, three distinct office topologies and furnished preservation.

[Checkpoint 2B](docs/checkpoint-two-b.md) develops coordinated office pods, reception/waiting, conference and support groups, plus readable commercial/customer and workshop handling areas. [Checkpoint 2C](docs/checkpoint-two-c.md) adds staffed bars, lounge arrangements and service stock. Checkpoint 2 implementation is ready for final visual acceptance.
