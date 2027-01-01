# Soundtrack

The music for Night City Tales, and how to make more of it in the same voice.
Generated with Suno (v6). Reference points the owner loves: Scandroid, Nine Inch
Nails, Gunship, The Midnight. Suno will not take artist names, so every prompt
describes the sound instead.

## How to enter a track in Suno

- **Lyrics box**: the Structure block below. `[Instrumental]` at the top is what
  keeps it instrumental; there is no switch.
- **Styles box**: the Styles line, which starts with `instrumental`.
- **More Options → Exclude styles**: the Exclude line.
- **Vocal Gender**: leave both unselected.
- **Duration**: Custom, the length given.
- **Max Mode**: On if credits allow.
- **Weirdness**: as given. **Style Influence**: 75% (85% if a take drifts).
- **Variety**: Normal. **Personalize**: Off.

Generate two to four takes and keep the best. Upload the chosen take through
Lovable under the exact file name, or commit the file itself into
`src/assets/creator/` (an `.m4a` or `.mp3`, not a `.wav`).

## One player in the creator and the game

The creator does not give each step its own music. It used to, and it did not
survive play: a player spends thirty seconds on one step and ten minutes on the
next, so a cue either cut off before it went anywhere or looped until it wore
thin. Now every track plays one after another in a shuffled order, each fading
into the next over five seconds, and the order reshuffles when every track has
played (never opening on the one that just ended). Choosing "Enter Night City"
carries the track that is playing straight into the game, which takes the same
playlist up without a break: the player sits under the campaign header on a
desktop and in the status bar on a phone, and a player who pressed Stop stays
silent. The cold open ducks it for the descent and swells it back at the cut.

**Playlists are grouped by file name.** NCAmp's playlist window has a
switch at the top. **NIGHT SHIFT** is the original score — every file named
`music-…`, all instrumental — and it is the one the player opens on, for
everybody, until they choose otherwise (the choice is remembered in their
browser). **RADIO FREE NIGHT CITY** is the songs with vocals — every file named
`radio-…`. **NO QUIET HOURS** (`quiet-…`), **HAZARD PAY** (`hazard-…`) and
**THE LONG WAY HOME** (`longway-…`) each have a running order. Turn shuffle
off to hear that sequence. Only lists with audio appear. Switching crossfades into the new
list, or clears a paused player so Play opens it. Which names belong to which
list is `PLAYLISTS` in `src/features/music/soundtrack.ts`.

