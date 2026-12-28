/** Everybody in "Bathed in Red", and everywhere it goes. The rest of it is in
 * `bathedInRed.ts`. House rule from end to end. Whoever plays this game should not read on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Some way out of the club that ends up at the kids' door. */
export const FOLLOWED = ["kids.follow", "ash.frees", "zero.shows"];
/** Whatever makes the kids decide that they are all right. */
export const TRUSTED = ["chores.heat", "chores.queue", "impaler.trusts"];
/** How it went with the police. */
export const LAWED = ["law.over", "law.talks", "law.pays"];

export const BATHED_PEOPLE: StoryPerson[] = [
  {
    id: "anya",
    name: "Anya",
    card: "Hired you to find Roman Deckard",
    is: "a woman of twenty-six with powder-pink hair, a crochet dress and no chrome in her at all, who drinks out of her own glass bottle. She says that she is a friend of the family. She has not said which end of it",
    voice: "breathy, sweet, trails off into “y’know?”. Quite sharp when she forgets",
    wants: "to be able to tell somebody that Roman has been found",
    front: [
      {
        when: { all: ["body"] },
        is: "She has cried exactly the right amount. She has asked twice if they are SURE that it is him.",
      },
      {
        is: "She says that the headsets are toxic. She has been watching the stairs the whole time.",
      },
    ],
    look: { as: "rich", gender: "female", hair: "long", color: "white", dye: "pink" },
    kind: "fists",
    resist: { stat: 7, level: 5 },
    where: [{ when: { not: ["law"] }, spot: "club" }],
    phone: { all: ["anya.meet"] },
  },
  {
    id: "zero",
    name: "Zero Gees",
    card: "Tends bar at Delirium",
    is: "a bartender of fifty with silver horns and an apron over her corset. Five half-starved kids come in the back way and call her Mom, and she pretends not to know how they get in",
    voice: "smoky, tired, calls everybody “baby”",
    wants: "for those kids to have eaten something, and to be out of the building",
    front: [
      {
        is: "She says that she has not seen any kids. There are five straws in one milkshake on the bar.",
      },
    ],
    look: { as: "bartender", gender: "female", hair: "mohawk", color: "purple", dye: "white" },
    kind: "chrome",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "club" }],
  },
  {
    id: "haggard",
    name: "Magnus Haggard",
    card: "Owns Delirium",
    is: "a tall ruin of sixty in a velvet coat, who can put a cathedral round two hundred people with one hand, and has locked himself in his own bathroom",
    voice: "theatrical, and then, all at once, very small",
    wants: "for it to be tomorrow",
    front: [
      {
        is: "He says, through the door, that he is not here. He is wearing the only crown in the building.",
      },
    ],
    look: { as: "rocker", gender: "male", hair: "long", color: "red", old: true, dye: "gray" },
    kind: "fists",
    resist: { stat: 5, level: 4 },
    where: [
      {
        when: { all: ["body"] },
        spot: "club",
        as: "Upstairs in his apartment, on the wrong side of a bathroom door",
      },
    ],
  },
  {
    id: "boyle",
    name: "Sergeant Boyle",
    card: "The law, at Delirium",
    is: "a precinct sergeant of forty-eight who broke the front window himself so as to have a reason to come in. He is being paid twice tonight, and neither of them is the city",
    voice: "a slow, happy drawl. Enjoys the word “disorderly”",
    wants: "somebody to hand over, and a coffee, and he means the kind with an envelope",
    front: [
      {
        is: "He says that they have got their murderer. He is looking at the player when he says it.",
      },
    ],
    look: { as: "cop", gender: "male", hair: "short", color: "blue", dye: "brown" },
    kind: "cop",
    resist: { stat: 6, level: 5 },
    where: [{ when: { all: ["law"], not: LAWED }, spot: "club" }],
  },
  {
    id: "pell",
    name: "Officer Pell",
    card: "Boyle’s partner",
    is: "a constable of twenty-three in the second week of the job, who had thought that it would be different",
    voice: "says “Sarge?” as a whole sentence",
    wants: "somebody to tell them what the right thing is",
    front: [{ is: "They are holding a pair of handcuffs as if they were hot." }],
    look: { as: "cop", hair: "short", color: "blue", dye: "blond" },
    kind: "cop",
    resist: { stat: 5, level: 3 },
    where: [{ when: { all: ["law"], not: LAWED }, spot: "club" }],
  },
  {
    id: "impaler",
    name: "The Impaler",
    card: "Looks after Home",
    is: "a person of twenty in a dusty cape and long porcelain teeth, whose real name is Colin. There are sixty kids down there, and he knows all of their birthdays. His own is in three weeks. At twenty-one you have to leave",
    voice: "a drone, meant to be frightening. It cracks when he laughs",
    wants: "somebody to look after them when he goes",
    front: [
      {
        when: { any: TRUSTED },
        is: "He has let them see him without the cape. He has got a list of who takes sugar.",
      },
      { is: "He says that he does not trust them, and is not sorry. He has saved them a seat." },
    ],
    look: { as: "ragged", gender: "male", hair: "hood", color: "black", dye: "black" },
    kind: "blade",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "home" }],
    phone: { any: TRUSTED },
  },
  {
    id: "dave",
    name: "Dave",
    card: "One of the ones with the teeth",
    is: "a quiet person of twenty who runs the sick line at Home out of a rusty tin. He used to be at the university. He did something unkind there once, to somebody who was ill, and he has been trying to put it right ever since",
    voice: "hardly any. Counts pills under his breath",
    wants: "to have been useful",
    front: [
      {
        when: { all: ["fever"] },
        is: "His eyes have gone red, and they stay red. There is steam coming off his collar. He says sorry, round the teeth, whenever the voice has finished.",
      },
      { is: "He says that he is fine. He has got two coats on, and he is shaking." },
    ],
    look: { as: "medic", gender: "male", hair: "short", color: "gray", dye: "white" },
    kind: "fists",
    where: [
      {
        when: { all: ["call"] },
        spot: "dock",
        as: "On his knees in the middle of the floor, with his teeth out and steam coming off him",
      },
      { spot: "home" },
    ],
  },
  {
    id: "twothee",
    name: "Two Thee",
    card: "Home’s expert on machines",
    is: "a wiry kid of seventeen with a soldering iron behind one ear, who had their own company before they had their own key. They only trust what they can take apart",
    voice: "“Yo.” Fast, sideways, makes up words and expects people to keep up",
    wants: "five minutes with somebody else’s teeth",
    front: [
      {
        is: "They say that adults are sketchy. They have already lifted the player’s watch, and are giving it back mended.",
      },
    ],
    look: { as: "tech", hair: "mohawk", color: "green", dye: "green" },
    kind: "fists",
    resist: { stat: 6, level: 4 },
    where: [{ spot: "home" }],
    phone: { any: TRUSTED },
  },
  {
    id: "roman",
    name: "Roman Deckard",
    card: "Heir to Cactus Water",
    is: "a man of twenty-two in somebody else’s jumper, peeling potatoes very badly. As far as the city knows he was found dead at Delirium with two holes in his neck. It was his own idea. He is rather proud of the holes",
    voice: "polite, dry, stops to think. A rich boy trying not to sound like it",
    wants: "to stay dead, for just as long as it takes his family to stop",
    front: [
      {
        when: { all: ["fever"] },
        is: "He has gone as white as he was meant to be. He says that it is his fault, and that it was only supposed to be for a week.",
      },
      {
        is: "He says that he is Rowan, and does the potatoes. He has taken off about a half of each.",
      },
    ],
    look: { as: "nomad", gender: "male", hair: "short", color: "brown", dye: "brown" },
    kind: "fists",
    resist: { stat: 6, level: 4 },
    where: [
      { when: { any: TRUSTED }, spot: "home", as: "In the kitchen, behind a mountain of potatoes" },
    ],
    phone: { all: ["roman.found"] },
  },
  {
    id: "herschel",
    name: "Herschel",
    card: "Runs the crematorium",
    is: "an undertaker of seventy, round, unhurried, with a string of prayer beads and a clean collar. He says good morning to everybody who is brought in",
    voice: "gentle. Speaks of the dead in the present tense",
    wants: "for one of his to be brought back, so that he can finish what he promised him",
    front: [
      {
        when: { all: ["crem.tells"] },
        is: "He has laid a place for Mr. Novak, and lit the lamp. He would like him home by Friday.",
      },
      {
        is: "He says that everybody is accounted for. He has never been a good liar, and he has never needed to be.",
      },
    ],
    look: { as: "robe", gender: "male", hair: "bald", color: "orange", old: true, dye: "gray" },
    kind: "fists",
    resist: { stat: 7, level: 5 },
    where: [{ spot: "crem" }],
    phone: { all: ["crem.tells"] },
  },
  {
    id: "lilah",
    name: "Lilah Deckard",
    card: "Runs Cactus Water. Roman’s mother",
    is: "an executive of fifty in a suit that has been slept in. A year ago her daughter died, and tonight they told her about her son. She pays the police to find people for her, because nobody else would",
    voice: "low, exact, corporate. Every so often a word will not come out",
    wants: "whoever did it, in a room, for one hour",
    front: [
      {
        when: { all: ["lilah.told"] },
        is: "She has sat down on the floor of a very expensive hotel, and is laughing, with both hands over her mouth.",
      },
      {
        when: { all: ["lilah.water"] },
        is: "She has said it out loud. She keeps looking at the bottle on the table as if it might answer.",
      },
      {
        is: "She says that she does not think it was the player. She has six people behind her who have not been told that.",
      },
    ],
    look: { as: "suit", gender: "female", hair: "tied", color: "green", dye: "blond" },
    kind: "pistol",
    resist: { stat: 7, level: 5 },
    where: [
      {
        when: { all: ["call"] },
        spot: "dock",
        as: "Standing very straight at the far wall, with a full glass in her hand",
      },
      { spot: "suite" },
    ],
    phone: { all: ["lilah.meet"] },
  },
  {
    id: "maskone",
    name: "The big one in the red mask",
    card: "Hired hand",
    is: "a hired man in a cheap red plastic visor, breathing hard inside it. He was told that this would be a lady and a sick kid",
    voice: "muffled",
    wants: "his money, and to take that thing off his face",
    front: [{ is: "The elastic is too tight." }],
    look: { as: "tough", gender: "male", hair: "hood", color: "red" },
    kind: "guard",
    where: [{ when: { all: ["loose"], not: ["masks.over"] }, spot: "dock" }],
  },
  {
    id: "masktwo",
    name: "The thin one in the red mask",
    card: "Hired hand",
    is: "a hired gun in the same red visor, who is here to see that it is done, and to film it",
    voice: "flat",
    wants: "the bottle empty, and nobody to say that they saw",
    front: [{ is: "They have not stopped recording." }],
    look: { as: "solo", hair: "hood", color: "red" },
    kind: "solo",
    where: [{ when: { all: ["loose"], not: ["masks.over"] }, spot: "dock" }],
  },
];

