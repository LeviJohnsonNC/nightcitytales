/** Everybody in "Drummer and the Whale", and everywhere it goes. The rest of it is in
 * `drummerAndTheWhale.ts`. House rule from end to end. Whoever plays this game should not read
 * on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Whatever says what Drummer has been answering, and to what. */
export const ANSWERED = ["log.reads", "fife.tells", "perp.tells", "pod.open", "walsh.tells"];
/** However it went with the divers, the Navy knows about them now. */
export const DIVED = ["divers.over", "divers.law", "divers.give"];

export const WHALE_PEOPLE: StoryPerson[] = [
  {
    id: "drummer",
    name: "Drummer",
    card: "Hired you to find a box on a beach",
    is: "a data clerk of thirty-four who predicts which elbows will break for Raven Microcybernetics. He owns one good suit, and he has worn it to the docks. He finds patterns the way other people find coins, and he has never told anybody at work",
    voice:
      "quick, tangled, delighted. Starts a third sentence before he has finished the first. Goes to a whisper for the best part",
    wants: "to know what it is. Only that. He has not thought about what comes after that",
    front: [
      {
        when: { all: ["rose.call"] },
        is: "His hands are flat on the desk on either side of the keys, and he is reading every line aloud as it comes in, very quietly, as if it might stop.",
      },
      {
        when: { all: ["drummer.told"] },
        is: "He has been counting in his head for some time. He keeps coming out at two hundred and fourteen. He would like somebody to tell him that he could not have known.",
      },
      {
        when: { all: ["drummer.gives"] },
        is: "He says that it was only a number, and that it was silly, and that he ought to have been sensible about it. He has put the lid on something.",
      },
      {
        is: "He says that it is a hobby. He says that there is a pattern. He says that he is not really explaining this very well, and he is right.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "short", color: "blue", dye: "brown" },
    kind: "fists",
    resist: { stat: 4, level: 4 },
    where: [
      {
        when: { any: ["visit.lost", "visit.left"], not: ["drummer.back", "walsh.stands"] },
        spot: "boat",
        as: "In a cabin with a very nice sandwich and no handle on the inside of the door",
      },
      { when: { all: ["drummer.told"] }, spot: "with" },
      { when: { all: ["drummer.meet"] }, spot: "cube" },
      { spot: "rusty", as: "In the back booth, being leaned on from both sides" },
    ],
    phone: { all: ["drummer.meet"] },
  },
  {
    id: "gull",
    name: "Gull",
    card: "Was leaning on Drummer at Rusty’s",
    is: "a deckhand of forty with a week’s pay already gone and a neck like a bollard. She has seen the suit, and has started to spend it",
    voice: "booming, friendly, a bit too close to the ear. Calls Drummer “Eddies”",
    wants: "somebody to pay for the evening. She is not particular about how",
    front: [
      {
        is: "She says that they are only keeping him company. She has got her arm round his neck.",
      },
    ],
    look: { as: "worker", gender: "female", hair: "tied", color: "yellow", dye: "red" },
    kind: "fists",
    resist: { stat: 5, level: 3 },
    where: [{ spot: "rusty" }],
  },
  {
    id: "costa",
    name: "Big Costa",
    card: "Gull’s friend",
    is: "a winchman the size of a winch, who thinks that he is being charming",
    voice: "slow, warm, bewildered when people get upset",
    wants: "another drink, and for everybody to be friends about it",
    front: [{ is: "He has straightened Drummer’s tie for him, twice, and it is getting tighter." }],
    look: { as: "tough", gender: "male", hair: "big", color: "orange", dye: "black" },
    kind: "chrome",
    where: [{ when: { not: ["lean.over"] }, spot: "rusty" }],
  },
  {
    id: "nettie",
    name: "Nettie Crane",
    card: "Has picked that beach for thirty years",
    is: "a beachcomber of seventy-one in a dead admiral’s greatcoat, with a cart, a stick and a dog called Tuesday. She knows every tide on that wall, and every fool who has ever stood on it",
    voice: "salt and gravel. Asks the dog what it thinks, and passes on the answer",
    wants: "first pick, and not to be asked about her bathroom",
    front: [
      {
        when: { all: ["nettie.tells"] },
        is: "She has taken to them. She has offered them half a sandwich, and the dog has the other half.",
      },
      {
        is: "She says that there is nothing on this beach but beach. The cart has a tarpaulin over it. She is standing in front of the cart.",
      },
    ],
    look: { as: "ragged", gender: "female", hair: "hat", color: "blue", old: true, dye: "white" },
    kind: "blade",
    resist: { stat: 6, level: 4 },
    where: [{ spot: "wall" }],
  },
  {
    id: "fife",
    name: "Fife",
    card: "Drummer’s best friend, who would rather not meet",
    is: "the other best pattern-finder in the city. On the screen Fife is a dolphin. Fife says that it is just a picture. They are generous, and playful, and about as good at lying as a puppy",
    voice:
      "bubbling, fast, fond of questions. Says “the dry” for the street, and “up there” for everywhere. Laughs in clicks, and covers it with a cough",
    wants: "Drummer to be happy again, and for nobody to look at the water too hard",
    front: [
      {
        when: { all: ["fife.seen"] },
        is: "They have stopped pretending. They are twice as funny, and half as loud, and they float with one eye out of the water, watching how the player looks at them.",
      },
      {
        when: { all: ["arrive"] },
        is: "They say that they are piloting it from a long way off. Their voice comes through the hull, from underneath. There is something moving in the water by the platform.",
      },
      {
        is: "They say that they would love to come in person, they really would, only they have a skin thing. There is always a very good reason, and it is never the same one.",
      },
    ],
    look: { as: "robe", hair: "bald", color: "blue" },
    kind: "fists",
    resist: { stat: 5, level: 4 },
    where: [
      {
        when: { all: ["arrive"] },
        spot: "station",
        as: "In the black water where the tracks used to be, with only their voice out of it",
      },
      { spot: "yum", as: "On the holotank, as a dolphin the size of the wall" },
    ],
    phone: { any: ["fife.rings", "fife.meet"] },
  },
  {
    id: "deckhand",
    name: "The Deckhand",
    card: "A diving suit with nobody in it",
    is: "a deep diving suit two and a half meters tall, all green brass and weed, built to unload cargo in the war. The faceplate is lit from behind. There is nobody in it, and there never was. It looks after the box",
    voice: "none. It has a bell in it, and rings it once for yes",
    wants: "a countersign, or for people to keep their hands off the cargo",
    front: [
      {
        when: { all: ["station.word"] },
        is: "It has turned round and set its back to them, and is facing the water, with both of its hands open. It is on their side.",
      },
      {
        is: "It is sitting against the wall with its hands in its lap, furred over, like something thrown away. The light behind the faceplate comes on when anybody steps closer.",
      },
    ],
    look: { as: "chromer", gender: "male", hair: "hood", color: "green" },
    kind: "chrome",
    resist: { stat: 9, level: 6 },
    where: [{ when: { all: ["arrive"], not: ["deck.over"] }, spot: "station" }],
  },
  {
    id: "pike",
    name: "Petty Officer Pike",
    card: "Leads the divers off the MacDonnelson",
    is: "a Militech diver of thirty-eight, dripping, with a rifle that works wet. He has been following that submarine for two days in the cold",
    voice: "clipped, tired, polite until he is not",
    wants: "the box, no paperwork, and a hot shower",
    front: [
      {
        is: "He says that the box is United States property and so is anybody holding it. He has left his badge on the boat.",
      },
    ],
    look: { as: "soldier", gender: "male", hair: "hood", color: "gray" },
    kind: "enforcer",
    resist: { stat: 6, level: 5 },
    where: [
      { when: { all: ["divers"], not: DIVED }, spot: "station" },
      { when: { any: DIVED }, spot: "boat" },
    ],
  },
  {
    id: "jaya",
    name: "Jaya Almazan",
    card: "One of the MacDonnelson’s divers",
    is: "a diver of thirty-one, the best on that boat, who asks a great many questions for somebody so junior. Her grandmother packed crates for Arasaka on the last dock in the Philippines, and Arasaka still has the grandmother",
    voice: "low, exact. Never answers the question that was asked",
    wants: "its position, for the people who have her family. After that, never to dive again",
    front: [
      {
        when: { all: ["jaya.tells"] },
        is: "Somebody knows. She is standing up straighter than she has for a year.",
      },
      {
        is: "She says that it is only scrap. Her hand has gone to the box twice, on the side where the number is.",
      },
    ],
    look: { as: "soldier", gender: "female", hair: "tied", color: "black", dye: "black" },
    kind: "solo",
    resist: { stat: 7, level: 6 },
    where: [
      { when: { all: ["divers"], not: DIVED }, spot: "station" },
      { when: { any: DIVED }, spot: "boat" },
    ],
    phone: { all: ["jaya.tells"] },
  },
  {
    id: "walsh",
    name: "Commander Walsh",
    card: "Commands a submarine that is not there",
    is: "a Militech officer of fifty-five in a dredging company’s overalls, pressed. He has chased one enemy admiral for eleven years, the ghost who is still supplying a war. He has a drawing on his wall of what he thinks they look like",
    voice: "quarterdeck. Charming with civilians, in the way of a man who counts them",
    wants: "the admiral. He would shake their hand first",
    front: [
      {
        when: { all: ["walsh.stands"] },
        is: "He has taken the drawing down. There is a cleaner patch on the wall where it was. He does not know what to do with his hands.",
      },
      {
        when: { all: ["walsh.tells"] },
        is: "He has told them more than he should, because nobody has asked in years. Now he is wondering how they came to know what to ask.",
      },
      {
        is: "He says that this is a dredger. He says it standing under a periscope.",
      },
    ],
    look: { as: "worker", gender: "male", hair: "short", color: "white", old: true, dye: "gray" },
    kind: "pistol",
    resist: { stat: 8, level: 6 },
    where: [
      { when: { all: ["rose.call"], not: ["walsh.stands", "rose.over"] }, spot: "rose" },
      { when: { any: DIVED }, spot: "boat" },
    ],
    phone: { all: ["walsh.offers"] },
  },
  {
    id: "ames",
    name: "Mr. Ames",
    card: "Came for Drummer, very politely",
    is: "a man in a raincoat from the MacDonnelson who has never been in a cube hotel, and keeps hitting his head",
    voice: "soft, sorry, reads from a card",
    wants: "for the gentleman to bring a coat",
    front: [{ is: "He says that it is only a chat. There is a van outside with its engine on." }],
    look: { as: "office", gender: "male", hair: "short", color: "gray", dye: "blond" },
    kind: "pistol",
    resist: { stat: 5, level: 4 },
    where: [{ when: { all: ["visit"], not: ["visit.over", "visit.talk"] }, spot: "cube" }],
  },
  {
    id: "ott",
    name: "Ms. Ott",
    card: "The other raincoat",
    is: "the one who does not do the talking. She has already put Drummer’s notebooks in a bag",
    voice: "“Mm.”",
    wants: "to be gone before the neighbors look",
    front: [{ is: "She is blocking the whole of a very narrow corridor without seeming to try." }],
    look: { as: "bouncer", gender: "female", hair: "short", color: "brown", dye: "black" },
    kind: "guard",
    where: [{ when: { all: ["visit"], not: ["visit.over", "visit.talk"] }, spot: "cube" }],
  },
  {
    id: "perp",
    name: "Perpetua",
    card: "Runs the radio room on the Rose",
    is: "a radio operator of the Thelas Nation, sixty-eight, who has had the same chair since before the harbor glowed. Every Sunday at dusk she turns one old set up, and the whole deck goes quiet to listen",
    voice: "dry, unhurried, with long gaps that turn out to be her listening",
    wants: "for somebody to say something kind to it, before she is too old to hear the reply",
    front: [
      {
        when: { all: ["perp.tells"] },
        is: "She has moved a cat off the good chair for them. She does not do that.",
      },
      {
        is: "She says that it is weather on the line. She has forty years of that weather, in ledgers, by the date.",
      },
    ],
    look: { as: "nomad", gender: "female", hair: "tied", color: "purple", old: true, dye: "gray" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "rose" }],
    phone: { all: ["perp.tells"] },
  },
  {
    id: "heron",
    name: "The one in the gray wetsuit",
    card: "Came out of the water at the Rose",
    is: "an Arasaka swimmer with a blade along each forearm who has come up the anchor chain without a sound",
    voice: "none, by training",
    wants: "a bearing and a depth, and nobody left who has heard them",
    front: [{ is: "They have wiped their feet, so as not to slip." }],
    look: { as: "solo", hair: "hood", color: "gray" },
    kind: "blade",
    where: [{ when: { all: ["rose.call"], not: ["jaya.stands", "rose.over"] }, spot: "rose" }],
  },
  {
    id: "tern",
    name: "The other one",
    card: "Came out of the water at the Rose",
    is: "a second swimmer, with a short gun in a clear bag",
    voice: "two clicks for yes",
    wants: "to be back in the water in four minutes",
    front: [{ is: "Is already counting." }],
    look: { as: "solo", hair: "bald", color: "black" },
    kind: "smg",
    where: [{ when: { all: ["rose.call"], not: ["jaya.stands", "rose.over"] }, spot: "rose" }],
  },
];

export const WHALE_SPOTS: StorySpot[] = [
  {
    id: "rusty",
    name: "Rusty’s Dive Shack",
    placeKey: "j6",
    why: "Drummer is waiting here, in a suit.",
    now: [
      {
        when: { not: ["drummer.meet"] },
        is: "It is a loud night. Half the bar is watching the back booth, where a thin man in an expensive suit is doing the worst impression in the world of somebody who comes here often. A few of the regulars have slipped out, either to miss what is coming or to fetch something for it.",
      },
      {
        when: { all: ["drummer.meet"] },
        is: "The back booth is empty. Somebody has framed the tie.",
      },
    ],
  },
  {
    id: "wall",
    name: "The seawall behind South Cargo Village",
    placeKey: "i6",
    ground: {
      at: "waterfront",
      light: "flood",
      walls: "concrete",
      state: "ruined",
      weather: "wet",
      things: ["scrap", "boat", "container", "tank"],
    },
    open: { all: ["drummer.meet"] },
    why: "Drummer’s box should have washed up along here.",
    now: [
      {
        when: { not: ["pod1"] },
        is: "A kilometer of broken wall with the bay sucking at it. Fridges, tires, half a bus. A thing is either rusted or has not been here a week. An old woman with a cart and a dog is watching from the only dry part.",
      },
      {
        when: { all: ["pod1"] },
        is: "The box is where it was, wedged under the bus: white, the size of a coffin, and so clean that it looks as if somebody had cut a hole in the beach.",
      },
    ],
  },
  {
    id: "cube",
    name: "Drummer’s cube",
    placeKey: "n13",
    room: {
      name: "Drummer’s cube",
      kind: "flat",
      light: "lamps",
      walls: "panel",
      color: "blue",
      state: "kept",
      things: ["bed", "computers", "shelves", "books"],
    },
    open: { all: ["drummer.meet"] },
    why: "Drummer lives here, with eleven years of notebooks.",
    now: [
      {
        when: { not: ["visit"] },
        is: "Two cubes knocked into one, against the rules. Every wall is notebooks, by year. In the middle is a very old terminal with a cushion on the chair, and a lamp that has been left on for it, as if for somebody who comes in late.",
      },
      {
        when: { all: ["visit"] },
        is: "The shelves are half empty, and the notebooks are in bags in the corridor. The old terminal is still on.",
      },
    ],
  },
  {
    id: "yum",
    name: "Karaoke box four at Yum Seng",
    placeKey: "o2",
    open: { all: ["fife.rings"] },
    why: "Fife has booked a room here, and will not say why it has to be one with a big screen.",
    now: [
      {
        is: "Red plush, two tambourines, and a holotank that fills one wall. There is a plate of shrimp for one, already paid for. When the door shuts, the tank turns from fish into a single enormous dolphin, and it waves.",
      },
    ],
  },
  {
    id: "station",
    name: "The drowned station, by Fife’s submarine",
    placeKey: "b7",
    room: {
      name: "The drowned station",
      kind: "landing",
      light: "dark",
      walls: "tile",
      color: "green",
      state: "ruined",
      things: ["crates", "drums", "lockers", "bench"],
    },
    open: { all: ["fife.meet"] },
    why: "Fife’s submarine ties up at the last pontoon after dark. It goes down to where the other box is.",
    now: [
      {
        when: { not: ["arrive"] },
        is: "There is a hatch open beside the last pontoon with a light on inside, and nobody at the wheel. “Mind your head!” says the submarine.",
      },
      {
        when: { all: ["arrive"] },
        is: "One end of a station platform, sixty meters down, with a bubble of old air still caught against the roof. Green tiles, a stopped clock, a poster for a holiday. The tracks are black water. At the far end is a box like the other one, only this one is not white. It is the color of nothing at all, and you see it by what it covers up.",
      },
    ],
  },
  {
    id: "boat",
    name: "The dredger at Cargo Way Wharf",
    placeKey: "s2",
    room: {
      name: "The wardroom of the MacDonnelson",
      kind: "office",
      light: "white",
      walls: "metal",
      color: "grey",
      state: "kept",
      things: ["table", "lockers", "computers", "shelves"],
    },
    open: { any: DIVED },
    why: "The divers’ boat is tied up here, saying that it is a dredger.",
    now: [
      {
        is: "A long low hull under a tarpaulin, with PACIFIC DREDGING & GRAVEL painted on it in fresh paint. There is no gravel. Below, everything is gray and very clean. On the wardroom wall is a pencil drawing of a stern old officer in a peaked cap, whom nobody has ever met.",
      },
    ],
  },
  {
    id: "rose",
    name: "The radio room of the Rose",
    placeKey: "j4",
    room: {
      name: "The radio room of the Rose",
      kind: "workshop",
      light: "lamps",
      walls: "metal",
      color: "red",
      state: "worn",
      things: ["computers", "bench", "shelves", "lockers"],
    },
    open: { any: ["nettie.tells", "fife.tells", ...DIVED] },
    why: "The Thelas have listened to the deep water from here for forty years.",
    now: [
      {
        when: { not: ["rose.call"] },
        is: "The forward end of an old submarine that will never dive again. Brass, tea, cats. One set, older than all the others, has a hand-knitted cover on it, and is warm.",
      },
      {
        when: { all: ["rose.call"], not: ["rose.over", "quiet"] },
        is: "The old set is talking, one letter at a time, on a strip of paper. Nobody is breathing much.",
      },
      {
        when: { any: ["rose.over", "quiet"], all: ["rose.call"] },
        is: "The paper has run off the desk and across the floor. The last line on it is a question. A small light says that the line is open.",
      },
    ],
  },
];
