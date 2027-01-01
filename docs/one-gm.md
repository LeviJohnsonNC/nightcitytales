# One GM in Life

One Game Master interprets what the player types in Life, wherever they are standing.
The engine can settle a clearly named routine shift directly. There is no button, no mode and nothing to confirm. The
owner picked it blind over evenings and the old Life narrator on two nights of three
([results](../evals/oneGm/RESULTS.md)), then played it at three places: "I LOVE it. [...] I'm
ready to commit to this."

## A turn

1. **They type.** `liveTurn` rolls whatever the city rolls first (somebody coming over,
   work on the wire, whether their name means anything) and gathers what is true.
2. **The GM hears all of it at once** (`askFor` in `life/gm/gmTurnOps.ts`, `gmPacket` in
   `answer.server.ts`): the place and its people, what is around, the character, their
   contacts, what is arriving tonight, the last ten exchanges, and everything it made up
   before that still matters (`tonight.ts`). Xanadu, Club Atlantis and Woodland Park
   also have written people, rooms and a menu. Everywhere else has its keepers,
   walk-ons and everyday prices, and 71 of them have a real floor plan (`placeLayout.ts`):
   its rooms, what stands in each and which opens onto which.
3. **It answers with a scene and what that scene needs done.** `asLifeTurn` puts that in
   Life's own terms and `applyResponse` settles it, so a trip, a night's sleep, a shop or
   a call works the way it always has.
4. **A trip is two scenes.** It writes the leaving, the engine moves them, and it is asked
   again on the other side with the rest of what they typed. Both halves stay on screen.
5. **When something is at stake** it stops on the instant before, and names the Skill,
   who resists, what winning gets and what losing costs. The player rolls on Life's own
   card, Luck and odds included.
6. **What was won is settled first,** then a second call writes what came of it from
   what is really in their pocket. If that call fails, the roll and winnings are kept.

Somebody made on the new scenes comes with more to know (`gmTurnOps.ts`, `campaign/you.ts`): who they are, in the words
they were read back in; what they have on, and whether it belongs here; and what they want, how far along they are and
what comes next. It can use all of it and give none of it: the engine counts the rungs (`engine/wants.ts`). Whoever they
are hunting is found by asking and winning, and the roll says where they go.

Three things it is told so that it can't promise what the game won't keep:

- **A quiet wire** (`noWork`). If there is no Job, the GM cannot invent one. A local
  shift or a service pitched to someone here can still pay.
- **Already paid** (`rolled.paid`). A drink bought before the dice isn't bought again after them.
- **Seen to already** (`you.seenTo`). Having wounds cleaned and closed (`patch_up`) gives back a
  day's rest worth of HP, once a day, and twice that from a medic or a Medtech Bag (`patchUp` in
  `recovery.json`, ours).

"I'm in, on my way" is both a yes and a trip: the job starts and they set off.

## Entering the NET

An explicit `jack in` goes through `netIntent` and `netTurn` before the GM.
The same reader supplies the Interface card and the deck. Asking about
access previews the risk. Only the player's own command or tap can spend
the connection. The GM can point to the reader with `does: reader`. That
reply and any attempt to narrate a link or roll for a NET scan are checked
in `answer.server.ts` before ordinary effects are applied. The `network`
field only describes the reader and confirmed effects, including whether
the player crossed the [stadium gate](netrun.md#the-stadium-in-life).

## Earning in Life

A free **Suggest actions** request can reveal a lead even when the narrator has no
ideas. A shift has separate choices to ask about the work or take it. The engine
quotes the walk, work and fee. Choosing either leaves a pending Job for the player
to decide, subject to its usual deadline.

For an original pitch the GM reads the customer's need, the proposed Skill and
what the player would use. `engine/lifeEarnings.ts` checks the venue, hours,
supplies, contacts and budget. The GM has no amount field. A paid check locks in
its terms before the dice. Its receipt includes the time on a miss too. In a
campaign with the income migration, the receipt, roll, Luck, cash and clock are
saved in a single transaction before the next scene is written.

See [Life income rules and playtest](life-earnings.md) for the trial rates, examples,
balance runs and deployment check.

## Rooms it makes up

The owner, 22 December 2026: "For a lot of not-named locations I'm guessing we'll have to
generate the location on the fly, depending on how the GM has created and described it."

The map has 203 places and no flats, cellars or noodle counters between them. The GM may add
an ordinary room right by where the player is, when they ask for one or say yes to it. Streets,
districts and anywhere the city would know by name still come off the map.

- **It names the room and picks what it is like** from closed lists in
  `src/data/rules/life-rooms.json` (`houseRule: true`): sixteen kinds of room, the light, the
  walls and their colour, the state of it, and up to four things that stand in it.
- **It stays the way it was first described.** Lights can go on and things can turn up; walls and
  furniture do not change because the GM forgot. Every narration says which room it ended in
  (`gm_notes.room`), and a room that is new, or has something new in it, also gets a ledger row of
  its own (`room_made_up`): a turn reads only the newest 200 rows, and a friend's flat has to
  outlive those. There is no table and no migration.
- **`roomFrom` checks it** (`answer.server.ts`). The place itself, one of its own rooms and
  anywhere on the map are never replaced by an invention. If the GM leaves the room out while the
  scene is plainly still in it, they are still in it.
- **The GM is told its floor plan** as `inside` while they are there, and the other rooms by this
  place in a line each (`madeUp`, four at most). A room by another place can be gone back to: the
  trip is to that place.
- **It has ordinary prices**, the city's own for a room like that (a bed in a hostel, a bowl in a
  diner), and never a shop counter.
