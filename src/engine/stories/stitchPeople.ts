/** Everybody in "Haven't Got a Stitch to Wear", and everywhere it goes. The rest of it is in
 * `stitchToWear.ts`. House rule from end to end. Whoever plays this game should not read on. */
import type { StoryPerson, StorySpot } from "./storyTypes";

/** Whatever says what is wrong with the twelfth suit. */
export const LINED = ["lining.reads", "plum.tells", "seam.tells"];
/** Some way past the hired help and onto the Rose. */
export const PAST = ["lanes.over", "lanes.sneak", "tully.leaves"];

export const STITCH_PEOPLE: StoryPerson[] = [
  {
    id: "shears",
    name: "Shears",
    card: "A tailor who wants eleven suits back",
    is: "a cutter of forty at Torrell and Chiang’s with a tape round their neck and pins in their cuff, who can tell from a shoulder what a person is afraid of. They have packed the player a lunch",
    voice: "soft, precise, kind. Says “sir” to coats",
    wants: "eleven people to have something to wear on Saturday, and one of them in particular",
    front: [
      {
        when: { all: ["doe.tells"], not: ["shears.told"] },
        is: "They ask if the brown one is all right, before they ask about the other ten. They have gone slightly pink.",
      },
      {
        is: "They say that it is only cloth, and that nobody should be hurt for cloth. They have not eaten since Tuesday.",
      },
    ],
    look: { as: "suit", hair: "short", color: "purple", dye: "gray" },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "shop" }],
    phone: { all: ["shears.meet"] },
  },
  {
    id: "mynah",
    name: "Ms. Mynah",
    card: "Runs the market at Minimallism",
    is: "a fixer of fifty-five with a crest of real black feathers and a gold ring round each eye. She invites every stall by name, and they are all shouting at her",
    voice: "rapid, musical. Repeats the last word anybody says, to see if they meant it",
    wants: "things to arrive when they were promised. She would settle for any things, at any time",
    front: [
      {
        when: { any: ["safe"] },
        is: "Her crest is up. She is telling everybody that she never doubted it, and nobody is so rude as to say anything.",
      },
      {
        is: "She says that it is all in hand. She is standing on a crate, and somebody has hit her with an egg.",
      },
    ],
    look: { as: "rich", gender: "female", hair: "mohawk", color: "black", dye: "black" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "market" }],
    phone: { all: ["mynah.tells"] },
  },
  {
    id: "red",
    name: "Red",
    card: "Speaks for the stalls",
    is: "a woman of sixty who sells hot sauce, with arms like a stevedore and an apron like a crime scene. The stalls elected her by all pointing at once",
    voice: "a bellow. When she is really angry she goes quiet, and people move their cars",
    wants: "forty crates of bottles that are on that ship, and somebody to be sorry",
    front: [
      {
        when: { all: ["market.asked"] },
        is: "She has decided about them. She has given them a bottle with no label on it, and told them not to.",
      },
      { is: "She says that she is perfectly calm. She is holding a ladle in the wrong way up." },
    ],
    look: { as: "cook", gender: "female", hair: "tied", color: "red", old: true, dye: "red" },
    kind: "blade",
    resist: { stat: 6, level: 4 },
    where: [{ spot: "market" }],
  },
  {
    id: "fixie",
    name: "Fixie",
    card: "Leads the couriers, she says, as much as anybody does",
    is: "a courier of thirty-eight, built like a wire, with a braid down her back. She has carried other people’s things across this city for twenty years and has never once lost any",
    voice: "level and dry. Pours tea at the exact moment when somebody is about to shout",
    wants:
      "the round to be run. It need not be by her. She says so, and it is true, and it costs her something",
    front: [
      {
        when: { all: ["harry.told"] },
        is: "She has heard what they had made for Harry to wear. She has washed the same cup three times.",
      },
      {
        is: "She says that property is not worth killing for. She has got everybody’s bicycle pointed the same way.",
      },
    ],
    look: { as: "courier", gender: "female", hair: "tied", color: "orange", dye: "black" },
    kind: "blade",
    resist: { stat: 7, level: 6 },
    where: [{ spot: "canteen" }],
    phone: { all: ["fixie.meet"] },
  },
  {
    id: "tully",
    name: "Tully",
    card: "Bosses the hired help round the Rose",
    is: "a ganger of thirty from down the coast, sunburnt, with a rifle that he cannot stop stroking. He was told that this would be two nights’ work and a barbecue",
    voice: "whiny. Everything was better in Long Beach",
    wants: "to be paid, and to go home",
    front: [{ is: "He says that this is a restricted area. He does not know what is in it." }],
    look: { as: "punk", gender: "male", hair: "mohawk", color: "yellow", dye: "green" },
    kind: "smg",
    resist: { stat: 5, level: 4 },
    where: [{ when: { not: ["lanes.over", "tully.leaves"] }, spot: "roofs" }],
  },
  {
    id: "scrap",
    name: "Bungee",
    card: "Tully’s cousin",
    is: "a very large young man in shorts with a pipe, who has eaten somebody’s shipment of wedding cake",
    voice: "mostly “what Tully said”",
    wants: "a lie down",
    front: [{ is: "There is icing on the pipe." }],
    look: { as: "tough", gender: "male", hair: "bald", color: "pink" },
    kind: "chrome",
    where: [{ when: { not: ["lanes.over", "tully.leaves"] }, spot: "roofs" }],
  },
  {
    id: "doe",
    name: "John Doe",
    card: "Wants his favorite suit back",
    is: "an edgerunner of about thirty-five who used to do something for a government, in a three-piece, with his fair hair in a bun. He is the calmest person that anybody has ever met",
    voice: "even, courteous, a half second late. Goes to pieces if anybody says the word “date”",
    wants: "a brown flannel suit with a violet lining, by Saturday at seven",
    front: [
      {
        when: { all: ["doe.tells"] },
        is: "He has asked them what one talks about. He is taking notes.",
      },
      {
        is: "He says that he has an engagement. He has checked his watch, and it is not Saturday yet.",
      },
    ],
    look: { as: "suit", gender: "male", hair: "tied", color: "gray", dye: "blond" },
    kind: "solo",
    resist: { stat: 8, level: 6 },
    where: [
      { when: { all: ["doe.joins"] }, spot: "with" },
      {
        when: { any: PAST },
        spot: "roofs",
        as: "Three floors up in an empty flat, with a rifle and a sandwich",
      },
    ],
    phone: { all: ["doe.meet"] },
  },
  {
    id: "harry",
    name: "Harry Depuy",
    card: "Runs Lightning Logistics, from Fixie’s chair",
    is: "a man of forty-one who has been to every seminar about delivery and has never delivered anything. He took a whole ship at gunpoint, and he has been trying to find the kettle ever since",
    voice: "brisk, bright, full of arrows. Under it, a man who has not slept",
    wants: "for Fixie to come through that door and say that it is really rather good",
    front: [
      {
        when: { all: ["harry.told"] },
        is: "He has taken off his smart glasses. He looks about twelve. He keeps touching his own collar.",
      },
      {
        when: { all: ["harry.meet"] },
        is: "He says that Saturday will turn it round. He has practiced the speech on the forklifts.",
      },
      {
        is: "He says that they are streamlining. He is sitting on nine thousand parcels, and he has got one of them open, and it is socks.",
      },
    ],
    look: { as: "office", gender: "male", hair: "short", color: "blue", dye: "brown" },
    kind: "pistol",
    resist: { stat: 6, level: 5 },
    where: [
      {
        when: { all: ["harry.told"] },
        spot: "canteen",
        as: "At the far end of the long table, with a cup of tea that nobody has taken away from him",
      },
      { spot: "rose" },
    ],
    phone: { all: ["harry.meet"] },
  },
  {
    id: "five",
    name: "512",
    card: "Harry’s hired gun",
    is: "a solo of forty-four, gray, unhurried, who does not have a name because he has never been asked for it by anybody he liked. He is the only person on that ship who is not tired",
    voice: "a few words, a slight accent, no jokes. Then one, and it is not one",
    wants: "to finish the contract. It is not the one that Harry thinks it is",
    front: [
      {
        when: { any: LINED },
        is: "He is looking at the player’s hands, and then at the box. He has worked out which of them knows.",
      },
      {
        is: "He says that he is security. He has asked, twice, whether they have found a parcel for Mr. Depuy. It is the only question that he has asked anybody.",
      },
    ],
    look: { as: "solo", gender: "male", hair: "short", color: "gray", dye: "gray" },
    kind: "solo",
    resist: { stat: 8, level: 7 },
    where: [
      { when: { all: ["noon"], not: ["five.turned", "noon.over"] }, spot: "market" },
      { when: { not: ["five.turned", "harry.told", "rose.over", "noon"] }, spot: "rose" },
    ],
  },
  {
    id: "plum",
    name: "Sugarplum",
    card: "Harry’s netrunner",
    is: "a netrunner of twenty-six in a pink bodysuit, sitting in the ship’s rafters with her feet up. She took this for the money, and has read something she would rather not have",
    voice: "sweet and very fast, with her mouth full",
    wants: "to be a long way off by Saturday, with a clean conscience, if they do those",
    front: [
      {
        is: "She says that this is a stinking rusty ship. She keeps glancing at 512, and she has packed.",
      },
    ],
    look: { as: "tech", gender: "female", hair: "long", color: "pink", dye: "pink" },
    kind: "pistol",
    resist: { stat: 5, level: 4 },
    where: [{ when: { not: ["rose.over"] }, spot: "rose" }],
  },
  {
    id: "boom",
    name: "Boom-Boom",
    card: "Harry’s tech",
    is: "a tech of thirty with no eyebrows, who has spent three days trying to get the crane to go up, and has now got it to go down",
    voice: "loud, because of the ears",
    wants: "to press something",
    front: [{ is: "She says WHAT." }],
    look: { as: "roadcrew", gender: "female", hair: "bald", color: "orange" },
    kind: "smg",
    resist: { stat: 3, level: 3 },
    where: [{ when: { not: ["rose.over"] }, spot: "rose" }],
  },
  {
    id: "seam",
    name: "Mrs. Oduya",
    card: "Does the alterations",
    is: "a seamstress of sixty-six who does the shop’s mending at home, by the window, with eleven grandchildren’s pictures over the machine. Everything she touches looks as if it had grown that way",
    voice: "gentle, through a mouthful of pins. Tuts at seams",
    wants: "to be told that it was all right to take the money",
    front: [
      {
        when: { all: ["seam.tells"] },
        is: "She has turned all of the pictures to the wall for now. She cannot have them look at her.",
      },
      {
        is: "She says that eleven suits went out of that door, and that she counted them. She has said it twice, and nobody had asked.",
      },
    ],
    look: {
      as: "shopkeeper",
      gender: "female",
      hair: "tied",
      color: "white",
      old: true,
      dye: "gray",
    },
    kind: "fists",
    resist: { stat: 6, level: 5 },
    where: [{ spot: "seamstress" }],
  },
  {
    id: "bright",
    name: "Constance Bright",
    card: "From Overnight, your friends in delivery",
    is: "a regional something from Overnight, forty, with a lanyard, a tabard and a smile that has been focus-grouped. She has had the condolence cards printed already",
    voice: "warm as a recording. Says “we’re all about people”",
    wants: "for nobody in this city ever to hand a parcel to a stranger on a bicycle again",
    front: [
      {
        is: "She is testing the microphone. She has chosen a place to stand that is behind a pillar.",
      },
    ],
    look: { as: "office", gender: "female", hair: "tied", color: "green", dye: "blond" },
    kind: "guard",
    resist: { stat: 7, level: 6 },
    where: [{ when: { all: ["noon"] }, spot: "market" }],
  },
];

