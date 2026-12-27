/** Everybody in "Popcorn-Flavored Kibble", and everywhere it goes. The rest of it is in
 * `popcornFlavoredKibble.ts`. House rule from end to end. Whoever plays this game should not
 * read on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Whatever says that it is not the film he is after. */
export const STAR = ["finch.tells", "cookie.tells", "set.guns", "mal.sells", "mal.trade"];
/** Whatever says who has been breaking things. */
export const STUNTS = ["buck.tells", "set.light"];

export const POPCORN_PEOPLE: StoryPerson[] = [
  {
    id: "fanta",
    name: "Fanta Senait",
    card: "Hired you to get her film finished",
    is: "a director of twenty-nine in a boiler suit covered in tape, making her first real picture in a dead shopping mall. She has slept four hours since Sunday and thinks that every single thing is wonderful, including the fire",
    voice:
      "breathless, sincere, frames people with her fingers while they talk. “Yes. YES. Do that again but sadder”",
    wants: "one last shot, at golden hour, in one take",
    front: [
      {
        when: { all: ["canned"] },
        is: "She has the shot. She has watched it nine times on a screen the size of a playing card. She has started to notice how many people are bleeding.",
      },
      {
        is: "She says that every great picture is cursed. She has a list of the accidents and has given them titles.",
      },
    ],
    look: { as: "roadcrew", gender: "female", hair: "big", color: "yellow", dye: "black" },
    kind: "fists",
    resist: { stat: 6, level: 3 },
    where: [{ spot: "set" }],
    phone: { all: ["fanta.meet"] },
  },
  {
    id: "teresa",
    name: "Teresa Senait",
    card: "Her sister, who produces",
    is: "Fanta’s older sister, thirty-eight, with a calculator on a chain round her neck. She has been paying for Fanta’s dreams since Fanta was nine. She has not looked anybody in the eye since Monday",
    voice: "clipped, dry, adds things up aloud. Goes gentle only when she talks about her sister",
    wants: "for Fanta never to find out, and for it to stop",
    front: [
      {
        when: { all: ["teresa.tells"] },
        is: "She has told the player and is still standing up, which has surprised her. She keeps looking across at Fanta.",
      },
      {
        is: "She says that the accidents are just what happens on a small budget. She says it before she is asked.",
      },
    ],
    look: { as: "office", gender: "female", hair: "tied", color: "red", dye: "black" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "set" }],
    phone: { all: ["teresa.tells"] },
  },
  {
    id: "mael",
    name: "Mael Cartaret",
    card: "The star of the film",
    is: "a leading man of sixty-one with one good film in him and a coat with his own name in it. He has shot, on screen, four hundred and six people. Off it, he cannot open a jar",
    voice:
      "a big velvet voice that arrives a second before he does. Calls everybody “dear heart”, because he cannot tell who they are",
    wants: "to be good in something before he is dead",
    front: [
      {
        when: { all: ["mael.eyes"] },
        is: "He has told the player, and is embarrassingly grateful. He has taken their arm twice to cross a flat floor.",
      },
      {
        is: "He has just greeted a coat stand warmly. He gets to his marks exactly right, every time, and his lips move as he walks.",
      },
    ],
    look: { as: "rocker", gender: "male", hair: "long", color: "white", old: true, dye: "white" },
    kind: "fists",
    resist: { stat: 6, level: 4 },
    where: [{ spot: "trailers" }],
  },
  {
    id: "etan",
    name: "Etan Sim",
    card: "Plays the killer",
    is: "an actor of thirty-four with the face of a murderer who has played nothing but murderers, collects china, and faints at blood. He is frightened of something and is acting as if he were not, badly",
    voice: "so soft that people lean in. Apologizes to furniture",
    wants: "somebody else to have heard what he heard",
    front: [
      {
        when: { all: ["etan.tells"] },
        is: "He has told somebody. He has eaten a whole biscuit.",
      },
      {
        is: "He asks if it is loud out there. He asks if they are using the real guns today, and laughs, and does not mean it.",
      },
    ],
    look: { as: "punk", gender: "male", hair: "bald", color: "black" },
    kind: "fists",
    resist: { stat: 5, level: 4 },
    where: [{ spot: "trailers" }],
    phone: { all: ["etan.box"] },
  },
  {
    id: "lazar",
    name: "Lazar",
    card: "Makes the costumes, and looks after the guns",
    is: "a costume technician of fifty with pins in his mouth and a gun safe under his sewing table. The production could afford one of him",
    voice: "through the pins. Suffering, thorough",
    wants: "to be told about things before they happen, once",
    front: [
      {
        is: "He has a costume on the table that somebody has altered without asking him. He has never been so insulted.",
      },
    ],
    look: { as: "tech", gender: "male", hair: "short", color: "purple", old: true, dye: "purple" },
    kind: "blade",
    resist: { stat: 5, level: 4 },
    where: [{ spot: "trailers" }],
  },
  {
    id: "cookie",
    name: "Cookie",
    card: "Feeds eighty people out of a van",
    is: "an ex-Navy cook of fifty-five with a ladle, forearms and views",
    voice: "a bellow with a heart in it",
    wants: "one real lemon, and to know what happened to number eighty",
    front: [
      {
        when: { all: ["cookie.tells"] },
        is: "She has a lemon in her apron pocket, and touches it now and then for luck.",
      },
      {
        is: "She says that she will not discuss anything with anybody until somebody has brought her what is on the list. The list has one thing on it.",
      },
    ],
    look: { as: "cook", gender: "female", hair: "tied", color: "blue", dye: "red" },
    kind: "blade",
    resist: { stat: 6, level: 6 },
    where: [{ spot: "set" }],
  },
  {
    id: "buck",
    name: "Buck",
    card: "Works the snake",
    is: "a puppeteer of forty who built the film’s monster in his garage: six meters of steel cobra called Duchess, who has slept on the end of his bed. Somebody let her out",
    voice: "a mournful drawl. Talks to the ceiling, in case she is up there",
    wants: "Duchess back in her basket before she eats another prop",
    front: [
      {
        when: { all: ["buck.tells"] },
        is: "He is plaiting ribbon into Duchess’s hood. She is letting him.",
      },
      { is: "He is holding a dead rat made of felt, and rattling it at an air vent." },
    ],
    look: { as: "nomad", gender: "male", hair: "hat", color: "green", dye: "brown" },
    kind: "fists",
    resist: { stat: 4, level: 3 },
    where: [{ spot: "set" }],
  },
  {
    id: "rustle",
    name: "Rustle",
    card: "Leads the stunt crew",
    is: "the head of a stunt crew called the Understudies: forty, scarred in all the photogenic places, and out of work since the studios bought a machine. He was never told that he would be good at crime",
    voice: "gravel, with excellent projection. Announces what he is about to do, for safety",
    wants: "work, any of it, and nobody hurt. He has a chart",
    front: [
      {
        when: { all: ["rustle.turns"] },
        is: "He is happier than anybody ought to be who has been told that the guns are real. He is measuring a fall.",
      },
      {
        when: { any: ["rustle.tells"] },
        is: "He has owned up. He would like it to be noted that nobody had so much as a nosebleed.",
      },
      {
        is: "He has struck a pose between the player and the way out. It is a good pose. He has held it a little too long.",
      },
    ],
    look: { as: "tough", gender: "male", hair: "long", color: "orange", dye: "blond" },
    kind: "chrome",
    resist: { stat: 6, level: 5 },
    where: [{ when: { any: STUNTS }, spot: "stunts" }],
    phone: { all: ["rustle.tells"] },
  },
  {
    id: "tumble",
    name: "Tumble",
    card: "One of the Understudies",
    is: "a stuntwoman of twenty-six who has been set on fire eleven times, professionally",
    voice: "“And… action.” Under her breath, before everything",
    wants: "to do the one off the balcony",
    front: [{ is: "She is already up on something, looking down, and working out where to land." }],
    look: { as: "punk", gender: "female", hair: "short", color: "red", dye: "orange" },
    kind: "blade",
    where: [{ when: { all: ["stunts"], not: ["stunts.over"] }, spot: "stunts" }],
  },
  {
    id: "pratt",
    name: "Pratt",
    card: "One of the Understudies",
    is: "a very large stuntman whose whole trade is being thrown through windows",
    voice: "“Oof,” in advance",
    wants: "a softer floor",
    front: [{ is: "He is standing in front of a window. It seems to be habit." }],
    look: { as: "tough", gender: "male", hair: "short", color: "gray", dye: "black" },
    kind: "fists",
    where: [{ when: { all: ["stunts"], not: ["stunts.over"] }, spot: "stunts" }],
  },
  {
    id: "malarkey",
    name: "Malarkey",
    card: "Takes pictures of famous people without asking",
    is: "a photographer of forty-five in a raincoat full of lenses, who has lived on a balcony for a week with a very long one pointed at the mall. Everybody hates him. He keeps a scrapbook about it",
    voice: "a hurried whisper, all insinuation. “Just between us, sweetheart”",
    wants: "one picture that somebody would be ashamed of",
    front: [
      {
        is: "He has something good. He would like the player to know that he has something good. He would like something better for it.",
      },
    ],
    look: { as: "reporter", gender: "male", hair: "hat", color: "gray", dye: "brown" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [
      { when: { all: ["snaps"], not: ["snaps.over", "snaps.past", "snaps.pose"] }, spot: "with" },
      { spot: "balcony" },
    ],
    phone: { any: ["mal.trade", "mal.sells"] },
  },
  {
    id: "flash",
    name: "Flash",
    card: "Carries Malarkey’s lights",
    is: "his nephew, nineteen, with a flashgun in each hand",
    voice: "“This way! This way! Over here!”",
    wants: "to be paid this month",
    front: [{ is: "He has blinded two pedestrians and a dog." }],
    look: { as: "courier", gender: "male", hair: "short", color: "yellow", dye: "pink" },
    kind: "blade",
    where: [
      { when: { all: ["snaps"], not: ["snaps.over", "snaps.past", "snaps.pose"] }, spot: "with" },
    ],
  },
  {
    id: "darrel",
    name: "Darrel Marchant",
    card: "Etan Sim’s ex-husband",
    is: "a potter of forty-one with clay to the elbows, who threw a plate at his husband three years ago, missed, and has been making the set up again ever since",
    voice: "gruff, short. Voice cracks on the name “Etan”",
    wants: "to be asked round",
    front: [
      {
        when: { all: ["darrel.opens"] },
        is: "He has washed his hands. He is trying on a second shirt.",
      },
      {
        is: "He says that he is not interested in anything that man has to send him. He has already cleared a space on the table.",
      },
    ],
    look: { as: "worker", gender: "male", hair: "tied", color: "brown", dye: "gray" },
    kind: "fists",
    resist: { stat: 4, level: 3 },
    where: [{ spot: "kiln" }],
    phone: { all: ["darrel.opens"] },
  },
  {
    id: "lettice",
    name: "Lettice",
    card: "Grows things at Jack ‘N’ the Green",
    is: "a gardener of sixty-eight with one lemon tree, one lemon and a shotgun",
    voice: "slow, suspicious, warms up like soil",
    wants: "a part. She has never said so to anybody",
    front: [{ is: "She is standing between the player and a small tree in a bathtub." }],
    look: { as: "nomad", gender: "female", hair: "hat", color: "green", old: true, dye: "white" },
    kind: "enforcer",
    resist: { stat: 5, level: 5 },
    where: [{ spot: "garden" }],
  },
  {
    id: "finch",
    name: "Perpetua Finch",
    card: "Insures films, and regrets it",
    is: "a bond officer of fifty-two at Halcyon Completion, who has read every script in the city and enjoyed one. She guarantees that films get finished, or pays when they do not",
    voice:
      "beautifully dry. Reads figures as if they were poetry, and poetry as if it were figures",
    wants: "not to pay out two million on a picture with a snake in it",
    front: [
      {
        when: { all: ["finch.voids"] },
        is: "She has torn something up, and has a little color in her cheeks. She has asked if there are any tickets.",
      },
      {
        is: "She has the Senait file open on her desk already. Somebody changed a line in it on Monday, and she has been looking at that line.",
      },
    ],
    look: { as: "office", gender: "female", hair: "short", color: "blue", old: true, dye: "gray" },
    kind: "fists",
    resist: { stat: 7, level: 5 },
    where: [{ spot: "bond" }],
    phone: { any: ["finch.tells"] },
  },
  {
    id: "softly",
    name: "Softly Bose",
    card: "Put up the money for the film",
    is: "a moneylender of fifty-eight who has seen too many gangster films and dresses like all of them at once. No real mobster will sit with him, so he holds court at a theme restaurant, where the waiters have to",
    voice:
      "a whisper, copied from a film. Drops it when something is hot, and has to go and find it again",
    wants: "two million, and for somebody to call him Don without being on shift",
    front: [
      {
        when: { all: ["called"] },
        is: "He has done the sum again. A living Mael Cartaret has started to look to him like an investment.",
      },
      {
        is: "He has offered the player his ring to kiss. It is stuck, and he has had to offer the whole hand.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "short", color: "white", old: true, dye: "black" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [
      { when: { any: ["finch.tells", "teresa.tells", "mal.trade", "mal.sells"] }, spot: "supper" },
    ],
    phone: { any: ["softly.offers"] },
  },
  {
    id: "veal",
    name: "Veal",
    card: "Works for Softly Bose",
    is: "a hired gun in very good shoes. His real name is Kenneth. The boss gave everybody names off the menu",
    voice: "tired. Has to be told what the line is",
    wants: "a boss who pays on time",
    front: [{ is: "He is standing with his hands folded, the way he was shown." }],
    look: { as: "bouncer", gender: "male", hair: "short", color: "black", dye: "red" },
    kind: "solo",
    where: [{ when: { all: ["supper"], not: ["supper.over", "called"] }, spot: "supper" }],
  },
  {
    id: "parm",
    name: "Parm",
    card: "Works for Softly Bose",
    is: "the other one. She asked to be Tiramisu",
    voice: "chewing",
    wants: "to finish her breadstick",
    front: [
      { is: "She has a breadstick in one hand and is holding the other one under the tablecloth." },
    ],
    look: { as: "bouncer", gender: "female", hair: "big", color: "red", dye: "black" },
    kind: "smg",
    where: [{ when: { all: ["supper"], not: ["supper.over", "called"] }, spot: "supper" }],
  },
  {
    id: "shoes",
    name: "The zombie in the good shoes",
    card: "Was not on the call sheet",
    is: "an extra in gray paint and a torn shirt, with a two-thousand-eddie pair of brogues on and a rifle that is not a prop",
    voice: "a groan with no feeling in it",
    wants: "a clear line on Mael Cartaret",
    front: [{ is: "He is the only one of the dead who is not looking at the camera." }],
    look: { as: "ragged", gender: "male", hair: "short", color: "gray", dye: "gray" },
    kind: "enforcer",
    where: [{ when: { all: ["take"], not: ["take.over"] }, spot: "set" }],
  },
  {
    id: "brisk",
    name: "The zombie who is not shambling",
    card: "Was not on the call sheet either",
    is: "another of the dead, moving along the shopfronts at a sensible professional jog",
    voice: "“Moving.”",
    wants: "to be in and out before the light goes",
    front: [{ is: "She has remembered to groan, twice." }],
    look: { as: "ragged", gender: "female", hair: "long", color: "green", dye: "black" },
    kind: "smg",
    where: [{ when: { all: ["take"], not: ["take.over"] }, spot: "set" }],
  },
  {
    id: "violin",
    name: "The zombie with the violin case",
    card: "Nobody remembers hiring this one",
    is: "one of the dead, up on the balcony by the old food court, who has brought a violin case to the end of the world",
    voice: "nothing at all",
    wants: "one shot",
    front: [{ is: "Is opening the case." }],
    look: { as: "suit", hair: "long", color: "gray", dye: "white" },
    kind: "solo",
    where: [{ when: { all: ["take"], not: ["take.over", "set.guns"] }, spot: "set" }],
  },
];

export const POPCORN_SPOTS: StorySpot[] = [
  {
    id: "set",
    name: "The set at Minimallism",
    placeKey: "x5",
    ground: {
      at: "market",
      light: "flood",
      walls: "panel",
      state: "ruined",
      weather: "dry",
      things: ["stall", "crates", "planters", "barriers", "generator"],
    },
    why: "Fanta Senait is shooting a film in a dead shopping mall, and it is not going well.",
    now: [
      {
        when: { all: ["canned"] },
        is: "Smoke, glass, and eighty people not sure whether to clap. Half of the dead are sitting up and asking each other if that was in the script.",
      },
      {
        is: "Three floors of dead shops, lit like a cathedral. There are sixty zombies eating soup, there is a chalk mark on the floor that everybody walks round, and overhead, in the ducts, something six meters long is moving about.",
      },
    ],
  },
  {
    id: "trailers",
    name: "The trailers",
    placeKey: "x5",
    ground: {
      at: "lot",
      light: "flood",
      walls: "concrete",
      state: "worn",
      weather: "dry",
      things: ["camper", "generator", "stall", "barriers"],
    },
    open: { all: ["fanta.meet"] },
    why: "The cast and the costumes are out in the old parking lot.",
    now: [
      {
        is: "Three trailers in a parking lot the size of a farm. Mael Cartaret has the big one, Etan Sim has the clean one, and Lazar has the one with the gun safe.",
      },
    ],
  },
  {
    id: "garden",
    name: "Jack ‘N’ the Green",
    placeKey: "x4",
    open: { all: ["cookie.list"], not: ["lemon"] },
    why: "There is a lemon here. There may not be another one in the city.",
    now: [
      {
        is: "Beans up the lampposts, cabbages in the road, and one small tree in a bathtub with a lemon on it.",
      },
    ],
  },
  {
    id: "stunts",
    name: "The Understudies’ school",
    placeKey: "x3",
    ground: {
      at: "containers",
      light: "flood",
      walls: "metal",
      state: "worn",
      weather: "dry",
      things: ["pallets", "crates", "scrap", "container"],
    },
    open: { any: STUNTS },
    why: "The stunt crew trains here, under the old stands.",
    now: [
      {
        is: "Mattresses, scaffolding, and a great many windows made of sugar. A chart on the wall says DAYS SINCE LAST ACCIDENT: 212. It has been underlined.",
      },
    ],
  },
  {
    id: "kiln",
    name: "Darrel Marchant’s pottery",
    placeKey: "a1",
    room: {
      name: "Darrel Marchant’s pottery",
      kind: "workshop",
      light: "lamps",
      walls: "brick",
      color: "orange",
      state: "worn",
      things: ["shelves", "bench", "table", "crates"],
    },
    open: { all: ["etan.box"] },
    why: "Etan Sim’s box is for him.",
    now: [
      {
        is: "It is warm as bread in here. On every shelf is the same dinner service, over and over, with a border of rosebuds. There is one place set at the table.",
      },
    ],
  },
  {
    id: "balcony",
    name: "Malarkey’s balcony",
    placeKey: "x2",
    room: {
      name: "Malarkey’s balcony",
      kind: "bedsit",
      light: "dark",
      walls: "concrete",
      color: "grey",
      state: "filthy",
      things: ["bed", "screen", "cabinets", "crates"],
    },
    open: { any: ["snaps", "set.guns", "etan.tells"] },
    why: "Malarkey has had a lens on that mall for a week. He will have seen something.",
    now: [
      {
        is: "One rented room, one deck chair, one lens as long as a leg. The walls are covered in people putting a hand up in front of their faces.",
      },
    ],
  },
  {
    id: "bond",
    name: "Halcyon Completion Bonds",
    placeKey: "c3",
    room: {
      name: "Halcyon Completion Bonds",
      kind: "office",
      light: "white",
      walls: "panel",
      color: "blue",
      state: "kept",
      things: ["desk", "cabinets", "computers", "books"],
    },
    open: { all: ["fanta.meet"], not: ["canned"] },
    why: "The film is insured here. If it is never finished, somebody gets paid.",
    now: [
      {
        is: "A quiet office on the ninth floor, with film posters on the walls. Every one of them is a film that was never finished. Perpetua Finch has the screenplay on her desk with a tissue marking the place.",
      },
    ],
  },
  {
    id: "supper",
    name: "Soprano’s",
    placeKey: "a12",
    open: { any: ["finch.tells", "teresa.tells", "mal.trade", "mal.sells"], not: ["canned"] },
    why: "Softly Bose put up the money. He holds court here, because the waiters have to be polite.",
    now: [
      {
        is: "Red leather, dark wood, a violin. The waiters are doing the accent. In the big booth at the back somebody is doing it harder than they are, and he does not work here.",
      },
    ],
  },
];
