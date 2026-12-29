/** What there is behind each of the ripperdocs a player can have, for the night that is about
 * them. House rule from end to end. Whoever plays this game should not read on. */
import type { PersonLook } from "../personLook";
import { room, type Spot } from "./friends";

export type OwnDoc = {
  gender: "male" | "female";
  /** Where they work, and what it is like after hours. */
  home: Spot;
  /** Where the other half of it is. */
  away: Spot;
  /** Whoever is on the table. */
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
  /** The night they do not talk about, whole, and in a line. */
  night: string;
  nightNote: string;
  /** How they can tell who it is, before anybody has said a name. */
  knows: string;
  /** What they ought to have done about it, and what they did, which nobody else knows. */
  did: string;
  didNote: string;
  /** What is on the wall, or in a drawer, from that night. */
  keeps: string;
  keepsNote: string;
  /** What they say to somebody who is going under, every time. */
  under: string;
  /** What they do all through an operation. */
  hums: string;
  /** What they put in the player, afterwards, and what they say about it. */
  puts: string;
  /** Afterwards: the one on the table living, dying, and handed over. */
  after: { lived: string; died: string; gave: string };
  /** What they give the player to take home. */
  gift: string;
  /** Somebody who works there, or as good as. */
  near: { name: string; who: string };
  /** What they always do, and what it means when they do not. */
  tell: string;
};