export const STITCH_SPOTS: StorySpot[] = [
  {
    id: "shop",
    name: "The fitting room at Torrell and Chiang’s",
    placeKey: "a13",
    why: "Shears is waiting here, among eleven empty hangers.",
    now: [
      {
        is: "A long quiet room with three mirrors and a carpet that forgives you. On the rail are eleven hangers with eleven cards on them, and nothing else. There are two paper bags on the table with a name on each. One of the names is the player’s.",
      },
    ],
  },
  {
    id: "market",
    name: "The market at Minimallism",
    placeKey: "x5",
    open: { all: ["shears.meet"] },
    why: "Everybody here is waiting for something that has not been delivered.",
    now: [
      {
        when: { all: ["noon"], not: ["noon.over", "five.turned"] },
        is: "There is a stage where the fountain was, hung with bunting that says THE FUTURE IS HERE BY TEN. The whole market has come to look. There is one microphone, a dressing screen, and an empty hanger.",
      },
      {
        when: { any: ["safe"] },
        is: "Somebody has cut down the bunting and made aprons of it.",
      },
      {
        is: "A dead shopping mall with tomatoes growing in the shoe department. Half the stalls have nothing on them but a sign, and the signs are getting ruder. In the middle, forty people are explaining something to a woman with feathers.",
      },
    ],
  },
  {
    id: "canteen",
    name: "The Shift Change",
    placeKey: "u6",
    open: { any: ["mynah.tells", "shears.docket"] },
    why: "The couriers are camping here, since they lost their ship.",
    now: [
      {
        when: { any: ["safe"] },
        is: "The long table has been cleared, except for a map with every pin back in it. Someone has chalked TODAY on the wall, with a very long list, and is already crossing things off.",
      },
      {
        is: "Sixty bicycles against one wall. The couriers have pushed the canteen tables together and laid the harbor out on them in cups and bolts. There is a great deal of tea. Nobody is talking about bringing a gun, very politely.",
      },
    ],
  },
  {
    id: "roofs",
    name: "The box flats over the Rose",
    placeKey: "u2",
    ground: {
      at: "containers",
      light: "dark",
      walls: "metal",
      state: "worn",
      weather: "wet",
      things: ["container", "crates", "bike", "planters"],
    },
    open: { all: ["fixie.meet"] },
    why: "The only way down to the Rose is through these, and there are people with guns in them.",
    now: [
      {
        when: { not: PAST },
        is: "Shipping containers with curtains, four high, all colors, and iron stairs going everywhere at once. Every shutter is down. People are hiding behind them with the lights off. In the lanes are a dozen strangers in beach clothes, shouting to each other so as to feel better.",
      },
      {
        when: { any: PAST },
        is: "The lanes are clear. Shutters go up a hand’s width as the player goes by. A child’s arm comes out of one of them and puts down a glass of water.",
      },
    ],
  },
  {
    id: "rose",
    name: "The sorting deck of the Rambling Rose",
    placeKey: "u1",
    room: {
      name: "The sorting deck of the Rambling Rose",
      kind: "workshop",
      light: "lamps",
      walls: "metal",
      color: "red",
      state: "worn",
      things: ["crates", "bench", "shelves", "computers"],
    },
    open: { any: PAST },
    why: "Every parcel in the city is in here, and so is the box.",
    now: [
      {
        when: { any: ["rose.over", "harry.told"] },
        is: "It is quiet on the sorting deck. Nine thousand parcels, and two forklifts on charge. A crate of live crickets has started up again somewhere at the back.",
      },
      {
        is: "The whole inside of a ship, to the roof, in parcels. Each has a bit of colored thread on it, and nobody on board knows why. In the middle is an island of desks with a whiteboard, and every arrow on the whiteboard points at a question mark.",
      },
    ],
  },
  {
    id: "seamstress",
    name: "Mrs. Oduya’s front room",
    placeKey: "a4",
    room: {
      name: "Mrs. Oduya’s front room",
      kind: "flat",
      light: "lamps",
      walls: "plaster",
      color: "yellow",
      state: "kept",
      things: ["sofa", "clothes", "bench", "plants"],
    },
    open: { any: ["shears.count", "shears.docket", "box.open"] },
    why: "The suits were mended here, and the box was packed here.",
    now: [
      {
        is: "A sewing machine in the window with the best light in the building, and a rail across the whole room. There is a new refrigerator, so new that it has the ribbon on it.",
      },
    ],
  },
];