**Any track with a playlist prefix is in a rotation.** Adding a song is an
upload, never a code change; `soundtrack.ts` finds them by name. A test checks
that every track has its prompt here, so write the prompt down when you add one.
A finished song with vocals that did not come from a Suno prompt we kept
(Radio Free's first nine) gets a short entry saying so rather than an invented
one.

**Give it a title.** NCAmp, the player in the creator's top bar, lists each
song by the title it has here. Add the new song's title to `SONG_TITLES` in
`src/features/music/trackTitles.ts` (a test fails until you do); a
track without one still plays, named after its file.

**A second take is `-v2` on the end** (`music-badlands-highway-v2.m4a`, then
`-v3`, and so on). Every take plays, never straight after another take of the
same song, and they all share the song's one prompt below.

What that asks of a track, now that any of them can play under any step:

- **Stay under the reading.** It plays at a third of full volume behind text
  the player is reading. A steady groove beats a big drop.
- **Three to four minutes.** Long enough to settle in, short enough that the
  mix keeps moving.
- **Start and end gently.** The crossfade covers the joins, but a track that
  opens on a hit or ends mid-phrase still lurches. `[Outro: …, gentle fade]` is
  fine now; nothing loops any more.

The first five were written as scene cues, and their names still say so. They
all play everywhere now.

### `music-meet.mp3` — "Rain on Glass"

Written for the meet. Duration 2:30. Weirdness 55%.

Structure:

```text
[Instrumental]
[Intro: rain and low drone]
[Sparse felt piano motif]
[Drone swells, distant sirens]
[Piano motif returns, quieter]
[Outro: rain and drone sustain, no fade]
```

Styles:

```text
instrumental, dark ambient industrial, heavy rain on glass, distant city hum and far-off sirens, detuned felt piano, deep sub-bass drone, granular textures, tape hiss, sparse and brooding, cinematic noir, 60 bpm, no drums
```

Exclude: `vocals, drums, upbeat, EDM, acoustic guitar, medieval, strings`

### `music-interview.mp3` — "The Back Booth"

Written for the interview. Duration 3:30. Weirdness 35%.

Structure:

```text
[Instrumental]
[Intro: warm pads and synth bass]
[Groove A: gated snare, steady]
[Saxophone phrase, sparse]
[Groove B]
[Groove A]
[Saxophone phrase]
[Outro: groove continues steady, no fade]
```

Styles:

```text
instrumental, nostalgic noir synthwave, slow late-night groove, warm analog pads, gated reverb snare, round fretless synth bass, lonely smoky saxophone used sparingly, rain-soaked city at 3am, melancholic but cool, steady and unobtrusive, 86 bpm
```

Exclude: `vocals, big drop, aggressive, trap hi-hats, dubstep, acoustic guitar`

### `music-people.mp3` — "Names You Know"

Written for the Lifepath's "who is still out there" chapter. Duration 3:00.
Weirdness 40%.

Structure:

```text
[Instrumental]
[Intro: pulsing bass]
[Build: cold arpeggios enter]
[Tension plateau: choir pads, industrial hits]
[Build]
[Tension plateau]
[Outro: pulse continues, no fade]
```

Styles:

```text
instrumental, darksynth, minor key, pulsing sequenced bassline, cold glassy arpeggios, industrial percussion hits, ominous choir pads, slow tension build that never fully releases, cinematic cyberpunk noir, 100 bpm
```

Exclude: `vocals, happy, major key, EDM festival, acoustic guitar`

### `music-build.mp3` — "Chrome and Muscle"

Written for the build. Duration 3:30. Weirdness 35%.

Structure:

```text
[Instrumental]
[Intro: bright arpeggio]
[Verse groove: punchy drums, octave bass]
[Lead synth hook]
[Verse groove]
[Lead synth hook]
[Bridge]
[Lead synth hook]
[Outro: groove continues, no fade]
```

Styles:

```text
instrumental, driving retro synthwave, bright analog arpeggios, punchy LinnDrum-style drums, rolling octave bassline, heroic lead synth hooks, confident forward motion, neon cityscape at night, 112 bpm
```

Exclude: `vocals, lo-fi, trap, dubstep, acoustic guitar, slow`

### `music-reveal.mp3` — "Night City Wants You"

Written for the reveal. Duration 2:30. Weirdness 40%. The loudest track in
the rotation; if it jumps out of the mix, it is the one to remake gentler.

Structure:

```text
[Instrumental]
[Short Intro: 4 bar riser]
[Drop: huge synth lead, gated drums]
[Anthem lead]
[Breakdown]
[Build]
[Drop]
[Outro]
```

Styles:

```text
instrumental, epic cyberpunk anthem, short riser into a huge cinematic synth drop, gated reverb drums, distorted industrial bass, soaring lead synth, triumphant and dangerous, neon night city skyline, 118 bpm
```

Exclude: `vocals, slow intro, lo-fi, acoustic, soft`

Optional vocal take: pick a Vocal Gender, drop `vocals` from Exclude and
`instrumental` from Styles, and use this Structure:

```text
[Short Intro: 4 bar riser]
[Drop]
(vocoder) Night City... wants you...
[Anthem lead]
[Breakdown]
(vocoder) Night City... wants you...
[Drop]
[Outro]
```

### Five more for the rotation

Written for the playlist rather than for a step, so each one is steady, sits
under text, and eases in and out. They spread the mix in different directions
so a long session does not blur into one track: a night drive, a market, the
desert edge, something colder and harder, and a slow after-hours one.

### `music-neon-arteries.mp3` — "Neon Arteries"

A night drive through the city. Duration 3:45. Weirdness 35%.

Structure:

```text
[Instrumental]
[Intro: filtered bass pulse fades in]
[Groove A: driving bassline, tight drums]
[Lead synth melody, restrained]
[Groove B: arpeggios join]
[Breakdown: pads and bass only]
[Groove A]
[Lead synth melody]
[Outro: drums drop away, pulse fades out gently]
```

Styles:

```text
instrumental, darkwave synthwave night drive, pulsing sixteenth-note analog bassline, tight gated drums, cool restrained lead synth melody, shimmering arpeggios, wet streets and passing headlights, hypnotic and steady, melancholic forward motion, 104 bpm
```

Exclude: `vocals, big drop, dubstep, trap, acoustic guitar, happy, festival EDM`

### `music-kabuki-market.mp3` — "Kabuki Market"

A crowded night market, noodles and stolen chrome. Duration 3:30. Weirdness 50%.

Structure:

```text
[Instrumental]
[Intro: plucked koto-like synth motif, rain]
[Beat enters: dusty trip-hop drums, deep bass]
[Motif and warm pads]
[Variation: glitchy vocal-less chops, distant crowd murmur]
[Motif returns]
[Outro: beat drops out, plucks and rain fade gently]
```

Styles:

```text
instrumental, cyberpunk trip-hop, Japanese-inflected plucked synth like a koto, dusty swung downtempo drums, deep warm sub bass, glitchy textures, humid neon night market ambience, distant crowd murmur, mysterious and laid-back, 88 bpm
```

Exclude: `vocals, anime pop, happy, EDM drop, acoustic guitar, orchestral`

### `music-badlands-highway.mp3` — "Badlands Highway"

The desert edge of the city, a nomad convoy at dusk. Duration 3:45. Weirdness 40%.

Structure:

```text
[Instrumental]
[Intro: wind and a long reverb-drenched guitar note]
[Groove: slow driving drums, warm synth bass]
[Baritone guitar melody over analog pads]
[Build: arpeggios and a second guitar line]
[Groove, wider]
[Baritone guitar melody]
[Outro: drums fall away, guitar and wind fade gently]
```

Styles:

```text
instrumental, outrun desert synthwave, clean twangy reverb-drenched electric baritone guitar, warm analog synth bass, wide dusky pads, slow driving drums, heat haze and long empty highway at sunset, lonely and cinematic, 96 bpm
```

Exclude: `vocals, country vocals, acoustic guitar, banjo, happy, EDM drop, metal`

### `music-chrome-heart.mp3` — "Chrome Heart"

Colder and harder: industrial, machines and ripperdoc steel. Duration 3:15.
Weirdness 45%.

Structure:

```text
[Instrumental]
[Intro: mechanical clanks and a low distorted drone]
[Beat: heavy mechanical kick, sequenced EBM bass]
[Metallic percussion and dark synth stabs]
[Breakdown: drone and machinery only]
[Beat returns, tighter]
[Outro: sequence stutters and powers down gently]
```

Styles:

```text
instrumental, industrial EBM, dark electronic body music, heavy mechanical kick, sequenced distorted bassline, metallic percussion and machine clanks, cold detuned synth stabs, restrained and menacing rather than loud, cyberware surgery and steel, 118 bpm
```

Exclude: `vocals, screaming, metal guitar, happy, EDM festival drop, acoustic guitar`

### `music-after-hours.mp3` — "After Hours"

Slow and late: an empty bar at 4am, the job done or not yet started. Duration
4:00. Weirdness 30%.

Structure:

```text
[Instrumental]
[Intro: electric piano chords, soft rain]
[Slow beat: brushed electronic drums, round bass]
[Muted trumpet-like synth lead, sparse]
[Electric piano solo, gentle]
[Slow beat]
[Lead returns]
[Outro: piano alone, rain, gentle fade]
```

Styles:

```text
instrumental, slow noir synth jazz, warm Rhodes electric piano, brushed electronic drums, round soft synth bass, sparse muted-trumpet-like synth lead, rain on a window, empty bar at 4am, intimate and weary, 72 bpm
```

Exclude: `vocals, upbeat, big drop, trap, acoustic guitar, swing big band`

### Five more, second round

Another spread. "Coyote Run" is the one that stays closest to "Badlands
Highway" — the same guitar, later at night and in more trouble. The others
go elsewhere: a corporate tower, a drowned resort, the Net, and the one
dawn in a playlist that is otherwise all night.

### `music-coyote-run.mp3` — "Coyote Run"

A nomad smuggling run across the border after dark, headlights off. The
darker sibling of "Badlands Highway". Duration 3:45. Weirdness 45%.

Structure:

```text
[Instrumental]
[Intro: desert wind, a low tremolo guitar swell]
[Groove: rolling toms, pulsing analog bass]
[Tremolo baritone guitar melody, spaghetti western]
[Build: dark arpeggios and a distant whistle-like synth]
[Groove, heavier]
[Guitar melody, doubled an octave up]
[Outro: drums drop away, tremolo guitar and wind fade gently]
```

Styles:

```text
instrumental, dark desert noir synthwave, spaghetti western tremolo baritone guitar drenched in spring reverb, rolling tom drums, pulsing analog synth bass, dark minor arpeggios, whistle-like synth lead used sparingly, moonlit border crossing with the headlights off, tense and cinematic, 92 bpm
```

Exclude: `vocals, country vocals, acoustic guitar, banjo, harmonica, happy, EDM drop, metal`

### `music-ninety-floors-up.mp3` — "Ninety Floors Up"

A corporate tower at night: glass, money and somebody watching. Sleek rather
than loud. Duration 3:30. Weirdness 35%.

Structure:

```text
[Instrumental]
[Intro: glassy bell motif, soft sub pulse]
[Groove: crisp minimal drums, sequenced bass]
[Bell motif and cold string-like pads]
[Variation: FM plucks answer the motif]
[Breakdown: bells and sub only]
[Groove]
[Outro: drums fall away, bell motif fades gently]
```

Styles:

```text
instrumental, sleek corporate cyberpunk, minimalist electronic, glassy FM bell motif, crisp minimal drums, tight sequenced synth bass, cold string-like synth pads, polished and expensive, quietly sinister, penthouse office above a neon skyline, 108 bpm
```

Exclude: `vocals, big drop, dubstep, trap, acoustic guitar, happy, orchestral`

### `music-drowned-arcade.mp3` — "Drowned Arcade"

Pacifica: a resort that was never finished, half flooded, the arcade signs
still flickering. The slowest and dreamiest in the rotation. Duration 4:00.
Weirdness 55%.

Structure:

```text
[Instrumental]
[Intro: waves, a detuned chord through tape echo]
[Dub pulse: soft kick, deep round bass]
[Echoing chord stabs and warbling pads]
[Variation: a faded arcade melody, chorus and delay]
[Dub pulse]
[Outro: beat drops out, echoes and waves fade gently]
```

Styles:

```text
instrumental, dub techno vaporwave, deep round sub bass, soft muffled kick, echoing chord stabs through tape delay, warbling detuned pads, faded arcade melody drowned in chorus, ocean waves, abandoned beach resort at night, flickering neon, hazy and melancholic, 80 bpm
```

Exclude: `vocals, upbeat, big drop, trap, acoustic guitar, happy, hard techno`

### `music-black-ice.mp3` — "Black ICE"

A netrunner jacked in: data, speed and something waiting in the dark. The
most propulsive in the rotation, still steady enough to read over. Duration
3:30. Weirdness 45%.

Structure:

```text
[Instrumental]
[Intro: data chatter, a filtered arpeggio fades in]
[Groove A: breakbeat drums, driving sequenced bass]
[Cold lead synth hook]
[Groove B: second arpeggio, glitch fills]
[Breakdown: arpeggio and pads only]
[Groove A]
[Cold lead synth hook]
[Outro: drums fall away, arpeggio filters down gently]
```

Styles:

```text
instrumental, darksynth breakbeat, fast sequenced analog arpeggios, chopped breakbeat drums, driving distorted synth bass, cold digital lead synth hook, glitch fills and data chatter, netrunner diving through black ICE, focused and relentless but not loud, 124 bpm
```

Exclude: `vocals, dubstep wobble, EDM festival drop, trap, acoustic guitar, happy, metal`

### `music-first-light.mp3` — "First Light"

Dawn over the city after a long night. The one warm, hopeful track in the
rotation, bittersweet rather than bright. Duration 3:45. Weirdness 30%.

Structure:

```text
[Instrumental]
[Intro: soft synth pads swell, distant traffic]
[Groove: warm gated drums, round synth bass]
[Chorused clean guitar melody]
[Lead synth answers the guitar]
[Groove, fuller]
[Guitar and lead together]
[Outro: drums drop away, pads and guitar fade gently]
```

Styles:

```text
instrumental, nostalgic dreamy synthwave, warm lush analog pads, chorused clean electric guitar melody, gated reverb drums, round warm synth bass, soaring gentle lead synth, sunrise over a tired city after a long night, bittersweet and hopeful, 100 bpm
```

Exclude: `vocals, big drop, aggressive, trap, dubstep, acoustic guitar, metal`

## Radio Free Night City

The songs with vocals, in a playlist of their own so the score can stay what it
is: something that sits under the reading. These are the opposite — songs to be
listened to — which is why they are not mixed into the rotation above. They
were added as finished `.m4a` files; the Suno prompts and lyrics were not kept
here, so each entry below records the title only. Add the prompt when one turns
up. Files are `radio-<title-in-kebab-case>.m4a`; the player's titles are in
`SONG_TITLES` (`trackTitles.ts`).

### `radio-bad-for-business.m4a` — "Bad for Business"

### `radio-dead-man-dancing.m4a` — "Dead Man Dancing"

### `radio-heavens-got-a-back-door.m4a` — "Heaven's Got a Back Door"

### `radio-hotwire-me.m4a` — "Hotwire Me"

### `radio-like-you-stole-me.m4a` — "Like You Stole Me"

### `radio-nice-try.m4a` — "Nice Try"

### `radio-one-more-first-time.m4a` — "One More First Time"

### `radio-take-me-nowhere.m4a` — "Take Me Nowhere"

### `radio-tell-me-im-good.m4a` — "Tell Me I'm Good"

## No Quiet Hours

Ten songs with vocals, in a playlist of their own. NCAmp lists the album
in its running order and plays it front to back
whenever shuffle is off; with shuffle on it shuffles like the others. The order
is `order` on the playlist in `soundtrack.ts`, by file name. Files are
`quiet-<title-in-kebab-case>.mp3`; the titles are in `SONG_TITLES`
(`trackTitles.ts`). They were added as finished files, so each entry records the
title only.

1. `quiet-the-night-wants-us.mp3` — "The Night Wants Us"
2. `quiet-looks-like-trouble.mp3` — "Looks Like Trouble"
3. `quiet-touch-without-a-trace.mp3` — "Touch Without a Trace"
4. `quiet-a-little-more.mp3` — "A Little More"
5. `quiet-make-it-feel-real.mp3` — "Make It Feel Real"
6. `quiet-in-the-blackout.mp3` — "In the Blackout"
7. `quiet-not-yours-to-keep.mp3` — "Not Yours to Keep"
8. `quiet-call-me-back.mp3` — "Call Me Back"
9. `quiet-ours-until-morning.mp3` — "Ours Until Morning"
10. `quiet-the-city-can-wait.mp3` — "The City Can Wait"

## Cyberpunk Red New Loves

The owner's 33 Suno v6.1 MP3s play in two sets. Switch Shuffle off in NCAmp
for the order below. Hazard Pay runs about 60 minutes and The Long Way Home
about 62 minutes before crossfades. The entries include the original style
prompts, exclusions and settings from Suno.

## Hazard Pay

A fixer knows a guy. One drink becomes a night on the company dime. The bass gets heavier from industrial funk through French house, peaks at “Let Me Drive” and eases back into “Everywhere But Here.”

### `hazard-i-know-a-guy.mp3` — 1. I Know a Guy

Industrial funk and dark disco, rich swaggering male baritone with tuned, melodic short phrases, female lead responses, stacked hook harmonies and layered octave doubles; opens with voice alone on the pickup, jumps to falsetto on the last reply. 108 BPM four-on-the-floor with syncopated dry claps, popping low synth bass, muted chicken-scratch guitar, growling clavinet lead and little metal ticks; greasy bass break, bass riff into a clean stop. Thick, dry production, punchy modern master, tight sub and contrasting bright airy top.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 27%, Style Influence 85%, Variety 1.

### `hazard-the-good-glass.mp3` — 2. The Good Glass

Dark disco with electro-boogie and gritty funk-pop; cool female contralto, dry-smile rhythmic phrasing, stretched line endings, light falsetto, stacked hook harmonies and gang-vocal shouts; punchy close grit in a polished late-night club mix; envelope-filtered electric bass with quick grace notes and clean synth sub, muted funk guitar, three-note clavinet, thin sweeping high strings, handclaps, low talkbox echo; swung sixteenths over a steady four-beat kick, midtempo at 110 BPM.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 26%, Style Influence 86%, Variety 1.

### `hazard-on-the-payroll.mp3` — 3. On the Payroll

Electro-rock with industrial funk and distorted dance-pop; detailed punchy studio mix, 116 BPM stomping nightclub pulse, raspy male tenor with clipped rhythmic staccato phrasing, a high open PAY dropping a fourth on ROLL, tight three-note gang answers and soft chorus harmony pads; hummable fuzz-bass riff with octave slide, stomping kick, live handclaps doubled by gated snare, dirty muted guitar and soaring glossy synth-string chords; loud dry vocal-hook pickup, lean verses, one-beat refrain stop, stadium-sized melodic chorus, intimate bridge and raw high-octave final double.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 27%, Style Influence 87%, Variety 1.

### `hazard-company-time.mp3` — 4. Company Time

Dark French electro-disco, E minor; four clipped glass notes ring like a time clock on beat one, answered by dirty rubber octave bass and dry clap; tight four-on-floor kick and swung sixteenths; smoky female alto, close and sly behind the beat in the verse, with warmth on high leaps and held vowels; breath doubles and stacked harmonies widen the hooks, soft harmony pads support wide disco strings in the chorus, the second chorus adds a higher harmony layer; tiny guitar chanks, icy FM keys, bright keyboard replies, bass-filled gaps, short stop before each hook; bridge pares to voice, glass notes and kick; warm analogue grit above clean mono sub, crisp snare, airy highs, polished club single.

Exclude styles — novelty song, comedy delivery, retro disco pastiche, ambient synthwave, orchestral soundtrack, festival EDM, big-room supersaws, dubstep drops, rap verses, screamed vocals, excessive vocal runs, long intro, extended breakdowns, guitar solos, fade-out

Weirdness 26%, Style Influence 86%, Variety 1.

### `hazard-one-drink.mp3` — 5. One Drink

Nocturnal disco-rock and dark synth-pop, 120 BPM. A two-bar vocal pickup on the very first beat with a dirty syncopated octave bass riff that sings in the gaps. Close smoky male tenor with a little smile and a raspy high edge. Dry, intimate verse against clipped guitar and a glassy descending four-note figure. Rising prechorus, one beat of air, then the voice vaults up on ONE and falls in short counted phrases. A high answering harmony and warm string machine bloom on YOU. Punchy four-on-floor, gated snare and skipping hats stay locked under the whole song. Wide, clear and loud, saturated analog grit above a firm clean sub.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 24%, Style Influence 87%, Variety 1.

### `hazard-make-it-look-good.mp3` — 6. Make It Look Good

Dirty disco-rock synth-pop, stuttering three-note fuzz bass, pumping kick, gated snare, muted electric guitar and flashing analog octave arpeggio; driving 122 BPM in B minor; low male tenor with close dry verses, rough-throated catch, call-and-response backing voices, open desperate high doubled chorus and female harmony trailing the last word; tension-building pre-chorus, one naked beat before the hard hook return, synth vocal responses, touch of slapback echo, wide guitars and clean thumping low end.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 25%, Style Influence 87%, Variety 1.

### `hazard-kiss-it-better.mp3` — 7. Kiss It Better

Dark electro-disco at 122 BPM, immediate hushed close-mic smoky female alto, precise low verses lifting to a bright aching high chorus, tightly doubled with soft harmony pads and breathy pitched hook answers; snapping disco kick and dry clap, swung hi-hats, snarling offbeat octave bass with springy three-note turnaround, bright glass-pluck lead, muted electric guitar, chorus string machine, silky pads over abrasive bass; short vocal-bass trades, punchy hi-fi club mix, clear layers and tight sub.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 24%, Style Influence 86%, Variety 1.

### `hazard-lowlife-in-high-heels.mp3` — 8. Lowlife in High Heels

Dirty electro-funk, strutting dark disco at 125 BPM; hot dancefloor mix, heavy clean bass underneath, quick transitions; sung female pickup straight into a one-bar distorted rubber bass riff, then two claps into silence; heel-click percussion, skipping congas, tight four-four kick, Latin club percussion, wah guitar scratches, disco string jabs, icy brassy synth answers; dry close low female alto with a real smile in the sly phrasing, a descending melody and a bright confident chorus jump to HIGH; short female harmonies stack on hooks, slapback echo trails held notes, clipped replies sharpen the bass-led post-chorus hook, higher harmony replies on the final chorus, clean stop.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 25%, Style Influence 87%, Variety 1.

### `hazard-spend-it-on-me.mp3` — 9. Spend It on Me

Dark French touch, dirty electro-disco; bouncy syncopated one-bar synth bass riff, octave pops and a rest for the voice, filtered funk guitar flicks, glinting disco strings, four rising FM synth notes, fat four-on-floor drums and sharp claps. 126 BPM minor groove; female smoky alto croons legato, singing the hook immediately on the downbeat, then slips whispered ad-libs between lines. Cool close verse rises into an irrepressible high chorus, with two clipped backing voices echoing on the offbeat; bass leads the dance break, final chorus opens wide. Tight clean sub, saturated midrange, crisp bright top, wide chorus, dry vocal.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 25%, Style Influence 87%, Variety 1.

### `hazard-careful-with-my-heart.mp3` — 10. Careful With My Heart

Dark French electro-disco, sensuous club pop; stacked harmonies on the hooks, soft harmony pads under the chorus, clear tight lows, gritty mids, sparkling highs; 126 BPM four-on-the-floor pulse; smoky female alto, close-mic, intimate glossy tone, clipped playful syncopation, hook on the pickup; elastic synth-bass riff pops up an octave, then drops out beneath the voice; swinging hats, weighty claps, choked funk guitar, glassy FM plucks, string stabs; cool low verses, climbing pre-choruses, a beautifully simple descending refrain with an answering high harmony stretching out MINE, post-chorus answers, sparse clapped bridge, tight stop.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 25%, Style Influence 87%, Variety 1.

### `hazard-good-with-your-hands.mp3` — 11. Good With Your Hands

Nu-disco, chunky French electro-house with Latin percussion; two-note sliding bass riff with a bent tail, four-on-floor stomp, bright shaker, tight conga slaps, handclaps, clipped funk guitar, filtered piano lifts; 127 BPM in F minor, churning club pulse; lush, gritty, immaculately clear production with close, dry lead; smoky female contralto, clipped rhythmic staccato phrasing, layered octave doubles opening into bright top-line harmonies, two short pickup notes into a long held vowel on “HANDS,” no beat drop.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 27%, Style Influence 87%, Variety 1.

### `hazard-im-with-her.mp3` — 12. I'm With Her

French-touch electro-funk, swinging Latin tech house and dark disco; a two-note rubber bass lick dives an octave into a heavy kick, with dry cowbell, brushed congas, biting claps, clipped filter guitar, piano stabs and a bright wah synth answering the voices. A low, sly female lead delivers hushed, close-mic short rhythmic phrases; a brighter female double crosses stereo, with soft harmony pads under the choruses. The unison downbeat hook gives way to a higher offbeat retort and alternating-voice bridge. Cocky, dirty, playful, sleek big clean club mix; 127 BPM in A minor, heavy rolling dance groove.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 28%, Style Influence 85%, Variety 1.

### `hazard-keep-up.mp3` — 13. Keep Up

Dark disco, elastic French electro-funk and Latin tech-house swing at 127 BPM, strutting solid four-on-floor with racing drums beneath a stretched melodic pause; punchy radio mix, muscular lows, lean verse opening into a wide soaring chorus; two punched female notes with the kick, syncopated one-bar rubber bass riff jumping a tenth into a two-handclap hole, flying shakers, dry conga fills, guitar scratches, sharp little brass-synth answers, glossy strings and soft harmony pads under the chorus; smoky female alto, close cheeky syllables in a competitive and flirtatious call-and-response, bright high answers, powerful full-voice belt, chopped post-chorus hook, stripped-back bridge and tight stop.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 26%, Style Influence 87%, Variety 1.

### `hazard-take-it-outside.mp3` — 14. Take It Outside

French electro-disco, low rubbery syncopated bass riff and high bent three-note synth call, four-on-the-floor kick, handclaps, quick hats and dry offbeat guitar; close breathy teasing female alto with crisp timing opening into a clear melody, call-and-response backing voices and light vocal slapback; dense analog grit around a clean low end, glossy vocals and spacious mix; bouncy, driving 126 BPM in F minor.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 25%, Style Influence 87%, Variety 1.

### `hazard-let-me-drive.mp3` — 15. Let Me Drive

French bass house electro-disco in F minor: snarling syncopated synth bass, glassy two-note siren lead, four-on-the-floor kick, snappy clap, fluttering hats, sharp offbeat piano and filtered funk guitar; cool female alto with low percussive verses, crooning legato phrasing and gang-vocal shouts on the hook; fast 128 BPM with a little UK garage swing; loud, warm, open studio master.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 26%, Style Influence 87%, Variety 1.

### `hazard-cant-switch-you-off.mp3` — 16. Can't Switch You Off

Dark electro-disco, melodic synthwave with a little EBM bite; a huge syncopated buzzing mono bass figure fires in short uneven bursts, answered by a low whistle. Switch clicks tick into bright sixteenths and a cracking dry snare. At 124 BPM in A minor, the relentless four-on-floor kick gives it pure physical drive. Grimy verses open into a stunning wide melodic refrain with big clean sub, clear vocal and rounded highs. Female mezzo stays very close and clipped and controlled in a very close low register, then breaks into a sudden aching high belt; doubled hooks spread into stacked thirds and answering harmonies, with stretched vowels, tight cutoffs and a cascade of glass synth notes.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 28%, Style Influence 87%, Variety 1.

### `hazard-everywhere-but-here.mp3` — 17. Everywhere But Here

Electronic disco, French house: slinking analog bass, filtered piano, sharp hats, dry clap, solid disco kick, descending bent three-note synth lead, warm string stabs and bright synth replies; 123 BPM, unhurried club pulse; wide immaculate mix, real breath against machine rhythm; breathy close female alto in roomy, unprocessed crooning legato, with harmony singers echoing the hook and a long aching final “here”.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 24%, Style Influence 86%, Variety 1.

## The Long Way Home

“Getaway Car” picks up outside the club. Guitars and synths carry the drive through Pacifica. The last three tracks take the walk upstairs, leave a message and say goodnight.

### `longway-getaway-car.mp3` — 1. Getaway Car

Nocturnal synth-pop, muscular electro-rock with new wave touches; 114 BPM, A minor, exhilarating driving motorik beat; punchy studio mix, clear close lead above distortion, clean weighty sub, bright analogue highs, dry vocal slapback; slightly frayed male low tenor in half-spoken talk-sing, clipped close-mic verses and short intimate breaths, with a long high chorus note as the harmony shifts to the relative major; falsetto echo fills the gaps; high synth arpeggio stutters twice and bends down a fifth into gated snare, live toms, gritty octave synth bass, palm-muted guitar and wide chorus guitar.

Exclude styles — ambient soundtrack, instrumental-only, novelty song, comedy delivery, festival EDM, tropical house, dubstep drops, trap, rap verses, constant screaming, excessive vocal runs, long intro, extended breakdowns, guitar solos, fade-out

Weirdness 24%, Style Influence 88%, Variety 1.

### `longway-every-red-light.mp3` — 2. Every Red Light

Dark synth-pop synthwave, 113 BPM, urgent straight kick and gated snare with rushing sixteenths. Close, full vocal and punchy low end, rich harmonies; chiming five-note arpeggio, dirty analog octave bass, pulsing muted guitar, warm major chorus chords, tom-fill lifts, wide bright lead synth echoes. Worn-in soulful male low tenor rises to a sustained hook, answered softly underneath; stacked, roomy, unprocessed hook harmonies.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 23%, Style Influence 88%, Variety 1.

### `longway-pacifica.mp3` — 3. Pacifica

Dark synth-pop with new wave disco, driving 118 BPM in D minor; smoky intimate male low tenor croons in legato, his warm fraying upper range doubled on hooks; bright high female harmony answers the title, both intertwining at the end; four-note glass synth tune tracing Pacifica’s syllables holds CIF, then tumbles softly; pulsing octave bass, warm piano, dry claps, tight disco kick, chiming electric guitar and a big rush of strings beneath the simple melody; wide warm night drive mix, breaths between lines, cathartic final refrain.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 25%, Style Influence 87%, Variety 1.

### `longway-nobody-knows-me.mp3` — 4. Nobody Knows Me

Synth-pop dance-rock, gritty guitar chords against luminous high arpeggios, urgent dirty octave bass and heavy kick, with a four-note synth refrain rising twice and dropping a sixth in every break; driving 118 BPM in B minor; hushed, close-mic male tenor with audible room, intimate grainy, almost cracking delivery, rising on the first hook word, lingering high before a slow three-note descent, short rhythmic lower verses; crisp, warm studio production with weight and the lead clear, rising pre-chorus, explosive stacked real vocal harmonies, post-chorus falsetto echoes, a rough bridge, final counter-melody above the chorus, close-harmony outro and hard stop.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 23%, Style Influence 88%, Variety 1.

### `longway-five-in-five-out.mp3` — 5. Five In, Five Out

Driving dark disco-rock, gritty synthwave and new wave dance-pop, 121 BPM in E minor. A galloping picked bass line mirrors the title rhythm, analog synth stabs answer it, propulsive four-on-the-floor and a huge tight snare. Four bars of unmistakable riff. Smoky low male tenor with a raw edge, restrained melodic verses, then a full throated high chorus with a higher female harmony. Two long rising notes on FIVE IN, a high falling answer on FIVE OUT, quick line tumbling down after it. Bright octave guitars and a singing arpeggio ride over the bass. Cinema-sized final chorus, drums never let up, clean, warm, physical sound.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 24%, Style Influence 89%, Variety 1.

### `longway-put-it-back-on.mp3` — 6. Put It Back On

Dark synth-pop and industrial dance-rock; dirty four-note octave synth-bass gaps after note three, bright high synth replies; heavy straight kick, swinging hats, gated snare, choked fuzz guitar accents; 120 BPM, minor key, sung hook from beat one over moving bass and drums; smoky male tenor, hushed close-mic verses with a throat catch and slapback echo, climbing prechorus, one-beat stops, yearning chorus leaping high then tumbling down, octave doubles, high answers; instrumental hooks, bass and synth trading the riff, continuous bridge, big final lift, hard stop; crisp transients, clear sub, wide bright chords, grit and polish.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 25%, Style Influence 87%, Variety 1.

### `longway-never-again.mp3` — 7. Never Again

Synth-pop disco-rock; smoky low male tenor, hushed close-mic clipped verses with whispered ad-libs between lines, raw doubled sustained chorus and a two-word female harmony answer; 121 BPM, solid disco pulse; gritty textures over firm sub, clean open highs and polished wide chorus; three sharp analog bass notes into a longer slide, solid kick, gated snare, swishing sixteenth hats, flickering high arpeggio, muted electric guitar and a synth hook that answers the vocal.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 24%, Style Influence 87%, Variety 1.

### `longway-eight-hours-apart.mp3` — 8. Eight Hours Apart

Bittersweet French piano house, nocturnal disco-pop, 124 BPM, Ab minor. A circular four-note electric piano figure against a restless syncopated analog bass, crisp shuffled hats, handclap and a deep steady dance kick. Close, air-soft female alto with a little gravel underneath, short conversational melodic verse. Chords climb under the pre, then she opens into a clear aching high note on APART. A glassy pluck answers the falling vocal melody. Silvery strings swell and contract, faint high harmonies tucked behind the lead. Make the rhythm feel physical even in the tender passages. Spacious, sensual, beautifully clear.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 24%, Style Influence 88%, Variety 1.

### `longway-i-miss-missing-you.mp3` — 9. I Miss Missing You

Industrial dance-rock ballad, low male tenor with clipped rhythmic staccato phrasing, dry and upfront; restrained rasp opening into a high raw double and strained harmony, broken-voiced close bridge; grinding two-note mono bass, pounding machine kick, metallic offbeat rim, reverse brittle piano, muted baritone guitar, broad distorted chords, synth figure and tom fills; relentless 118 BPM drive; precise transients, tightly isolated lows, slight tape grain on the highs.

Exclude styles — retro synthwave, festival EDM, dubstep drops, pop-punk, orchestral horror, novelty song, robotic lead vocals, glossy cheerful vocals, constant screaming, guitar solos, muddy distortion, long ambient intro, extended breakdowns, fade-out

Weirdness 29%, Style Influence 87%, Variety 1.

### `longway-keep-talking.mp3` — 10. Keep Talking

Disco-pop, dark analog synth funk and new wave; four bars of syncopated plucked electric bass open the song, then its riff doubles in a warm snarling mono synth. Four-on-floor at 117 BPM in E minor, swung ghost notes, dry rimshots, muted rhythm guitar and a sweet descending bell figure in the gaps. Lean, tactile production with warm bottom and wide glossy highs keeps the lead vocal hushed, close-mic, dry and up-front; smoky male tenor softly sings behind the beat, almost laughing into the mic, then rises into a pleading high falsetto. Short female backing harmonies answer; the two-bar chorus repeats with more urgency.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 26%, Style Influence 86%, Variety 1.

### `longway-still-you.mp3` — 11. Still You

Synth-pop with new wave disco-rock: exposed immediate pickup, bass-forward mix and glittering high end; driving 118 BPM four-on-the-floor in B minor. Side-stepping octave analog bass, gated snare, rushing arpeggios, guitar harmonics, warm wide synth chords, glassy four-note motif ringing twice in each gap. Low male tenor, rough around the vowels; taut matter-of-fact verses, rising higher on “STILL” and holding “YOU,” stacked hook harmonies, whispered between-line ad-libs, final chorus counter-melody; kick and drums stay under the bridge.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 23%, Style Influence 88%, Variety 1.

### `longway-everybody-comes-back.mp3` — 12. Everybody Comes Back

Synth-pop with grand disco-rock and driving new wave; clear, warm master with enormous stereo width, 119 BPM minor-key four-on-the-floor drive. Low smoky female lead shifts from intimate phrasing to powerful full-voice belts, with whispered ad-libs between lines, a sustained high note on “BACK,” and layered final-chorus harmonies. Open immediately on the title over a heart-like octave bass riff; crisp kick, gated snare, flying arpeggios, a repeated four-note distant-train synth call, choked guitar stabs, climbing chords and tom fill. Final chorus blooms with ringing guitar, rich low harmony and a high counter-melody; dance pulse carries through the outro.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 23%, Style Influence 88%, Variety 1.

### `longway-where-we-gonna-dance.mp3` — 13. Where We Gonna Dance?

Dark synth-pop with new wave edges; full, warm studio sound; husky female lead in a warm mid-range, intimate verses lifting into a rasp-edged open chorus, answered by harmonious backing voices; four-note high analog synth, charging octave bass, tight gated snare, piano, muted and ringing guitars, wide string synth and handclaps; unstoppable 120 BPM four-on-the-floor disco-rock pulse in G minor.

Exclude styles — spoken intro, rap verses, comedy, novelty delivery, monotone chanting, trap, arena metal, harsh screaming, aggressive dubstep, big room EDM drops, ambient soundtrack, robotic lead, excessive melisma, guitar solos, long breakdowns, muddy low mids, piercing treble, abrupt cutoff

Weirdness 24%, Style Influence 88%, Variety 1.

### `longway-walk-me-home.mp3` — 14. Walk Me Home

Bittersweet dark synthwave, new wave disco-pop; crisp lead, clear powerful low end, bright harmonies in the final third; bright wistful arpeggio loops in a figure of eight over dirty syncopated octave bass, muted guitar, rolling toms, tight snare with short gated tail; C minor, 114 BPM, steady four-on-floor with a gripping pulse throughout; warm close, breathy, grainy female lead, low confidential verses and whispered ad-libs between lines, call-and-response backing voices around a climbing pre-chorus and belted high open-vowel chorus; opening couplet sets the tune, ringing high synth echoes the hook, four sweet steps descend into the post-chorus; four-bar arpeggio and eight-bar hook synth interlude, close-harmony bridge, double final chorus, resolved chord tag.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 23%, Style Influence 88%, Variety 1.

### `longway-if-youre-still-awake.mp3` — 15. If You're Still Awake

Synth-pop with sweeping new wave and disco-rock, low smoky female croon in legato phrasing, fragile and close in verses with a raspy lift; roomy, unprocessed vocal, high echo and wide final-chorus harmonies; driving 119 BPM dance pulse in G minor; clear high synth signal, restless octave bass, disco kick, sharp snare, picked bass, muted guitar, tumbling toms, ringing guitars and soaring string synth, distant crowd replies, clean ringing final chord.

Exclude styles — long intro, spoken word, comedy delivery, novelty song, rap, trap, punk, metal, harsh shrieking, aggressive dubstep, big room festival EDM, ambient score, robotic lead, excessive vocal runs, guitar solos, extended breakdown, muddy low mids, fade-out

Weirdness 24%, Style Influence 88%, Variety 1.

### `longway-goodnight-night-city.mp3` — 16. Goodnight, Night City

Synth-pop/new wave, big nocturnal dark electro-rock chorus; hushed, close-mic male low smoky tenor opens on the title, intimate melodic verses rising to a spectacular high sustained GOODNIGHT and two short falling words in harmony; gang-vocal shouts punctuate the hook beneath the lead; tight analog bass, gated snare, driving disco kick, bright sixteenths, short muted guitar chops, five-note glass synth melody climbing then falling on its last note, wide warm chorus chords; driving 119 BPM, one-beat stop into the chorus; single dry vocal over bass, punchy clear sub, shimmering highs, raw octave doubles, answering falsetto, bittersweet singalong, lead-and-bass outro, final resolving chord.

Exclude styles — spoken intro, comedy delivery, novelty song, talk singing, rap, timid background vocal, atmospheric intro, long ambient breakdown, festival EDM, dubstep drop, trap, generic cinematic score, robotic lead, excessive vocal runs, guitar solo, muddy distortion, fade-out

Weirdness 24%, Style Influence 88%, Variety 1.

## Elsewhere in the game

- `neon-storm-front.mp3`: the combat track, played under the battlefield by
  `src/features/play/useCombatFeedback.ts`. While it is audible the playlist
  steps aside (`holdMusic`, which fades it out and leaves it where it was) and
  comes back after (`releaseMusic`); the player's marquee says what is holding
  it. A player who asks for music by name during a fight (Play, Next, a track in
  the list) gets it, and the hold ends.
