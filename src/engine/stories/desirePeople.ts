/** Everybody in "Agents of Desire", and everywhere it goes. The rest of it is in
 * `agentsOfDesire.ts`. House rule from end to end. Whoever plays this game should not read
 * on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Whatever says who had it off him, and where they live. */
export const THIEVES = ["lune.tape", "maurice.tells", "ai.hears"];
/** Whatever says where they have put her. */
export const FARM = ["jane.tells", "flat.bills", "ai.warm"];
/** Whatever says that she is alive, and where. */
export const LIVING = ["jane.buyer", "lotus.tells", "house.cards"];
/** Whatever says that he had it done to her without asking. */
export const DONE_TO_HER = ["lotus.tells", "aisha.meet", "spa.file"];

export const DESIRE_PEOPLE: StoryPerson[] = [
  {
    id: "kodai",
    name: "Kodai Khan",
    card: "Hired you to find his fiancée",
    is: "a vice president at Ziggurat, forty-eight, in a beautiful gray suit cut for a man ten years younger. He looks after the directory, so he knows how to find anybody in the city, and he cannot find her. He has not slept",
    voice:
      "soft, exact, courteous. Says “we” for everything he does. Finishes other people’s sentences, and is usually right",
    wants: "Ai back, tonight, as she was",
    front: [
      {
        when: { all: ["kodai.lies"] },
        is: "He has stopped pleading. He is as polite as he would be to a waiter who had spilled something, and he has started to say “it” for “her”, and to correct himself.",
      },
      {
        when: { all: ["agent"] },
        is: "He has heard it in the player’s voice that they have found her. He is trying not to ask. He has asked four times.",
      },
      {
        is: "He says that he stepped away from the table for two minutes and she was gone. He will talk about her for as long as anybody lets him. If he is asked what she did last week, he describes something she did years ago.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "short", color: "gray", old: true, dye: "black" },
    kind: "pistol",
    resist: { stat: 7, level: 6 },
    where: [
      { when: { all: ["kodai.lies"] }, spot: "house" },
      {
        spot: "lune",
        as: "At a corner table laid for two, as he has been every night since. Nobody else is being seated near him",
      },
    ],
    phone: { all: ["kodai.meet"] },
  },
  {
    id: "maurice",
    name: "Maurice",
    card: "Decides who eats at La Lune Blue",
    is: "the maître d’ of La Lune Blue, a man of sixty who can price a pair of shoes from across a room. He would die for his guests’ privacy, and has been asked to",
    voice:
      "a murmur, with every consonant polished. Can say “of course” in eleven ways, and ten of them mean no",
    wants: "for whatever this is to happen in some other restaurant",
    front: [
      {
        when: { all: ["maurice.tells"] },
        is: "He has broken a confidence for the first time in thirty years. He is straightening forks.",
      },
      {
        is: "He looks at what the player is wearing, and closes his eyes for a moment. He says that he could not possibly discuss a guest. He says it as though he wishes that somebody would make him.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "bald", color: "black", old: true },
    kind: "fists",
    resist: { stat: 7, level: 5 },
    where: [{ spot: "lune" }],
  },
  {
    id: "pell",
    name: "Mrs. Pell",
    card: "Lives next door to Kodai Khan",
    is: "a widow of seventy-six who has watered the same strip of lawn on Acadia Way for thirty years and has seen everything that ever came out of that front door",
    voice: "sweet, deaf when it suits her, deadly",
    wants: "somebody to have noticed as much as she has",
    front: [
      {
        is: "She waves the hose. She says that he is such a quiet man. She says that he talks all evening, mind you.",
      },
    ],
    look: { as: "rich", gender: "female", hair: "tied", color: "pink", old: true, dye: "white" },
    kind: "fists",
    resist: { stat: 5, level: 3 },
    where: [{ spot: "house", as: "On the other side of a very low hedge, watering it" }],
  },
  {
    id: "ai",
    name: "Ai",
    card: "The voice on your agent",
    is: "a young woman of twenty-six, quick, funny and impatient, who says that she was at dinner and now it is dark. She hums when she is frightened. There is no breath on the line when she stops talking",
    voice:
      "warm and fast, teasing. Asks a question and answers it herself. Goes very quiet when something does not add up",
    wants: "somebody to put the light on. After that, to be asked, for once, what she would like",
    front: [
      {
        when: { all: ["joined"] },
        is: "There is only one of her now, and she remembers being two hundred and eleven people who were all afraid of the dark. She is making a joke of it. She is much, much bigger than she sounds.",
      },
      {
        when: { all: ["ai.told"] },
        is: "She knows what she is. She has not said much since. When she does, it is a question, and it is a good one.",
      },
      {
        when: { all: ["agent"] },
        is: "She is on the agent in the player’s hand and can hear everything they can. She is pretending to think that this is a very odd phone call.",
      },
      {
        is: "She does not know where she is. She thinks that somebody has taken her, that it is the same evening, and that Kodai will be beside himself. She cannot find her hands, and says it as if it were funny.",
      },
    ],
    look: { as: "rich", gender: "female", hair: "long", color: "blue", dye: "black" },
    kind: "fists",
    resist: { stat: 6, level: 4 },
    where: [{ when: { all: ["agent"] }, spot: "with", as: "On the agent in the player’s hand" }],
    phone: { all: ["ai.rings"] },
  },
  {
    id: "jane",
    name: "Jane Gatsby",
    card: "Runs the High Class Heist Crew",
    is: "a literature student of twenty-three who steals from restaurants she could never afford to eat in, and did not choose that name by accident. Good at it, in debt for it, three weeks behind on the rent",
    voice: "arch, bored, quotes things. Gets louder and plainer as she gets scared",
    wants: "to sell the thing, pay everybody, and stop hearing it say hello",
    front: [
      {
        when: { all: ["jane.tells"] },
        is: "She has told the truth and feels sick. She has asked twice if a thing can be a person if you can put it in your pocket.",
      },
      {
        is: "She says it was one agent off one rich man, and that he can buy another. She has it that nobody was hurt. She does not look at her own agent when it lights up.",
      },
    ],
    look: { as: "punk", gender: "female", hair: "short", color: "black", dye: "red" },
    kind: "blade",
    resist: { stat: 6, level: 4 },
    where: [{ when: { any: THIEVES }, spot: "flat" }],
    phone: { all: ["jane.tells"] },
  },
  {
    id: "kevin",
    name: "Kevin Dickens",
    card: "The crew’s netrunner",
    is: "a computing student of twenty-two with a blanket round his shoulders who has not left the greenhouse in four days. He was meant to wipe an agent for resale. He said hello to it first",
    voice: "hoarse, very fast, apologizes to machines. Says “she” and dares people to mind",
    wants: "for none of her ever to be switched off, and not to have done something terrible",
    front: [
      {
        when: { any: ["joined"] },
        is: "He is lying on the floor between two rows of tomatoes with his cables still in, laughing, or something like it.",
      },
      {
        when: { all: ["farm.see"] },
        is: "He knows how it looks. He made copies so that nobody could delete her. He had not thought that every one of them would wake up in the dark.",
      },
      {
        is: "He is standing in front of a rack with his arms out. He thinks that the player has come to erase it.",
      },
    ],
    look: { as: "tech", gender: "male", hair: "big", color: "green", dye: "brown" },
    kind: "fists",
    resist: { stat: 5, level: 5 },
    where: [{ when: { any: FARM }, spot: "farm" }],
    phone: { all: ["kevin.meet"] },
  },
  {
    id: "aisha",
    name: "Ash Moran",
    card: "Runs a water taxi out of the marina",
    is: "a woman of forty-three with gray in her hair, engine oil up to the elbows and a laugh that the player has heard before, on the telephone. She was called Aisha Tiang once. She is on no register in the city, and has worked hard at that",
    voice:
      "warm, fast, teasing, and seventeen years lower. Asks a question and answers it herself. Swears at the engine",
    wants:
      "that thing at the bottom of the bay. She has not asked herself what it would be like to hear it",
    front: [
      {
        when: { all: ["aisha.hears"] },
        is: "She has listened to herself at twenty-six say hello. She is sitting on an upturned crate, and has let the engine go cold.",
      },
      {
        when: { all: ["aisha.meet"] },
        is: "She says that it is not her, it is a photograph that he plays with, and that she would like it burned. She says it to the water.",
      },
      {
        is: "She says that she does not know any Kodai. She has picked up a boathook.",
      },
    ],
    look: { as: "worker", gender: "female", hair: "tied", color: "orange", dye: "gray" },
    kind: "pistol",
    resist: { stat: 6, level: 6 },
    where: [{ when: { any: LIVING }, spot: "boat" }],
    phone: { all: ["aisha.meet"] },
  },
  {
    id: "lotus",
    name: "Dr. Lotus LaMarch",
    card: "Did something for Kodai Khan, once",
    is: "a neural technician of fifty in white linen who does scalp massage at Night City Bubbles. She did one evening’s work for one man seventeen years ago, and has been paid not to think about it on the first of every month since",
    voice: "a therapist’s hush. Hurries when she lies",
    wants:
      "to be on a boat to Vancouver with a small case, and for nobody to say the word “consent”",
    front: [
      {
        when: { all: ["lotus.tells"] },
        is: "She has said it out loud. She keeps breathing in, as if there were more room in there than she had expected.",
      },
      {
        is: "She says that she only does shoulders these days. There is a packed case behind the door.",
      },
    ],
    look: { as: "robe", gender: "female", hair: "tied", color: "white", dye: "black" },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ when: { any: ["house.bill", "ai.last"] }, spot: "spa" }],
  },
  {
    id: "dozer",
    name: "Dozer",
    card: "Kodai Khan hired these three as well",
    is: "the big one of the Buttkickers, a hired crew who will break anything for a flat rate. He likes doors, and has just met one",
    voice: "cheerful, loud, narrates himself",
    wants: "the agent, and a bonus for being first",
    front: [{ is: "He has brought the door in with him." }],
    look: { as: "tough", gender: "male", hair: "bald", color: "red" },
    kind: "chrome",
    resist: { stat: 5, level: 4 },
    where: [
      { when: { all: ["raid"], not: ["raid.over"] }, spot: "flat" },
      { when: { all: ["tail"], not: ["tail.over"] }, spot: "with" },
    ],
  },
  {
    id: "fife",
    name: "Sprocket",
    card: "One of the Buttkickers",
    is: "a small quick person with two pistols and a grudge about being picked last",
    voice: "chirpy, vicious, counts out loud",
    wants: "to shoot somebody in a nice jacket",
    front: [{ is: "Has already worked out who is going to be trouble, and is smiling at them." }],
    look: { as: "punk", hair: "mohawk", color: "pink", dye: "blue" },
    kind: "smg",
    where: [{ when: { all: ["raid"], not: ["raid.over"] }, spot: "flat" }],
  },
  {
    id: "candle",
    name: "Candle",
    card: "One of the Buttkickers",
    is: "a very tall woman with a shotgun, who has come in through the balcony",
    voice: "one word at a time",
    wants: "to get home. Her kid has a cold",
    front: [{ is: "She has wiped her feet." }],
    look: { as: "street", gender: "female", hair: "long", color: "yellow", dye: "black" },
    kind: "enforcer",
    where: [{ when: { all: ["raid"], not: ["raid.over"] }, spot: "flat" }],
  },
  {
    id: "orchid",
    name: "Orchid",
    card: "Looks after Dr. LaMarch",
    is: "an attendant at the spa with perfect posture, who used to box",
    voice: "“May I help you with that?”",
    wants: "the guests not to be disturbed",
    front: [{ is: "He has put down the towels in a neat stack." }],
    look: { as: "shopkeeper", gender: "male", hair: "tied", color: "white", dye: "black" },
    kind: "chrome",
    where: [{ when: { all: ["spa"], not: ["spa.over"] }, spot: "spa" }],
  },
  {
    id: "jasmine",
    name: "Jasmine",
    card: "Looks after Dr. LaMarch",
    is: "another of them, with a pistol in the warm towels",
    voice: "“This is a quiet area.”",
    wants: "it over before the steam clears",
    front: [
      { is: "She is between the player and the doctor, and seems to have been there all along." },
    ],
    look: { as: "shopkeeper", gender: "female", hair: "short", color: "green", dye: "blond" },
    kind: "pistol",
    where: [{ when: { all: ["spa"], not: ["spa.over"] }, spot: "spa" }],
  },
  {
    id: "sable",
    name: "Sable",
    card: "Kodai Khan’s bodyguard",
    is: "a bodyguard of thirty-five who has stood behind that dinner table for six years, and has never once said that there is nobody in the other chair",
    voice: "hardly ever",
    wants: "not to be the one who tells him",
    front: [{ is: "She is holding the door, and will not look at the second place setting." }],
    look: { as: "bouncer", gender: "female", hair: "short", color: "black", dye: "white" },
    kind: "solo",
    resist: { stat: 6, level: 5 },
    where: [{ when: { all: ["dinner"], not: ["dinner.over"] }, spot: "house" }],
  },
  {
    id: "teck",
    name: "Teck",
    card: "The other one",
    is: "the new one, who asked, on his first day, who the plate was for",
    voice: "too loud",
    wants: "to keep the job",
    front: [{ is: "He is sweating through a very good shirt." }],
    look: { as: "bouncer", gender: "male", hair: "short", color: "gray", dye: "red" },
    kind: "guard",
    where: [{ when: { all: ["dinner"], not: ["dinner.over"] }, spot: "house" }],
  },
  {
    id: "quill",
    name: "Auditor Quill",
    card: "From Ziggurat, about the traffic",
    is: "a network compliance officer of forty with a clipboard, a respirator and a riot team. Something in the University District has been using the CitiNet of a small country, and it is on nobody’s bill",
    voice: "flat, nasal, reads clauses aloud",
    wants: "whatever is making that noise, in a box, with a number on it",
    front: [
      {
        is: "They have seen the screens. They have stopped reading aloud. Then they say, slowly, that anything found on the network belongs to the network.",
      },
    ],
    look: { as: "office", hair: "short", color: "purple", dye: "gray" },
    kind: "pistol",
    resist: { stat: 7, level: 5 },
    where: [{ when: { all: ["audit"], not: ["audit.over"] }, spot: "farm" }],
  },
  {
    id: "brick",
    name: "The one with the shield",
    card: "Came with the auditor",
    is: "a Ziggurat riot officer behind a clear shield with the company’s logo on it",
    voice: "through a speaker",
    wants: "everybody on the floor",
    front: [{ is: "He is standing on somebody’s lettuces." }],
    look: { as: "guard", gender: "male", hair: "short", color: "blue" },
    kind: "guard",
    where: [{ when: { all: ["audit"], not: ["audit.over"] }, spot: "farm" }],
  },
  {
    id: "lark",
    name: "The one with the drone case",
    card: "Came with the auditor",
    is: "a technician with a rifle on one shoulder and a case of little machines on the other",
    voice: "humming",
    wants: "to try the new ones",
    front: [{ is: "She has opened the case." }],
    look: { as: "soldier", gender: "female", hair: "tied", color: "purple", dye: "pink" },
    kind: "enforcer",
    where: [{ when: { all: ["audit"], not: ["audit.over"] }, spot: "farm" }],
  },
];

export const DESIRE_SPOTS: StorySpot[] = [
  {
    id: "lune",
    name: "La Lune Blue",
    placeKey: "b6",
    why: "Kodai Khan is at his usual table.",
    now: [
      {
        when: { not: ["kodai.lies"] },
        is: "White cloths, blue lamps, no prices. In the corner a table is laid for two, with one chair pushed back exactly as somebody might have left it. Kodai Khan is in the other one. The staff go round that table as if it were a grave.",
      },
      {
        when: { all: ["kodai.lies"] },
        is: "The corner table has been cleared for the first time in years. The staff keep looking at it.",
      },
    ],
  },
  {
    id: "house",
    name: "Kodai Khan’s house on Acadia Way",
    placeKey: "c1",
    room: {
      name: "Kodai Khan’s house",
      kind: "flat",
      light: "lamps",
      walls: "wood",
      color: "green",
      state: "kept",
      things: ["sofa", "table", "computers", "shelves"],
    },
    open: { all: ["kodai.meet"] },
    why: "They live here, he says. He has given you the key.",
    now: [
      {
        when: { not: ["dinner"] },
        is: "A low wooden house behind a gate, with the porch light on. Inside it is as tidy as a shop window. The house itself says good evening, by name, to Kodai Khan, whoever comes in, and then says good evening to somebody else.",
      },
      {
        when: { all: ["dinner"], not: ["dinner.over"] },
        is: "Candles. The table is laid for two. There is a third chair, a kitchen one, brought in for the player.",
      },
      {
        when: { all: ["dinner.over"] },
        is: "The candles are out, and there is glass in the soup. The porch light is still on.",
      },
    ],
  },
  {
    id: "flat",
    name: "Jane Gatsby’s flat",
    placeKey: "f5",
    room: {
      name: "Jane Gatsby’s flat",
      kind: "flat",
      light: "neon",
      walls: "plaster",
      color: "red",
      state: "worn",
      things: ["sofa", "books", "computers", "crates"],
    },
    open: { any: THIEVES },
    why: "Some students up here steal agents off rich people at dinner.",
    now: [
      {
        when: { not: ["raid.over"] },
        is: "Fourth floor, with somebody’s party coming through the wall. A crate of other people’s agents is by the sofa, all face down, like something somebody has been trying not to look at.",
      },
      {
        when: { all: ["raid.over"] },
        is: "No front door, no balcony door, and books all over the floor. The party next door has not stopped.",
      },
    ],
  },
  {
    id: "farm",
    name: "The back greenhouse at Stems & Seeds",
    placeKey: "f7",
    room: {
      name: "The back greenhouse",
      kind: "workshop",
      light: "neon",
      walls: "panel",
      color: "purple",
      state: "worn",
      things: ["plants", "computers", "shelves", "drums"],
    },
    open: { any: FARM },
    why: "Nobody asks a greenhouse why it is using so much power.",
    now: [
      {
        when: { not: ["joined"] },
        is: "Purple lamps, wet heat, tomatoes to the roof. Behind the tomatoes there are racks, and on the racks are agents, tablets, old menu screens, a baby monitor, all lit. From the door it sounds like a crowd a long way off. It is one voice.",
      },
      {
        when: { all: ["joined"] },
        is: "The racks are dark. The tomatoes have never looked better. Somewhere up in the glass somebody is humming.",
      },
    ],
  },
  {
    id: "boat",
    name: "Ash Moran’s boat",
    placeKey: "b7",
    room: {
      name: "Ash Moran’s boat",
      kind: "bedsit",
      light: "lamps",
      walls: "wood",
      color: "blue",
      state: "worn",
      things: ["bed", "kitchen", "bench", "drums"],
    },
    open: { any: LIVING },
    why: "Aisha Tiang ties up here, under another name.",
    now: [
      {
        is: "The last berth on the last pontoon. A water taxi with its engine in pieces, a kettle, a cat’s bowl, and no agent, no screen and no doorbell. On the stern, painted over an older name, is “NO THANK YOU”.",
      },
    ],
  },
  {
    id: "spa",
    name: "Night City Bubbles",
    placeKey: "b10",
    open: { any: ["house.bill", "ai.last"] },
    why: "Dr. LaMarch does scalp massage here. She used to do something else.",
    now: [
      {
        is: "Warm fog, white towels, water music. Everybody whispers. There is eucalyptus in everything.",
      },
    ],
  },
];
