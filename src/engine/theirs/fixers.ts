/** What there is behind each of the fixers a player can have, for the night that is about
 * them. House rule from end to end. Whoever plays this game should not read on. */
import type { PersonLook } from "../personLook";
import { room, type Spot } from "./friends";

export type OwnFixer = {
  gender: "male" | "female";
  /** Where they do business, and what it is like tonight. */
  home: Spot;
  /** What they keep everything in: "the paper". */
  book: string;
  /** What it is, with nobody but them able to read it. */
  bookIs: string;
  /** Whoever taught them, whom they last saw a long time ago. */
  one: {
    name: string;
    first: string;
    gender: "male" | "female";
    is: string;
    voice: string;
    look: PersonLook;
  };
  /** What they say when they ring. */
  pitch: string;
  /** The one that went wrong, whole, and in a line. */
  first: string;
  firstNote: string;
  /** What there is in the book on the day it happened, that should not be. */
  page: string;
  pageNote: string;
  /** What they have never told anybody. */
  did: string;
  didNote: string;
  /** What they have on the player, and why they never used it. */
  yours: string;
  yoursNote: string;
  /** Somebody in the book who would come. */
  owed: string;
  owedNote: string;
  /** What they say when a job is on. */
  says: string;
  /** Who turns up, if everybody in it is asked. */
  came: string;
  /** Afterwards: the book kept, burned, and given up. */
  after: { kept: string; burned: string; gave: string };
  /** What they give the player to take home. */
  gift: string;
  /** Somebody who works for them. */
  near: { name: string; who: string };
  /** What they always do, and what it means when they do not. */
  tell: string;
};