export const BATHED_SPOTS: StorySpot[] = [
  {
    id: "club",
    name: "Delirium",
    placeKey: "c4",
    why: "Roman Deckard was last seen at Delirium.",
    now: [
      {
        when: { any: LAWED },
        is: "The front window is all over the sidewalk. Inside there are chairs on tables, tape across the second floor, and one headset still playing a cathedral to nobody.",
      },
      {
        when: { all: ["body"] },
        is: "Half of the club is screaming, and the other half thinks that it is part of the show. There is a ring of bouncers on the second floor with their backs to something on the ground.",
      },
      {
        is: "Three floors of black lace and bare steel. They give you a headset at the door, and it turns into whatever you paid for: a graveyard, a ballroom, the bottom of the sea. Anybody who is not wearing one is only a dark shape, so that you will feel sorry for them.",
      },
    ],
  },
  {
    id: "home",
    name: "Home",
    placeKey: "l2",
    room: {
      name: "Home, under the deli",
      kind: "landing",
      light: "lamps",
      walls: "brick",
      color: "orange",
      state: "worn",
      things: ["bunks", "drums", "crates", "sofa"],
    },
    open: { any: FOLLOWED },
    why: "The kids with the teeth live under here, and call it Home.",
    now: [
      {
        when: { all: ["call"] },
        is: "They are packing. Sixty kids are folding up a town without making a sound, and the smallest ones have a job as well. Dave’s tin is on the table with nobody touching it.",
      },
      {
        is: "Through a grate, along a pipe, and then it opens out: brick arches, a hundred odd lamps, sixty kids. The signs on the walls are in glowing paint, and only they can read them. Over the way in are five rules. Number three is NO HITTING. Somebody has hung curtains where there is no window.",
      },
    ],
  },
  {
    id: "crem",
    name: "Herschel’s Crematorium",
    placeKey: "k1",
    open: { any: ["body.reads", "roman.why"] },
    why: "Whoever was lying at Delirium had already been looked after by an undertaker, and this one’s thread was on his toe.",
    now: [
      {
        is: "A low warm building with a garden that has no business growing there. There are chairs for people to sit on for as long as they like. On a shelf is a row of names, each with a lamp in front of it, and one of the lamps is not lit.",
      },
    ],
  },
  {
    id: "suite",
    name: "The top suite at the Highcourt Plaza",
    placeKey: "h2",
    room: {
      name: "The top suite at the Highcourt Plaza",
      kind: "hotel",
      light: "lamps",
      walls: "panel",
      color: "green",
      state: "kept",
      things: ["sofa", "plants", "desk", "bed"],
    },
    open: { any: ["law.talks", "law.pays", "law.over", "roman.found"] },
    why: "Lilah Deckard has been paying the police from here.",
    now: [
      {
        when: { all: ["call"] },
        is: "The door is standing open, and the guards are looking for her in the wrong direction. There is one shoe in the elevator.",
      },
      {
        is: "Silk walls, a grand piano, and six people with their jackets undone. On every surface there are bottles of Cactus Water, in rows, with the label to the front. She has not opened one of them. She is drinking something else.",
      },
    ],
  },
  {
    id: "dock",
    name: "The empty shed on Dock 13",
    placeKey: "j1",
    room: {
      name: "The empty shed on Dock 13",
      kind: "workshop",
      light: "dark",
      walls: "metal",
      color: "red",
      state: "ruined",
      things: ["crates", "drums", "bench", "fire"],
    },
    open: { all: ["call"] },
    why: "The Red Knight has got Dave and Lilah Deckard here, and says that only one of them may leave.",
    now: [
      {
        when: { all: ["clear"] },
        is: "The flares have burned down to a stink. Rain is coming through the roof onto a red plastic visor and a broken glass.",
      },
      {
        is: "A long shed with the roof half off. There are flares burning all over the floor, and from up in the gallery you can see that they make the shape of a helmet. There is a camera on a stand, a loudspeaker on a chain, and two people with a great deal of floor in between them.",
      },
    ],
  },
];
