/** What there is behind each of the landlords a player can have, for the night that is about
 * them. House rule from end to end. Whoever plays this game should not read on. */
import type { PersonLook } from "../personLook";
import { room, type Spot } from "./friends";

export type OwnLandlord = {
  gender: "male" | "female";
  /** The building, where the player comes into it. */
  home: Spot;
  /** The room in it that is not let, what that is like, and how anybody would know. */
  shut: { name: string; is: string; why: string };
  /** Whoever is up there. */
  one: {
    name: string;
    first: string;
    gender: "male" | "female";
    is: string;
    voice: string;
    look: PersonLook;
  };
  /** What they say when they ring, and what they want. */
  pitch: string;
  /** What everybody in the building has been told about that door, and what they say. */
  door: string;
  doorNote: string;
  /** Who that is, and how it came to be. */
  why: string;
  whyNote: string;
  /** What they have never told anybody about it. */
  did: string;
  didNote: string;
  /** What is by that door, that they put there. */
  keeps: string;
  keepsNote: string;
  /** What the building does, if everybody in it is asked to. */
  rises: string;
  /** Afterwards: still up there, out by the front door, and handed over. */
  after: { stayed: string; walked: string; gave: string };
  /** What they give the player to take home. */
  gift: string;
  /** Somebody who lives there. */
  near: { name: string; who: string };
  /** What they always do, and what it means when they do not. */
  tell: string;
};

