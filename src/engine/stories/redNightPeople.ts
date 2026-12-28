/** Everybody in "One Red Night", and everywhere it goes. The rest of it is in `oneRedNight.ts`.
 * House rule from end to end. Whoever plays this game should not read on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Whatever says who is wearing the helmet when somebody dies. */
export const NAMED = ["anya.tells", "tip.traces", "grove.listens", "ab.other"];
/** Some way of knowing where the silver card goes. */
export const CARDED = ["card.raegan", "card.michael", "card.ab"];

export const RED_NIGHT_PEOPLE: StoryPerson[] = [
  {
    id: "michael",
    name: "Michael Deckard",
    card: "Wants the Red Knight dead",
    is: "a tall, fit man of fifty-eight who started a water company, walked out for a newspaper, and came back a year later as somebody else’s vice president. He has buried most of his family this year, and he looks extremely well. He has cold hands, and smells of limes",
    voice: "warm, rueful, unhurried. He gives people nicknames that they do not like",
    wants: "a dead knight, with a helmet on, and a photograph of it",
    front: [
      {
        when: { any: ["concert.over"] },
        is: "He says that he is so proud of them. He has asked twice if anybody at that concert said a name.",
      },
      {
        is: "He says that grief is a funny thing. He has a new suit on for it. There is a second glass on the table, and a new label for a new water.",
      },
    ],
    look: { as: "rich", gender: "male", hair: "short", color: "white", old: true, dye: "gray" },
    kind: "pistol",
    resist: { stat: 8, level: 7 },
    where: [{ when: { not: ["grove"] }, spot: "flat" }],
    phone: { all: ["michael.meet"] },
  },
  {
    id: "anya",
    name: "Anya",
    card: "Michael Deckard’s fiancée",
    is: "a woman of twenty-six with powder-pink hair and a great deal of crochet, who was his secretary, and then found that it was easier to say yes. She has begun to sleep with a chair against the door",
    voice:
      "breathy, sweet, trails off into “y’know?”. Drops it completely when he is out of the room",
    wants:
      "to get to the end of this with her own name still in the ordinary part of the newspaper",
    front: [
      {
        when: { all: ["anya.tells"] },
        is: "She has packed a bag, and hidden it behind the aviary. She has stopped saying “y’know”.",
      },
      { is: "She says that they are SO happy. She has put the sofa in between them." },
    ],
    look: { as: "rich", gender: "female", hair: "long", color: "white", dye: "pink" },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "flat", as: "Up in the aviary on the roof, feeding somebody else’s birds" }],
    phone: { all: ["anya.tells"] },
  },
  {
    id: "raegan",
    name: "Raegan Halley",
    card: "Sings for Protocon",
    is: "the singer of an electric punk band, twenty-five, purple all over, with half a head of white spikes. She was Layla Deckard’s girlfriend until the night before Layla died, and has written nothing but songs about it since",
    voice: "loud, fast, no filter. Quiet when she says “Layla”",
    wants: "to know why. She has stopped caring what it costs her",
    front: [
      {
        when: { all: ["raegan.calms"] },
        is: "She has said sorry eleven times. She has given them her own backstage pass, and it still has gum on it.",
      },
      { is: "She says that she knows who they are. She is holding a sushi plate like a discus." },
    ],
    look: { as: "rocker", gender: "female", hair: "mohawk", color: "purple", dye: "white" },
    kind: "blade",
    resist: { stat: 6, level: 5 },
    where: [
      { when: { all: ["raegan.calms"], any: ["raegan.tells"] }, spot: "plaza" },
      { spot: "sushi" },
    ],
    phone: { all: ["raegan.calms"] },
  },
  {
    id: "shan",
    name: "Shannah Doole",
    card: "Drums for Protocon, and runs it",
    is: "a drummer of twenty-eight with a pair of lit drumsticks down her boots, who does the money, the driving and the apologizing",
    voice: "steady, dry. Counts to four before she says anything important",
    wants: "for Raegan to be alive at the end of the set",
    front: [
      {
        is: "She says that it can all be talked about outside, because she likes this restaurant.",
      },
    ],
    look: { as: "punk", gender: "female", hair: "big", color: "red", dye: "black" },
    kind: "fists",
    resist: { stat: 7, level: 6 },
    where: [
      { when: { all: ["raegan.calms"], any: ["raegan.tells"] }, spot: "plaza" },
      { spot: "sushi" },
    ],
  },
  {
    id: "kin",
    name: "Kinneth",
    card: "Plays guitar for Protocon",
    is: "a guitarist of twenty-six, covered in skulls, very shy, who has never once been given a solo and has never once brought it up",
    voice: "“Whatever you guys think.” Then one good idea, muttered",
    wants: "a solo",
    front: [{ is: "He has saved the player some ginger." }],
    look: { as: "rocker", gender: "male", hair: "long", color: "black", dye: "black" },
    kind: "fists",
    where: [
      { when: { all: ["raegan.calms"], any: ["raegan.tells"] }, spot: "plaza" },
      { spot: "sushi" },
    ],
  },
  {
    id: "dov",
    name: "Brother Tern",
    card: "An Inquisitor, at the next table",
    is: "a gaunt man with a pin on his collar and a bone saw in his sleeve, one of the ones who think that chrome is a sin and cut it out of people to help them. He lives upstairs. There is no machinery upstairs",
    voice: "a kind, soft hum",
    wants: "to save somebody before the dessert comes",
    front: [
      { is: "He says that he will pray for them. He has laid the saw next to his chopsticks." },
    ],
    look: { as: "robe", gender: "male", hair: "bald", color: "white" },
    kind: "blade",
    where: [{ when: { all: ["accuse"], not: ["accuse.over", "kin.act"] }, spot: "sushi" }],
  },
  {
    id: "mercy",
    name: "Sister Mercy",
    card: "An Inquisitor, with a mallet",
    is: "a broad woman in white linen with a mallet, who has been staring at Raegan’s neck implant since the soup",
    voice: "says “amen” instead of “yes”",
    wants: "to hold them still for Brother Tern",
    front: [{ is: "She has moved her chair so that it is in front of the door." }],
    look: { as: "robe", gender: "female", hair: "tied", color: "white", dye: "blond" },
    kind: "chrome",
    where: [{ when: { all: ["accuse"], not: ["accuse.over", "kin.act"] }, spot: "sushi" }],
  },
  {
    id: "wasp",
    name: "The one with the controls",
    card: "Was flying something over the concert",
    is: "a hired pilot in a hood at the edge of the crowd, with a box of sticks and switches and three drones up. They have a silver card in one pocket that they were told not to lose",
    voice: "mutters numbers",
    wants: "the singer to stop, and the rest of the fee",
    front: [{ is: "They are not looking at the stage. Everybody else is." }],
    look: { as: "nomad", hair: "hood", color: "gray" },
    kind: "smg",
    where: [{ when: { all: ["song"], not: ["concert.over"] }, spot: "plaza" }],
  },
  {
    id: "ab",
    name: "Mr. Abernathy",
    card: "Drives a school bus",
    is: "a bus driver of sixty-three in a knitted red scarf. His wife drank Cactus Water because it said on the label that it was good for the heart. On Tuesdays he puts out forty chairs. Some of the time he is the Red Knight. They take turns",
    voice:
      "careful, a little formal, stops to find his glasses. The gruff voice is for the microphone",
    wants: "somebody to say it out loud, and for nobody else to be hurt because he was angry once",
    front: [
      {
        when: { all: ["ab.tells"] },
        is: "He has made them a cup of tea. He says that he always thought that it would be a relief, and it is.",
      },
      {
        is: "He says that it is a choir. There are forty people behind him holding hymn books, and four of the books are the right way up.",
      },
    ],
    look: { as: "worker", gender: "male", hair: "short", color: "red", old: true, dye: "white" },
    kind: "fists",
    resist: { stat: 5, level: 5 },
    where: [{ spot: "chapel" }],
    phone: { all: ["ab.tells"] },
  },
  {
    id: "opal",
    name: "Opal",
    card: "Keeps the book",
    is: "a girl of nineteen with a cough, who does the machines for them, the headsets and the messages, because nobody else there knows how. She started it. Her little brother’s name is on the second page",
    voice: "flat, funny, tired. Twice her age",
    wants: "to know which one of them did it, and is afraid that somebody will tell her",
    front: [{ is: "She has a big ledger on her knees, and both arms round it." }],
    look: { as: "tech", gender: "female", hair: "long", color: "yellow", dye: "red" },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "chapel" }],
  },
  {
    id: "knight",
    name: "The Red Knight",
    card: "Red armor, and a helmet",
    is: "a tall figure in real armor, red, enameled, powered, with a voice machine in the helmet. It is Michael Deckard. He read about the Red Knight in the paper, and thought: how useful. Everybody who could have said what he did has been killed by somebody in a red helmet, and none of the forty at the chapel has dared to say that it was not them",
    voice: "pleasant, in no hurry, through a machine. He says “I did ask nicely”",
    wants: "one more body, in this armor, that is not his",
    front: [
      {
        when: { all: ["knight.named"] },
        is: "The helmet is off. He has not got a hair out of place. He says that they are both professional people.",
      },
      {
        is: "He is standing among silver trees in front of a picture of his daughter, made of light. She is saying something, and there is no sound. He has turned it off.",
      },
    ],
    look: { as: "chromer", gender: "male", hair: "hood", color: "red" },
    kind: "chrome",
    resist: { stat: 9, level: 7 },
    where: [{ when: { all: ["grove"], not: ["down"] }, spot: "grove" }],
  },
];

