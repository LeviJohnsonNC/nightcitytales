/** Everybody in "A Night at the Opera", and everywhere it goes. The rest of it is in
 * `aNightAtTheOpera.ts`. House rule from end to end. Whoever plays this game should not
 * read on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Carmilla is where the player left her, and not in the cellar with the rest. */
export const SAVED = ["opera.won", "opera.calm"];
/** Whatever says whose study it was. */
export const NOTES = ["office.notes", "office.ash"];
/** Whatever says which cellar. */
export const WHERE = ["carm.where", "master.tells", "carts.ask", "carts.watch"];
/** Nobody is keeping them there any more. */
export const CLEAR = ["huntver.yields", "ruthven.won", "ruthven.calm"];

export const OPERA_PEOPLE: StoryPerson[] = [
  {
    id: "harrow",
    name: "Mr. Harrow",
    card: "Hired you, for the family",
    is: "a man of fifty in gray gloves who arranges things for people who would sooner not. He has a contract, a pen and a car with the engine running, and he has not once used the word “daughter”",
    voice:
      "smooth, dry, unhurried. Says “recovered” and “the young lady”. Answers the question beside the one that was asked",
    wants: "Lucy Rhinemeyer located, by the weekend, and nobody writing anything down",
    front: [
      {
        when: { all: ["harrow.tape"], not: ["harrow.truth", "george.meet", "harrow.press"] },
        is: "He wants every question on tape and keeps asking for your name.",
      },
      {
        when: { all: ["harrow.truth"] },
        is: "He has stopped pretending to be sad. It suits him. He talks about liability, and about what a sensible person might be paid for not having seen anything.",
      },
      {
        when: { all: ["george.meet"] },
        is: "He knows that somebody has been to see the father. He is as polite as ever, and asks where the player is calling from.",
      },
      {
        is: "He says he speaks for the Rhinemeyer family. Asked about the father, he says the father is not taking calls. Asked about the mother, he has to look it up.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "short", color: "gray", dye: "gray" },
    kind: "pistol",
    resist: { stat: 7, level: 6 },
    where: [
      {
        when: { not: ["opera.over"] },
        spot: "campus",
        as: "At a plastic table by the noodle truck, in a very good coat, with nothing in front of him",
      },
    ],
    phone: { all: ["harrow.meet"] },
  },
  {
    id: "tamsin",
    name: "Tamsin",
    card: "Lives in the cube next to Lucy’s",
    is: "a third-year engineer of twenty-one who has lived sixty centimeters from Lucy Rhinemeyer for two years, and can tell from the plumbing what sort of day she has had",
    voice: "quick, funny, defensive. Eats while she talks",
    wants: "somebody to say it was not a stupid thing to have been jealous of",
    front: [
      {
        when: { all: ["tamsin.warned"], not: ["tamsin.tells"] },
        is: "She speaks through the door now, with a neighbor listening.",
      },
      {
        when: { all: ["tamsin.tells"] },
        is: "She has said it. She has gone back to her noodles and is not eating them.",
      },
      {
        is: "She says Lucy had been working nights and had got a bit strange. When the money comes up she talks about the plumbing.",
      },
    ],
    look: { as: "punk", gender: "female", hair: "big", color: "yellow", dye: "green" },
    kind: "fists",
    resist: { stat: 5, level: 3 },
    where: [{ spot: "cubes" }],
    phone: { all: ["tamsin.tells"] },
  },
  {
    id: "renfield",
    name: "Renfield",
    card: "Takes the tickets at the Symphony Hall",
    is: "the Philharmonic Vampyres’ usher, a thin young man with a silver tray and somebody’s grandfather’s tailcoat. He used to be a filing clerk and is the happiest person in the building",
    voice: "hushed, fluttering, bows at commas. Drops all of it at once when something is on fire",
    wants: "the Master to be pleased with him, and a speaking part",
    front: [
      {
        when: { all: ["opera.over"] },
        is: "One of his cuffs has a scorch on it that he will not stop looking at. He is trying hard to bow properly.",
      },
      {
        is: "He is delighted by whatever the player is wearing and will find something kind to say.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "long", color: "red", dye: "black" },
    kind: "blade",
    resist: { stat: 4, level: 3 },
    where: [
      {
        when: { all: ["noodles"], not: ["noodles.order"] },
        spot: "campus",
        as: "In the noodle queue, in dark glasses and a cape, under the impression that nobody has noticed him",
      },
      { spot: "hall" },
    ],
  },
  {
    id: "master",
    name: "The Master",
    card: "Runs the Philharmonic Vampyres",
    is: "an actor of sixty with a fortune in dentistry who has been playing the same count for twenty-five years, on stage and off. Under it is a careful man called Morris with forty people to feed",
    voice:
      "a rolling old-film accent, every r a staircase. The accent slips when he is frightened, and what is underneath is from Heywood",
    wants: "his people safe, his show on, and never to have opened the door to that man",
    front: [
      {
        when: { all: ["master.tells"] },
        is: "He has let the accent go for whole minutes at a time. He has asked twice whether the girl has eaten.",
      },
      {
        is: "He says that a monster is loose, and that he will say its name when the clock strikes. There is no clock. He is stalling, because he let the monster in.",
      },
    ],
    look: { as: "rich", gender: "male", hair: "short", color: "black", old: true, dye: "black" },
    kind: "blade",
    resist: { stat: 6, level: 5 },
    where: [
      {
        when: { all: ["noodles.order"] },
        spot: "hall",
        as: "In his office behind the stage, in front of a fire that is a hologram of a fire",
      },
    ],
    phone: { all: ["master.tells"] },
  },
  {
    id: "carm",
    name: "Carmilla",
    card: "Was the girl in the coffin at the Symphony Hall",
    is: "June Abbott, twenty-two, a music student and the first of the seven to vanish. Five weeks ago she ran, and the Vampyres put her in the show, where nobody would think twice about how she looks. She is very pale, always cold, and has not told them that it is not makeup",
    voice: "low, dry, embarrassed. Makes jokes about it before anybody else can",
    wants: "to be able to stop thinking about what is in the player’s wrist",
    front: [
      {
        when: { all: ["clear"] },
        is: "She has found the others. She is sitting on the floor in the middle of them, with somebody’s head in her lap.",
      },
      {
        when: { all: ["carm.tells"] },
        is: "She has told somebody at last, and it has done her good. She keeps to the far side of the room all the same.",
      },
      {
        is: "She says that she is an actress and that it was a mugging. She stands well back while she says so, and holds her breath when anybody comes close.",
      },
    ],
    look: { as: "robe", gender: "female", hair: "long", color: "white", dye: "black" },
    kind: "fists",
    resist: { stat: 5, level: 4 },
    where: [
      { when: { any: SAVED, not: ["clear"] }, spot: "hall" },
      {
        when: { all: ["opera.over"] },
        spot: "chapel",
        as: "On a camp bed with the others, with a line in her arm",
      },
    ],
    phone: { any: ["carm.tells"] },
  },
  {
    id: "clown",
    name: "The Clown",
    card: "Came for Carmilla with a net",
    is: "a Bozo of thirty with his paint tattooed on. Six months ago he was bleeding out in a gutter, and somebody in a black cloak knelt down and gave him a pint of his own. He has done what he is told ever since",
    voice: "a giggle, a horn, and now and then something heartbreaking in an ordinary voice",
    wants: "to bring back what the doctor lost, and be told well done",
    front: [
      {
        is: "He has a big soft smile and is looking for who is in charge, so as to hit them first.",
      },
    ],
    look: { as: "punk", gender: "male", hair: "big", color: "orange", dye: "red" },
    kind: "smg",
    resist: { stat: 5, level: 4 },
    where: [
      { when: { all: ["opera"], not: ["opera.over"] }, spot: "hall" },
      { when: { all: ["opera.over"], not: ["down"] }, spot: "chapel" },
    ],
  },
  {
    id: "monk",
    name: "The Monk",
    card: "Came with him",
    is: "Brother Tobias, who was an Inquisitor and pulled chrome out of people for the good of their souls, until his own heart stopped and a machine was put in to start it. He has not decided yet what that makes him",
    voice: "slow, deep, scripture with some of the words changed",
    wants: "a commandment simple enough to keep",
    front: [
      {
        is: "He has a rosary of cartridges and says a name for each one. He would sooner not hurt anybody who kneels.",
      },
    ],
    look: { as: "robe", gender: "male", hair: "hood", color: "brown" },
    kind: "enforcer",
    resist: { stat: 6, level: 5 },
    where: [
      { when: { all: ["opera"], not: ["opera.over"] }, spot: "hall" },
      { when: { all: ["opera.over"], not: ["down"] }, spot: "chapel" },
    ],
  },
  {
    id: "acolyte",
    name: "The one with the bucket",
    card: "Works for whoever is in the cellar",
    is: "a ganger of nineteen in a bathrobe dyed black, who was promised that he would live forever and has mostly been carrying things",
    voice: "whispers, then remembers to boom",
    wants: "to live forever, or to be let off buckets",
    front: [{ is: "He has dyed the robe himself. It is coming off on his neck." }],
    look: { as: "robe", gender: "male", hair: "short", color: "black", dye: "orange" },
    kind: "blade",
    where: [{ when: { all: ["opera"], not: ["opera.over"] }, spot: "hall" }],
  },
  {
    id: "bell",
    name: "Bell",
    card: "Minds the stair at the Union Chapel",
    is: "a very large former weightlifter who has minded doors all her life, and says that this is the best one, because nobody ever wants to come in",
    voice: "slow and friendly. Says “love”. Repeats herself, word for word, once",
    wants: "a quiet night, and for somebody to tell her what is really going on down there",
    front: [
      {
        when: { all: ["down"] },
        is: "She has sat down on the top step. She is trying to remember if she ever heard any of them ask to leave.",
      },
      {
        is: "She has been told that there are sick people down there, and that they are not to be upset. It is true, and it has been bothering her.",
      },
    ],
    look: { as: "tough", gender: "female", hair: "mohawk", color: "purple", dye: "white" },
    kind: "chrome",
    resist: { stat: 5, level: 4 },
    where: [{ spot: "chapel" }],
  },
  {
    id: "cole",
    name: "Tobin",
    card: "Was clearing out the professor’s office",
    is: "a man in a Rocklin Augmentics windbreaker with a list, a shredder and a hand truck, on time and a half",
    voice: "bored, reasonable, “I just work here”",
    wants: "to have the room empty by five",
    front: [
      { is: "He has a work order. It is real. It is dated before the professor went missing." },
    ],
    look: { as: "guard", gender: "male", hair: "short", color: "blue" },
    kind: "guard",
    resist: { stat: 5, level: 4 },
    where: [{ when: { all: ["office"], not: ["office.over"] }, spot: "office" }],
  },
  {
    id: "brandt",
    name: "Brandt",
    card: "Was helping him",
    is: "Tobin’s partner, who does the lifting and is standing in front of a computer with his arms folded",
    voice: "says “Tobin” in a number of ways",
    wants: "for the bar on the screen to get to the end",
    front: [{ is: "He is very casually not letting anybody see the screen." }],
    look: { as: "guard", gender: "male", hair: "bald", color: "blue" },
    kind: "pistol",
    where: [{ when: { all: ["office"], not: ["office.over"] }, spot: "office" }],
  },
  {
    id: "george",
    name: "George Rhinemeyer",
    card: "Lucy’s father",
    is: "an engineer of fifty-eight who has designed hearts for Rocklin Augmentics for thirty years and has a company flat, a company car and, this week, a company man outside his door. He has been told that Legal has it in hand",
    voice:
      "quiet, exact, goes back to correct a figure. Talks about his daughter in the present and about himself in the past",
    wants: "to be told what to do, by somebody who is not Rocklin",
    front: [
      {
        when: { all: ["george.cure"] },
        is: "He has a cold case on his knees with both arms round it. He looks ten years younger and is likely to be arrested.",
      },
      {
        when: { all: ["george.meet"] },
        is: "He has worked out what it was he handed her. He has taken his badge off and does not know where to put it down.",
      },
      {
        is: "He is very glad somebody has come. He says that he told her about the study himself, over dinner. He seems to be waiting to be told that it could not have been that.",
      },
    ],
    look: { as: "office", gender: "male", hair: "short", color: "brown", old: true, dye: "gray" },
    kind: "fists",
    resist: { stat: 6, level: 4 },
    where: [
      {
        when: { all: ["george.cure", "clear"] },
        spot: "chapel",
        as: "At the foot of the cellar stairs, with a cold case, not yet able to go any further in",
      },
      { spot: "hub" },
    ],
    phone: { all: ["george.meet"] },
  },
  {
    id: "barbara",
    name: "Barbara Dahl",
    card: "Reads the news on Network 54",
    is: "the face of the evening news, forty-six, whom half the city has fallen asleep to. She was a real reporter once and has the scar. She had this story in the spring, and it was taken off her",
    voice:
      "warm and level, a voice you would buy a house from. Off the air she swears like a docker",
    wants: "one thing on the air this year that she would not mind being remembered for",
    front: [
      {
        when: { all: ["barbara.comes"] },
        is: "She has a camera rig in a shopping bag and flat shoes on. She has not looked this awake in years.",
      },
      {
        is: "Everybody in the bar is pretending not to look at her. She says that she reads out what she is handed. Then she asks who the player has been talking to.",
      },
    ],
    look: { as: "reporter", gender: "female", hair: "short", color: "red", dye: "blond" },
    kind: "fists",
    resist: { stat: 7, level: 5 },
    where: [
      {
        when: { all: ["barbara.comes", "clear"] },
        spot: "chapel",
        as: "On the cellar stairs with a light on her shoulder, not filming yet, because she has asked first",
      },
      { spot: "audience" },
    ],
    phone: { all: ["barbara.tells"] },
  },
  {
    id: "onion",
    name: "Auntie Peg",
    card: "Runs the onion cart on the Chapel Steps",
    is: "a woman of seventy who has been frying onions on those steps through three wars and does not discuss the customers",
    voice: "loud to the street, very quiet to one person",
    wants: "whoever it is to stop, before somebody she likes goes down there",
    front: [
      {
        when: { all: ["carts.heard"] },
        is: "She nods at the queue. “Might as well ask them now. They heard it same as you.”",
      },
      {
        is: "She says that nobody goes in or out of that building. She says so looking right at the door.",
      },
    ],
    look: { as: "cook", gender: "female", hair: "tied", color: "orange", old: true, dye: "white" },
    kind: "blade",
    resist: { stat: 5, level: 4 },
    where: [{ spot: "steps" }],
  },
  {
    id: "lucy",
    name: "Lucy Rhinemeyer",
    card: "The girl you were hired to find",
    is: "a nursing student of twenty-two with her sleeves rolled up and her hair in a pencil. She has been keeping five people alive in a cellar with borrowed needles, and she is one of the sick herself. It was she who signed the rest of them up",
    voice: "brisk, exhausted, ward-sister kind. Gives people things to hold",
    wants: "all of them out, and not to go one step before the last of them",
    front: [
      {
        when: { all: ["clear"] },
        is: "She is counting them. She has counted them four times.",
      },
      {
        when: { all: ["lucy.owns"] },
        is: "She has said whose fault she thinks it is. She is not asking to be argued with.",
      },
      {
        is: "She is not tied up and does not want rescuing. She says that the professor found them when they were dying and that nobody else came. Asked where the blood is from, she says that he goes out, and starts tidying.",
      },
    ],
    look: { as: "nurse", gender: "female", hair: "tied", color: "white", dye: "brown" },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "chapel" }],
  },
  {
    id: "ott",
    name: "Ott",
    card: "Was hanging up in the cellar",
    is: "a Bozo of twenty-four with half his paint washed off, who has been down here three days and is the ninth since the summer",
    voice: "a whisper, mostly numbers. He has been counting drips",
    wants: "down",
    front: [{ is: "He is the color of candle wax. He thinks the player is his brother." }],
    look: { as: "punk", gender: "male", hair: "mohawk", color: "green", dye: "green" },
    kind: "fists",
    where: [{ when: { all: ["chapel.see"] }, spot: "chapel" }],
  },
  {
    id: "huntver",
    name: "Lord Ruthven",
    card: "Professor Alden Huntver, once",
    is: "a professor of blood medicine who was the first to take his own cure, a year before anybody else. It took his sleep, his heat and by degrees his mind. The Vampyres gave him a cloak and a name to wear, and he has been putting them on every night until they fitted. His legs and hands are Rocklin’s best, and he has not been out of them in months",
    voice:
      "two voices. A great dark theatrical one that calls people “child”, and a tired lecturer’s that breaks in to get a fact right",
    wants:
      "his seven alive until he has fixed it. He has forgotten that this was not always his plan",
    front: [
      {
        when: { any: ["huntver.yields", "ruthven.calm", "ruthven.won"] },
        is: "The cloak is folded over a pew. He has his reading glasses on. He asks what day it is, and then asks for a pen.",
      },
      {
        when: { all: ["huntver.angry"] },
        is: "There is nobody in there but Lord Ruthven, and Lord Ruthven has been robbed.",
      },
      {
        is: "He calls the seven his children and the men upstairs his congregation. He checks a drip as he goes by, quite without thinking, and gets the rate exactly right.",
      },
    ],
    look: { as: "chromer", gender: "male", hair: "long", color: "black", old: true, dye: "white" },
    kind: "solo",
    resist: { stat: 7, level: 6 },
    where: [{ when: { all: ["ruthven"] }, spot: "chapel" }],
  },
  {
    id: "vane",
    name: "Sorrel Vane",
    card: "Rocklin sent her for what is in the cellar",
    is: "a recovery contractor of forty in a plain dark coat who has brought body bags, bleach and a very quiet team. She has a daughter at the university",
    voice: "level, tidy, first names",
    wants: "it done before the food carts open",
    front: [
      {
        is: "She has counted eight on the paperwork, and she has eight bags. She would sooner fill them with files.",
      },
    ],
    look: { as: "soldier", gender: "female", hair: "short", color: "black", dye: "blond" },
    kind: "solo",
    resist: { stat: 6, level: 6 },
    where: [{ when: { all: ["vans"], not: ["vans.over"] }, spot: "chapel" }],
  },
  {
    id: "orlo",
    name: "The one with the bleach",
    card: "Came with her",
    is: "one of Vane’s, in rubber gloves",
    voice: "through a respirator",
    wants: "everybody to stand somewhere easy to clean",
    front: [{ is: "He has already unscrewed the cap." }],
    look: { as: "soldier", gender: "male", hair: "bald", color: "gray" },
    kind: "enforcer",
    where: [{ when: { all: ["vans"], not: ["vans.over"] }, spot: "chapel" }],
  },
  {
    id: "pike",
    name: "The one on the stairs",
    card: "Came with her",
    is: "another of Vane’s, holding the only door",
    voice: "a click on the radio",
    wants: "nobody past",
    front: [{ is: "Has not looked at any of the beds, on purpose." }],
    look: { as: "soldier", gender: "female", hair: "tied", color: "gray", dye: "black" },
    kind: "guard",
    where: [{ when: { all: ["vans"], not: ["vans.over"] }, spot: "chapel" }],
  },
];

export const OPERA_SPOTS: StorySpot[] = [
  {
    id: "campus",
    name: "Night City University",
    placeKey: "f4",
    why: "Mr. Harrow is waiting by the noodle truck, with a contract.",
    revisit: [
      {
        when: { all: ["campus.receipt"] },
        why: "Campus security is reading the same student paper you are.",
      },
      { when: { all: ["campus.number"] }, why: "Your number is up on the side of the truck." },
      { when: { all: ["campus.alert"] }, why: "Your picture is on a campus alert." },
      { when: { any: ["harrow.meet", "harrow.out"] }, why: "The missing students all went here." },
    ],
    now: [
      {
        when: { all: ["campus.receipt"] },
        is: "A security guard is reading the same page of the student paper that you are.",
      },
      {
        when: { all: ["campus.number"] },
        is: "Your number is up on the side of the truck. Someone has drawn a little heart under it.",
      },
      {
        when: { all: ["campus.alert"] },
        is: "A screen on a student’s bag flashes a warning with your picture attached.",
      },
      {
        is: "Fake grass, a real fountain, and a noodle truck with a queue all day. There are seven faces on the notice board now, photocopied, one beside the other. Somebody has drawn fangs on one, and somebody else has tried to rub them out.",
      },
      {
        is: "The show at the Symphony Hall is on every wall between here and the gate: a cape, a coffin, “EVERY NIGHT THIS WEEK”. The hall is at the end of the road.",
      },
    ],
  },
  {
    id: "cubes",
    name: "Lucy’s cube",
    placeKey: "f8",
    room: {
      name: "Lucy’s cube",
      kind: "bedsit",
      light: "dark",
      walls: "panel",
      color: "white",
      state: "kept",
      things: ["bed", "desk", "fridge", "books"],
    },
    open: { all: ["harrow.meet"] },
    why: "Lucy Rhinemeyer lived here. Her rent is paid to the end of term.",
    now: [
      {
        when: { all: ["tamsin.warned"] },
        is: "The whole floor has its chain on. You can hear the chains rattle when you pass.",
      },
      {
        when: { all: ["cube.seen"] },
        is: "There’s a strip of green paper caught in the carpet where the camera points.",
      },
      {
        is: "Two meters by three, tidy as a ship. The window has been taped over with foil, from the inside, with great care, and then done again. The little fridge is humming hard.",
      },
    ],
  },
  {
    id: "hall",
    name: "The Symphony Hall",
    placeKey: "f3",
    open: { all: ["harrow.meet"] },
    why: "The Philharmonic Vampyres have a show on every night this week. Five of the seven had tickets.",
    now: [
      {
        when: { not: ["opera"] },
        is: "It is show time whenever the player gets here: red drapes, black candles, students in borrowed capes, and Renfield at the door with a tray. Nobody is searching anybody.",
      },
      {
        when: { all: ["opera.over"] },
        is: "The house is dark and there is a hole in the scenery the shape of a man. The Vampyres are sweeping up in full costume. Somebody is sewing a cape. Nobody has asked for their money back.",
      },
    ],
  },
  {
    id: "office",
    name: "Professor Huntver’s office",
    placeKey: "f4",
    room: {
      name: "Professor Huntver’s office",
      kind: "office",
      light: "white",
      walls: "wood",
      color: "brown",
      state: "worn",
      things: ["desk", "computers", "books", "fridge"],
    },
    open: { any: ["campus.ask", "cube.card", "tamsin.tells", "carm.tells", "master.tells"] },
    why: "Alden Huntver teaches blood medicine, on the fourth floor. He has not answered anybody in five weeks.",
    now: [
      {
        when: { all: ["office.print"] },
        is: "There is a fresh still of your partner on the security monitor.",
      },
      {
        when: { all: ["office.alarm"] },
        is: "A paper strip curls out over the fridge handle, printed with the time you tried the door.",
      },
      {
        when: { not: ["office.over"] },
        is: "The fourth floor, at the end. His students have covered the door in notes, and they start polite. The door is open, and there is a shredder running inside.",
      },
      {
        when: { all: ["office.over"] },
        is: "Books, a skeleton in a bow tie, a desk, a little locked fridge, and drifts of paper cut very thin.",
      },
    ],
  },
  {
    id: "steps",
    name: "The Chapel Steps",
    placeKey: "i9",
    open: { any: ["hall.paper", "carm.where", "office.jars", "master.tells"] },
    why: "Wherever they are kept, it smells of frying onions and there is a church on top of it.",
    now: [
      {
        when: { all: ["carts.mirror"] },
        is: "There’s a little shaving mirror angled out through the boards now.",
      },
      {
        is: "Six food carts, smoke, and a queue from every gang in South Night City being polite to each other for the length of a bowl. Behind the carts the doors of the Union Chapel are boarded up. The boards have hinges.",
      },
    ],
  },
  {
    id: "chapel",
    name: "Under the Union Chapel",
    placeKey: "i7",
    room: {
      name: "The cellar of the Union Chapel",
      kind: "chapel",
      light: "lamps",
      walls: "brick",
      color: "red",
      state: "ruined",
      things: ["shrine", "surgery", "bench", "crates"],
    },
    open: { any: WHERE },
    why: "The professor keeps them here.",
    now: [
      {
        when: { all: ["watch.called"], not: ["down"] },
        is: "Somebody has put out the candles below the first landing.",
      },
      {
        when: { not: ["down"] },
        is: "A stair going down behind the font, with candles all the way, and a light at the bottom as clean and white as a hospital’s. Somebody is standing across the head of the stair.",
      },
      {
        when: { all: ["down"], not: ["clear"] },
        is: "Two rooms. The first has pews in it, and red candles, and shapes hung up along the wall in a row. The second, through a curtain, is white and scrubbed and warm: six camp beds, six drips, a chart at the foot of each in the same neat hand.",
      },
      {
        when: { all: ["clear"] },
        is: "The candles have been put out and somebody has found the proper lights. It is only a cellar. It could not be more ordinary, apart from what is hung along the wall.",
      },
    ],
  },
  {
    id: "hub",
    name: "George Rhinemeyer’s flat",
    placeKey: "p10",
    room: {
      name: "George Rhinemeyer’s flat",
      kind: "flat",
      light: "lamps",
      walls: "plaster",
      color: "blue",
      state: "kept",
      things: ["sofa", "desk", "books", "kitchen"],
    },
    open: { any: ["cube.look", "tamsin.tells", "harrow.truth", ...NOTES] },
    why: "Lucy’s father lives here, in company housing. He has not taken a call all week.",
    now: [
      {
        is: "A company flat on the ninth floor with the company’s name on the towels. A man from Rocklin sits outside the door on a folding chair. He is there for Mr. Rhinemeyer’s peace of mind.",
      },
    ],
  },
  {
    id: "audience",
    name: "The Studio Audience",
    placeKey: "p12",
    open: { all: ["office.photo"] },
    why: "Barbara Dahl drinks here after the late news.",
    now: [
      {
        is: "Everybody in here works on television, or did. The news is on over the bar with the sound down, and the woman reading it is in the corner booth with her shoes off.",
      },
    ],
  },
];
