# The sound of a Life turn

In a campaign's Life screen open **Radio** and switch on **Life sound**. The master switch
remembers a player's choice in this browser. Start at 28% ambience and 34% effects. Each
slider reaches zero independently. The optional reply click starts off and applies to a saved
reply to a player turn that took at least four seconds. Playback can begin on the next tap or
keystroke where a browser requires one.

## Try a short walk

- Start at Club Atlantis. Move from the dance floor into the Velvet alcove. The same room
  continues, with the high frequencies damped behind the curtain. Talk to a contact or look
  through the glass. Step outside to hear the street.
- In Woodland Park, move from the Burning Bright Bodega to its front stoop, then to the Palms
  courtyard. The counter gives way to a street recording that sounds more distant behind the
  containers. The clock selects the daytime or nighttime take. At Xanadu, the booth softens
  the rink. Other interiors share quiet apartment air and a diner can use the counter.
- Take a cab, walk across a district boundary, make a purchase, sell something back or end
  an Agent call. Refresh after each. A loaded save supplies the room and a baseline for the
  next action. The previous transactions stay in the journal.
- Enable the optional reply cue for a slow turn. A more specific effect wins when one arrives
  with the answer. Check prompts and dice get priority. All results have visible text.

- Take work in the same room. Its bed should keep running through the quote, acceptance
  and conversation. Turn Life sound off while on a job, reload, and confirm it stays off.
  With sound on, confirm one effect for a completed handoff. A refusal or an old receipt
  should stay silent. Open the map, apartment, NET or combat and listen for the room to
  give way. Repeat with the radio playing and with the station paused.

## Playback and recording

The feature reads existing Life receipts, the Agent connection and the last confirmed room.
It uses the same confirmed arrival as the travel paintings. A speaking portrait, a shop
overlay and ordinary conversations stay in their current acoustics. It fades between
locations and filters the same continuous source within a venue. A hidden page consumes
no new cues. Life, Hook and noncombat Job scenes share one mixer. Leaving the screen releases its Web Audio context. The music, dice and encounter
systems keep their own controls.

All 16 recordings were generated offline with the built-in Sound tool, then edited and
compressed for local playback. The six beds have 59–69 second cycles with four-second
overlap fades. Their join is positioned in continuous audio. Transient peaks were
checked after encoding. The ten one-shots are trimmed physical effects, including two
additional cues for restored armor and confirmed handoffs. Ambient recordings are fetched
on demand, in mono at 64 kbps. Effects are individual 96 kbps files. The browser drops
a late cue after 750 ms. A muted first visit requests zero Life recordings.

- [Sound prompts, original recording hashes and delivered sizes](life-sound/catalog.json).
- [Browser fixture](../tools/life/capture-sound.mjs) exercises the Life route with scripted
  data and local audio at 1366 × 768 and 390 × 844. After `bun run build`, run
  `node tools/life/capture.mjs /tmp/life-sound-review --life-sound`.
- [Continuity and receipt checks](../src/features/life/__tests__/lifeSound.test.ts) cover
  calls, room changes, travel, repairs, payments, repeated saves and cue precedence.

The final listening check is a full read on headphones and a phone with Radio Free Night
City, then with just the room. Check for any intrusive foreground activity, repeated
beats, or loop clicks in each room. The controls deliberately start quiet.