export const RED_NIGHT_SPOTS: StorySpot[] = [
  {
    id: "flat",
    name: "Apartment 8C at Pleasant Valley",
    placeKey: "w6",
    room: {
      name: "Apartment 8C",
      kind: "flat",
      light: "lamps",
      walls: "plaster",
      color: "white",
      state: "kept",
      things: ["sofa", "table", "plants", "books"],
    },
    why: "Michael Deckard is staying here, where there is nothing that anybody could hack.",
    now: [
      {
        when: { all: ["grove"] },
        is: "The door is not locked. His clothes are on the bed, laid out in the shape of a man. There is a long rack in the closet with nothing on it, and a smell of limes and red enamel.",
      },
      {
        is: "Brass switches, a spiral stair, a real fire. There is not one machine in the building. He says that this is on account of the Red Knight. He has a view, from the window, of the restaurant next door.",
      },
    ],
  },
  {
    id: "sushi",
    name: "Mister Rice Guy",
    placeKey: "w3",
    open: { all: ["michael.meet"] },
    why: "Michael Deckard has paid for a dinner here, and says that it comes with a clue.",
    now: [
      {
        when: { any: ["accuse.over", "kin.act"] },
        is: "A cartoon cat is asking everybody, from every screen, to please rate the disturbance. The belts have started up again. There is a mallet going round on one of them.",
      },
      {
        is: "There are no waiters, no kitchen and no door that anybody can find. Little plates go by on nine belts in five colors. On the wall is a cat, six meters high, who knows the player’s name. It would like to offer them a lucky treat.",
      },
    ],
  },
  {
    id: "plaza",
    name: "The stage in Night City Plaza",
    placeKey: "g11",
    ground: {
      at: "park",
      light: "neon",
      walls: "concrete",
      state: "kept",
      weather: "dry",
      things: ["stand", "generator", "barriers", "tree", "crates"],
    },
    open: { all: ["raegan.tells"] },
    why: "Protocon are playing here tonight, and there is one song that is meant for the Red Knight.",
    now: [
      {
        when: { any: ["concert.over"] },
        is: "Trodden grass, one shoe, a dead drone in the fountain. Somebody has left a red paper helmet on the stage, folded very neatly.",
      },
      {
        when: { all: ["song"] },
        is: "Every light in the park has gone out, except for the ones that people are holding.",
      },
      {
        is: "Four thousand people on the grass, a stage the size of a bus, and no crew. Raegan let them all go last week, so that nobody would be hurt but her. There are cables everywhere, and none of them has a label.",
      },
    ],
  },
  {
    id: "chapel",
    name: "The hall under Holy Angels",
    placeKey: "a9",
    room: {
      name: "The hall under Holy Angels",
      kind: "chapel",
      light: "lamps",
      walls: "wood",
      color: "brown",
      state: "worn",
      things: ["table", "books", "bench", "kitchen"],
    },
    open: { any: ["helmets.follow", "helmet.reads"] },
    why: "The people in the paper helmets went back here after the concert.",
    now: [
      {
        is: "A tea urn, forty chairs in a ring, and a banner that says HOLY ANGELS COMMUNITY CHOIR, on which the paint is still wet. On a peg by the door, between two raincoats, hangs a red helmet. It is papier-mâché.",
      },
    ],
  },
  {
    id: "grove",
    name: "The Deckard plot in Seral Grove",
    placeKey: "q4",
    ground: {
      at: "park",
      light: "neon",
      walls: "metal",
      state: "kept",
      weather: "dry",
      things: ["tree", "fountain", "graves", "bench", "stand"],
    },
    open: { any: CARDED },
    why: "The silver card opens a buried garden where rich families keep their dead, and the Deckards have a plot.",
    now: [
      {
        when: { all: ["down"] },
        is: "The drones are lying about in the silver leaves. Layla Deckard is still talking, and now there is sound.",
      },
      {
        is: "A garden under the ground, with no soil in it. The trees are steel, and the leaves are light. The river is numbers. As you go by, the dead look up from under the trees, smile, and say your name, as if they had been hoping it was you.",
      },
    ],
  },
];