const FIXERS: Record<string, OwnFixer> = {
  "Ilsa Bräun": {
    gender: "female",
    home: {
      name: "The freight office",
      placeKey: "n5",
      room: room("Ilsa’s office", "office", ["desk", "cabinets", "shelves", "table"], {
        light: "lamps",
        walls: "panel",
        color: "brown",
        state: "kept",
      }),
      is: "It’s eleven degrees too warm, and there’s paper up to the windows. Every tray has a label. One tray’s empty. Ilsa has squared it up with the edge of the desk, and then done it again.",
      why: "The light’s on over the freight yard. She’s never there after nine.",
    },
    book: "the paper",
    bookIs:
      "It’s four hundred bills of lading, in carbon copy. A crate of machine parts is a man. A crate that’s been held at customs is a man who hasn’t been paid.",
    one: {
      name: "Matthias Oehler",
      first: "Matthias",
      gender: "male",
      is: "a retired shipping clerk with ink in the lines of his hands, who hasn’t been late for anything since he was nine",
      voice: "dry, and complete, and gives the time",
      look: { as: "office", gender: "male", hair: "short", dye: "white", old: true, color: "gray" },
    },
    pitch:
      "“I have a discrepancy,” says Ilsa. You hear her put something straight. “In eleven years I haven’t had one. I should like somebody to come and count with me. I’d do it alone, but I’ve done it alone, nine times, and I find that I no longer believe myself.” She thinks. “There’ll be coffee,” says Ilsa Bräun, who has never offered anybody coffee.",
    first:
      "She had come over on a visa, for the firm. There was a clerk on the night desk, Matthias, who taught her what paper’s for. You can move anything in the world, he’d said, so long as it’s dull. One night he came to her with a container. It wasn’t dull. It was sixty people, and it was on the wrong ship, and it wanted one stamp. She’d had the stamp. She told him that the form was wrong. It was wrong. She sent it back to be done again, and that’s a day and a half, and it was August. In the morning he’d gone from his desk, and he’d left his pen.",
    firstNote:
      "Ilsa sent a form back, since it was wrong. It had sixty people behind it. The clerk who’d asked her walked out that night.",
    page: "There’s a sheet for that August, and it’s a carbon, and there’s no top copy. Somebody has the top copy. In the corner is a time stamp, and it’s an hour before she says that he came to her.",
    pageNote: "The sheet for that night is stamped an hour earlier than Ilsa tells it.",
    did: "She hadn’t looked at the form, when he gave it to her. She’d looked at the clock. It was five to six, and she’d been going to be on time for something. It was a dinner. She’d put it in the tray and gone, and it was only after that she found what was wrong with it. She was so relieved. She had looked for an hour.",
    didNote:
      "Ilsa had left the form in a tray and gone to dinner. She found the mistake in it afterward.",
    yours:
      "There’s a sheet with your name at the top. You’re down as “returns.” It’s everything you’ve done for her, with the hour, and what it would be worth to whom. At the bottom, where the price goes, it says: not for sale, see I.B.",
    yoursNote: "Ilsa’s sheet on you is marked not for sale.",
    owed: "There’s a crane man on the wharf whose daughter came in as a crate of lamps. He has never known who signed for her. It’s there in the carbon.",
    owedNote: "Somebody on the wharf owes Ilsa more than he knows.",
    says: "On the hour, please. Not near it",
    came: "It was the crane that did it. It put an empty container down across the way out, quite gently, on the stroke of the hour. After that it put down another one.",
    after: {
      kept: "She has a second key cut for the office. It’s on a label. The label says “returns.”",
      burned:
        "She burned it herself, in the drum outside, a sheet at a time, and read each one first. It took till noon. She was late for something, and didn’t ring to say so.",
      gave: "Her trucks still leave on the hour. They’re somebody else’s trucks.",
    },
    gift: "The stamp. It says APPROVED, and the date on it is a day in August. She has cleaned it for you",
    near: { name: "Pavel", who: "the yard man, who’s afraid of her and would die for her" },
    tell: "says what time it is before she says hello",
  },
  'Marcus "Tally" Oyelaran': {
    gender: "male",
    home: {
      name: "Behind the laundromat",
      placeKey: "v5",
      room: room("Behind the laundromat", "office", ["sofa", "fridge", "table", "screen"], {
        light: "neon",
        walls: "tile",
        color: "yellow",
        state: "worn",
      }),
      is: "All the machines are going out front, with nothing in them, so that nobody can hear. There are two glasses poured. Tally has got both of his hands flat on the table, and there’s nothing under them. You’ve never seen him without it.",
      why: "The machines are all on. Tally never puts the machines on.",
    },
    book: "the ledger",
    bookIs:
      "It’s every favor that anybody’s done anybody in this end of town for twenty years. He doesn’t put down money. He puts down what they were wearing, and what they said when he told them not to worry about it.",
    one: {
      name: "Augusta Bell",
      first: "Augusta",
      gender: "female",
      is: "an old, old fixer with a stick and a church hat, who outlived everybody that she ever owed, and gave up the trade to grow beans",
      voice: "calls everybody child, and hasn’t forgiven one of them",
      look: { as: "rich", gender: "female", hair: "hat", dye: "gray", old: true, color: "purple" },
    },
    pitch:
      "“Hey! Hey, how are you, how’s things, you eating?” It’s just the same as always, and then he doesn’t stop for you to answer. “Listen, it’s nothing, I’m only calling because, you know what, it’s funny. You remember that thing I did for you? The first one. I said forget about it.” There are machines going round behind him. “Did you? Forget about it? Because I’ve lost the, uh. I can’t look it up.”",
    first:
      "He’d run for Augusta Bell since he was twelve. She taught him to count. She’d say, a debt’s a leash, child, and you never let them see you pick it up. There was a boy he ran with, Dele, and Dele got in trouble, and he came to Tally for a night’s rent. It was forty bucks. Tally had the forty. He told Dele that he would have to put it in the book, and that he’d want something for it, some time. He was trying it out. He wanted to hear how it sounded. Dele laughed, and said forget it, then. They found him on the steps. Augusta shut the book that week and went off to grow beans, and she’s never said why.",
    firstNote:
      "Tally tried the trade out on a friend who needed forty bucks for the night. The friend said forget it, and was dead by morning.",
    page: "It’s the first line in it. It’s in a kid’s capitals. “DELE. 40. SAID FORGET IT.” It’s never been crossed out. And somebody’s been adding to it since: there’s interest worked out on it, year by year, and it’s Tally who owes it.",
    pageNote: "The first line in the ledger is Dele’s. Tally has it down as his own debt.",
    did: "He’d seen who was following him. That’s what isn’t in there. Dele had gone off up the road, laughing, and there were two of them behind him, and Tally had known them, and he had thought: well, now he will wish that he’d said yes. He’d thought that Dele would come back round the block and ask him again. He’d waited there with the forty in his hand. He’d waited nearly an hour.",
    didNote: "Tally had seen them follow Dele, and waited for him to come back and ask nicely.",
    yours:
      "You’re in there. It goes back to the first night you met. He’s got what you drank. It’s all down in two columns, and the one that’s what you owe him has been gone over with a thumb, on the glass, until you can hardly read it. The other’s very long.",
    yoursNote: "By Tally’s own ledger it’s he who owes you.",
    owed: "There’s a line for a bus driver whose kid had needed a new valve. It says, “CRIED. SAID ANYTHING, ANY TIME.” It’s from eleven years ago. He’s never called it in. There are a great many like that.",
    owedNote: "Half of the ledger is things that Tally never meant to call in.",
    says: "And we’re even. Say it back to me",
    came: "He’d never called one in. He called them all in at once. They came off a number 40 bus, in their work clothes, sixty or so of them, with the driver holding the door.",
    after: {
      kept: "He’s crossed out Dele. It took him an afternoon. He has kept the page, and he’s started a new one, and at the top of it he has put, “NOTHING. SAID SO.”",
      burned:
        "He dropped it into machine number six and gave it a hot wash. He’s forever starting to look something up, and then he has to ask people how they are.",
      gave: "Everybody in this end of town has had a call by now, from someone very polite. They all want to know how he could.",
    },
    gift: "Two twenties, folded very small. They’re old ones. He says that you’re not to spend it, and not to thank him, and that it isn’t going in any book",
    near: { name: "Bisi", who: "his niece, who thinks that it’s a laundromat" },
    tell: "pours you a drink and tells you to forget about it",
  },
  "Dinh Bao Tran": {
    gender: "male",
    home: {
      name: "The food court",
      placeKey: "w3",
      room: room("The end table", "diner", ["table", "vending", "screen", "counter"], {
        light: "neon",
        walls: "tile",
        color: "green",
        state: "worn",
      }),
      is: "It’s got four exits, and he has always sat where he can see three of them. Tonight he’s sitting with his back to all four. He has bought two bowls of soup, and has looked at his watch, and let it go cold.",
      why: "Tran’s at the end table, in the wrong chair.",
    },
    book: "the plans",
    bookIs:
      "It’s floor plans, on tracing paper, thousands of them, and they only mean anything if you lay one over another. Then there’s a way through. He’s the only person alive who knows which goes over which.",
    one: {
      name: "Hoang Thi Lien",
      first: "Lien",
      gender: "female",
      is: "a small old woman who used to clean the thirty-first floor, and knows more about locks than anybody ever asked her",
      voice: "whispers, from habit, and is very funny, and you’ve got to lean in",
      look: { as: "worker", gender: "female", hair: "tied", dye: "gray", old: true, color: "blue" },
    },
    pitch:
      "“You have ten minutes,” says Tran. He always starts like that. Then he says, “I’m sorry. No. I have ten minutes. You’ve got as long as you like.” There’s a food court going on around him. “I’ve timed every building in this city. I’ve just been to one that I had down for ninety seconds, and I stood on the landing. I’ve told you never to stop on the landing. I couldn’t think how to go on.”",
    first:
      "There were three of them, and one was his wife. It was his plan, the first that he ever sold, and he sold it to himself. She was the one who went in, since she was the lightest. He had said ninety seconds. Lien had the mop bucket in the door. It ought to have been ninety. Someone had moved a filing cabinet. It was only that, it was in the corridor, waiting for a van, and she had to go round it. It was ninety-four. She’s been in a bed in Westbrook ever since, and she opens her eyes in the mornings. Lien walked off with the bucket and he hasn’t seen her since.",
    firstNote:
      "Tran’s wife went in on the first plan he ever drew. It was four seconds out. She’s been in a hospital bed ever since.",
    page: "He’s still got it. It’s been folded so many times that it’s gone like cloth. It’s got the cabinet on it, drawn in, very neat, in red. The red’s old. It’s as old as the rest.",
    pageNote: "The cabinet is on the plan, in ink as old as the plan.",
    did: "He’d known about the cabinet. Lien had told him, that afternoon. He’d drawn it in, and he’d timed it again on the kitchen floor with tape, and it came to ninety-four. He told his wife ninety. She was nervous. He’d thought that if he said ninety-four, she’d hurry, and that she would fall. He says that it’s the only time he ever rounded.",
    didNote: "Tran knew about the four seconds. He told her ninety, so that she wouldn’t worry.",
    yours:
      "He has you on tracing paper. It’s your building, your door, your stairs, how long you take on them with shopping and without. You could lay it over anything he’s got, and somebody would be in and out in three minutes. In the corner, in red, it says: never.",
    yoursNote: "Tran has a plan of your place. It says never on it.",
    owed: "There’s a list of facilities people down the margin, with first names. By each there’s an envelope, and by the envelope a birthday, and it’s the birthdays that he’s underlined.",
    owedNote: "Tran knows the birthday of every janitor in this city.",
    says: "Don’t stop on the landing",
    came: "All the lights went out, on every floor, and then came on in one corridor, one after the other, like somebody walking. There was a woman at the far end of it holding a door with her foot. There was a janitor at every corner after that.",
    after: {
      kept: "He goes on Sundays, and now he takes the plans. He puts one over another on the blanket, and tells her the way through. He swears that she follows it.",
      burned:
        "They went very fast, being tracing paper. He says that there are doors in this city now that nobody can open, and that he sleeps.",
      gave: "There’ve been nine burglaries, none over ninety seconds. He reads about them in the food court, and looks at his watch.",
    },
    gift: "A stopwatch. It’s stopped, at ninety-four. He says that it was never broken",
    near: { name: "Thuy", who: "the night nurse in Westbrook, who tells him the truth" },
    tell: "tells you how long you’ve got before he tells you anything else",
  },
  "Rosalind Achebe": {
    gender: "female",
    home: {
      name: "The members’ lounge",
      placeKey: "r4",
      room: room("Rosalind’s table", "bar", ["sofa", "plants", "sculpture", "counter"], {
        light: "lamps",
        walls: "panel",
        color: "red",
        state: "kept",
      }),
      is: "It’s a room where nobody’s ever been told no. There’s a ring of empty chairs about her, and it wasn’t she who asked for it. The waiter has brought her the bill. He’s so sorry, he says. It’s only that he was told to.",
      why: "Rosalind’s at her usual table. She’s left your name at the door, and it’s the only name she has left.",
    },
    book: "the guest list",
    bookIs:
      "It’s seating plans, for dinners, twenty years of them. It’s who was put next to whom, and who asked not to be. Anybody could read it. Hardly anybody would know what they were reading.",
    one: {
      name: "Honoria Pike",
      first: "Honoria",
      gender: "female",
      is: "somebody who used to be received everywhere, in a good coat that’s been let out and taken in again",
      voice: "still talks as if there were a butler",
      look: { as: "rich", gender: "female", hair: "big", dye: "white", old: true, color: "green" },
    },
    pitch:
      "“Darling, how are you, you’re very good to pick up.” It’s perfect, and it is a fraction too loud. “I’m having a small evening. It’s only you. I did ask the others.” There’s a glass, and a piano. “I wonder if you’d come and be seen with me? It needn’t be long. I have done it for so many people, you know. I find that I had never asked what it was like.”",
    first:
      "Rosalind had been the help. People forget it, since she’s seen to it. She’d carried coats for Honoria Pike, who knew everybody, and who’d noticed that the girl with the coats never got one wrong. Honoria taught her all of it. How you say no. How you say it so that they thank you. And there was a dinner, and somebody at it had to be let go of, for something that was in the sheets. Someone had to be seen not to know them. Honoria couldn’t be asked to, so Rosalind did it. She stood in the door with the list, and said, “I’m so sorry, I don’t see you here.” It was Honoria.",
    firstNote:
      "Honoria Pike taught Rosalind everything. Rosalind stood in a doorway with a list, and told her that she wasn’t on it.",
    page: "It’s the plan for that dinner. Honoria’s name is there. It’s between a judge and a bishop, in Rosalind’s best hand, and nobody’s crossed it out. She had been on the list all along.",
    pageNote: "Honoria was on the list that night. It’s never been crossed out.",
    did: "Nobody had asked her to. She’s always let it be thought that somebody had. There had been some talk about the sheets, and a lot of people looking into their glasses, and Rosalind had seen that there was going to be a chair. That’s all. She’d seen a chair. She was twenty-six. She’d thought of the words on the stairs.",
    didNote: "Nobody ever told Rosalind to turn Honoria away. She did it for the chair.",
    yours:
      "You’re in there. You’ve been put at a table for a dinner that hasn’t happened. It’s a big one. You’re on her right. Under it she’s put, “Will be bored. Seat near door. Do not let them sit next to anyone I’d mind losing,” and then she’s crossed out the last part.",
    yoursNote: "Rosalind has you down to sit on her right, at a dinner she hasn’t given.",
    owed: "There’s a waiter, on every plan, in the margin. It’s just a W, and a number. She’s kept count of who carried what. Two of them own hotels now.",
    owedNote: "Rosalind kept a note of every waiter who ever covered for her.",
    says: "Do be seen leaving",
    came: "It was the waiters. They came in by the kitchen, forty of them, in white jackets, with their trays, and stood along the wall. Not one of them said a word. There wasn’t a person in that room who’d not said something in front of one of them.",
    after: {
      kept: "She gave the dinner. It was a big one. Honoria was between a judge and a bishop. You were on the right. You were bored.",
      burned:
        "She put it on the lounge fire in front of everybody, one plan at a time, and read out the date of each, and watched their faces. She’s never had so many invitations. She has not gone to one.",
      gave: "They found her another table. It’s by the kitchen door. She’s delightful about it.",
    },
    gift: "A place card. It has your name on it in her best hand, and on the back, much smaller, “sorry about the company”",
    near: {
      name: "Anselm",
      who: "the doorman, who’s known what she was from the first and never said",
    },
    tell: "looks over your shoulder for somebody better, and tonight she hasn’t",
  },
  "Yuri Pastrana": {
    gender: "male",
    home: {
      name: "The truck stop",
      placeKey: "v7",
      room: room("Yuri’s end of the bar", "bar", ["counter", "arcade", "table", "drums"], {
        light: "neon",
        walls: "wood",
        color: "orange",
        state: "worn",
      }),
      is: "It’s loud, and none of it’s Yuri. He’s at the end, by the radio set, with the sound down. He’s got a map out. He hasn’t insulted anybody in an hour, and the barman’s so worried that he’s stopped charging him.",
      why: "Yuri’s in there and nobody can hear him from the parking lot.",
    },
    book: "the map",
    bookIs:
      "It’s a road map, with the back of it written on, and then more paper stuck to that. It’s who has which road, and where the water’s buried. There isn’t one place name on it. It’s all people. “Where Chuy threw up.”",
    one: {
      name: "Old Remedios",
      first: "Remedios",
      gender: "female",
      is: "a convoy boss with skin like a saddle and one good lung, who hasn’t been seen this side of the desert for ten years",
      voice: "about one word in every ten that anybody else would use",
      look: {
        as: "nomad",
        gender: "female",
        hair: "tied",
        dye: "gray",
        old: true,
        color: "orange",
      },
    },
    pitch:
      "“Your rate’s fine,” says Yuri. That’s how you know. “Whatever you want. I’m not going to fight with you.” There’s a lot of noise, and he’s talking under it. “I need somebody to come for a drive. I say that nobody gets left on the sand, yes? Everybody knows I say that. I’ve got it on a hat.” He doesn’t laugh. “Somebody rang tonight, and asked me if that had always been the rule.”",
    first:
      "It was Remedios who had the convoy, and he’d been her second. It was nine trucks, and there was dust, and there was somebody on the ridge. They were down a wheel on number six. Six had her sister in it, and four kids, and the spare was on number two. Yuri was in two. She came up on the radio and said, all of you stop. And there was someone on the ridge. So he said, copy, and he put his foot down, and so did everybody who was behind him, for they thought that he’d heard something they hadn’t. He made the coast with seven trucks. He got a hat made.",
    firstNote:
      "Yuri once drove off with the only spare wheel, and left a truck on the sand with a family in it. That’s where the rule comes from.",
    page: "It’s on the map. There’s a cross where it was, and by the cross it doesn’t say anybody’s name. It’s the only place on it that doesn’t. There’s a line from it, though, very faint, going north. Something had driven away from there.",
    pageNote: "Yuri’s map has a track on it, going away from where he left them. Somebody lived.",
    did: "He’d gone back. He tells it that he never did, since that sounds better than the truth, if you’ll believe it. He went back in the night, alone, with the wheel. He could see a fire. There were people by it. He’d sat there with the lights off, and he counted, and it was all of them, they were all right, somebody was singing. He had the wheel in the back. He’d thought of what he would have to say. And he’d rolled it down the hill to them, in the dark, and driven away.",
    didNote:
      "Yuri did go back. He rolled the wheel down the hill to them in the dark, and never showed his face.",
    yours:
      "You’re on the map. It’s a corner that you’d never given a thought to, on a road you’ve only been down once. By it he’s put, “Here,” and the date, and “came back for me, didn’t even argue about it.”",
    yoursNote: "Yuri has marked the place where you first came back for him.",
    owed: "Every crew he ever brought in is down there, by what they’d eaten. There’s one that says, “Eleven people, one can of peaches.” You’d think that they’d remember the peaches.",
    owedNote: "There are people all over that map who got home because of Yuri.",
    says: "Everybody in? Count them. Count them again",
    came: "You could hear them before you could see them. It was all the lights at once, coming over the rise in a line, and every one of them with its horn down. There were nine trucks. He had counted, twice, before he believed it.",
    after: {
      kept: "There’s a name by the cross now. It’s got four more after it. They’ve been filling in the rest of the map, the two of them, and arguing about where Chuy threw up.",
      burned:
        "He burned it at the truck stop, in an ashtray, and bought a round. He’s had to ask the way ever since. He says that you meet people.",
      gave: "He’s got a new hat. It hasn’t got anything on it.",
    },
    gift: "The hat. NOBODY GETS LEFT, it says. The brim has been chewed. He says that it was always a bit big for him",
    near: {
      name: "Chuy",
      who: "the barman, who has heard all of it before and wants to hear it again",
    },
    tell: "insults your rate, and your car, and your mother, in that order",
  },
  "Kit Mwangi": {
    gender: "female",
    home: {
      name: "This week’s noodle bar",
      placeKey: "h8",
      room: room("Kit’s booth", "diner", ["table", "computers", "counter", "fridge"], {
        light: "neon",
        walls: "panel",
        color: "pink",
        state: "worn",
      }),
      is: "She’s got four screens propped up on the soy sauce, and they’re all off. They’re never off. Kit has got her coat on, and her back against the wall, and she looks about fifteen.",
      why: "Kit’s in the booth at the back, and it’s dark, and she isn’t talking.",
    },
    book: "the feed",
    bookIs:
      "It’s two hundred people telling Kit something funny that they saw at work. It’s about nine years long. On its own any bit of it is nothing. She’s the only one who has ever read it from the start.",
    one: {
      name: "Barnabas Oduya",
      first: "Barnabas",
      gender: "male",
      is: "a night porter of seventy with bad feet, who saw everything that went on in one hotel for thirty years",
      voice: "slow, and gets there in the end, and it’s always worth the wait",
      look: { as: "worker", gender: "male", hair: "short", dye: "gray", old: true, color: "red" },
    },
    pitch:
      "“Okay so,” says Kit, “okay, so, hypothetically,” and stops. She’s typing. She isn’t, there’s no sound to it, she’s just moving her fingers. “You know how I’ve got no fear? People always say it. It’s sort of my whole thing. So, I’ve had a message.” It goes quiet. “They sent me a picture of everyone. Not me. Everyone. Can you come? You don’t have to do anything. I’m just finding it really hard to be bored.”",
    first:
      "The first one was the porter, Barnabas. She was seventeen, and she’d been sleeping in the hotel laundry, and he’d let her. He told her things to keep her awake for the shift change. He had a real eye. One night there was a gentleman on nine, and what was in his bags, and he told her that. She was so excited. She put it up. She’d put it all up, with the floor, and the time, and “a source on the desk.” There was one person on that desk. She’d thought that it made it sound more official. She got eleven thousand reads. He didn’t come in on the Monday.",
    firstNote:
      "Kit’s first scoop named her source by his desk. There was only one man on that desk, and nobody saw him again.",
    page: "It’s right at the start of the feed. It’s his message. Below it there’s another from him, from the Monday, and it’s never been opened. It’s been sitting there, unread, for nine years. It’s the only one on there with a little dot next to it.",
    pageNote: "There’s a message from Barnabas, from after he vanished. Kit’s never opened it.",
    did: "She knew that there was only the one. She’d known when she hit send. She’d thought about it for, it must have been four seconds. She’d thought, he’ll be fine, he’s old. She has gone after every corp in this city since, and everybody says how brave it is. It’s not brave. She’s been waiting for one of them to come and get her for it.",
    didNote:
      "Kit knew that it would point to him, and sent it. She’s been picking fights with corps ever since so that one of them would make her pay for it.",
    yours:
      "You’re in it. It’s nine years of strangers, and every few weeks one of them says that they’ve seen you. You looked tired. You held a door. She’s got a tag for it. She’s got one tag for every corp in the city, and one that’s just you, and it says “ok today?”",
    yoursNote: "Kit has two hundred people keeping an eye on whether you’re all right.",
    owed: "She pays them all, every month, on the dot. It’s boring money. It’s about what you’d send your mother. Quite a few of them have started to send some back.",
    owedNote: "Kit’s two hundred know more about her than she thinks.",
    says: "Phones off, faces on",
    came: "It was deliveries. There was a pizza, and then there were six. There was somebody about a parcel, a man to read the meter, a lift engineer, four maids and a string quartet. In about a minute you couldn’t have swung a cat in there, let alone a gun.",
    after: {
      kept: "She has opened the message. It said, “Good piece. Spelled my name wrong. Mind yourself.” She’s had it for nine years.",
      burned:
        "She hit delete, and nothing happened, and it turned out to have a bar. It took four hours. She watched all of it. She’s got two hundred people’s birthdays by heart now, and has to ring them.",
      gave: "She’s got a proper office, and a pass. There’s a plant. She’s got really good at being bored.",
    },
    gift: "Her first Agent. The screen’s cracked, and there’s one message on it. She says that you can read it if you like. She has",
    near: { name: "Dodo", who: "a delivery kid who thinks that Kit’s in charge of the city" },
    tell: "finishes your sentences, and she’s let you finish three",
  },
};

export const nightFixers = Object.keys(FIXERS);
export const fixerOf = (name: string): OwnFixer | null => FIXERS[name] ?? null;