const DOCS: Record<string, OwnDoc> = {
  "Dr. Ana Sørenson": {
    gender: "female",
    home: {
      name: "Ana’s clinic",
      placeKey: "a14",
      room: room("Ana’s clinic", "clinic", ["surgery", "cabinets", "counter", "shelves"], {
        light: "white",
        walls: "tile",
        color: "white",
        state: "kept",
      }),
      is: "The cleanest room in the city, behind the dirtiest shutter. There’s a checklist on the wall, in a plastic sleeve, and tonight nobody has ticked the first box.",
      why: "Ana has all the lights on in the back, and none in the front.",
    },
    away: {
      name: "The old records room",
      placeKey: "b3",
      room: room("The old records room", "office", ["cabinets", "desk", "shelves", "crates"], {
        light: "neon",
        walls: "concrete",
        color: "green",
        state: "worn",
      }),
      is: "Two floors under City Medical, where the paper went when the wards stopped using paper. It smells of rain. Nobody has thrown any of it away, since nobody has signed for doing so.",
      why: "Ana worked upstairs from there once. It’s all still written down.",
    },
    one: {
      name: "Conrad Vale",
      first: "Conrad",
      gender: "male",
      is: "an administrator, silver-haired and gray in the face, who’s holding himself shut with both hands",
      voice: "finishes his sentences, even now, as if somebody were taking minutes",
      look: { as: "suit", gender: "male", hair: "short", dye: "gray", old: true, color: "gray" },
    },
    pitch:
      "“Are you asleep? You’re not. Good.” There’s water running behind her. She has been scrubbing for longer than you need to. “I’ve got somebody on the table, and I’ve sent my nurse home, and I’ve done the checklist twice and can’t get past the first line. It says: confirm patient.” The water stops. “I’ve confirmed the patient. I need somebody to stand here and watch my hands.”",
    night:
      "It was a tower fire. They had forty beds and a hundred and nine people. She had put a red tag on whoever could be saved, and it was the right tag every time, and she’d stand by it now. A man came down from the fifth floor in a good suit, with a list. It was a short one. They were people who had policies. She was to do those first. She said no, and he said that he’d heard her. In the morning there were eleven dead that shouldn’t have been, and it was her name on all of the tags, and by lunch she didn’t work there.",
    nightNote:
      "The night Ana lost her ward, a man came down with a list of who to save first. In the morning the dead had been put down to her.",
    knows:
      "He had rung the bell with his elbow. “I didn’t know that this was yours,” he said, and he’s a good liar, but not with that much blood gone. She’d know the voice anywhere. She has heard it say “I’ve heard you” every night for nine years.",
    did: "She did two off the list. She hasn’t told anybody that. He’d stood there, and she’d been up for thirty hours, and for two of them she just did what it said. The two that she’d left were a mother and a boy of about nine. She tells people that she said no. She did say no. She said it third.",
    didNote:
      "Ana did two people off the list before she said no. Two others died of it, and she’s never told anybody.",
    keeps:
      "There’s a drawer with nothing in it but red tags. There are eleven. She has written on each of them since, in pencil, whatever she could find out: a job, a street, what somebody called them.",
    keepsNote: "Ana has kept eleven red tags in a drawer, and has found out something about each.",
    under: "Count back from ten for me. Nobody gets to four",
    hums: "reads the checklist out loud, and ticks it in the air with one finger",
    puts: "“It’s a pump,” says Ana. “It’s no bigger than a thumbnail. When your heart gives up it argues, for about a minute, in my voice.” She has never fitted one, because there’s one, and she had been keeping it for herself.",
    after: {
      lived:
        "He sends her a letter every month, with a check in it, and no apology. She has put the checks through. There’s a second bed now.",
      died: "She filled in the form herself. Under cause she wrote exactly what it was, and under physician she wrote her own name, with the title, in full.",
      gave: "She has taken the checklist off the wall. She does it from memory now, and she skips the first line.",
    },
    gift: "Her badge, from the ward. Somebody had cut the corner off it, the way they do. She says that you can have it, since she’s stopped looking for the corner",
    near: { name: "Piet", who: "the nurse, who is sixty and calls everybody dear" },
    tell: "washes her hands for exactly as long as she tells everybody else to",
  },
  'Boro "Two-Thumbs" Kalinić': {
    gender: "male",
    home: {
      name: "Boro’s garage",
      placeKey: "k5",
      room: room("Boro’s garage", "workshop", ["surgery", "bench", "drums", "speakers"], {
        light: "lamps",
        walls: "metal",
        color: "orange",
        state: "worn",
      }),
      is: "Solvent and onions. The radio is off. It has never been off, and you can hear how big the room is. The dog’s not under the chair. She is lying across the door.",
      why: "Boro has the shutter down, and the dog on the inside of it.",
    },
    away: {
      name: "The Ironworks yard",
      placeKey: "u2",
      ground: {
        at: "containers",
        light: "neon",
        walls: "metal",
        state: "worn",
        things: ["container", "scrap", "drums", "fire"],
      },
      is: "It’s where the old crew used to meet, before there was a clinic. Somebody has a fire going in a drum. Behind it there’s a container with a number on it that Boro still pays the rent for.",
      why: "Boro pays for a container there, and hasn’t opened it since he had better hands.",
    },
    one: {
      name: "Vuk Stanić",
      first: "Vuk",
      gender: "male",
      is: "a big old bruiser with a plate in his skull, who’s bleeding into a garage floor and complaining about the floor",
      voice: "insults whoever’s nearest, fondly or not, it’s never been clear",
      look: { as: "tough", gender: "male", hair: "short", dye: "gray", old: true, color: "brown" },
    },
    pitch:
      "There’s no radio. That’s what you notice. “You know the joke about the thumbs?” says Boro. “Sure you do. I tell it to everybody. Botched job, twenty years back, ha ha.” The dog’s whining. “The fellow who botched it is on my chair with a hole in him. He came to the only shop he could think of. Come over, will you? I can’t tell if I am laughing.”",
    night:
      "He hadn’t been a mechanic. He’d been a safe man, and the best this side of the bridge. It was four of them and a vault, and one of the other three had talked. They thought that it was Boro. So they put his hands in the vault door, the left and then the right, and leaned on it, and asked him, and he said that it wasn’t him, and they leaned on it. It was Vuk who was leaning. Afterward they found out who it had been, and it wasn’t Boro. Somebody sent flowers. He built his own thumbs, with his teeth, and that’s how he got into the trade.",
    nightNote:
      "Boro lost his thumbs in a vault door, for something he hadn’t done. It was Vuk who leaned on it.",
    knows:
      "He’d come through the shutter on his knees, and said, “Fix me, you butcher,” and then he saw whose hands they were. Boro says he’s never watched anybody work so hard at not looking at something. Vuk is looking at the ceiling. He’s been looking at it for ten minutes.",
    did: "It wasn’t him who had talked. But he’d known who did. It was the kid who drove, who was nineteen, and Boro had worked it out by the second hand. He didn’t say. He has always told himself that it was for the kid. The truth is he thought that they would stop. By the time he knew that they wouldn’t, there was nothing left to save by saying it, and he said it anyway. He gave them the kid with no thumbs to show for it. Nobody ever found the kid.",
    didNote:
      "In the end Boro did give them a name, and it was true. The boy who drove was nineteen. Nobody ever found him.",
    keeps:
      "In a jar on the top shelf, behind the good grease, there are two thumbs. They’re the first pair that he made. They’re terrible. One is a spark plug. He can’t throw them out, he says, they’ve been very good to him.",
    keepsNote: "Boro has kept the first two thumbs he made himself, in a jar behind the grease.",
    under: "Think of something that you’d like to eat",
    hums: "talks to the dog, and tells her what he’s doing, and asks her what she thinks",
    puts: "“It’s a starter motor,” says Boro. “Well. It was.” It’s the size of a walnut. You go down, it turns over, you get up. It’ll do that once, and then it wants a night to charge. The dog has one. The dog’s nineteen.",
    after: {
      lived:
        "Vuk comes by on Thursdays, and sits in the other chair, and complains about the radio. Boro has turned it up.",
      died: "Boro sat with him till it got light. Then he put the radio on, at the usual volume, and opened the shutter, and the first one through it got everything half price.",
      gave: "He still tells the joke about the thumbs. He’s stopped doing the bit at the end.",
    },
    gift: "One of the first two thumbs. It’s the spark plug. He has kept the other, so that you’d both have one",
    near: { name: "Sparky", who: "the dog, who is nineteen, and bites on Tuesdays" },
    tell: "turns the radio up when he is thinking, and tells the thumb joke when he isn’t",
  },
  "Meiling Zhou": {
    gender: "female",
    home: {
      name: "Meiling’s back room",
      placeKey: "p10",
      room: room("Meiling’s back room", "clinic", ["surgery", "lockers", "tub", "cabinets"], {
        light: "white",
        walls: "panel",
        color: "black",
        state: "kept",
      }),
      is: "There’s no wall of hands in here. There is a table with straps, and a drain. She laid it out from memory, and it’s the same as the ones she trained on, down to where the light switch is.",
      why: "The boutique is dark. There’s a line of light under the door at the back of it.",
    },
    away: {
      name: "The veterans’ block",
      placeKey: "m1",
      room: room("The veterans’ day room", "hostel", ["table", "screen", "shelves", "sofa"], {
        light: "lamps",
        walls: "concrete",
        color: "blue",
        state: "worn",
      }),
      is: "It’s the day room of a block for people who used to be soldiers. Everybody in it has at least one very good hand. They all have the same one.",
      why: "Everybody whom Meiling ever put back together ended up in the same building.",
    },
    one: {
      name: "Sergeant Ilya Brandt",
      first: "Ilya",
      gender: "male",
      is: "a soldier with no regiment, more hers than his own by weight, whose left side has stopped listening to him",
      voice: "short, level, and says “ma’am,” and means nothing good by it",
      look: { as: "soldier", gender: "male", hair: "short", dye: "blond", color: "green" },
    },
    pitch:
      "“I’m told that you are discreet,” says Meiling, who has known you for a good while. Then she says, “No. I’m sorry. I practiced that.” Something heavy falls over behind her, and doesn’t get up. “I have an appointment in the back room who hasn’t got an appointment. I built him. I’d like you to be here when he remembers it. Please don’t wear anything that you’re fond of.”",
    night:
      "They called it reconstruction. She was twenty-three, and she was so good that they’d send a car. You’d have a boy in from the front in four or five pieces, and you put him back, and he got up. It was the best thing that she’d ever seen. Then he’d come in again. It would be the same boy, with less of him. There was one who came in nine times. By the end he used to help her find the veins. She asked, once, where the line was, and they told her that there wasn’t one. It was in the contract. He’d signed it the first time, when he’d still had the hand.",
    nightNote:
      "Meiling put the same soldiers back together over and over, for the firm, until there was hardly any of them left. One came in nine times.",
    knows:
      "She’d know the work. She had seen the shoulder before she saw the face. She can remember the afternoon she did that shoulder, and what was on the radio, and that she’d been pleased with it. He had walked past a wall with sixty hands on it to get to her. “Number ten,” he said, and lay down.",
    did: "On the ninth he’d asked her not to. He was awake for it. He’d said it quite nicely. He had said, “Doc, could we leave it there?” She had told him that he would feel better about it in the morning. She’d never lost one, was the thing. She was at ninety-one without losing one, and she had wanted a hundred.",
    didNote:
      "The ninth time, he asked her not to bring him back. She did it anyway, since she’d never lost one.",
    keeps:
      "Under the till, wrapped in silk, there’s a hand. It isn’t for sale. It’s clumsy, and pink, and has a freckle on it. It’s the only one in the building that nobody made. He’d asked her to look after it.",
    keepsNote: "Meiling has kept the last hand he was born with, for him, in silk, under the till.",
    under: "You won’t feel it. I will",
    hums: "says nothing at all, and breathes in only when the needle comes out",
    puts: "“They were for officers,” says Meiling. It’s a black thread, coiled up, very pretty. It holds a heart shut for as long as it takes somebody to finish what they’re doing. The boys had never been told that there was such a thing. She took it with her when she left.",
    after: {
      lived:
        "He works the door at the boutique. He frightens the clients to death. Business has doubled.",
      died: "She let him go when he asked, that time. It took about a minute. She has written ninety-one on a card, and crossed it out, and she keeps the card where she can see it.",
      gave: "The back room is a stockroom now. She sells hands.",
    },
    gift: "A little silver hand off the display wall, the only one she says that she ever made for nobody",
    near: {
      name: "Coco",
      who: "the receptionist, who has nails like knives and is afraid of needles",
    },
    tell: "looks at your hands before she looks at your face",
  },
  "Reg Amankwah": {
    gender: "male",
    home: {
      name: "Reg’s curtain",
      placeKey: "o3",
      room: room("Behind Reg’s curtain", "clinic", ["surgery", "vending", "shelves", "crates"], {
        light: "neon",
        walls: "panel",
        color: "yellow",
        state: "worn",
      }),
      is: "The market’s shut. It’s all sheets and padlocks out there, and behind one curtain there’s a light. Reg has run out of things to say. You didn’t know that he could.",
      why: "There’s a light behind the curtain, and nobody talking.",
    },
    away: {
      name: "The assembly floor",
      placeKey: "l3",
      room: room(
        "The old assembly floor",
        "workshop",
        ["bench", "computers", "crates", "lockers"],
        {
          light: "dark",
          walls: "concrete",
          color: "grey",
          state: "ruined",
        },
      ),
      is: "It’s a long room with four hundred stools in it. They used to make cheap eyes here, a hundred thousand a week. There are still some in the trays, and they turn to look at the light.",
      why: "Reg’s first job was here. So was a lot of people’s last.",
    },
    one: {
      name: "Lucille Marchetti",
      first: "Lucille",
      gender: "female",
      is: "a saleswoman with a beautiful coat, forty years of good commissions, and something very wrong behind one eye",
      voice: "sells it to you, whatever it is, even now",
      look: { as: "rich", gender: "female", hair: "big", dye: "red", old: true, color: "purple" },
    },
    pitch:
      "“All right, so,” says Reg, and then nothing. It goes on for long enough that you look to see if the line has dropped. “So I’ve got a lady here. Bad eye. I know the eye. I could do it in the time that it takes to eat a noodle.” You hear him sit down on something. “I’m not doing it. I’m just sitting here. I’ve been sitting here for an hour. Could you come and be cross with me? Somebody ought to be.”",
    night:
      "It was his first job. He was seventeen, and he’d got the whole street on at the plant: his mates, his uncle, two of his sisters. They made the eye, and they all had to have one. It was in the terms, you got it free. Reg fitted them himself, on his dinner break. He was so proud. And they went, the eyes, all in the one winter. They went inward. Forty-one people. There was a woman from Sales who’d come down in a lovely coat, and got everybody to sign something, and gave the kids sweets.",
    nightNote:
      "At seventeen Reg fitted forty-one people with a bad eye, off his own street. Lucille from Sales had them sign for it.",
    knows:
      "It was the sweets. She was half off her head with it, and she’d put a hand in her bag and offered him a sweet, for his trouble. It was the same kind. He says he laughed. He says that he’s not proud of it, but he laughed till he had to go outside. And then he looked in the eye, and it was one of theirs. She’d been wearing one all along.",
    did: "He’d known. It was only a week before, but he’d known. He’d done his own on the Monday, and by the Friday he could smell burning. He’d had it out himself, in the toilets, with a spoon. And he went back in, and there were eleven left on the list, and he did them. He’d thought that maybe it was only his. He didn’t like to make a fuss. His sister was number six.",
    didNote:
      "Reg knew that the eyes were bad, and fitted the last eleven anyway, since he didn’t like to make a fuss. One was his sister.",
    keeps:
      "He has a biscuit tin, with forty-one names in it, on the backs of forty-one order slips. He does one free for every name. When he gets to the end he goes back to the beginning. He’s on his fourth time round.",
    keepsNote: "Reg has forty-one names in a biscuit tin, and does a job for nothing for each.",
    under: "Tell me about your first car. Everybody’s got a first car",
    hums: "talks, all the time, about nothing, so that they’ve something to hold on to",
    puts: "“Now this is budget,” says Reg. It’s a doorbell, more or less. It’s wired to the bottom of your heart, and when you go off it rings. That’s all. “You’d be amazed,” says Reg. “You’d be amazed at how many people would’ve got up, if somebody’d only rung.”",
    after: {
      lived:
        "She does the talking at the stall now, on Saturdays. She has never sold anybody a thing that they didn’t need. Reg says that it’s killing her.",
      died: "He’s put a forty-second name in the tin. He thought about it for a week, and then he put it in with the rest.",
      gave: "He still talks all day long. If you listen, it’s the same four stories.",
    },
    gift: "The spoon. He says it’s been boiled. He says that it’s the best tool he ever had, and that you’re not to eat with it",
    near: { name: "Mrs. Ito", who: "the noodle woman next door, who pretends to be deaf" },
    tell: "never stops talking, and when he stops it’s bad",
  },
  "Dr. Halvor Ness": {
    gender: "male",
    home: {
      name: "Dr. Ness’s theater",
      placeKey: "c7",
      room: room("Dr. Ness’s theater", "clinic", ["surgery", "computers", "books", "desk"], {
        light: "white",
        walls: "tile",
        color: "blue",
        state: "kept",
      }),
      is: "One table, one light, and a wall of files in the same gray binding. There’s a gap in the files. He’s put the lid of a coffee cup in it, to mark the place, and it has left a ring.",
      why: "There’s one light on, and the waiting room’s been cleared.",
    },
    away: {
      name: "The closed ward",
      placeKey: "p9",
      room: room("The closed ward", "hospital", ["bunks", "cabinets", "screen", "computers"], {
        light: "neon",
        walls: "tile",
        color: "green",
        state: "ruined",
      }),
      is: "There are twelve beds, with the names still on the ends of them, and the mattresses rolled. Somebody has been in to dust. It’s only been done as high as a tall old man can reach.",
      why: "It was his ward. He still has the key, and has never handed it in.",
    },
    one: {
      name: "Solveig Aune",
      first: "Solveig",
      gender: "female",
      is: "a woman of fifty with twenty-year-old wiring, who stops in the middle of a word, and starts again in a different one",
      voice: "very exact, until it skips",
      look: {
        as: "office",
        gender: "female",
        hair: "tied",
        dye: "blond",
        old: true,
        color: "blue",
      },
    },
    pitch:
      "“You’ll come now,” says Ness. It’s an instruction. Then you hear him take off his glasses, and put them down. “I beg your pardon. I should like you to come. I have a patient, and I’ve made a diagnosis, and I find that I’m asking myself for a second opinion.” A pause. “I’m asking you. You’re not qualified in the least. That’s what I need.”",
    night:
      "There were twelve of them. They were volunteers, and it was properly done, there’s a paper. It was the first of the good wiring, and it was his. It made them quick. It made them so quick, and they were so happy, and he had them play chess with him, all twelve at once, and lost. It was the best night of his life. In the spring they’d begun to skip. They would stop, and start in another place, like a record. The firm took them off him. He was told that they’d been looked after. He asked, every year, in writing, and every year they said so.",
    nightNote:
      "Ness wired twelve volunteers, and it went wrong in the spring. The firm took them away, and told him they’d been looked after.",
    knows:
      "She had walked in, and sat down across from him, and moved an ash tray two squares forward and one to the side. He’d thought that they were all dead. He has asked after every old patient he ever had for twenty years, and people say it’s because he’s collecting them. He was looking for twelve.",
    did: "It had been in the numbers. He’d seen it in February. It was a very small thing, one line, in one of them. He had written it down, since he writes everything down. And he’d shut the file, because the paper was going out in March. He has never lied about it. Nobody’s ever asked. He would have told them, he says. He has had the page marked for twenty years, in case.",
    didNote:
      "Ness saw it in the numbers in February, and the paper went out in March. He’s kept the page marked, in case anybody asks.",
    keeps:
      "It’s in the gap in the files. It’s a chessboard, the folding kind, with a game set up on it. It’s all twelve of them against him, on one board. It’s his move. It’s been his move for twenty years.",
    keepsNote: "Ness has kept the game that the twelve of them were beating him at. It’s his move.",
    under: "Name the kings of Norway. You don’t know them. Quite so",
    hums: "dictates, to nobody, in the third person, and gets quite cross with the surgeon",
    puts: "“It is not a kindness,” says Ness. It’s one wire, thinner than a hair, from the back of the neck down. When everything else has stopped, it plays the last second again. It’s the skip, the same one, turned round. He’s been twenty years on it. “You’ll find that you’ve not fallen yet,” he says.",
    after: {
      lived:
        "They play on Wednesdays. She skips, and he waits. He’s lost nine times running, and has written to a journal about it.",
      died: "He made his move. It was a poor one. He’s written up the case, all of it, with the February page at the front, and signed it, and sent it to everybody.",
      gave: "The gap’s gone from the files. They’re all in order. He has never been so rude to anybody as he is to whoever comes in now.",
    },
    gift: "The white king, off a folding board. He says that he resigned it, and that it’s the first time he’s seen anybody look pleased with it",
    near: {
      name: "Mr. Oh",
      who: "the receptionist, who has been about to resign for eleven years",
    },
    tell: "corrects your grammar, and does it even while he’s cutting",
  },
  "Priya Raghunathan": {
    gender: "female",
    home: {
      name: "Priya’s van",
      placeKey: "v8",
      room: room("The back of Priya’s van", "clinic", ["surgery", "crates", "shelves", "lockers"], {
        light: "lamps",
        walls: "metal",
        color: "green",
        state: "worn",
      }),
      is: "It’s a van with the seats out, and an awning, and a second awning tied to that. There’s generally a line. Tonight there’s just a row of empty crates where the line would sit, and Priya with the back doors shut.",
      why: "The van’s where the schedule says. The doors are shut, which the schedule doesn’t.",
    },
    away: {
      name: "Where the camp was",
      placeKey: "f6",
      ground: {
        at: "camp",
        light: "dark",
        walls: "concrete",
        state: "ruined",
        things: ["tent", "campfire", "tree", "graves"],
      },
      is: "People still live here, a few. They have built round a long bare patch in the middle that nobody puts a tent on. Somebody has set stones down the side of it, all much the same size.",
      why: "Priya never parks there. It’s the only corner that she’s never parked on.",
    },
    one: {
      name: "Tamar Beck",
      first: "Tamar",
      gender: "female",
      is: "a contractor with a cropped head and somebody else’s jacket, who knows exactly how bad it is and hasn’t asked",
      voice: "reports. It’s all in order, with the times",
      look: { as: "guard", gender: "female", hair: "short", dye: "black", color: "black" },
    },
    pitch:
      "“You owe me nothing,” says Priya, who always starts with what people owe. “I’ve checked. I can’t find a thing. So this is just asking.” A door slides, and it goes quiet round her. “You know that there are some faces I won’t treat. People ask how many. It’s five. I’ve got one of them in the van, and she’s got about till morning, and there’s nobody here but me to see what I do.”",
    night:
      "There was a camp. It was two hundred people and one tap. She was the doctor, she was twenty-four, she had a tent. A firm had bought the ground, and they came at night with a crew to clear it. There were five of them with their masks up, because of the heat. They weren’t cruel. They’d knock on a tent and say, ten minutes. And then somebody’s stove went over, and it was all canvas, and the gate was locked, and the five of them stood on the outside of it. One of them had the key. They were waiting for somebody to tell them.",
    nightNote:
      "There was a camp, and a fire, and a locked gate. Five people stood outside it with the key. Tamar was one of them.",
    knows:
      "She has their faces like a hand of cards. She used to go through them at night to get to sleep. Somebody had carried this one to the van and run. Priya had cut the jacket off and had the line in before she looked up. It was the one on the left. She’d been standing on the left.",
    did: "She’d got out. That’s what she doesn’t say. People think that she was outside, or that she’d been let go. There was a gap under the wire, behind the tap, about so wide. She’d known about it for months. She went under it. She thought that she would find somebody and come back with them. She was on the road for an hour before a car stopped. She had never told anybody else in there where the gap was. She hadn’t thought of it until she was through it.",
    didNote:
      "There was a gap in the wire, and Priya went out by it, and hadn’t told anybody that it was there.",
    keeps:
      "In the glove box there’s a tap. It’s just a tap, an ordinary brass one. She went back for it. She couldn’t say why, she says. It’s for washing her hands.",
    keepsNote: "Priya has the tap from the camp in her glove box.",
    under: "Who’s expecting you? Somebody’s expecting you",
    hums: "counts what is left, under her breath: six swabs, five swabs, half a bag",
    puts: "“I’ve one,” says Priya. “I only ever have one of anything.” It came off a rescue pilot. It’s for when the air goes. It makes your heart wait for you. She had a hundred and forty people on the list for it, and she’s gone down the list twice, and she says that not one of them runs toward things.",
    after: {
      lived:
        "She drives the van. She doesn’t say much. On the third night she parked it on the bare corner, without being told, and turned the engine off, and Priya let her.",
      died: "Priya did everything that there was, and then two things that there weren’t. She put a stone down for her, at the end of the row. It’s the same size as the others.",
      gave: "She’s down to four faces. She thought that it would feel like less.",
    },
    gift: "A brass tap. It isn’t joined to anything. She says that you should have it somewhere where there’s water",
    near: { name: "Biscuit", who: "a boy of twelve who minds the line, for wages" },
    tell: "asks what you owe her before she asks how you are",
  },
};

export const nightDocs = Object.keys(DOCS);
export const docOf = (name: string): OwnDoc | null => DOCS[name] ?? null;