const LANDLORDS: Record<string, OwnLandlord> = {
  "Odalys Kimura": {
    gender: "female",
    home: {
      name: "The front desk",
      placeKey: "n10",
      room: room("The front desk", "landing", ["desk", "cabinets", "plants", "bench"], {
        light: "white",
        walls: "panel",
        color: "green",
        state: "kept",
      }),
      is: "The card with the rules on it has been taken down from beside the elevator, and there’s a clean square where it was. Odalys has it on the desk in front of her. She has a pen out. She has never once changed a rule.",
      why: "Odalys has left a note under your door. It only says a time.",
    },
    shut: {
      name: "The fifth floor",
      is: "It’s the best room in the building. It’s got a real window. Somebody has worn a path in the carpet, from the window to the door and back, and it stops a yard short of the door.",
      why: "The elevator has a button for four floors. The building has five.",
    },
    one: {
      name: "Hollis Reade",
      first: "Hollis",
      gender: "male",
      is: "a thin, tidy man who used to keep the books for people who don’t like books kept",
      voice: "asks if it’s a good time, every time, and waits to be told",
      look: { as: "office", gender: "male", hair: "short", dye: "gray", old: true, color: "gray" },
    },
    pitch:
      "“You aren’t in trouble,” says Odalys. She has never rung you before. She leaves notes. “You’ve had a guest on the fourth that you didn’t log, and I’m not ringing about that either.” You can hear her straighten something. “I’ve got four floors. That’s what I tell people, and it’s what’s on the card. Come down to the desk. There are five.”",
    door: "It’s the plant room, says the card, and it’s dangerous. But the plant room’s in the basement, and everybody has seen it. The man in 4C hears somebody walking about up there, back and forth, at about three. He has told Odalys. She gave him a month off his rent, and he hasn’t heard anything since.",
    doorNote:
      "There’s a fifth floor that nobody’s supposed to know about, and somebody walks up and down in it at night.",
    why: "He came to the desk nine years ago with a briefcase and a broken wrist, and asked if she had anything by the day. He said that there were some people who’d be along. She told him that guests had to be logged. He said that he’d rather not be. She’d looked at him for a while, and then she’d closed the book. When they came she showed them the card, and the four buttons, and offered them tea. It was only going to be for the week.",
    whyNote:
      "Odalys has hidden Hollis on the fifth floor for nine years. It was only going to be for a week.",
    did: "Six years ago a man came to the desk, and told her that it was all over. The people were dead, or had forgotten. She could tell him, whoever he was, that he could go home. Odalys thanked him, and gave him tea. She has never mentioned it upstairs. She does the crossword with Hollis on Sundays. She’d thought that she’d tell him the Sunday after, and that’s three hundred and some Sundays now.",
    didNote:
      "Odalys was told six years ago that Hollis could go home. She never told him. They do the crossword on Sundays.",
    keeps:
      "There’s a hook by the door, with an overcoat on it, and it’s been brushed. There are shoes under it, and they’ve got new laces. She’s changed the laces every year.",
    keepsNote: "Odalys has kept Hollis’s coat by the door for nine years, brushed.",
    rises:
      "The elevator came down, and it was full. They’d come in their dressing gowns, from all four floors. Every one of them had the card with the rules on it. The man from 4C read out number one. It says that there are to be no fights inside. He read it very slowly, and forty people stood and looked at who it was being read to.",
    after: {
      stayed:
        "Hollis has moved down to the second, to a room with a number on it. He signs the guest book each time he goes out, and each time he comes in. He’s got to the end of the street.",
      walked: "He sends her the crossword, cut out, with one clue left for her to do.",
      gave: "She has put a fifth button in the elevator. It’s lit. Nobody has pressed it.",
    },
    gift: "The old card from beside the elevator, still in its plastic. She has written one more rule on it, in pen, right at the bottom, and it’s about you",
    near: { name: "Mr. Abbas", who: "the man in 4C, who hears everything and reports it" },
    tell: "straightens whatever is in front of her, and never once has to raise her voice",
  },
  "Bern Halloran": {
    gender: "male",
    home: {
      name: "The lobby",
      placeKey: "p4",
      room: room("The lobby", "landing", ["bench", "bike", "drums", "lockers"], {
        light: "lamps",
        walls: "tile",
        color: "brown",
        state: "worn",
      }),
      is: "There are four buckets, and all of them are under something. The lift’s working. Bern keeps looking at it. He says that it only does that when there’s something wrong.",
      why: "Bern’s in the lobby with a wrench, and there’s nothing in front of him to use it on.",
    },
    shut: {
      name: "Number nineteen",
      is: "Everything in it works. The window shuts. The hot tap’s hot. You could cry. It’s the only room in the building that Bern has ever finished.",
      why: "The numbers go from eighteen to twenty, and there’s a door in between.",
    },
    one: {
      name: "Lottie Vance",
      first: "Lottie",
      gender: "female",
      is: "a big, cheerful, loud woman who has had to be quiet for a very long time",
      voice: "whispers, even now, and then forgets to, and claps a hand over her mouth",
      look: { as: "worker", gender: "female", hair: "tied", dye: "red", color: "green" },
    },
    pitch:
      "“It’s not about your window,” says Bern. “I haven’t forgotten your window. I’m sorry about the window.” He’s out of breath, and he isn’t moving. “I’ve been hit before, you know. Over a tenant. I was good at it. I just sort of stood there. Only there are more of them this time and I’m getting on, and I thought, if somebody was in the lobby with me.” He swallows. “I’m sorry. It’s late. I’ll do the window.”",
    door: "It got flooded, Bern says, and it’s not safe. But the pipes don’t go that way. A girl on the second floor says that number nineteen laughs. You put your ear on the wall when there’s something funny on, and it laughs, and then it stops, as if it’d been slapped.",
    doorNote: "Nobody’s supposed to live in number nineteen, and it laughs.",
    why: "It was a pay dispute, the way that he tells it, at a yard along the river. They’d sent people. She’d been standing at the front, since she was the loudest, and what she did with a crowbar was on every screen for a week. She ran in here out of the rain. Bern was up a ladder. She said, “Mate, you haven’t seen me,” and Bern said no, he hadn’t, and was she any good with a boiler? They came an hour later. He wouldn’t say. They broke three of his ribs and the ladder. He still wouldn’t say. He’s never been so frightened, he says, or known so well what he thought about anything.",
    whyNote:
      "Lottie ran in out of the rain eleven years ago, with half the river after her. Bern got three ribs broken for not having seen her.",
    did: "He knows who was asking. It’s a gang that has the corner, and it’s them that he pays. He’s paid them every month for eleven years, and it isn’t for the corner. It’s for number nineteen. It’s where the money for the windows went, and the boiler, and the stairs. There’ve been two winters where somebody upstairs died of the cold. He went to both of the funerals. He’s never told Lottie what she costs.",
    didNote:
      "The money for the boiler has gone on keeping Lottie hidden. Two people in the building have died of the cold, and Bern has never told her.",
    keeps:
      "There’s a ladder by the door, with a broken leg, tied up with wire. It’s no use to anybody. He dusts it. It’s got her name on it, in chalk, and the date, and “owe you one.”",
    keepsNote: "Bern has kept the ladder that they broke the night he hid Lottie.",
    rises:
      "First all of the lights came on, which they never do. Then the pipes began. Somebody on the top floor was hitting one with a pan, and then it was every floor, until there was plaster coming down. And then the lift opened, and it was full of people that Bern has never fixed anything for, and every one of them had brought a wrench.",
    after: {
      stayed:
        "Lottie does the boiler now. It’s been a warm winter. You can hear her laughing from the street.",
      walked:
        "She rings the lobby every Friday, at the top of her voice, and Bern holds the phone out so that everybody can hear.",
      gave: "He has let number nineteen, to a family. He told them that the last tenant had moved out.",
    },
    gift: "A brass number nineteen, off the door. He has given you the screws, too, in an envelope, and one of them’s the wrong size, and he’s sorry",
    near: { name: "Dot", who: "the girl on the second floor, who is eight and listens at walls" },
    tell: "says that he’s sorry about something before anybody has said what’s wrong",
  },
  "Ma Tsatsu": {
    gender: "female",
    home: {
      name: "The bottom of the stack",
      placeKey: "w2",
      room: room("The bottom of the stack", "hostel", ["kitchen", "table", "bunks", "drums"], {
        light: "lamps",
        walls: "metal",
        color: "orange",
        state: "worn",
      }),
      is: "There’s always somebody cooking. Tonight it’s Ma herself, and she has made enough for about sixty. She’s got the children sitting under the table, and has told them that it’s a game.",
      why: "The whole stack’s awake, and nobody’s making any noise.",
    },
    shut: {
      name: "The top box",
      is: "It isn’t wired to anything. It’s got a stove, and a door that opens on nothing, thirty feet up, with a chair next to it. There are tomatoes growing round the door.",
      why: "There’s a box on top of the third tier that no ladder goes to.",
    },
    one: {
      name: "Joaquim Dell",
      first: "Joaquim",
      gender: "male",
      is: "a wide old man with a soldier’s back, who’s been darning the same blanket since you came in",
      voice: "says very little, and says it to the blanket",
      look: { as: "ragged", gender: "male", hair: "hat", dye: "white", old: true, color: "red" },
    },
    pitch:
      "“Have you eaten?” says Ma. It’s how she says hello. There’s nobody shouting behind her, and there’s always somebody shouting. “You know my rule. You don’t bring your work home. I’ve put two out for it, and I’d do it again.” She’s banging a pot about. “So who’s going to put me out? That’s what I’d like to know. Because it’s followed me back. Come and eat something.”",
    door: "It’s for the pigeons, the children say, since that’s what they’ve been told. It’s a joke that they all know. Every night somebody puts a covered plate in a bucket, and somebody pulls the bucket up, and in the morning it’s come down, washed. Pigeons don’t wash up. One of the smaller ones has started to leave him drawings.",
    doorNote: "Somebody lives in the box on top of the stack, and sends the plate back washed.",
    why: "There’d been a clearance, the winter before she had the stack. It was all tents then. They sent a company down with orders, and a line of trucks. He was the sergeant. He’d got them all drawn up, and he looked at Ma, who was holding a pan, and he told them to go home. They didn’t, all of them. It went on for some time. In the morning there were nine trucks with nobody to drive them, and that’s where the boxes came from. She’s never found out what it was that he did with the ones who wouldn’t go. She sent him up some soup.",
    whyNote:
      "Joaquim was the sergeant who’d been sent to clear Ma’s people out. He turned round. He’s lived on top of the stack ever since.",
    did: "She’d had a son with the ones that were in the tents. He was nineteen, and he’d run at the line before anybody had told anybody to go home. It was Joaquim. She’d seen it. He doesn’t know that it was hers. He’s asked her, more than once, if she ever knew who that boy was, and she’s told him no, and sent up some soup. She has been trying to work out for twenty years what it is that she’s doing.",
    didNote:
      "Joaquim killed a boy of nineteen, before he turned round. It was Ma’s son. She has never told him.",
    keeps:
      "There’s a pan hanging up by itself, that nobody’s let use. It’s got a dent in it the size of a fist. She’d had it in her hand all that night, she says, and she never could remember what she had hit.",
    keepsNote: "Ma has kept the pan that she was holding, the night the trucks came.",
    rises:
      "It’s metal, all of it, and somebody began to beat on it. Then there was somebody else. By the end you could feel it in your teeth, three tiers of it, sixty people with pans. And there were boys coming down the outsides like spiders, and grandmothers behind them, taking their time.",
    after: {
      stayed:
        "There’s a ladder up to the top box. It’s Joaquim’s turn to take the kids to school on Tuesdays. He walks at the back, and counts them.",
      walked:
        "He walks down to the water of an evening. There’s a place set for him, and half of the time he’s there.",
      gave: "The bucket’s still there. One of the smaller ones puts a drawing in it, now and then, and pulls it up by herself, and lets it down.",
    },
    gift: "The pan with the dent in it. It’s for cooking with, she says. She doesn’t want to see it on a wall",
    near: { name: "Little Bao", who: "a boy of six who’s in charge of the bucket" },
    tell: "asks everybody whether they’ve eaten, and doesn’t believe them",
  },
  "Emeka Duarte": {
    gender: "male",
    home: {
      name: "The site office",
      placeKey: "x2",
      room: room("The site office", "office", ["desk", "computers", "cabinets", "books"], {
        light: "white",
        walls: "panel",
        color: "grey",
        state: "kept",
      }),
      is: "Emeka is at his desk, with his coat on. The system’s open. There’s a form up, and he’s filled in every box on it but one, and the one is headed REASON.",
      why: "The office shuts at six. It’s a good deal later than six.",
    },
    shut: {
      name: "Unit 0",
      is: "It isn’t on the plans. It’s between two floors, where something went wrong with the pour, and you have to stoop. It’s full of clocks, and somebody’s mended them.",
      why: "There’s a unit that’s had a leak open against it for fifteen years.",
    },
    one: {
      name: "Rosalind Achebe-Marsh",
      first: "Rosalind",
      gender: "female",
      is: "a brisk old engineer with ink on her cuffs, who once put her name to a report",
      voice: "corrects people, then apologizes, then corrects the apology",
      look: { as: "tech", gender: "female", hair: "short", dye: "white", old: true, color: "blue" },
    },
    pitch:
      "“I’d like to log something,” says Emeka. He sounds as he always does. “It’s not one of yours. It’s me. I’m making the complaint. I’ve been through all of the categories, and there isn’t one.” You can hear him typing, and then deleting it. “There’s a notice to vacate. It’s in order. It’s the most in order thing I’ve ever seen. I’m supposed to serve it by the morning. I don’t think that I’m going to. Could you come and tell me what happens then?”",
    door: "There’s a leak open against Unit 0. It’s got a reference number. It gets looked at every ninety days, by Emeka, and every ninety days it’s been found to need a further look. Somebody on the floor above says that it ticks. She’d put in a complaint about it, and got a very nice letter.",
    doorNote:
      "There’s no Unit 0 on the plans. Emeka’s had a leak open against it for fifteen years, so that nobody else would look.",
    why: "She’d worked for the holding company. She’d gone round three hundred buildings with a hammer and a notebook, tapping on things, and then she wrote down which of them would fall. It was forty-one. They’d asked her to have another think. She said that concrete doesn’t. There was a car, after that, that didn’t stop. It was Emeka’s first month. She’d knocked at his office with one shoe on, and asked him whether he’d read it. He had. He’d read all of it. He was the only person who ever did.",
    whyNote:
      "Rosalind wrote down which of the company’s buildings would fall, and somebody tried to run her over. Emeka was the only one who read it.",
    did: "He’s got the list. He’s had it for the whole fifteen years, and he knows it by heart. Four of the forty-one have come down. He’d logged each of them, before, in the right category, and he’d got a number back each time, and he had thought: well, I’ve logged it. It was a hundred and twelve people. He’s the only one who knows that the list was right. He hasn’t told her. She asks him, sometimes, whether they’re all still up.",
    didNote:
      "Four of the buildings on Rosalind’s list have fallen, with a hundred and twelve people in them. Emeka had only ever logged it.",
    keeps:
      "In the bottom drawer there’s a woman’s shoe. It’s got a tag on it, with a reference number. It’s down as lost property, unclaimed, and he’s extended it sixty times.",
    keepsNote:
      "Emeka has kept Rosalind’s other shoe as lost property, and has extended it sixty times.",
    rises:
      "He had sent it to everybody in the building. It was one line, and it was in the usual typeface: PLEASE ATTEND THE THIRD FLOOR LANDING. It had a reference number. Nobody there had ever had anything from Emeka that wasn’t a form. A hundred and sixty people turned up, in their socks, and asked him where he’d like them.",
    after: {
      stayed:
        "Rosalind has a desk by the window, and goes out on Thursdays with a hammer. He drives her. He logs what she finds, and then he goes round and stands in somebody’s office until it’s done.",
      walked:
        "She read the list out loud, all forty-one, on the steps of the holding company. He held the umbrella.",
      gave: "The leak in Unit 0 has been closed. Under outcome he’d put, “No further action.” He’s logged everything since, to the minute.",
    },
    gift: "A reference number, on a brass tag. It’s for you. He says that if you ever quote it, he’ll come himself",
    near: { name: "Mrs. Pell", who: "the woman on three, who complains about the ticking" },
    tell: "gives you a reference number for anything you tell him, and means it kindly",
  },
  "Verity Nakashima": {
    gender: "female",
    home: {
      name: "The show flat",
      placeKey: "q3",
      room: room("The show flat", "flat", ["sofa", "table", "plants", "sculpture"], {
        light: "lamps",
        walls: "plaster",
        color: "white",
        state: "kept",
      }),
      is: "It’s beige, all the way through. Verity is standing in the middle of it with her shoes off. You’ve never seen her feet before. There’s a car across the street, and it’s been there for an hour, and she’s letting it.",
      why: "Verity has asked you round to look at a flat. You’ve already got one.",
    },
    shut: {
      name: "The other half of the lease",
      is: "It’s the wrong color. It’s every color. Somebody has painted right over the beige, straight onto the cupboards, and there’s music on low, and it smells of burnt sugar.",
      why: "One of Verity’s units has been let to the same name for twelve years. She doesn’t do that.",
    },
    one: {
      name: "Marguerite Sallow",
      first: "Marguerite",
      gender: "female",
      is: "a painter of about sixty, with paint in her hair, whom the whole city went to the funeral of",
      voice: "swears beautifully, and calls everybody sweetheart",
      look: { as: "rocker", gender: "female", hair: "big", dye: "purple", color: "purple" },
    },
    pitch:
      "“I have a short speech,” says Verity. “You’ve heard it. I don’t want to know.” It’s the same voice as ever, quiet and expensive. “I’ve given it to four hundred people. I’m told that it’s very calming.” Then there’s a gap, and she’s never left one of those before. “I find that I would like somebody to know. It’s quite a small thing. It’s in one of my units, and it’s become visible. Would you come? You’ll want to use the front.”",
    door: "The name on the lease is A. Brown, says the neighbor, who is professionally incurious and has clearly been dying to be asked. A. Brown’s had the same milk for twelve years. A. Brown sings. And on Sundays the landlady goes in there with a bottle, and comes out at midnight with her shoes in her hand. “I haven’t seen anything,” says the neighbor.",
    doorNote:
      "One of Verity’s units has had the same tenant for twelve years. She goes there on Sundays.",
    why: "She was the first. There hadn’t been a business. There was a flat with nothing in it, and a woman whom Verity had met twice, who’d been married to somebody that you don’t leave. She had come up the stairs with a suitcase and a black eye, and asked if she could be dead for a bit. Verity did the paperwork herself. She was very good at it. There was a funeral, and it had rained, and they’d watched it on a screen with the sound off, and eaten a whole cake. It’s where all of it comes from. The speech was for her. It was so that she’d never have to say.",
    whyNote:
      "Marguerite was the first person that Verity ever made disappear. The whole business came of it.",
    did: "The husband died, five years ago. It was in the news. Verity had the piece cut out of the feed to that one unit, before breakfast, and it’s never been put back. Marguerite could have walked out of the door and gone to look at the sea. She’s painted it from memory eleven times. Verity owns ten of them. She says that she keeps four hundred people safe. She says that there’s one that she just keeps.",
    didNote:
      "Whoever Marguerite was hiding from has been dead for five years. Verity has kept it from her.",
    keeps:
      "Behind the beige sofa there’s a painting with its face to the wall. It’s of the back of somebody’s head, going down some stairs. It’s Verity’s. She says that she’d never known that she looked like somebody who’d come back.",
    keepsNote: "Verity has a painting by Marguerite hidden behind the sofa. It’s of herself.",
    rises:
      "They’re incurious. She’d picked them for it. And all along the landing the doors came open, one after another, quite softly, and there were people standing in them whom nobody’s ever seen: a judge, someone who’d been on the money, a man that they’d buried in ’41. They’d each of them come out with something heavy. “We don’t want to know,” said the judge. “We’d just like you to leave.”",
    after: {
      stayed:
        "She has let the flat again, to M. Sallow, and it’s on the door. It’s down as twelve colors in the inventory.",
      walked:
        "There’s a postcard of the sea, once a week. It’s a different sea each time. Verity’s had the show flat painted.",
      gave: "She had the unit cleaned and let again before the week was out. She painted it beige herself, by hand.",
    },
    gift: "A lease. It’s on a flat that isn’t anywhere, in your own name, and it’s been paid up for good",
    near: {
      name: "Mr. Lisle",
      who: "the neighbor, who hasn’t seen anything, in some detail",
    },
    tell: "asks nothing, and lets you see that she isn’t asking",
  },
  "Sal Ozturk": {
    gender: "male",
    home: {
      name: "Sal’s bar",
      placeKey: "t4",
      room: room("Sal’s bar", "bar", ["counter", "shelves", "table", "speakers"], {
        light: "lamps",
        walls: "wood",
        color: "red",
        state: "worn",
      }),
      is: "The stools are up on the tables. It’s ten at night. Sal is behind the counter with the shelf in front of him, all of it, down on a cloth: the lighter, the patch, the ceramic cat. He’s wiping them. He’s put two glasses out and he hasn’t filled either.",
      why: "Sal has shut the bar. He’s never shut the bar.",
    },
    shut: {
      name: "Room thirteen",
      is: "It’s behind the kegs, and up a stair that you’d take for a cupboard. There’s a bed, and about four hundred paperbacks, and a hatch in the floor that lets the noise of the bar come up. There’s a cushion next to the hatch.",
      why: "Sal lets twelve rooms. There’s a thirteenth key on the hook.",
    },
    one: {
      name: "Dez Marchetti",
      first: "Dez",
      gender: "male",
      is: "a long, pale gunhand in good boots, whose sunglasses have been on Sal’s shelf for seven years",
      voice: "tells it as if it’d happened to somebody else, and they were an idiot",
      look: { as: "solo", gender: "male", hair: "long", dye: "black", color: "black" },
    },
    pitch:
      "“I’ve told you about the sunglasses,” says Sal. There’s no music. There isn’t anybody behind him at all. “Best shot that I ever let a room to. Went out one night, never came back, ha. I pour one out. You’ve seen me. You’ve poured one out.” He blows his nose. “He wants them back. He says that if he’s going to go down there tonight then he’d like to look like something. Get over here, will you? I’m no good at this. I only ever do the bit after.”",
    door: "It’s the cellar, says Sal, only there’s a cellar. The regulars have all got a story. It’s that the place is haunted. On a good night, when somebody tells the one about the bishop, and gets the end wrong, there’s a voice from up in the ceiling that puts them right. They’ve bought it drinks. Sal takes them up himself.",
    doorNote:
      "Sal’s bar is haunted by somebody who corrects the jokes. He takes the drinks up himself.",
    why: "There’d been a job, and it had gone wrong in the way that they do, and all of the others were on the floor of a car park. Dez had walked back. He’d come in by the kegs, at closing time, and he’d said, “I think I’m dead, Sal.” He was very nearly right. Whoever it was wanted all four, and they’d had it from somebody that there were four. So Sal took the glasses off him, and put them on the shelf, and stood everybody a drink, and cried. It was real. That’s why it had worked. He just hadn’t said which of them it was for.",
    whyNote:
      "Dez isn’t dead. Sal put his sunglasses on the shelf, and cried, and hid him over the bar for seven years.",
    did: "It was Sal who’d told them that there were four. He hadn’t known who was asking. Someone nice was at the bar, and it was after midnight, and he was proud of them, he was telling everybody. He’d told them which car park. He’s got the other three on the shelf there: the lighter, the patch, and the cat. He’ll tell you who each one belonged to if you ask him. He’s never told anybody who it was that he’d told.",
    didNote:
      "It was Sal who let slip where Dez and the others would be. Three of them are on the shelf. Dez doesn’t know.",
    keeps:
      "Under the counter there’s a slate, with a tab on it. It’s Dez’s. It’s been running for seven years. Every so often Sal has gone to wipe it, you can see, and he’s only ever got as far as the first line.",
    keepsNote: "Sal’s been running Dez’s tab for seven years, and has never wiped it.",
    rises:
      "Something had kicked off downstairs. Nobody’s ever written it down. The ceiling shook, and then the stairs did, and all twelve rooms came through that door at once. They were in vests, and towels, and one in nothing but a holster, and they’d each of them been hoping for years that somebody would be stupid enough.",
    after: {
      stayed:
        "Dez has a stool. He tells the one about the bishop. The regulars say that it was better when he was dead.",
      walked:
        "The sunglasses came back in the post, with some sand in them. Sal has put them on the shelf, on the other side, where there’s nobody dead.",
      gave: "There’s a gap on the shelf. People ask him who it’s for, and he pours them another, and changes the subject.",
    },
    gift: "A glass from behind the bar, with your name scratched into the bottom of it. He says that he isn’t having anything of yours on that shelf, so you’d better keep it at home",
    near: { name: "Wojtek", who: "in room six, who’s been asleep at the bar since Tuesday" },
    tell: "pours you one before you’ve sat down, and tells you who used to sit there",
  },
};

export const nightLandlords = Object.keys(LANDLORDS);
export const landlordOf = (name: string): OwnLandlord | null => LANDLORDS[name] ?? null;