- **A fight there is on its own map**, in its own colours. What was smashed is smashed in that
  room and not in the bar downstairs. [How it is drawn](place-looks.md), "Rooms the GM makes up".

## People who remember

The bartender you helped brings it up. The stranger you liked is in your phone. What you said
you would do is still there on the day. Asked for by the owner on 23 December 2026.

- **The GM says what was said, out of a closed list** in `src/data/rules/people-remember.json`
  (`houseRule: true`): a fact, a promise, a plan, a debt either way, a kindness, a slight.
  `peopleAfter` (`engine/memories.ts`) decides what of it counts. It gives the player's word
  only when the player typed something that turn, two new promises a scene at most, and the
  same promise said twice is one promise.
- **What is still open comes back as `between`**, each with an id and when it is due, for
  whoever is here or in the player's phone. The GM may settle only an id it was shown, once:
  kept, broken or let go. How somebody feels moves with it. There is no trust score beside
  that: the one dial is the one the game already had.
- **The day it is due, they are in touch.** `matterDay` runs with the world tick. One person a
  day, a grudge first. A promise gets a day's grace and is then broken, at the cost of one
  step. When it is their word, a die and how they feel about the player decide whether they
  come through.
- **Money lent is real money.** What the player hands over in the scene is what comes back,
  no more, and only if it does.
- **Strangers can stay.** Swapping numbers, or a second warm day with somebody who has a real
  name, puts them in Contacts with where they met, who they are and the face they had. They
  can be called from anywhere and run into where they were met or near it. They leave the
  player alone unless they feel strongly. The key is the engine's own (`acquaintanceKey`).
- **It lasts.** Every scene that leaves something writes one `people_remember` row, and those
  are read on their own (`MEMORIES_READ`), not out of the newest 200. Nobody has to be in the
  room for it to be remembered. No table and no migration. Small talk goes first when there
  is too much of it.
- **The dead wait for nothing.** What was open with them goes, under both names they had.

The player sees a card when they give their word and when it is settled, the promise in
Commitments, and what is between them on the person in Contacts.

### Somebody who trusts them

