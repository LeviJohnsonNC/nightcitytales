/** A mission of our own on an old set of bones: a wounded reporter, a chalkboard of odds,
 * and somebody going through the city's hired crews one night at a time. House rule from
 * end to end, and none of it playtested. Whoever plays this game should not read on. */
import type { Story } from "./storyTypes";

/** What shows that there are two hands at work. Any two of them will do. */
const TWO_HANDS = ["garage.guns", "can.table", "can.chrome", "doc.cuts", "ume.saw"];
/** What stands up in front of a camera. */
const PROOF = ["bay.lockers", "bull.talks", "mag.log", "low.tells", "low.trick"];
/** The toll is done with, one way or another. Walking off from it is not one of them. */
const TOLL_DONE = ["toll.won", "toll.lost", "toll.calm"];

export const STAYING_VIGILANT: Story = {
  id: "story-staying-vigilant",
  title: "Staying Vigilant",
  offer: {
    line: "somebody who only rings when it is worth picking up",
    client: "Trace Santiago",
    clientOrg: "freelance Media",
    pitch:
      "“Three crews in three nights. Hired guns, good ones, opened up where they lived, and not one thing taken. There is a chalkboard up in the Afterlife giving odds on who is next. A Media called Trace Santiago has been chasing it and has the leg to show for it. He needs somebody who can walk. A thousand if you find out who is doing this and he gets the story.”",
    ask: "Find out who is killing the crews, and get Trace Santiago his story",
    risk: "Whoever it is has walked through three armed crews in three nights. Nobody has seen a face.",
    spot: "afterlife",
  },
  pays: 1000,
  from: { jobs: 2, reputation: 0 },
  days: { most: 5, ends: "taken" },
  quit: "quit",
  goal: [
    {
      when: { all: ["nat.with"] },
      short: "Get Nat to camp alive",
      is: "Get Nat to the Aldecaldo Camp alive, and in front of Trace’s camera.",
    },
    {
      when: { any: ["nat.hear"] },
      short: "Decide what happens to Nat",
      is: "Nat did the first one and says she did not do the others. Decide what becomes of her, and who the city hears about.",
    },
    {
      when: { any: ["two"] },
      short: "Identify the second killer",
      is: "There are two killers. Find out who is hiding behind the first.",
    },
    {
      when: { all: ["trace.meet"] },
      short: "Find out who’s killing the crews",
      is: "Find out who is killing the crews, and why these ones.",
    },
    {
      short: "Meet Trace at The Afterlife",
      is: "Trace Santiago is laid up in a back room at The Afterlife. Go and hear it from him.",
    },
  ],

  turns: [
    { id: "proof.two", when: { some: [2, PROOF] } },
    {
      id: "road.clear",
      when: {
        some: [1, ["crew.won", "road.over"]],
        any: ["mag.warn", "mags.gone", "juno.out", "gyro.past", "gyro.talk"],
      },
    },
  ],

  people: [
    {
      id: "trace",
      name: "Trace Santiago",
      card: "The Media who hired you",
      is: "a Media in his thirties, born to a big Nomad family and living it down. Quick, vain about his hair, brave when somebody is watching. His left leg is pinned in a steel frame and he cannot walk on it, so he sends a palm-sized camera drone along and talks through that",
      voice:
        "fast and warm, half of it to camera. Swears in Spanish when he is scared. Asks questions like he is handing out sweets",
      wants: "the story, with a face on it, before anybody else has it",
      front: [
        {
          when: { all: ["trace.owns"] },
          is: "He has said it out loud: his pictures gave the convoy away. He is done being charming about it, and wants it on the air in his own voice.",
        },
        {
          when: { all: ["trace.truth"] },
          is: "He has admitted to the player that he rode with the Jodes and put their route on the air. He is ashamed, talks less, and has not told Nat.",
        },
        {
          when: { any: ["nat.hear", "low.convoy", "mag.log", "doc.leg"] },
          is: "Any mention of the Jodes convoy takes the jokes out of him. He says he covered it, changes the subject, and is no good at changing it. Asked about his leg he says he fell off a wall getting a shot.",
        },
        {
          is: "He says he hurt the leg three nights ago, going over a wall after a picture. He tells it well, and a little differently each time.",
        },
      ],
      look: { as: "reporter", gender: "male", hair: "long", color: "red", dye: "black" },
      kind: "fists",
      resist: { stat: 5, level: 4 },
      where: [
        {
          when: { not: ["trace.meet"] },
          spot: "afterlife",
          as: "On the cot in the back room, with two screens and a tray of cold noodles",
        },
        {
          spot: "with",
          as: "In the flesh he is on a cot in the back room of The Afterlife. Anywhere else he is a palm-sized camera drone at the player’s shoulder: he sees, hears and talks through it, and can do nothing with his hands. He has opinions about where to go next and offers them when the player stalls",
        },
      ],
    },
    {
      id: "odds",
      name: "Odds",
      card: "Runs the betting board at The Afterlife",
      is: "a small neat person in their sixties with chalk on every cuff, who takes bets on which crew dies next and sees no harm in it. Knows where everybody lives, because people who owe money get visited",
      voice: "dry, exact, never finishes a drink. Quotes a price on everything",
      wants: "a clean book, which means knowing what the player knows",
      front: [
        {
          when: { any: ["mags.gone"] },
          is: "The Magpies have been rubbed off the board. Odds paid out on it an hour ago and did not enjoy it.",
        },
        { is: "Businesslike. The dead crews are three lines through three names." },
      ],
      look: {
        as: "office",
        gender: "female",
        hair: "short",
        color: "green",
        old: true,
        dye: "gray",
      },
      kind: "fists",
      where: [{ spot: "afterlife" }],
      phone: { all: ["board"] },
    },
    {
      id: "ume",
      name: "Ume",
      card: "Lives across the gangway from the second crew",
      is: "a grandmother who has a stool on the gangway outside her container and shells beans on it from morning until the lamps go off. Nothing on the third level goes by her unseen",
      voice:
        "slow, blunt, calls everybody child. Will not be hurried, and stops talking altogether if somebody waves money about",
      wants:
        "somebody to clean that room out and burn something for the three of them, who carried her water up",
      front: [
        {
          is: "She says it is a shame, and that she saw nothing, while looking the player over to see if that is all they came for.",
        },
      ],
      look: {
        as: "street",
        gender: "female",
        hair: "tied",
        color: "purple",
        old: true,
        dye: "gray",
      },
      kind: "fists",
      resist: { stat: 6, level: 4 },
      where: [{ spot: "container" }],
    },
    {
      id: "doc",
      name: "Doc",
      card: "The ripperdoc at Dead Reckoning",
      is: "a ripperdoc in her fifties working out of a dead skyscraper’s lobby. All three crews ended up in her cold locker, because nobody else would take them",
      voice:
        "cheerful, distracted, talks about the weather in cities she has never seen while she works",
      wants: "nine bodies out of her locker, and somebody to admire the work",
      front: [
        {
          is: "She will talk about anything but the bodies to somebody she does not know. She is curious what they think, all the same.",
        },
      ],
      look: { as: "doctor", gender: "female", hair: "tied", color: "white", dye: "red" },
      kind: "fists",
      resist: { stat: 5, level: 5 },
      where: [{ spot: "doc" }],
      phone: { all: ["doc.cuts"] },
    },
    {
      id: "lowball",
      name: "Lowball",
      card: "The fixer all of them worked for",
      is: "a middling fixer in a very good coat who does errands for corporations and says his name comes from never paying the asking price. In truth nobody has ever heard him turn down a client",
      voice:
        "smooth, friendly, first names at once. Laughs before he lies. Never says a client’s name, only “the people upstairs”",
      wants: "this finished, quietly, and himself out of the city with the money",
      front: [
        {
          when: { any: ["low.tells", "low.trick"] },
          is: "He knows the player has him. The laugh is gone, he keeps looking at the door, and he offers money for every silence.",
        },
        {
          when: { any: ["low.convoy"] },
          is: "He says the convoy was supposed to be a robbery and that it got out of hand. He is sweating through the coat.",
        },
        {
          is: "He says he is heartbroken: those were his people. He says one chromed-up maniac did all three, and that he would pay to see her stopped. He asks a little too carefully what the Media has.",
        },
      ],
      look: { as: "rich", gender: "male", hair: "short", color: "blue", dye: "blond" },
      kind: "pistol",
      resist: { stat: 6, level: 6 },
      where: [{ spot: "ledger" }],
      phone: { any: ["low.name", "low.rings"] },
    },
    {
      id: "corrie",
      name: "Mother Corrie",
      card: "Feeds the tents under the old tower",
      is: "a broad woman of seventy who keeps a pot going for sixty people in the shadow of the N54, and decides who eats, who sleeps where, and who is asked to leave",
      voice: "hoarse, funny, gives everybody a job within a minute of meeting them",
      wants: "her people fed, the Scavvers kept off, and strangers to be of some use",
      front: [
        {
          when: { any: ["tents.trust"] },
          is: "She has made up her mind that the player is all right, and says so by giving them the bowl without the crack in it.",
        },
        {
          is: "She says nobody new has come through. Everybody within earshot goes quiet as she says it, and somebody takes a bowl of soup away toward the old ticket hall.",
        },
      ],
      look: {
        as: "ragged",
        gender: "female",
        hair: "tied",
        color: "brown",
        old: true,
        dye: "gray",
      },
      kind: "fists",
      resist: { stat: 6, level: 6 },
      where: [{ spot: "tents" }],
    },
    {
      id: "wick",
      name: "Wick",
      card: "One of the Scavvers charging a toll",
      is: "a Scavver with a lamp on a pole and somebody else’s boots, who charges people to walk down a street nobody owns",
      voice: "nasal, pleased with himself, says “friend” a lot",
      wants: "50eb each way, or something worth that",
      front: [{ is: "He enjoys the talking part and would sooner be paid than fight." }],
      look: { as: "scavver", gender: "male", hair: "hood", color: "yellow" },
      kind: "pistol",
      where: [{ when: { all: ["toll"], not: ["toll.past", ...TOLL_DONE] }, spot: "tents" }],
    },
    {
      id: "hook",
      name: "Hook",
      card: "The Scavver behind him",
      is: "a very large Scavver with a boat hook, who has not said anything yet",
      voice: "does not, much",
      wants: "whatever Wick wants",
      front: [
        { is: "Bored, and looking at the player’s chrome the way a butcher looks at a pig." },
      ],
      look: { as: "scavver", gender: "female", hair: "hat", color: "brown" },
      kind: "blade",
      where: [{ when: { all: ["toll"], not: ["toll.past", ...TOLL_DONE] }, spot: "tents" }],
    },
    {
      id: "nat",
      name: "Nat",
      card: "The woman in the picture",
      is: "a woman of about forty with chrome where most of her used to be, scraped down to bare metal by weather and not by fashion. She was a Jodes Nomad, and the whole of her pack was on one convoy",
      voice: "quiet, few words, long gaps. Says exactly what she will do and then does it",
      wants: "a name: whoever sent the crews after the convoy",
      front: [
        {
          when: { all: ["nat.with"] },
          is: "She has agreed to come in and say it on camera. She does not expect to enjoy it, and she walks on the side the shooting would come from.",
        },
        {
          when: { all: ["nat.hear"] },
          is: "She has told it once and will not tell it again for practice. She is deciding whether the player is of any use to her.",
        },
        {
          is: "She does not hide what she is. Asked if she killed a crew, she says yes. Asked about three, she says three what.",
        },
      ],
      look: { as: "chromer", gender: "female", hair: "short", color: "gray", dye: "black" },
      kind: "solo",
      resist: { stat: 7, level: 6 },
      where: [
        {
          when: { all: ["nat.with"] },
          spot: "with",
          as: "She is coming with them, on foot, two steps back",
        },
        { when: { all: ["nat.night"], not: ["nat.hear"] }, spot: "bay" },
        {
          when: { any: ["nat.found"] },
          spot: "tents",
          as: "She sleeps in the old ticket hall behind the tents",
        },
      ],
    },
    {
      id: "hardhat",
      name: "Hardhat",
      card: "Leads a crew that is hot favorite to die next",
      is: "a square, sunburned solo in a yellow site helmet who came up through demolition and has just started to be let into good bars. Everything she does is a plan with a second plan under it",
      voice: "level, reasonable, uses people’s names. Gets quieter as things get worse",
      wants: "to be somebody at The Afterlife by the end of the month",
      front: [
        {
          when: { any: ["bay.caught", "bay.lockers", "road"] },
          is: "She has stopped pretending. She explains it like a quote for a job: this many people, this much money, and the player can be on either side of the sum.",
        },
        {
          is: "She says her crew is next and that they are frightened. She says the woman in chrome will come to them, and that they could use another gun. The sandbags are laid in neat courses, everybody has slept and eaten, and nobody but her remembers to look afraid.",
        },
      ],
      look: { as: "roadcrew", gender: "female", hair: "hat", color: "yellow" },
      kind: "enforcer",
      resist: { stat: 6, level: 6 },
      where: [{ when: { all: ["road"], not: ["road.over"] }, spot: "camp" }, { spot: "bay" }],
      phone: { any: ["bay.join"] },
    },
    {
      id: "spanner",
      name: "Spanner",
      card: "Hardhat’s Tech",
      is: "a thin Tech from south of the border who has wired every door in the place and is proud of it",
      voice: "mutters, explains too much, then remembers he should not have",
      wants: "his generator back in one piece, and to send money home",
      front: [
        {
          is: "Will talk for an hour about the doors. Goes stiff if asked what is in the lockers.",
        },
      ],
      look: { as: "tech", gender: "male", hair: "mohawk", color: "green", dye: "green" },
      kind: "smg",
      where: [{ when: { all: ["road"], not: ["road.over"] }, spot: "camp" }, { spot: "bay" }],
    },
    {
      id: "sledge",
      name: "Sledge",
      card: "Hardhat’s muscle",
      is: "a young heavyweight who boxed at night and poured concrete by day until Hardhat found him",
      voice: "polite, slow, says sorry before he hits people",
      wants: "Hardhat to say well done",
      front: [
        {
          is: "Friendly as a dog. He has new boots, very clean, and is asked about them more than he likes.",
        },
      ],
      look: { as: "tough", gender: "male", hair: "bald", color: "orange" },
      kind: "blade",
      where: [{ when: { all: ["road"], not: ["road.over"] }, spot: "camp" }, { spot: "bay" }],
    },
    {
      id: "bullhorn",
      name: "Bullhorn",
      card: "The newest of Hardhat’s crew",
      is: "a woman who ran a shift in a corporate warehouse until a computer lost her file, and has been doing this for five weeks. She talks loudly so as not to think",
      voice: "loud, jokey, and then nothing at all for a while",
      wants: "to have never opened that door, and to be told what to do about it",
      front: [
        {
          when: { all: ["bull.talks"] },
          is: "She has said it, and looks ten years better and very frightened. She will say it again to a camera.",
        },
        {
          is: "She jokes about being next. She is on her fourth beer, will not go near one particular row of lockers, and has not slept.",
        },
      ],
      look: { as: "worker", gender: "female", hair: "big", color: "pink", dye: "pink" },
      kind: "pistol",
      resist: { stat: 5, level: 2 },
      where: [
        {
          when: { all: ["bull.talks"] },
          spot: "afterlife",
          as: "She is hiding in Trace’s back room, jumping at the ice machine",
        },
        { when: { all: ["road"], not: ["road.over"] }, spot: "camp" },
        { spot: "bay" },
      ],
    },
    {
      id: "juno",
      name: "Birdie Pell",
      card: "Flies for the Magpies",
      is: "half of a two-person flier crew: a pilot in an old flight jacket who lives on a barge with a patched gyrocopter on its roof. Cheerful, broke, and not as stupid as people hope",
      voice: "loud over an engine that is not running. Everything is “no problem”",
      wants: "to get paid, get fuel and not get dead",
      front: [
        {
          when: { all: ["mag.warn"] },
          is: "She believes the player. The bags are packed, the tank is filling, and she owes them one.",
        },
        {
          is: "She has heard about the board and thinks it is funny, mostly. The gyrocopter has been fueled and ready for three days.",
        },
      ],
      look: { as: "courier", gender: "female", hair: "short", color: "orange", dye: "blond" },
      kind: "pistol",
      resist: { stat: 5, level: 4 },
      where: [
        {
          when: { all: ["gyro"], not: ["gyro.past", "gyro.talk"] },
          spot: "camp",
          as: "She is flying, right overhead: only a radio or a shout gets to her",
        },
        { spot: "barge" },
      ],
      phone: { any: ["mag.warn", "gyro"] },
    },
    {
      id: "dobbs",
      name: "Dobbs",
      card: "Shoots for the Magpies",
      is: "the other half: a gunner with a long rifle, a bad back and a crossword",
      voice: "gloomy, precise, right more often than Birdie would like",
      wants: "to stop taking work from people who call him by his first name",
      front: [{ is: "He has not thought the convoy was funny at any point." }],
      look: { as: "nomad", gender: "male", hair: "hat", color: "brown", old: true },
      kind: "smg",
      where: [
        {
          when: { all: ["gyro"], not: ["gyro.past", "gyro.talk"] },
          spot: "camp",
          as: "He is leaning out of the gyrocopter with the rifle",
        },
        { spot: "barge" },
      ],
    },
  ],

  spots: [
    {
      id: "afterlife",
      name: "The Afterlife",
      placeKey: "b1",
      why: "Trace Santiago is in the back room, and the odds are on the wall.",
      now: [
        {
          is: "A chalkboard over the end of the bar lists the hired crews of the Upper Marina with odds beside them. Three have a line through them. Odds keeps it, and people drift over to look at it and drift off again.",
        },
        {
          is: "Behind the bar, past the ice machine, is a back room with a cot, two screens and Trace Santiago with his leg up.",
        },
        {
          when: { all: ["nat.with"] },
          is: "Half the room had friends in those crews. If they see who Nat is, this goes very badly.",
        },
      ],
    },
    {
      id: "garage",
      name: "Bishop’s garage",
      placeKey: "b14",
      room: {
        name: "Bishop’s garage",
        kind: "workshop",
        light: "white",
        walls: "brick",
        state: "ruined",
        things: ["bench", "bike", "lockers", "drums"],
      },
      open: { all: ["trace.meet"] },
      why: "The first crew died here: Bishop’s, three nights ago.",
      now: [
        {
          is: "A garage two doors down from Ruggels Way Surplus, with tape across it that nobody has respected. Bishop and two others died here on the first night. The bodies are gone. The floor, the benches and the motorbike are as they were.",
        },
      ],
    },
    {
      id: "container",
      name: "The Vesper crew’s container",
      placeKey: "h5",
      room: {
        name: "The Vesper crew’s container",
        kind: "den",
        light: "lamps",
        walls: "metal",
        state: "filthy",
        things: ["table", "bunks", "fridge"],
      },
      open: { all: ["trace.meet"] },
      why: "The second crew died here, a night after the first.",
      now: [
        {
          is: "Third level up, a container with curtains. The three who called themselves Vesper lived here and died around their own table. Across the gangway an old woman, Ume, is shelling beans on a stool and watching.",
        },
      ],
    },
    {
      id: "doc",
      name: "Dead Reckoning",
      placeKey: "d5",
      open: { any: ["trace.meet"] },
      why: "The ripperdoc here has all nine bodies in her cold locker.",
      now: [
        {
          is: "Nine people in a locker built for four: Bishop’s crew, Vesper, and the Kettle Street crew from the night before last. Doc has not been paid for any of it.",
        },
      ],
    },
    {
      id: "ledger",
      name: "The Ledger",
      placeKey: "c6",
      open: { any: ["low.name", "low.rings"] },
      why: "Lowball does business from a table here.",
      now: [
        {
          when: { not: ["lowball.out"] },
          is: "Lowball has the corner table, a second glass already poured, and a bag under the chair that he keeps touching with his foot.",
        },
      ],
    },
    {
      id: "tents",
      name: "The tents under the N54",
      placeKey: "d2",
      ground: {
        at: "camp",
        light: "dark",
        walls: "concrete",
        state: "ruined",
        weather: "dry",
        things: ["shelter", "fire", "tent", "scrap"],
      },
      open: { any: ["garage.ash", "nat.found", "low.offer"] },
      why: "Whoever stood in that garage door walked in from here.",
      now: [
        {
          is: "Sixty people live in tents and tarpaulin at the foot of the broken tower, round a pot that never comes off the fire. Mother Corrie runs it. There is a gray ash over everything that gets into the seams of your boots.",
        },
        {
          when: { all: ["nat.found"], not: ["nat.with", "nat.out"] },
          is: "Nat is in the old ticket hall behind the tents, sitting on a counter and doing something slow and careful to the joint of her left hand.",
        },
      ],
    },
    {
      id: "barge",
      name: "The Magpies’ barge",
      placeKey: "b7",
      ground: {
        at: "waterfront",
        light: "lamps",
        walls: "metal",
        state: "worn",
        things: ["drums", "crates", "boat"],
      },
      open: { any: ["board", "garage.book", "low.trick"] },
      why: "The other crew at short odds: two fliers called the Magpies.",
      now: [
        {
          when: { not: ["mags.gone"] },
          is: "A rusty barge at the end of the float homes with a gyrocopter tied down on its roof. Birdie Pell and Dobbs live aboard and are both in.",
        },
        {
          when: { all: ["mags.gone"] },
          is: "The barge has burned down to the waterline. The gyrocopter is a shape on the bottom. A neighbor saw people come down the walkway with a crate of beer.",
        },
      ],
    },
    {
      id: "bay",
      name: "The loading bay at Ionic",
      placeKey: "l3",
      open: { any: ["low.offer", "ume.saw", "low.trick"] },
      why: "Hardhat’s crew have shut themselves in here.",
      now: [
        {
          when: { not: ["crew.won"] },
          is: "The old factory’s loading bay, behind steel doors two stories high, in the half of the building nobody lives in. Sandbags, floodlights, new cameras, a turret under a sheet. Hardhat’s crew have made a fort of it with one good way in.",
        },
        {
          when: { all: ["bay.join"] },
          is: "The player has been let inside and given a post and a folding chair.",
        },
        {
          when: { all: ["crew.won"] },
          is: "What is left of the fight is still all over the floor. Nobody has come for it.",
        },
      ],
    },
    {
      id: "camp",
      name: "The road into Aldecaldo Camp",
      placeKey: "v1",
      open: { all: ["nat.with"] },
      why: "Nat will be safe behind that gate, and Trace’s people will take his word.",
      now: [
        {
          when: { all: ["nat.with"] },
          is: "The last half mile is open road under the dam, with the camp’s lights at the end of it and Aldecaldo guards on the gate.",
        },
      ],
    },
  ],

  steps: [
    // The Afterlife.
    {
      id: "trace.meet",
      what: "hear from Trace Santiago what he knows",
      at: "afterlife",
      with: "trace",
      says: "Bishop’s crew went first, in their garage on Ruggels Way. Then the three who called themselves Vesper, in their container at the Precipice. Then the Kettle Street crew, the night before last. A blade each time, nothing taken. The bodies all went to Doc at Dead Reckoning. He gives them a drone to carry, so he can see.",
      note: "Three crews, killed with a blade, nothing taken. Bishop’s at their garage on Ruggels Way, Vesper in a container at the Precipice, then Kettle Street. Doc at Dead Reckoning has the bodies.",
    },
    {
      id: "trace.still",
      what: "look at the picture he has",
      with: "trace",
      needs: { all: ["trace.meet"] },
      says: "One frame off a yard camera, blurred: a tall figure in the garage doorway, more metal than skin, a long blade held down by the leg. It is from the first night. There is no picture from the other two, and he has to be asked before he says so.",
      note: "The one picture of the killer, tall and more metal than skin, is from the first night only.",
    },
    {
      id: "board",
      what: "ask Odds about the board, and who is next",
      with: "odds",
      says: "Hardhat’s crew are evens. They have gone to ground and nobody will say where. The Magpies, two fliers on a barge by the float homes, are at two to one. Odds adds that somebody has put a good deal of money on the Magpies.",
      note: "Next on the board: Hardhat’s crew, who have gone to ground, and the Magpies, two fliers on a barge by the Marina FloatHomes.",
    },
    {
      id: "low.name",
      aim: "You find the connection between the three crews.",
      what: "find out what the three crews had in common",
      at: "afterlife",
      with: "odds",
      roll: { dv: 13 },
      miss: {
        risk: "Somebody could sell your question before you get an answer.",
        says: "A woman at the bar offers to buy the next round. While you wait for it she sends somebody the three names and a picture of the back of your head.",
      },
      another: [
        {
          via: "press",
          plan: {
            label: "Offer the regulars a protected tip line.",
            words: "I give the crews’ old drinking partners a private tip line.",
          },
          risk: "A source might put your handle on a public channel.",
          says: "The tip comes in on the bar jukebox. A dozen people turn to see who answers. You get the name anyway.",
          gets: true,
          sets: ["afterlife.line"],
        },
        {
          via: "market",
          plan: {
            label: "Follow the crews’ spending money.",
            words: "I ask my suppliers which tabs the three crews cleared on the same night.",
          },
          risk: "A supplier could name you to the people paying the tabs.",
          says: "A message comes back with two words. “Who’s asking?” Under it is your own business card.",
        },
        {
          via: "neighbors",
          plan: {
            label: "Start with the people who clear the tables.",
            words: "I ask around among the barbacks about the crews’ last big night out.",
          },
          risk: "A barback could send your description upstairs.",
          says: "The kid with the rag offers to get his boss. You lose him behind the ice machine. Two bouncers come out.",
        },
      ],
      says: "All three paid off what they owed the bar on the same day last month, in the same new bills. They had all been working for a fixer called Lowball, who keeps a table at the Ledger and has not been in since.",
      note: "All three crews were paid by the same fixer in the same week last month: Lowball, who keeps a table at the Ledger.",
      hint: "Somebody at The Afterlife will know what those three crews had in common. Odds knows who pays whom.",
    },

    // The first scene.
    {
      id: "garage.guns",
      aim: "You piece together who fired first in the garage.",
      what: "work out how the fight in the garage went",
      at: "garage",
      roll: { dv: 13 },
      miss: {
        risk: "The neighbors could mistake you for the cleanup crew.",
        says: "The next bay opens a hand’s width. A boy feeds the end of a broom through it and sweeps the loose brass over the drain.",
      },
      another: [
        {
          via: "tactical",
          plan: {
            label: "Read the crossing lines of fire.",
            words: "I chart the angles of fire from the holes in the garage walls.",
          },
          risk: "You might be visible from the firing position.",
          says: "There’s a flash from the opposite roof. On your way out you find a laser dot on your sleeve.",
        },
        {
          via: "reconstruct",
          plan: {
            label: "Work backward from the holes in the wall.",
            words: "I reconstruct the shooting with string through the bullet holes.",
          },
          risk: "A passerby could film the reconstruction.",
          says: "The lines meet in one spot. A delivery rider waits for you to finish, takes a wide shot and rides away.",
          gets: true,
        },
      ],
      says: "The crew fired first, all three, everything they had, at one person standing in the doorway. The bullet holes are all on that side and there are none coming back. Whoever it was stood there, took it, and then walked in.",
      note: "Bishop’s crew shot first, all of them, at one person in the doorway who then walked through it.",
      hint: "The garage on Ruggels Way has not been cleaned up. How a fight went is written on the walls.",
    },
    {
      id: "garage.chrome",
      what: "look at what was left behind in the garage",
      at: "garage",
      says: "A good pistol on the bench, cash in a jar, a motorbike worth more than the garage. And three working implants in a tray where the body crew left them, still blinking.",
      note: "In the garage the dead crew’s chrome was still working.",
    },
    {
      id: "garage.book",
      aim: "You find the job Bishop was working on.",
      gain: "evidence",
      what: "find out what Bishop had been working on",
      at: "garage",
      roll: { dv: 13 },
      miss: {
        risk: "Bishop’s accounts may still be on somebody’s watch list.",
        says: "A second cursor moves across the screen and underlines your address in red. The account closes before you can read the entry.",
        sets: ["ledger.copy"],
      },
      another: [
        {
          via: "company",
          plan: {
            label: "Look for duplicate invoices.",
            words: "I match the garage invoices against the supplier returns.",
          },
          risk: "The supplier could flag the account.",
          says: "A tinny voice thanks you for reporting the discrepancy. The account freezes.",
        },
        {
          via: "research",
          plan: {
            label: "Compare dates against your prep.",
            words: "I cross-reference my notes with the garage’s old delivery dates.",
          },
          risk: "A records clerk could copy the request.",
          says: "You get the split on a carbon copy. The clerk keeps the top sheet with your signature.",
          gets: true,
          sets: ["ledger.copy"],
        },
      ],
      says: "Bishop kept accounts, in pencil, in the back of a parts catalog. A month ago: “L., convoy, Route 9.” The money is split four ways: Bishop, Vesper, Kettle Street, Magpies. Under it Bishop has written “kids??” and gone over it until the paper tore.",
      note: "Bishop’s accounts: a month ago four crews split the money for “L., convoy, Route 9”. Bishop, Vesper, Kettle Street and the Magpies.",
      hint: "Bishop was careful with money. There will be accounts somewhere in that garage.",
    },
    {
      id: "garage.ash",
      what: "find where whoever stood in the doorway came from, or went",
      at: "garage",
      roll: { dv: 13 },
      miss: {
        risk: "One draft through here could scatter what’s left.",
        says: "The roll-up door bangs once in its track. A gray line peels off the floor and sails out under it.",
      },
      says: "Outside the door are prints with no tread: bare metal feet, and a fine gray ash in them. There is one place near here with ash like that, the ground under the broken N54 tower.",
      note: "The killer in the doorway left gray ash behind. It comes from the ground under the old N54 tower.",
      hint: "Somebody that heavy leaves a trail. Try outside the garage door.",
    },

    // The second.
    {
      id: "can.table",
      what: "look at the table they died at",
      at: "container",
      says: "Three dead, and seven bottles open on the table. The chairs are pulled in close. Three guns are still hung up by the door, and the door has not been forced.",
      note: "Vesper let their killers in and gave them beer. Seven bottles, for three people.",
    },
    {
      id: "can.chrome",
      aim: "You learn what hit the crew before the blade.",
      what: "work out what happened to them before the blade",
      at: "container",
      roll: { dv: 13 },
      miss: {
        risk: "Powering up the room could light the whole gangway.",
        says: "Every socket spits a blue spark at once. Outside, people start banging on the wall in the dark.",
      },
      another: [
        {
          via: "scan",
          plan: {
            label: "Read the fault on the dead implants.",
            words: "I use my Techscanner to compare the last faults on the chrome.",
          },
          risk: "A diagnostic ping could wake the emergency beacon.",
          says: "A red diode winks on. The next one starts blinking in time with it. A voice asks for the name of the responding unit.",
        },
        {
          via: "rig",
          plan: {
            label: "Isolate one circuit by hand.",
            words: "I rig a separate feed for one of the dead implants.",
          },
          risk: "Someone may hear the last instant on the speaker.",
          says: "For a second the room plays back the sound of everybody’s chrome going down. A neighbor starts shouting for help.",
          gets: true,
        },
      ],
      says: "Every light, screen and lock in the room died at the same moment, from the middle of the table outward. A pulse went off, set down among the bottles. Their chrome went with it, and the blade came afterwards, to people who could not stand up.",
      note: "Something burned out all the chrome in Vesper’s container at once. The blade came after.",
      hint: "Something is wrong with everything electric in Vesper’s container at the Precipice.",
    },
    {
      id: "ume.saw",
      what: "get Ume to say what she saw",
      with: "ume",
      roll: { resists: true },
      miss: {
        risk: "Ume might decide you only came to take something.",
        says: "She puts the bowl of beans in your hands. By the time you work out what to say, she’s brought out another bowl. This one’s empty, too.",
      },
      says: "Four of them came up the stairs, laughing, with a crate of beer. One was a great big boy who said excuse me. One had a yellow helmet under her arm, like the people who come to take buildings down. They left without the beer, and they were not laughing.",
      note: "Ume saw four people go in with a crate of beer that night. One carried a yellow site helmet.",
      hint: "Ume sits across the gangway from Vesper’s door all day. She wants something done about that room.",
    },
    {
      id: "ume.room",
      what: "clean the room out, or say something over the three of them, for Ume",
      at: "container",
      with: "ume",
      says: "It takes a while. Ume watches all of it. When it is done she puts the beans down and tells it: four of them, laughing, with a crate of beer. A big polite boy. A woman with a yellow helmet under her arm.",
      note: "Ume saw four people go in with a crate of beer that night. One carried a yellow site helmet.",
      needs: { not: ["ume.saw"] },
      sets: ["ume.saw"],
    },

    // The bodies.
    {
      id: "doc.cuts",
      what: "get Doc to show them the bodies and say what she makes of it",
      with: "doc",
      roll: { dv: 13 },
      miss: {
        risk: "Doc could close the locker on you.",
        says: "Doc counts the steel trays out loud, then counts the names on the release slip. Yours isn’t there. She pockets the key.",
      },
      says: "“Two different people did this, didn’t anybody tell you?” Bishop’s three have one cut each, from somebody very strong who has done it before. The other six were hacked at, by three or four different hands, after their chrome was already dead. Somebody was copying.",
      note: "Doc: two different killers. Bishop’s crew had one clean cut each. The other six were hacked at by several people, after their chrome was dead.",
      hint: "Doc at Dead Reckoning has had all nine of them on her table. She will have an opinion.",
    },
    {
      id: "doc.leg",
      what: "ask her about Trace’s leg, or notice her looking at the drone",
      with: "doc",
      needs: { all: ["doc.cuts"] },
      says: "She put that frame on him herself. A month ago, not three nights. It was a heavy round, off a vehicle gun. He came in on the back of a Nomad’s truck and cried the whole time, and it was not about the leg.",
      note: "Trace’s leg is a month old. Doc took a heavy round out of it, and he came in on a Nomad truck.",
      hint: "Doc knows Trace, and not from this week.",
    },

    // What it adds up to.
    {
      id: "two",
      what: "put it to Trace that there are two different killers",
      with: "trace",
      needs: { some: [2, TWO_HANDS] },
      says: "He goes quiet, then very fast. If somebody is copying the first one, they want the other two pinned on her. So who gains by those crews being dead? Who had to know where they all lived, and get let in?",
      note: "Two killers. One did Bishop’s crew. Somebody else did the others and dressed it up to match.",
    },
    {
      id: "trace.truth",
      what: "press Trace on the convoy, or on his leg",
      with: "trace",
      needs: { any: ["doc.leg", "nat.hear", "mag.log"] },
      roll: { resists: true },
      miss: {
        risk: "Trace might pull the plug on the interview.",
        says: "The little red dot on the drone goes out. Trace keeps rubbing his leg. You get thirty seconds of room tone.",
      },
      says: "He rode with the Jodes for a week and filmed it. It was beautiful, so he put it on the air the night before they moved: the trucks, the kids, the road sign behind them. Route 9. He was in the third truck when the crews came. He has not told anybody.",
      note: "Trace’s own broadcast showed which road the Jodes convoy was taking. That is how the crews found it.",
      hint: "Trace does not like talking about the Jodes. Ask him to his face.",
    },
    {
      id: "trace.owns",
      what: "talk Trace into saying it himself, on the air or to Nat",
      with: "trace",
      needs: { all: ["trace.truth"] },
      roll: { resists: true },
      miss: {
        risk: "Push and Trace could lose trust in you as well as pulling his voice off the record.",
        says: "Trace plays your question back through the drone. It sounds like an accusation. He deletes it in front of you.",
        sets: ["trace.cut"],
      },
      says: "There is a long pause with an ice machine in it. Then he says yes. If it is his story, he had better be in it.",
      note: "Trace will say on the air that he gave the convoy away.",
    },

    // The fixer.
    {
      id: "low.offer",
      what: "hear what Lowball has to say about it",
      with: "lowball",
      says: "He is so glad they called. One woman did all of this: Nat, a Nomad, more machine than anything, last seen in the ash round the N54. There is 2,000eb in it for whoever puts her down, no questions. If they would like company, Hardhat’s crew are waiting for her in the loading bay at the old Ionic building, and could use the help.",
      note: "Lowball offers 2,000eb for a Nomad called Nat, dead. He says she is somewhere round the N54, and that Hardhat’s crew are waiting for her in the loading bay at the old Ionic building.",
    },
    {
      id: "low.convoy",
      what: "get Lowball to say what the crews did for him",
      with: "lowball",
      needs: { any: ["garage.book", "nat.hear", "mag.log", "trace.truth"] },
      roll: { resists: true },
      miss: {
        risk: "Lowball could let the whole bar know you’re asking.",
        says: "Lowball holds up a finger. The music stops. “Sorry, the people in back didn’t catch that.”",
      },
      says: "A Jodes convoy on Route 9, carrying water filters that the people upstairs at Continental Brands had already sold to somebody else. It was going to be a robbery. Nineteen people died. He says nineteen as if he had been trying not to know it.",
      note: "Lowball hired four crews to rob a Jodes Nomad convoy for Continental Brands. Nineteen people died.",
      hint: "Lowball paid for whatever happened on Route 9. He can be made to say so.",
    },
    {
      id: "low.tells",
      what: "make Lowball give up who killed the other two crews",
      with: "lowball",
      at: "ledger",
      needs: { all: ["low.convoy"], any: ["two", "ume.saw", "bay.lockers"] },
      roll: { resists: true },
      miss: {
        risk: "He might find the microphone before you get a name.",
        says: "He looks right into the lens and starts listing his favorite soups. By the fifth one the table behind him is empty.",
      },
      says: "Upstairs got nervous when Bishop died. They wanted nobody left who could say who sent them. Hardhat’s crew took the job, and the picture of the woman in chrome made it easy. The Magpies are next. He says it into his glass, with the drone a foot away.",
      note: "Lowball, with Trace’s drone listening: he paid Hardhat’s crew to kill the others, copy the first killing and let Nat take the blame.",
      hint: "Lowball knows who came for Vesper and Kettle Street. He will only say it across a table.",
    },
    {
      id: "low.trick",
      what: "ring Lowball pretending to be one of Hardhat’s crew",
      with: "lowball",
      needs: { any: ["two", "ume.saw", "bay.lockers"] },
      roll: { dv: 15 },
      miss: {
        risk: "Lowball might recognize a fishing call.",
        says: "He says the right name for the wrong person, waits, and hangs up. He knows somebody is fishing.",
      },
      says: "“Is it done? No? Then why are you ringing me? The fliers, then the Media, then her. In that order, and beer for the fliers, it worked before.” Every word of it is on Trace’s drone.",
      note: "On the phone, thinking he had Hardhat’s crew: Lowball ordered the Magpies killed next, then Trace, then Nat. Trace has it recorded.",
      hint: "Lowball does not know what everybody in Hardhat’s crew sounds like.",
    },

    // The tents.
    {
      id: "toll.past",
      what: "get past the two Scavvers without paying: talk them round, face them down or slip by",
      at: "tents",
      needs: { all: ["toll"], not: ["toll.paid", ...TOLL_DONE] },
      roll: { dv: 13 },
      says: "The lamp on the pole swings out of the way. They will be back tomorrow for somebody else.",
      miss: {
        risk: "You’ll make it through, but they might make a show of you.",
        says: "They get by in the end, a good while later and a good deal less dignified, with the pair of them laughing.",
        gets: true,
      },
    },
    {
      id: "toll.paid",
      what: "pay the two Scavvers what they ask",
      with: "wick",
      at: "tents",
      needs: { all: ["toll"], not: ["toll.past", ...TOLL_DONE] },
      costs: 50,
      says: "Wick counts it twice, calls them friend twice, and swings the lamp out of the way.",
      sets: ["toll.past"],
    },
    {
      id: "tents.trust",
      what: "be of use here: cook, carry, mend, treat somebody, bring something, or see the Scavvers off",
      at: "tents",
      with: "corrie",
      says: "By the end of it Mother Corrie has stopped watching the player’s hands. She says a woman came in from the road a month ago with half her arm hanging off and has kept the Scavvers out ever since. Brought their food back, too. She says she is in the ticket hall, and that if this is trouble it can go back where it came from.",
      note: "The people in the tents are hiding Nat, who has kept the Scavvers off them. She is in the old ticket hall.",
      sets: ["nat.found"],
    },
    {
      id: "tents.push",
      what: "get it out of the people here where the woman in chrome is",
      at: "tents",
      with: "corrie",
      needs: { not: ["nat.found"] },
      roll: { resists: true },
      miss: {
        risk: "Word could run ahead of you down the line.",
        says: "Three tents down, somebody repeats your question word for word. A zipper closes. Then another.",
      },
      says: "Somebody’s eyes go to the old ticket hall, and that is enough. Nobody offers them soup.",
      note: "The woman in chrome sleeps in the old ticket hall behind the tents.",
      sets: ["nat.found"],
      hint: "The people in the tents under the N54 know who has been keeping the Scavvers away.",
    },

    // The woman in the picture.
    {
      id: "nat.hear",
      what: "hear Nat out",
      with: "nat",
      says: "Nineteen people on Route 9, and she was under one of the trucks for a day. She found Bishop first and stood in his doorway and asked who sent him. They shot. So. She has been asking since, quietly, and nobody she asks has a name for her. She has never heard of Vesper. She has not left the tents in two nights, and sixty people can say so.",
      note: "Nat is the last of a Jodes convoy, nineteen dead. She killed Bishop’s crew when they opened fire. She did not kill the other two, and sixty people in the tents can say so.",
      sets: ["nat.found"],
    },
    {
      id: "nat.with",
      what: "talk Nat into coming in to the Aldecaldo Camp and telling it on camera",
      with: "nat",
      needs: { all: ["nat.hear"], not: ["nat.told"] },
      roll: { resists: true },
      miss: {
        risk: "Nat could see the camera as a threat.",
        says: "Nat takes a long look at the lens. “Who gets to turn that off?” She waits for an answer. Then she walks out of frame.",
      },
      says: "She looks at the little drone for a while. Then she gets down off the counter and picks up a bag that has been packed for a month.",
      note: "Nat will tell it on camera, at the Aldecaldo Camp in Santo Domingo, if they can get her there.",
      hint: "Trace’s family would take Nat in at the Aldecaldo Camp. She has to want to go.",
    },
    {
      id: "nat.shown",
      what: "show Nat who is really behind it, so that she comes in and tells it",
      with: "nat",
      needs: { all: ["nat.hear"], any: PROOF, not: ["nat.with"] },
      says: "She goes through it once. She does not ask how they got it. She says that if it can be said out loud, with proof, then that is better than what she was going to do. She gets her bag.",
      note: "Nat will tell it on camera, at the Aldecaldo Camp in Santo Domingo, if they can get her there.",
      sets: ["nat.with"],
    },
    {
      id: "nat.told",
      what: "tell Nat that Trace’s own broadcast gave the convoy away",
      with: "nat",
      needs: { all: ["nat.hear", "trace.truth"] },
      final: true,
      says: "She turns and looks into the lens, close, for as long as it takes. If Trace has already promised to say it himself, she nods once. If he has not, she tells him he will, on the air, in his own words, or she will come and hear them in person.",
      note: "Nat knows that it was Trace who gave away the road.",
    },
    {
      id: "nat.name",
      what: "give Nat Lowball’s name and let her go after him",
      with: "nat",
      needs: {
        all: ["nat.hear"],
        any: ["low.offer", "low.name", "low.convoy"],
        not: ["lowball.out"],
      },
      final: true,
      says: "She says it over to herself, once, to be sure she has it. Then she thanks them, which seems to cost her something, and goes out by the back. She does not run.",
      ends: "hers",
    },
    {
      id: "nat.sold",
      what: "tell Lowball where Nat is, and take his money",
      with: "lowball",
      needs: { all: ["low.offer"], any: ["nat.found"], not: ["nat.out"] },
      final: true,
      says: "He says they have done the city a kindness. He is already dialing somebody else.",
      ends: "sold",
    },

    // The fort.
    {
      id: "bay.join",
      what: "go in as a friend and stand watch with Hardhat’s crew",
      at: "bay",
      with: "hardhat",
      needs: { not: ["bay.caught", "crew.over"] },
      says: "She shakes hands and means it. There is coffee. They get a post by the big doors and a folding chair, and a look at every corner of the place but one: a row of gray lockers at the back, which everybody walks round.",
      note: "Hardhat’s crew have let you into the loading bay. There is a row of lockers they walk round.",
    },
    {
      id: "bay.lockers",
      what: "get a look in the gray lockers at the back of the bay",
      at: "bay",
      roll: { dv: 15 },
      miss: {
        risk: "A trip wire could give you away to the whole bay.",
        says: "The locker door has a wire on it, and a bell on the wire. It is quite a small bell. Everybody hears it.",
        sets: ["bay.caught"],
      },
      says: "A pulse projector the size of a lunchbox, wrapped in a towel. A long blade, badly cleaned. Six agents that do not belong to anybody here, and one of them has a picture on it of three people outside a container with curtains.",
      note: "In Hardhat’s lockers: a pulse projector, a long blade, and phones belonging to Vesper and Kettle Street. Trace has pictures.",
      hint: "Whoever used a pulse on those crews still has the thing somewhere. Hardhat’s crew have shut themselves in at the old Ionic building.",
    },
    {
      id: "bull.talks",
      what: "get Bullhorn to say what she is not saying",
      with: "bullhorn",
      needs: { any: ["bay.join", "ume.saw", "two", "bay.lockers"], not: ["bay.caught"] },
      roll: { resists: true },
      miss: {
        risk: "Bullhorn might decide the risk is all hers.",
        says: "Bullhorn asks for the address they’ll put her up at after you leave. She watches you look for one.",
      },
      says: "She carried the beer up. That was her whole job, to be loud and carry the beer. She did not know until the lights went. She says all of it, names and who paid, and that she wants to go now, please, and is there somewhere. Trace has a cot and a door that locks.",
      note: "Bullhorn, of Hardhat’s crew, was there for both killings and will say so on camera. She is hiding with Trace at The Afterlife.",
      hint: "One of Hardhat’s crew is not sleeping. Somebody could talk to her on her own.",
    },
    {
      id: "bay.accuse",
      what: "tell Hardhat to her face that they know",
      with: "hardhat",
      needs: {
        any: ["ume.saw", "bay.lockers", "bull.talks", "low.trick", "low.tells"],
        not: ["bay.caught", "road", "crew.over"],
      },
      final: true,
      says: "She takes the helmet off, looks into it, and puts it back on. She asks how much the Media is paying.",
      sets: ["bay.caught"],
    },

    // The barge.
    {
      id: "mag.warn",
      what: "warn the Magpies who is coming for them",
      with: "juno",
      needs: { not: ["mags.gone"] },
      says: "Birdie laughs, and then sees that Dobbs has not. They were on Route 9: they flew ahead and called the trucks. Nobody said there were kids. They will be gone by dark, and they will not be taking any more calls from Lowball.",
      note: "The Magpies flew for the crews on Route 9. They have been warned, and are clearing out.",
    },
    {
      id: "mag.log",
      what: "get the Magpies to hand over what they have from Route 9",
      with: "juno",
      needs: { all: ["mag.warn"] },
      roll: { resists: true },
      miss: {
        risk: "The Magpies could lock down their copy.",
        says: "Birdie holds the memory chip between two fingers. She slips it into a flight suit pocket and snaps every fastener on the way down.",
      },
      says: "The gun camera. Dobbs kept the file and has not been able to watch it. There is the whole of it from above, and at the start Lowball’s voice on the radio, reading the road off somebody’s broadcast, and the Continental Brands trucks waiting to load.",
      note: "The Magpies’ gun camera has the whole raid: Lowball’s voice giving the road, and Continental Brands trucks waiting for the cargo.",
      hint: "A gunship keeps its film. The Magpies were on Route 9.",
    },

    // The way home.
    {
      id: "gyro.past",
      what: "get Nat off the open road before the gunner finds the range",
      at: "camp",
      needs: { all: ["gyro"], not: ["gyro.talk"] },
      roll: { dv: 15 },
      miss: {
        risk: "You’ll reach cover, but Nat could catch a round.",
        says: "You make it. So does Nat, with a hole through her that was meant for you.",
        gets: true,
        sets: ["nat.hurt"],
      },
      says: "Under the dam’s pipes, where nothing with a rotor can follow. It circles twice and goes looking for somebody easier.",
    },
    {
      id: "gyro.talk",
      what: "get through to the Magpies and tell them who they are really working for",
      at: "camp",
      with: "juno",
      needs: { all: ["gyro"], not: ["gyro.past"], any: ["ume.saw", "two", ...PROOF] },
      roll: { resists: true },
      miss: {
        risk: "Your transmission could give the gunner a fix.",
        says: "Somebody reads your last three words back to you. Half a breath later the road spits gravel between your boots.",
      },
      says: "There is a lot of static, and then Dobbs’s voice, not Birdie’s, asking how they know. And then the engine note changing as it turns away.",
    },
    {
      id: "camp.air",
      what: "bring Nat in through the gate and put her in front of Trace’s camera",
      at: "camp",
      needs: { all: ["nat.with", "road.clear"] },
      says: "The gate goes up when the drone says whose cousin it belongs to. Somebody brings Nat a chair and a blanket and something hot, and does not ask her anything. Then a small red light comes on.",
      ends: "aired",
    },
    {
      id: "trace.file",
      what: "give Trace the story with what they have, and leave Nat out of it",
      with: "trace",
      needs: { some: [2, [...PROOF, "two"]], any: PROOF, not: ["nat.with"] },
      final: true,
      says: "He asks twice if they are sure. Then the drone lands on the player’s shoulder, light as a coin, and he starts to talk.",
      ends: "filed",
    },
  ],

  events: [
    {
      id: "toll",
      at: "tents",
      is: "Two Scavvers step out of a doorway before the tents, one with a lamp on a pole and one with a boat hook. The one with the lamp, Wick, says it is 50eb to walk down this street, friend, or something worth that.",
      threat: { who: "wick", over: "walking past without paying the toll" },
      until: { any: ["toll.past", ...TOLL_DONE] },
    },
    {
      id: "low.rings",
      when: { from: 1, not: ["low.offer", "lowball.out"] },
      is: "The player’s agent rings: a number they do not know, a warm voice that knows their name. It is Lowball. He has heard who they are working for, he is sick about what happened to those crews, and he would like to buy them a drink at the Ledger or have a word right now.",
      note: "Lowball, a fixer, rang you about the killings. He keeps a table at the Ledger.",
    },
    {
      id: "tail",
      when: { heat: 3, not: ["bay.join", "bay.caught", "road", "crew.over"] },
      is: "Two people have been behind the player for three corners and have stopped pretending otherwise: a thin one with a green mohawk and a very big one with clean boots. The big one says sorry, but they have been asking a lot of questions, and it would be better if they went home now.",
      threat: { who: "sledge", over: "carrying on asking about the dead crews" },
    },
    {
      id: "mags.gone",
      when: { from: 2, not: ["mag.warn", "crew.over", "low.trick", "gyro", "nat.with"] },
      is: "It is all over the player’s agent, and Trace has it a second sooner: the Magpies’ barge is burning on the water by the float homes. Both of them are dead. A blade again, says everybody, and it is on the board already.",
      note: "The Magpies are dead, and their barge is burned. That is four crews.",
      sets: ["juno.out", "dobbs.out"],
    },
    {
      id: "nat.night",
      at: "bay",
      when: { since: ["bay.join", 1], not: ["nat.hear", "nat.out", "crew.over", "bay.caught"] },
      is: "The floodlights go out one at a time. Something heavy lands on the roof of the bay and walks across it, not hurrying. Then Nat is standing in the middle of the floor, all bare metal, a long blade held down by her leg. She says she only wants a name. Hardhat is already shouting to shoot.",
      threat: { who: "nat", over: "raising a weapon to her" },
      until: { any: ["nat.hear", "hunt.over", "crew.over"] },
    },
    {
      id: "bay.turn",
      at: "bay",
      when: { all: ["bay.caught"], not: ["crew.won"] },
      is: "The big doors come down. Hardhat says it is nothing personal: they were always going to need somebody lying next to the woman in chrome to make it look right.",
      fight: "crew",
      until: { any: ["crew.won", "crew.calm"] },
      threat: { who: "hardhat", over: "coming back into the bay" },
    },
    {
      id: "road",
      at: "camp",
      when: { all: ["nat.with"], not: ["crew.won"] },
      is: "Half a mile short of the gate a truck is parked across the road with its lights on full. Hardhat is sitting on the hood in her yellow helmet with a rifle across her knees. She says she will take it from here.",
      fight: "road",
    },
    {
      id: "gyro",
      at: "camp",
      when: {
        all: ["nat.with"],
        any: ["crew.won", "road.over"],
        not: ["mag.warn", "mags.gone", "juno.out"],
      },
      is: "An engine note over the dam, and then a searchlight. The Magpies’ gyrocopter comes in low behind them with Dobbs leaning out of it, and the first shot takes a piece out of the road a yard from Nat. Lowball has found somebody else to send.",
      until: { any: ["gyro.past", "gyro.talk"] },
    },
  ],

  fights: [
    {
      id: "toll",
      who: [{ who: "wick" }, { who: "hook" }],
      wants: "rob",
      crowd: "few",
      at: "tents",
      beside: [{ when: { all: ["nat.with"] }, who: "nat" }],
    },
    {
      id: "tail",
      who: [{ who: "sledge" }, { who: "spanner" }],
      wants: "beat",
      crowd: "few",
      beside: [{ when: { all: ["nat.with"] }, who: "nat" }],
    },
    {
      id: "hunt",
      who: [{ who: "nat" }],
      wants: "kill",
      crowd: "empty",
      beside: [{ when: { all: ["bay.join", "nat.night"], not: ["bay.caught"] }, who: "hardhat" }],
    },
    {
      id: "crew",
      who: [
        { who: "hardhat" },
        { who: "spanner" },
        { who: "sledge" },
        { when: { not: ["bull.talks"] }, who: "bullhorn" },
      ],
      wants: "kill",
      crowd: "empty",
      at: "bay",
      beside: [
        { when: { all: ["nat.with"] }, who: "nat" },
        { when: { all: ["nat.night", "nat.hear"] }, who: "nat" },
      ],
    },
    {
      id: "road",
      who: [
        { who: "hardhat" },
        { who: "spanner" },
        { who: "sledge" },
        { when: { not: ["bull.talks"] }, who: "bullhorn" },
      ],
      wants: "kill",
      crowd: "empty",
      at: "camp",
      beside: [{ when: { all: ["nat.with"] }, who: "nat" }],
    },
    {
      id: "fixer",
      who: [{ who: "lowball" }],
      wants: "beat",
      crowd: "few",
    },
    {
      id: "fliers",
      who: [{ who: "juno" }, { who: "dobbs" }],
      wants: "beat",
      crowd: "empty",
      at: "barge",
    },
  ],

  returns: [
    {
      when: { any: ["afterlife.line"] },
      place: {
        spot: "afterlife",
        sight: "Your private tip line is still in the jukebox index, between two drinking songs.",
      },
    },
    {
      when: { any: ["ledger.copy"] },
      place: {
        spot: "garage",
        sight: "Somebody has run a red line under your name in the requests for Bishop’s accounts.",
      },
    },
    {
      when: { any: ["bay.caught"] },
      place: {
        spot: "bay",
        sight:
          "The bell on the locker has a friend now. A thin wire runs from it to the loading doors.",
      },
    },
    {
      when: { any: ["trace.cut"] },
      person: {
        who: "trace",
        call: "I owe you an answer about the convoy. You’ll have to leave the recorder at home.",
        cost: "Trace remembers being put on the spot about the convoy.",
      },
    },
    {
      when: { any: ["nat.hurt"] },
      person: {
        who: "nat",
        call: "They gave me the round in a paper cup. You ought to see the size of it. Come by?",
      },
    },
    {
      endings: ["aired"],
      place: {
        spot: "afterlife",
        sight: "Somebody has turned the bounty board round and written nineteen names on the back.",
      },
      person: {
        who: "nat",
        call: "I’m taking the long road back to the gate. Want to come along for the first mile?",
      },
    },
    {
      endings: ["filed"],
      place: {
        spot: "afterlife",
        sight: "Four empty hooks mark the outline of the old bounty board.",
      },
      person: {
        who: "trace",
        call: "There’s a gap on the tape where her name ought to go. Somebody’s offering cash for that bit. Can we talk?",
      },
    },
    {
      endings: ["hers"],
      person: {
        who: "nat",
        call: "First morning in years I didn’t need to ask anybody a name. Know anywhere good for breakfast?",
      },
    },
    {
      endings: ["taken"],
      place: {
        spot: "afterlife",
        sight: "A drink stands on the bar under a square of tarpaulin. Nobody picks it up.",
      },
      person: { who: "corrie", call: "I’ve got things of hers here. Will you help me sort them?" },
    },
    {
      endings: ["sold"],
      person: {
        who: "trace",
        call: "I know what Lowball paid. I want to hear what you told yourself it was for.",
      },
    },
    {
      endings: ["cold"],
      person: {
        who: "trace",
        call: "I’m trying to close the file. Can I read you the last paragraph?",
      },
    },
  ],
  endings: [
    {
      id: "aired",
      title: "On the air",
      news: [
        {
          when: { all: ["proof.two"] },
          headline: "The road the Jodes never finished",
          deck: "The only survivor of a Nomad convoy names the fixer who sent the raiders and the corporation that sent him, with proof to match.",
        },
        {
          headline: "The road the Jodes never finished",
          deck: "The only survivor of a Nomad convoy tells it live from the Aldecaldo Camp. Continental Brands denies everything.",
        },
      ],
      over: "Nat told it to the camera, all nineteen names. Trace sent it out live.",
      after: [
        {
          when: { all: ["proof.two"] },
          is: "By morning it is on every screen in the city, with proof. Continental Brands calls it a rogue contractor, then stops taking calls. The raids on the Nomad roads stop with it.",
        },
        {
          when: { any: PROOF, not: ["proof.two"] },
          is: "People believe her. Continental Brands says there is no evidence of any order, and spends a great deal of money saying it.",
        },
        {
          when: { not: PROOF },
          is: "With nothing but her word for it the story runs for a day, and Continental Brands denies all of it. The Nomads heard it. So did Nat, saying it.",
        },
        {
          when: { all: ["trace.owns"] },
          is: "Trace said his part first, before hers: his pictures, their road. It is the only broadcast he has ever made without looking at himself.",
        },
        {
          when: { all: ["nat.told"], not: ["trace.owns"] },
          is: "Trace said his part because Nat was looking at him. She walked away while he was still talking.",
        },
        {
          when: { all: ["trace.truth"], not: ["trace.owns", "nat.told"] },
          is: "Trace left his own part out of it. You know, and he knows you know.",
        },
        {
          when: { all: ["bull.talks"] },
          is: "Bullhorn said hers with the light off and her voice changed. She has a bus ticket and a new first name.",
        },
        {
          when: { all: ["nat.hurt"] },
          is: "The Aldecaldo medics saved Nat’s shoulder. She says it was the good one.",
        },
        {
          when: { not: ["lowball.out"] },
          is: "Lowball’s table at the Ledger is empty, and the bag is gone from under the chair.",
        },
      ],
      pay: [
        {
          when: { all: ["proof.two"] },
          share: 2,
          says: "Trace sold it to three networks and doubled your fee.",
        },
        {
          when: { any: PROOF },
          share: 1.5,
          says: "Trace got more for it than he hoped, and paid you more than he said.",
        },
        { share: 1, says: "Trace paid what he promised." },
      ],
      broker: 1,
      keeps: [
        { who: "trace", by: 2, is: "You got him the story of his life. He answers when you call." },
        { who: "nat", by: 3, is: "You got her to the gate. She says she owes you a road." },
        {
          when: { all: ["bull.talks"] },
          who: "bullhorn",
          by: 2,
          is: "You got her out from under it.",
        },
        {
          when: { all: ["mag.warn"] },
          who: "juno",
          by: 2,
          is: "You warned them. That is worth a flight.",
        },
        {
          when: { any: ["tents.trust"] },
          who: "corrie",
          by: 1,
          is: "There is a bowl for you at the tents.",
        },
      ],
      leaves: [
        {
          when: { not: ["lowball.out"] },
          key: "lowball",
          title: "Lowball is still out there",
          summary:
            "You put his voice and his client on the air. He has left town, and he has not forgotten.",
          who: "lowball",
          days: 9,
        },
      ],
    },
    {
      id: "filed",
      title: "Half the story",
      news: [
        {
          headline: "Crew killings were the work of another crew",
          deck: "Trace Santiago says Hardhat’s crew copied the first killing and took money to do the rest. The first is still open.",
        },
      ],
      over: "Trace ran it without Nat: who killed the crews, and who paid.",
      after: [
        { is: "The board comes down at The Afterlife. Nobody pays out on it." },
        {
          when: { not: ["crew.won"] },
          is: "Hardhat’s crew were gone from the loading bay before the piece had finished. They left the coffee on.",
        },
        {
          when: { all: ["nat.hear"] },
          is: "Trace said there was a woman, and that he would not say where. In the tents under the tower somebody got a radio working in time to hear it.",
        },
        {
          when: { not: ["nat.hear"] },
          is: "He had to say that nobody ever found the woman in the doorway. The first three are still hers, whoever she is.",
        },
      ],
      pay: [{ share: 1, says: "Trace paid what he promised." }],
      broker: 0,
      keeps: [
        { who: "trace", by: 1, is: "You brought it in. He knows there was more." },
        { when: { all: ["nat.hear"] }, who: "nat", by: 1, is: "You kept her name out of it." },
        {
          when: { all: ["bull.talks"] },
          who: "bullhorn",
          by: 2,
          is: "You got her out from under it.",
        },
        {
          when: { all: ["mag.warn"] },
          who: "juno",
          by: 2,
          is: "You warned them. That is worth a flight.",
        },
        {
          when: { any: ["tents.trust"] },
          who: "corrie",
          by: 1,
          is: "There is a bowl for you at the tents.",
        },
      ],
      leaves: [
        {
          when: { not: ["crew.won", "hardhat.out"] },
          key: "hardhat",
          title: "Hardhat got away",
          summary:
            "Her crew’s work is on every screen in the city, and she knows whose feet Trace was using.",
          who: "hardhat",
          days: 7,
        },
      ],
    },
    {
      id: "hers",
      title: "A name",
      news: [
        {
          headline: "Fixer found dead at his usual table",
          deck: "Nobody at the Ledger saw anybody come in. Several noticed that nothing had been taken.",
        },
      ],
      over: "You gave Nat a name, and she went to see him.",
      after: [
        {
          is: "They found Lowball at the corner table at the Ledger the next night, sitting very straight. One cut. His bag was still under the chair, with everything in it.",
        },
        {
          is: "Nat was not seen again. Somebody left a sack of rice and a working generator at the tents.",
        },
        {
          when: { not: ["crew.won"] },
          is: "With nobody to pay them, Hardhat’s crew took their sandbags down and went back to looking for work.",
        },
      ],
      pay: [
        {
          when: { any: PROOF },
          share: 1,
          says: "Trace had enough to run it. He paid, and did not ask how Lowball came up.",
        },
        {
          share: 0.5,
          says: "Trace had a killer he could not show and a fixer who could not talk. He paid you half.",
        },
      ],
      broker: 0,
      keeps: [
        { who: "nat", by: 2, is: "You gave her what she asked for, and nothing else did." },
        {
          when: { any: ["tents.trust"] },
          who: "corrie",
          by: 1,
          is: "There is a bowl for you at the tents.",
        },
        {
          when: { all: ["mag.warn"] },
          who: "juno",
          by: 2,
          is: "You warned them. That is worth a flight.",
        },
      ],
    },
    {
      id: "taken",
      when: { any: ["road.lost"] },
      title: "Case closed",
      news: [
        {
          headline: "Hired guns end the Marina killings",
          deck: "Hardhat and crew drink free at The Afterlife. Nobody is asking about the Nomad they brought in.",
        },
      ],
      over: "Hardhat’s crew got to Nat first.",
      after: [
        {
          is: "They carried her into The Afterlife in a tarpaulin and drank free for a week. The board came down. As far as the city knows, one woman killed all of those people, and Hardhat stopped her.",
        },
        {
          when: { any: PROOF },
          is: "Trace has what you found and nobody who will run it. Not against heroes.",
        },
        {
          when: { all: ["nat.hear"] },
          is: "Sixty people in the tents know better. Nobody asked them.",
        },
      ],
      pay: [{ share: 0, says: "There was no story left to pay for." }],
      broker: -1,
      keeps: [
        {
          when: { any: ["tents.trust"] },
          who: "corrie",
          by: 1,
          is: "She does not blame you. She says so twice.",
        },
      ],
    },
    {
      id: "sold",
      when: { all: ["hunt.won", "low.offer"] },
      title: "Two thousand",
      news: [
        {
          headline: "Marina killer put down",
          deck: "A Nomad with more metal than skin is dead, and hired crews are sleeping at home again.",
        },
      ],
      over: "Lowball has what he wanted, and he paid for it.",
      after: [
        {
          is: "The board came down at The Afterlife, and several people bought you a drink. They had friends in Bishop’s crew.",
        },
        { is: "Trace will not see you. His drone stopped answering the moment he understood." },
        {
          is: "Continental Brands has never heard of Route 9, or of Lowball, who has gone on holiday.",
        },
      ],
      pay: [{ flat: 2000, says: "Lowball paid 2,000eb, in new bills." }],
      broker: -1,
      keeps: [{ who: "trace", by: -4, is: "You sold her." }],
    },
    {
      id: "cold",
      when: { any: ["nat.out"] },
      title: "Nobody left to ask",
      news: [
        {
          headline: "Killer dead, questions open",
          deck: "Trace Santiago says there is more to the Marina killings than the woman who died for them.",
        },
      ],
      over: "Nat is gone, and what she knew went with her.",
      after: [
        { is: "Trace ran what he had. A Nomad with a blade, a month of grief, a doorway." },
        {
          when: { any: PROOF },
          is: "He put the rest in as well: who copied her, and who paid. Without her in the chair it came out sounding like an excuse.",
        },
      ],
      pay: [
        {
          when: { any: PROOF },
          share: 1,
          says: "Trace paid what he promised, and did not talk much.",
        },
        { share: 0.5, says: "Trace paid you half. It was half a story." },
      ],
      broker: 0,
      keeps: [{ when: { any: PROOF }, who: "trace", by: 1, is: "You brought him what there was." }],
    },
    {
      id: "quit",
      title: "Walked away",
      over: "You dropped it.",
      after: [
        {
          is: "Trace said he understood, and hired somebody else. Two nights later there was another line on the board.",
        },
      ],
      pay: [{ share: 0, says: "Nobody paid for that." }],
      broker: -1,
    },
  ],
};