[The people plan](people-loop-plan.md), all five parts. The friend, the fixer, the ripperdoc, the landlord and the old flame can
go all the way, and somebody met by chance as far as trust (`furthestWith`, over `people-closer.json`, `houseRule: true`). The
enemy has a road of their own ([below](#somebody-who-wants-them-dead)).

- **Moments.** Six things two people can have been through: their trouble, a kept word, something found out, a good evening,
  a fight, a job. `closerNow` (`features/campaign/closer.ts`) reads them off rows that are there anyway, each time a campaign is
  opened, and writes each down once (`grew_closer`). Two different ones and they trust the player. Four, their own trouble among them (or five without it), and they would bleed for
  the player. The GM gives none of it out.
- **Showing it.** The step counts at once. The next scene the two are in asks the GM to let it show (`trust.showIt`), and the
  card comes under the scene that names them. If it never lands, nothing is lost. "In a scene with them" includes a flat the GM
  made up: the narration keeps who was there in the flesh (`gm_notes.with`), and `besideNow` reads it until the player leaves.
- **Going to see them.** A friend nobody has given an address lives in a made-up room right by the player, so "take it to
  Nnamdi" gets there.
- **Once a week** they do one thing, by what they are good at (`features/life/friendOps.ts`): patch the player up, find a way
  round something on the job, or come when called to a standoff. The other four do it for who they are instead
  (`favours.roles`): the fixer has whichever gang or firm is nearest to coming for the player take two steps back, and the
  ripperdoc puts a lasting injury right for nothing, in their chair, or keeps the chair for the next thing fitted so that it
  costs no days (`chair_waits`, a campaign flag, spent by the install). The landlord says the player is
  out, and whoever was coming for them waits a week, or else a promise or debt with a day on it (`nearestToTheDoor`): once each, never the rent, and never
  something between the player and the landlord. An evening with the old flame gives back some of the Humanity that chrome took, past where home stops. `offerOf` is the one place that says whether they would and why
  not. Gone cold, it is all shut until things are put right.
- **Their trouble** starts by day 2 or 3 for the friend, day 6 for the fixer, 8 for the ripperdoc, 13 for the landlord and 17 for the old flame, and its parts come on
  their days (`dueForSure`, one person a day, whoever was always going to be first). Talking to them about it makes it what
  the scene is about, however loud the week is (`onTheirTrouble`).
- **Beside the player in a fight** they [talk, and once they would bleed for the player there is a move for
  two](skirmish.md#people-beside-you). The one who came along and the one who stepped in are the same here.
- **Down is not dead.** Whoever went down and lived is in a bed for some days (`laidUp`, `campaign/friendState.ts`): always
  findable there, and in no fight, no job and nobody's kitchen until then. The player getting to them in time also leaves them warmer.
  Whoever the count ran out on is dead for good, and nobody takes the friend's place.
- **Turning** (`engine/turning.ts`). It takes all three: they trusted the player, feelings at the bottom, and something the
  player did (a broken word, or harm). Then a warning on the page and on their card, with a day on it, and feelings that come
  back up in time end it for good. Otherwise they turn, and the week has their grudge in it. The GM is told where it stands
  (`now` on the contact) and decides none of it.
- **Their night.** Some days after they would bleed for the player, somebody asks them along on something of their own: the
  friend twice, days apart, the others once each, and never two people's within days of each other
  (`life/theirNight.ts`, `nights` in `people-closer.json`). It comes ahead of any other work,
  from them, and nobody pays. Each is a whole [big job](#the-big-jobs) built from its id like
  [the ones the game puts together](#the-ones-the-game-puts-together), in `engine/theirs/`, written for each of the thirty people
  it could be and whatever they are good at. The ripperdoc's and the landlord's start in the rooms they really work out of (`at` in the id, `placesOf`). The person making the request can join the player
  (`Story.brings`). On a new promise the two meet at the agreed place first. If the player is
  already there, they start together. Existing crews stay together. The GM sees one person.
  After meeting they can fight alongside the player, and the job can still end if they go down or die. It waits for a quarrel, a bed or trouble to be
  over. Turning it down costs a step of how they feel.
- **Family** is having been there for it: an ending marked `there`, read off the job's own receipt (`nightsThere`). Nothing else
  gets there and it is no short cut. What stays is by who they are (`stays`, said on their page): a move the friend showed them, what
  a ripperdoc left in their chest ([in fights](skirmish.md#people-beside-you), `leftBy`), a landlord who comes and gets them when they lose a fight
  (`lifeLoss`, `fetched`: home, with their money, unless it was the police), or an old flame to hold on to, so that what chrome takes is rolled twice and the
  lighter one kept (`steadyHumanityLoss`). From any of them there is something for the home. Those are the player's whatever becomes of whoever it was. A fixer who is family has asked around before every
  job but their own, which starts with one way round found (`asksAround`, `lifeHookOps.ts`), for as long as they are alive and
  things are right between them.
- **They know each other** (`engine/ties.ts` over `people-ties.json`, `houseRule: true`). Two pairs of the five get on and one pair can't stand each
  other, drawn from the campaign's id and never stored. Both their pages say so once one of the two trusts the player, and the GM is told
  (`tiesForGm`, capped by `PACKET_BUDGET.ties`). One piece of news a day goes from one to the other in the world tick (`wordToday`,
  `campaign/ties.ts`): it writes a `word_travelled` row, moves disposition by one at most, once for each thing there was to hear, and takes nobody's
  day. A good evening at home for both on the same day mends a bad one. Whoever takes a dead one's place knew none of them.
- **Keep it a surprise.** What is in those nights is not written down in any doc, commit or pull request.
- **What is next.** `whatIsNext` says the nearest real thing at bedtime and after a job, or nothing.

### Somebody who wants them dead

Whoever the player made an enemy of when they were made does something about it (`engine/feud.ts` over `people-enemy.json`,
`houseRule: true`, not playtested). Nothing about it is stored as a state: `feudOf` (`campaign/feud.ts`) folds it from the rows
each time, so a reload or a second tab gives the same answer. Campaigns from before it have it from their next day on.

- **They come up to three times:** people they sent, then people sent for whoever is closest to the player (not when the grudge is
  small), then themselves. `feudToday` gives the warning two days ahead (`enemy_coming`), and that takes the city's one move for
  the day. A card says who, when, where and what they are bringing. Never while the player is on a job.
- **What they bring** is picked by `habitOf`, off the last five fights' own rows: talking, throwing things, always having company,
  getting in close or standing off. The answer to it comes as well as everybody else, and what beats it is said days before.
- **The day itself.** `comingForGm` puts them on the wire on a typed turn, out where the player is and never in the player's home. The
  GM writes them walking in, and [the usual card before a fight](#before-the-first-blow) takes it from there. Who is there, how
  many and what they fight as are the engine's.
- **When it is the friend they are after,** the friend is where they said they would be, and it is the friend the others go for in the fight
  (`wanted`). Rung and told, but not reached: a few days in a bed. Not told: longer. Nobody named dies of the player not being
  there.
- **In person,** they are much harder to put down, more so for two than for one (`tough` in `skirmish.json`), and make for the way out
  once half of it is gone (`until`). On the floor and still breathing, the game stops and asks the player, once (`fateDue`,
  `enemy_fate`). They keep the mark of whatever was done to them.
- **Then they ask to see the player:** one night of their own (`theirs/foeNight.ts`), built like [everybody else's](#somebody-who-trusts-them).
  It settles things between the two for good, and somebody who comes over to the player's side can be called to a fight. Refused, they
  come once more, and that is the end of it. What is in it is not written down anywhere, as with the others.
- **It is over early** if they are dead, or if the player made it up with them some other way.
- **The GM decides none of it.** It is told where things stand between the two (`feudForGm`) and that it can't say when they come,
  what they bring or how it ends.
- **How hard it is,** played alone by the computer, which plays worse than a person: against them in person an ordinary Solo wins
  about half of the time, a third when they have come ready for how the player fights, and from six in ten to nearly always with a
  friend there, by who it is.

## When they are on a job

The owner chose this on 23 December 2026, and on 27 December that it is the only way there is.
This is the quick kind: go to a place, get one thing out of it and bring it back. The other two
are [the big jobs](#the-big-jobs) and
[the ones the game puts together](#the-ones-the-game-puts-together).

The same person can put the job down for the evening, sleep, see a friend or go shopping.
The same box and dice carry on from the offer to the payout. A draft suggestion can be
edited before sending. The current goal stays beside the reply. Open the **Job file** for
notes, people, travel quotes and withdrawal. The map and file use the same earned stops.

**The agreement belongs to the player.** A question, someone's reported words or a different
purchase cannot by themselves accept an invitation, spend the fee or deliver the item.
`jobIntent.ts` checks what the player said alongside the GM's structured proposal and
the engine's available choices. If a route question gets misread as a departure, the
player stays put. For an explicitly named destination the atlas can supply both the
walk and the cab time. On a misunderstanding, take the check back before rolling.
After the throw, an interrupted reply can use the saved result. The one GM prompt is
`one-3.21.0`. The Life suggestions prompt is `2.33.0`.

1. **The game makes the job up, from its own number** (`engine/openJob.ts` over
   `src/data/missions/open-jobs.json`, `houseRule: true`, not playtested): the thing, the
   named building it is in, the room it is kept in, who is keeping it, and three things in the
   way. `way` is getting as far as that room, `eyes` is getting by whoever is watching, `hold`
   is getting it loose. Each has a difficulty, and an easy way past it that nobody is told.
2. **The four-day clock runs until pickup.** The broker names a different place for
   the handoff. The story keeps what the character saw at the site. A return trip or a
   night at home leaves those observations intact. Merely arriving shows the entrance.
3. **Any plan that could work is played.** The GM says which of the three it deals with, two
   at the most, and the game rolls against how hard those are. Failing at the site makes the
   people there warier (`alarm`), and one step of that is forgotten every night.
4. **Finding things out pays.** Asking the right person or a careful look gives them one easy
   way, and doing it that way needs no roll. The GM is shown one only when it has been earned,
   and is told never to hint that there are any.
5. **A fight there is a fight with the people keeping it,** on that building's own map, all of
   them together. The dead and the gone stay out of the way afterwards. Going down with the
   thing in their pocket loses it: it goes back where it was.
6. **Something is wrong once they have it.** One thing, drawn with the job. What they do
   about it is theirs, and nobody says which way is right.
7. **The player decides what happens to the item.** The broker can take delivery
   at the meeting spot. A sale pays the engine price once. The player can also abandon
   the work. Aftermath accounts separately for the quote, actual payout, any sale and
   recorded job costs.

The event history still holds the job. `job_moved` rows fold into the current retrieval
and `story_moved` rows hold the story. `save_job_offer` commits a choice about the pitch.
`save_job_action` commits a scene, a check and its costs, a correction or a fight return
with its related move. A Job trip saves the clock, destination, known places and travel
record together. A typed trip follows its own saved scene. A later decision in another
tab stops the trip. A one-time event seen on arrival is saved alongside the reply.
`settle_job` and `close_aftermath` remain separate. [Deployment and recovery checks](jobs-in-life/REVIEW.md)
list the two required migrations. Existing active retrieval and story IDs still work.
Only retired kinds use the older release path in `oldJob.ts`.

The GM never sees an easy way that has not been found, what will be wrong with the thing, or
who the client is unless the player got that out of the broker. `jobForGm` in
`life/lifeJob.ts` is the only place that decides. `readTurn` holds the answer to what the
player could do from where they are: nothing is taken, handed over or sold on the GM's word
alone.

## The big jobs

The owner chose this on 26 December 2026: official missions remixed, and jobs of the same
shape that [the game puts together itself](#the-ones-the-game-puts-together). Each is
offered once, and can be failed for good. There are nine, and which comes next goes by how many
jobs the player has behind them and what name they have (`from`, `nextStory`): "A Night at the
Opera", which a new campaign can open with, then "Staying Vigilant", "Popcorn-Flavored Kibble",
"Reaping the Reaper", "Haven't Got a Stitch to Wear", "Agents of Desire", "Drummer and the
Whale", "Bathed in Red" and "One Red Night". No spoilers here: the owner plays these fresh, so what is true in one is only in its own file in `src/engine/stories/`.

1. **A job like this is a small world.** People who want things, places that change, things to
   find out, things that happen if they are left alone, and several endings. Nothing in it is a
   list of scenes. The player can start anywhere, and most things can be found out in more than
   one way.
2. **Everything that matters is a step,** and a step the player has taken is a fact from then
   on. Some cost nothing but asking or looking. Some are rolled, at a difficulty the mission
   sets or against the person it is wanted from. A miss can draw attention, cost something or let the player learn
   something at a price. Some approaches close for the day. A different method can open for
   someone with the right role, equipment, preparation or company. The engine checks that
   method again at the roll and preserves its risk and use in the ledger.
   All nine jobs have these choices. Where the first miss leaves another
   approach open, there is one further attempt that day. It keeps the original
   difficulty and requires a different method. Free answers, endings and
   contested rolls give no extra attempt.
3. **An idea nobody wrote down can still work.** Broad investigation can earn a lead.
   A focused question stays on its subject. An unrelated search remains an ordinary check.
4. **The GM only sees what is available here** (`storyForGm` in `life/lifeStory.ts`).
   `gm/storyAnswer.ts` checks the proposed step, person and intent. Matching words alone do
   not grant a discovery. The GM gets the earned preparation and what the character already
   knows along with the room and people.
5. **Things happen by themselves:** on a day, at a place, or when enough people have noticed.
   Whoever turns up says what they want before anybody swings, except people who came to kill.
6. **A fight is the mission's own,** with its own people, what they carry, where it is and who
   stands beside the player. [The Standoff](#before-the-first-blow) comes first, as always.
   **It may be [about something](skirmish.md#when-it-is-about-something)** (`plan` on a fight,
   `stories/fightPlan.ts`): what to do and by when, who else is coming, who fights as what. The
   Standoff card says so before it starts. How it came out is saved with the fight (`readFightGoal`) and is a flag
   (`<fight>.done`, `.missed`, `.broke`, `.hurt`) that anything later can ask about, so what the
   player got done beforehand can change a fight and what they did in it can change the ending.
7. **One person they know can come along** (`stories/partner.ts`, `crew` in `skirmish.json`).
   The card offers whoever likes the player enough, for nothing or for a share of the fee, and
   what each is good at. They are with the player everywhere on that job, speak for themselves,
   and are told what to do in its fights. Whoever goes down is carried home and is out of it.
8. **The file** (`StoryCard.tsx`) holds the places, people, discoveries and available help.
   The scene carries one short current goal. A personal request distinguishes the person who
   asked from a partner who has actually joined.
9. **It ends in one of several ways,** some of them bad, and the wrap-up says what became of
   everybody. People they won over stay as contacts, trouble they left open follows them, and
   the Screamsheet prints it (`storyClose.ts`).

On 28 December 2026 a live model ran one mission from the offer to an ending, played by typing as a
player would: about 35 messages, 11 rolls, 3 fights, $3.43. It moved the job along, gave nothing away early,
forgot nobody and got to a proper ending. What it tripped over is fixed, with a test for most of it.
It is one run of one mission, and the changed prompt has not been in front of a live model since.

All of it is `story_moved` rows, read back by `storyNow.ts`. There is no table and no migration.
A test plays each story six hundred times at random, with somebody the player was looking after
dying in some of them, and fails if one ever gets stuck.
None of the numbers have been playtested.

### The ones the game puts together

When a personal or written job does not take priority, the rotation after the first quick
job favors these two to one (`life/nextJob.ts`). Before a quote, a cached candidate must
still fit the player's contacts and circumstances. A quote already made keeps its terms. They run on everything above, so nothing that plays a job knows the
difference. They are meant to take 20 to 40 minutes. The missions stay the best of them, and still
come round first when the player is ready.

1. **A plot is written by hand** (`src/engine/tales/plots/`). There are twelve. Each says who is in
   it, what there is to find, the last night of it and how it can end, and each has two or three
   things that could really be going on. Which one it is changes the people, the clues, the fight
   and the endings, not only a line at the end.
2. **The rest is drawn** (`deal.ts` over `tales.json`, `houseRule: true`): names, faces, voices,
   real places near each other, who is on the other side, what it pays. Then one or two
   **complications** that have nothing to do with the plot and get tangled in it
   (`complications.ts`): somebody else after the same thing, somebody with a better offer.
3. **It uses the life they have had.** Somebody who likes the player may ring with something.
   Somebody who does not may be on the other side, by name, with their own number. A faction with a
   reason may be who they are up against. A client may have asked for them because of the last job.
   None of that is in every one, and all of it is somebody or something that really happened.
4. **The whole of it is in its id** (`tale-<plot>-<seed>-<tier>-<their past>`, `taleStory`). Nothing
   else is stored, so a job reads the same on every load however life has moved on since. Whoever
   the player knows keeps their own key, so what a job does to them lasts.
5. **No two running are alike.** Every plot comes round before any is seen again, and then with
   something else behind it. Nobody shares a name with somebody the player knows, when there is a
   choice, and nobody hostile hires them.

A new draw carries its edition in the seed. The first meeting can now
put two interests in conflict. Taking the shortcut earns one specific clue.
Protecting someone can earn their help on a later check. The player can
also leave it alone. These options expire as the investigation moves on.
A previous job can break a tie between plots already due, and the person
who comes back can remember a specific event from it. An offer already
made, including one on an older save, keeps its original terms and story.

A new plot is a file there and a row in `plots/index.ts`. `tales.test.ts` holds every plot and every
truth to what the missions are held to: it plays them at random until they end, and fails if one
gets stuck or if anything in it can never be reached. `tale.test.ts` plays one of each through the
real turns, from the call to the money. Keep what is true in them out of docs, commits and pull
requests, as with the missions.

### What follows them home

[Settlement](../src/features/campaign/aftermath.ts) writes the job’s
[lasting details](../src/engine/jobAfter.ts) with the money. A mistake
can reduce a grateful contact’s trust gain by one. The job can still pay in
full. A quiet delivery can simply become something the broker remembers.
Names and keys have to agree. A later job with that person supersedes an
older invitation, even when they have nothing to say this time.

On a later day, a contact may leave a message. Life gives urgent business
priority and uses its usual opportunity to move somebody’s story along.
The [house rules](../src/data/rules/people-remember.json) allow fourteen
days for the call to come in. The usual deadline for an answer applies
once it arrives. Opening the message or drafting a call commits nothing.
Only an actual conversation can answer it. The map can also remember a
place. On the trip back, one detail from the last job that marked the
place appears on arrival.

## When it turns violent

1. **Somebody says so first.** `threat` is a line drawn out loud ("you go through that
   door, I put you through it"). It is kept on the narration and shown back as `warned`
   until they leave.
2. **A fight starts one of two ways,** and `fightFrom` in `answer.server.ts` holds it to
   them: the player's own typed words go for somebody, or they went ahead after a warning.
   Anything else becomes a warning. Nobody means to kill who has not said so.
3. **The scene ends before the first blow lands.** The narration carries who is fighting,
   with what, who else is there and how full the room is. Time stops there, and the player
   can fight or do something else: [the Standoff](#before-the-first-blow).
4. **Everybody goes on the map of that place** (`engine/lifeFightScene.ts`): the same fixed
   floor plan the GM was told, starting in the room they were in, with the people they were
   talking to at talking distance. Nothing about it can fail for lack of room; a test
   composes the fullest possible fight in all 203 places.
   **Everybody is drawn as they were written:** the GM also says whose clothes come nearest,
   the color, the hair, and what they were standing at. [How](people.md).
   **Taken outside, it is fought outside:** in the alley behind, the street in front, up on
   the roof, or in the park, market, camp or dock it was in, with the light, the weather and
   the clutter the GM described, picked from closed lists. It is the same spot next time.
   [How](place-looks.md), "Outside" and "Open ground".
   **It is played on the [new board](skirmish.md#in-the-game),** two actions a turn, with the
   character's own guns, armor and chrome.
5. **Everybody else looks after themselves** (`engine/bystanders.ts`). Five in ten run for
   the nearest door, three get down where nobody armed can see them, two freeze for a round
   and then run. Who does which is decided by who they are, so it is the same if the fight
   is loaded again. They all move in one beat between the fighters' turns, and the turn
   order shows strangers as one entry.
6. **A friend may step in** (`stepsIn`): one person, there and at +2 or better with the
   character. They match the other side: hands against hands, a gun against a gun. The
   card before the fight says who, and they give up when badly hurt, as anybody does.
7. **Reaching a street door is a way out,** or the edge of the ground outdoors, wherever it
   carries on: a dock is left by land and a roof by its stairs (`engine/waysOut.ts`).
8. **Afterwards nothing needs pressing.** `settleLifeFight` (`gmFightOps.ts`) reads who died,
   who ran and what broke off the encounter's receipt, charges for a loss, and hands the
   GM those facts to write from. It keeps its place in the ledger (`life_fight_settled`),
   so a dropped connection carries on where it stopped and never charges twice.

Losing: unless somebody there means to kill, it is over the moment the player is down, so
nobody rolls a Death Save over a bar brawl. The card before it says which it is. If they do mean
it, going down is one roll of a d10 against BODY, and failing it is the end. A bad hit may also leave
an injury that lasts: the GM is told about it until a ripperdoc has seen to it. Going down and living costs what the
people who did it were after, in `src/data/rules/life-fight.json` (`houseRule: true`, not
playtested): thrown out, robbed, arrested, or a clinic bed and a bill.

### What it leaves behind

`engine/fightMarks.ts` reads all of this off the fight's own receipts and `settleLifeFight`
writes it. The prose decides none of it.

- **The dead stay dead** (`features/campaign/theDead.ts`). A contact is marked on their own
  row. Anybody else with a name goes on a list kept with the campaign, tied to the place, so
  the barman of one bar is not the barman of the next. The GM is shown it as `dead`, and a
  dead person cannot be put in another fight. A shop goes on without its keeper.
- **Somebody takes over** from a dead fixer, ripperdoc or landlord, because the game needs
  the job done. They are drawn from the people the campaign has not met, and the player hears
  the next day. An offer from a dead fixer goes with them. Nobody replaces a friend, an enemy
  or an old flame.
- **People remember.** Everybody there with a name keeps one fact about it, read back through
  `remembered`, and whoever fought the player thinks less of them.
- **One person may want another go:** the first of the losers with a real name. They become
  a person in the player's life and come looking within the week, the way survivors of a job
  do. No more than three at once.
- **The city hears gunfire and deaths,** priced by the same table as everything else it
  notices. A fist fight nobody died in stays between the people in it. The GM is told who is
  on the way in the district's own terms: at once in Charter Hill, never in Rancho Coronado.
- **It is in the Screamsheet** when somebody died or it was loud. No names.
- **What was smashed is missing** from the map for a week, and the GM knows what it was.

### Before the first blow

Fight is one click, as it always was. Around it is everything else there is to do
(`StandoffCard.tsx`), with the odds on it before anything is rolled.

|                    |                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Stare them down    | A Facedown: COOL and Reputation on both sides                                                                         |
| Talk them down     | Persuasion against them. Easier with somebody who likes the player                                                    |
| Pay them off       | So much a head, no roll. Not for police, or anybody who means to kill                                                 |
| Give yourself up   | Police only. No roll, hours in a cell and a fine                                                                      |
| Make a run for it  | Athletics. Fail, and the fight starts near the way out                                                                |
| Hit first          | Acting or Stealth, whichever is better. Win, and the first turn has a move more. Fail, and they go first              |
| Back down          | No roll. The player leaves, and is not wanted back in there before tomorrow. Never against somebody who means to kill |
| Not what I meant   | Only when the player's own typed words started it, and only before anything else is tried. Free every time            |
| Anything they type | Below                                                                                                                 |

The four that suit the moment best are laid out and the rest are one press away. What only
this player could do comes first (`engine/standoffOwn.ts`):

- **A move for their Role,** each with something more to it than working or not:

  |           |                                   |                                                                |
  | --------- | --------------------------------- | -------------------------------------------------------------- |
  | Rockerboy | Turn the crowd on them            | Any win sends all of them. There have to be people there       |
  | Solo      | Tell them how it ends             | How many there are does not help them                          |
  | Netrunner | Kill the lights                   | Win, and the player is gone in the dark                        |
  | Tech      | Tell them what is about to fail   | Win or lose, the talker's weapon jams                          |
  | Medtech   | Tell them what is wrong with them | Win, and they think better of the player                       |
  | Media     | Go live                           | Failing uses up no patience, and killers are no harder         |
  | Lawman    | Show the badge                    | Win or lose, an officer comes. To police, one badge to another |
  | Exec      | Offer them a better job           | The more of them there are, the easier                         |
  | Fixer     | Say who they answer to            | Killers are no harder than anybody else                        |
  | Nomad     | Whistle up your ride              | Win, and the player is in it and away                          |

- **A friend who is there** (the one who would step in) can talk to them. How much they like
  the player goes on the roll, and they get the credit for it afterwards.
- **Something standing in the room:** pour them a drink from behind the bar, pull the shelving
  down, short out the speakers, threaten to blow the fuel drums. It is the nearest such thing
  on the very map the fight would be on (`thingsAbout`). What gets wrecked is gone from that
  map if it comes to a fight, and from the place until somebody replaces it.
- **What they have on them counts** (`standoffEdges`): blades, big guns, heavy armor and big
  chrome frighten people, good clothes and a good voice help talking, legs help running, speed
  and hidden weapons help hitting first. Only the best of each kind, up to a limit, and guns
  do not frighten police. Each is named on the card with what it is worth, and rides on the
  check as `edges`, which the odds and the roll both read.

The rest is the same for everybody:

- **They run out of patience.** Drunks and hired hands stand for two failed tries, police
  and guards for three, killers for one. Then they go first. What failed is not offered again.
- **A narrow win sends only some of them home,** and the fight that is left is a smaller one.
- **People remember it.** Somebody stared down thinks less of the player and may come looking
  later. Somebody talked down thinks more of them. Backing down is seen and remembered too.
- **Walking back in** the same day is something they were warned about, so it can start a
  fight. The shop there does not serve them either.
- **On a job,** guards who are talked round or scared off are out of the way with no alarm.
  Leaving in a hurry is noticed.

`engine/standoff.ts` over `standoff.json` (`houseRule: true`, not playtested) decides what is
offered, what each roll is against and where things stand. `engine/standoffEnd.ts` says what
it leaves behind, and `gm/standoffOps.ts` writes it. The dice, the Luck and the odds are the
ordinary check's (`standoffCheck` is a `PendingCheck`).

Nothing new is stored. A roll is a `skill_check` row with `standoff` on it
(`readStandoffRolled`), a Role's move or a thing in the room with it, and `pendingFight` folds those into how things stand, so a reload
picks up in the middle and a roll sent twice counts once. An ending is a `life_fight_settled`
row marked `quiet`, and from there the minute after is told the way it is after a fight.

**Typing something** is one small ask of its own (`ideaTurn.server.ts`), not a turn. The model
says what kind of thing it is, which Skill, who would resist it, how well it fits, and what
winning and losing look like. `readIdea` holds that to the rules: an idea that would simply
work does, except on a killer, where it is always a roll; walking off, paying or swinging in
the player's own words is the button for it; and something they do not have costs nothing and
says so. It is told what chrome they have and what is standing there. The model never sees or sets a number. Its prompt is `ideaPrompt.ts`, and it has
been tried only with scripted replies so far.

## Who owns what

| The GM                                       | The engine                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| Scenes, strangers, opinions, plans, gossip   | Prices, off the menu or the everyday list                               |
| Which Skill, what winning and losing mean    | The dice, the odds, who is good at resisting                            |
| "small" or "decent" money in a won roll      | How much, and a limit per day                                           |
| That the player put money on it              | The figure they typed, won or lost                                      |
| The name of a small thing changing hands     | Whether it may be kept: never a weapon, armour, chrome or anything dear |
| Where the player said they are going         | Whether there is a way there, how long it takes, where it ends          |
| When tonight's job gets mentioned            | Whether there is one, what it is, what it pays                          |
| That the player took it, or pushed on it     | That their own words say so (`saidYes`); every roll and new term        |
| How somebody's trouble walks in              | Whose, what is behind it, and that it walks in once a day               |
| "moments", "a while", "an hour"              | Minutes                                                                 |
| That a promise was made, or kept             | Whether it counts, when it is due, what it does to them, one a day      |
| That two people swapped numbers              | Who that is in the save, where else they can be met                     |
| Which room they are in                       | Which rooms there are, and the doors between them                       |
| An ordinary room by here, and its look       | Its map, what fits in it, what it charges, that it stays the same       |
| Who comes at them, with what, and why        | Whether it may start; what those people can do; every blow              |
| The minute after a fight                     | Who won, who died, what broke, what losing costs, where they wake up    |
| How people treat the player after it         | Who is dead for good, who holds a grudge, what the police heard         |
| Which of the things in the way a plan is for | How hard that is, whether the thing comes away, what it is worth        |
| How a job's people talk, and their moods     | Who they are, how many, what they carry, how wary they have become      |

The figures are in `src/data/rules/life-gm.json` (`houseRule: true`). They are guesses
and nobody has playtested them. Money leaves the character only at a menu price or an
amount the player typed, apart from a small tip.

What it makes up about a place is stored on the narration that made it true
(`gmNotesEventData`), and what it makes up about somebody on a row of its own
(`people_remember`). Both are folded back out on every later turn. The private profiles stay on the server: only the answer reaches the browser.

What is really behind a contact's trouble (`reveal` in `arcs.ts`) is shown to it on one
kind of turn only: the player typed something while that trouble is the current one.
Dealing with them is also what puts the fact on their dossier, so the two agree.

## Not yet

- Nobody has played a fight that started this way, and no live model has written one. The
  replies in its tests and browser check are scripted.
- No live model has made up a room yet. How often it should, and whether it sticks to rooms
  close by, only play will show.
- A made-up room has one floor and an ordinary plan. Anything it describes that is not on the
  lists is not on the map.
- What was said and done in a room fades the way everything else does. The room does not.
- Police are on their way in the telling only. Nothing sends them into the room by itself.
- What people remember of a fight fades with the ledger window. Who is dead does not.
- No live model has recorded a promise yet. The two risks to watch: it writes down promises
  nobody made, or never lets one go. How long the grace is and what a broken word costs are
  guesses.
- No live model has run a quick job or one the game puts together. The risks to watch: it lets a plan through without
  saying which thing in the way it was for, so nothing moves; it hints at an easy way; or it
  nags about the job when they are doing something else. Four days, the difficulties and the
  prices are guesses.
- The ripperdoc,
  moving house and favours wait until the job is over, as they always have.
- It does not know what happened in evenings played before it. That mode is gone, and its
  rows in an old save are left alone.
- "Suggest actions" is still written by the old narrator (`lifeSystemPrompt.ts`).

## Changing it

The rules it writes by are in `life/gm/prompt.ts`; raise `ONE_GM_VERSION` with them.
Check with practice material and never with the three scored nights:

```sh
OUT=$PWD/evals/results/oneGm ONE_GM=live VISIT=practice \
  bunx vitest run --config vitest.evals.config.ts oneGm
```

`VISIT=hands` covers stealing a named thing, paying, handing something over and leaving.
`market`, `job`, `trouble`, `truth` and `standoff` are ordinary places: shops and trips, a
job offered and taken, a friend's trouble, and staring somebody down.
`ONE_GM=offline` checks the wiring for nothing.

A fight's rows are checked against a real Postgres by `tools/scenes/life-fight-sql.ts`, which
CI runs: one fight for every kind of ground, at its smallest and its fullest, and another in
the same room afterwards. Three made-up rooms go through it too.

There is no switch back. The older Life narrator (`lifeSystemPrompt.ts`) still writes the
"Suggest actions" list and nothing else.
