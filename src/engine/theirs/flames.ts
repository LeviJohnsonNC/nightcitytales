/** What there is behind each of the old flames a player can have, for the night that is about
 * them. House rule from end to end. Whoever plays this game should not read on. */
import type { PersonLook } from "../personLook";
import { room, type Spot } from "./friends";

export type OwnFlame = {
  gender: "male" | "female";
  /** Where they are when they ring. */
  home: Spot;
  /** Where the two of them used to live. */
  away: Spot;
  /** What they buried, or left, there, when the player and they were together. */
  thing: string;
  thingIs: string;
  /** Whoever was the third of them. */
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
  /** How it was, and what the three of them said that they would do. */
  then: string;
  thenNote: string;
  /** Three evenings they had, for going back to. */
  once: [string, string];
  /** What they have never told the player about how it ended. */
  did: string;
  didNote: string;
  /** What they have kept, all this time. */
  keeps: string;
  keepsNote: string;
  /** What they say when the player asks what it was that they ever saw in them. */
  saw: string;
  /** Afterwards: opened, left shut, and sold. */
  after: { opened: string; shut: string; gave: string };
  /** What they give the player to take home. */
  gift: string;
  /** Somebody they have now. */
  near: { name: string; who: string };
  /** What they always do, and what it means when they do not. */
  tell: string;
};

const FLAMES: Record<string, OwnFlame> = {
  "Juno Adeyemi": {
    gender: "female",
    home: {
      name: "Juno’s office",
      placeKey: "n4",
      room: room("Juno’s office", "office", ["desk", "plants", "sofa", "screen"], {
        light: "lamps",
        walls: "panel",
        color: "blue",
        state: "kept",
      }),
      is: "It’s eleven floors up, and there’s a receptionist’s desk, with nobody at it. Juno has taken off her jacket and hung it over the camera. You’d forgotten that she does that.",
      why: "Juno has never let you see the office. She’s sent a car.",
    },
    away: {
      name: "The room on Vine",
      placeKey: "h6",
      room: room("The room on Vine", "bedsit", ["bed", "table", "bike", "crates"], {
        light: "neon",
        walls: "brick",
        color: "red",
        state: "filthy",
      }),
      is: "The window still doesn’t close. There’s the mark on the ceiling that you’d both decided was a horse. Somebody else has been living here, and has a much better kettle.",
      why: "It was one room, and one bike, and it was in the room, since it’d have been stolen.",
    },
    thing: "the plan",
    thingIs:
      "a sheet of brown paper, folded very small. It’s the first plan that Juno ever drew, and it has all three of your names on it",
    one: {
      name: "Leo Quist",
      first: "Leo",
      gender: "male",
      is: "a neat, bald locksmith with a limp, who’d driven for the two of you",
      voice: "starts in the middle, as if you had both only just left the room",
      look: { as: "worker", gender: "male", hair: "bald", color: "gray" },
    },
    pitch:
      "“I’ve got ninety minutes,” says Juno. She always says so. Then she says, “No. Damn. I’ve got all night.” She isn’t outside, and there’s no restaurant, and you can hear an ice cube go round. “Do you remember Leo? Someone has sent me his shoe. I’ve got a lot of very expensive people that I could ring. I’ve sat here, and I’ve gone through all of them, and I rang you.”",
    then: "It was the three of you, and you were good. Juno had the plan, and Leo had the car, and you had the nerve. There was one big one. It’d have set you all up. The night before it Juno had folded up the plan, and put it behind the loose brick, and said: when we’re all of us rich and we can’t stand each other, we’ll come back here and look at it. You’d all spat on your hands. It worked. That’s what nobody tells you to plan for.",
    thenNote:
      "You, Juno and Leo hid the first plan behind a brick, and swore to come back for it together.",
    once: [
      "There was a blackout, and you’d carried the bike down six flights, and Juno rode it with you on the handlebars, right down the middle of the freeway, with every light in the city out. She’d sung. She can’t.",
      "You’d had nineteen eddies between the two of you, and it was her birthday, and you had spent it all on one pear. It was a real one. You’d cut it in half with a boot knife, and neither of you said anything for about ten minutes.",
    ],
    did: "The cut was never even. It had been, on the paper. But there’d been a second envelope, from the client, for whoever had drawn it up: a job, a real one, with a desk. It was for one. She’d opened it in the stairwell while you were counting. She had come in and told you that she was tired. She let you think that it was you who’d ended it, over the washing-up. She has told that story at dinners.",
    didNote:
      "Juno was offered a way out for one, the same night, and took it. She let you think that you’d ended it.",
    keeps:
      "In the safe, under the contracts, there’s a boot knife. It isn’t hers. “I was going to give that back,” says Juno. It still smells very slightly of pear, she says. It can’t possibly.",
    keepsNote: "Juno has your old boot knife in the company safe.",
    saw: "“You never once asked what would happen if it went wrong,” says Juno. “I used to lie there and listen to you not worrying. I haven’t slept as well since.”",
    after: {
      opened:
        "It’s on the wall in her office, in a frame, behind the desk. The very expensive people ask her what it is. She says that it’s the business.",
      shut: "It’s back behind the brick. She has bought the building. She won’t have the window mended.",
      gave: "She has had her number changed. The receptionist says that she’ll pass it on.",
    },
    gift: "Half of a pear, cast in brass. She had it done years ago, and never knew who to send it to. She’s kept the other half",
    near: {
      name: "Priti",
      who: "the receptionist, who has seen you on the camera, and has questions",
    },
    tell: "looks at the time, and has paid for whatever it is before you can",
  },
  "Kasimir Wolde": {
    gender: "male",
    home: {
      name: "Kasimir’s edit",
      placeKey: "c3",
      room: room("Kasimir’s edit", "office", ["screen", "computers", "sofa", "shelves"], {
        light: "dark",
        walls: "concrete",
        color: "grey",
        state: "filthy",
      }),
      is: "All of the screens are off. He’s put the recorder in the middle of the floor, and taken the battery out of it, and laid that next to it, so that you’d be able to see.",
      why: "Kasimir wants you to come to him, and has said to bring nothing that records.",
    },
    away: {
      name: "The flat over the press",
      placeKey: "i4",
      room: room("The flat over the press", "bedsit", ["bed", "books", "crates", "table"], {
        light: "lamps",
        walls: "brick",
        color: "yellow",
        state: "worn",
      }),
      is: "The floor hums. There was a printing press in the basement, and there still is, and it’s running. You’d never been able to sleep anywhere quiet, afterward, for about a year.",
      why: "You’d lived over a printer’s, since nobody could overhear you there.",
    },
    thing: "the reel",
    thingIs:
      "a roll of real film in a tin, taped shut. It’s the only thing that Kasimir ever shot and didn’t run",
    one: {
      name: "Bettina Frey",
      first: "Bettina",
      gender: "female",
      is: "a camerawoman with one eye and a great deal of scarf, who’d taught him to hold still",
      voice:
        "describes everything as if it were already a shot, and usually says that it’s too long",
      look: { as: "reporter", gender: "female", hair: "long", dye: "red", color: "orange" },
    },
    pitch:
      "“This is off the record,” says Kasimir. You wait for him to laugh, and he doesn’t. “I’ve never said that before. Did you know that? I had to look up how it goes.” You can hear him walking up and down. “They’ve got Bettina. They want something that I didn’t run. I’ve got one. I’ve got one thing in thirty years, and it’s ours, and you’ve got a right to be asked. So I’m asking. Come over. I’ve turned everything off.”",
    then: "You’d been the three of you on it, for a month, in a van. It was the best story that he’d ever had, and you were in it. You were the middle of it. There was a night when you’d all sat and watched what they’d shot, right through, and nobody said anything. Then Bettina took it off the machine and put it in a tin, and he’d let her. He put it under the floor. When we’re dead, he said, or when they are. You’d all three put a hand on the tin. He ran the rest of it. You know about the rest.",
    thenNote:
      "You, Kasimir and Bettina hid a reel under the floor, and swore that it would never run unless all three of you said so.",
    once: [
      "He had burned the dinner, and set off the alarm, and the whole street had come out in their night things. He’d gone along the line of them with a recorder, asking each one what they’d saved. You’d been standing at the end of it. “This one,” he’d said, into the machine, and had taken hold of your sleeve.",
      "You’d been shot at all day, and the van had died, and there was nothing on the radio but a man reading out the prices of fish. He’d translated it for you as if it were an opera. You had laughed until you’d had to get out and sit on the road.",
    ],
    did: "He did run it. It was only once. He’d been drunk, and you’d been gone for a week, and he put it out at four in the morning, on a channel that nobody had. Eleven people watched it. He’s got the figure. He took it down at ten past. One of those eleven is who’s got Bettina. He’s never lied to you. You’d never asked.",
    didNote:
      "Kasimir did run the reel, once, at four in the morning. Eleven people saw it, and one of them has Bettina.",
    keeps:
      "There’s a tape on the shelf, with your name on it and no date. It’s an hour long. It’s you asleep in a van, with the rain going. “It’s got no news value whatever,” says Kasimir.",
    keepsNote: "Kasimir has kept an hour of you, asleep in a van.",
    saw: "“You’re the only person who’s never once looked at the lens,” says Kasimir. “I’d turn it on, and you’d be looking at me.”",
    after: {
      opened:
        "He’s shown it to one person. It was the woman in it who isn’t you. He didn’t film her watching. He told you about that as if he’d jumped off a roof.",
      shut: "It’s under the floor again. There’s a story in it that’d make him, and every so often he rings you up at four in the morning to say that he hasn’t.",
      gave: "It ran on every screen in the city, for a week, with somebody else’s name on it. He watched it in a bar. He said that the cutting was bad.",
    },
    gift: "The battery out of the recorder. He has bought a new one, he says, but he’d like there to be one that isn’t in anything",
    near: {
      name: "Old Fabrice",
      who: "the printer downstairs, who’s deaf and knows everything",
    },
    tell: "is already recording, and tells you so, and grins",
  },
  "Nadia Sirko": {
    gender: "female",
    home: {
      name: "A table in the back",
      placeKey: "w3",
      room: room("A table in the back", "diner", ["table", "counter", "kitchen", "vending"], {
        light: "neon",
        walls: "tile",
        color: "red",
        state: "filthy",
      }),
      is: "It’s the worst food in the city. She’s ordered two of everything. She’s got her back to the door, and you’ve never known her to sit like that. She’s left the other chair for you, the one that can see.",
      why: "There’s a place with terrible dumplings that only one person has ever taken you to.",
    },
    away: {
      name: "The sublet",
      placeKey: "b12",
      room: room("The sublet", "bedsit", ["bed", "kitchen", "screen", "clothes"], {
        light: "lamps",
        walls: "panel",
        color: "pink",
        state: "worn",
      }),
      is: "It had been in a name that wasn’t yours or hers. It’s still in it. There’s a bill on the mat for every month, and somebody has been paying them.",
      why: "The two of you had a place for four months, and she’d never told you whose it was.",
    },
    thing: "the passport",
    thingIs:
      "a passport in a freezer bag, taped inside a cistern. It has her photograph in it, and it’s the only one that has her own name",
    one: {
      name: "Anton Grell",
      first: "Anton",
      gender: "male",
      is: "a forger with beautiful hands and no small talk, who’d made every name that she’s ever had",
      voice: "speaks as if each word were going to be checked against a photograph",
      look: { as: "suit", gender: "male", hair: "tied", dye: "white", old: true, color: "brown" },
    },
    pitch:
      "“It’s a small thing,” says Nadia. “It’s a bit weird.” And then there’s that silence. You’ve heard it about twice. “It isn’t small. I was going to do that the way that I always do, and you’d find out in March what it was part of. I’m so tired of it. I’ve lost somebody, and they want to know what my name is, and I thought that there ought to be someone who knows what it is before they do. Have you eaten? It’s awful here. Come.”",
    then: "She’d had three names, and Anton had made each of them, and he’d bring them round to the sublet in a cake box. There’d been a night when he stayed to eat. He asked what was the first one, and she told him. She told you both. She’d said it to the wall. In the morning he came back with a passport, and it was real, or it was so good that it made no difference, and it had that on it. She’d never had one. It’s for when you stop, he said. She’d put it in a bag, and hidden it, and you’d both sworn that you hadn’t heard.",
    thenNote:
      "Nadia told you and Anton her real name once. He made her a passport with it on, for when she stops, and she hid it.",
    once: [
      "She couldn’t sleep, so you’d walked. You had gone right across the city, from one side to the other, and she’d told you who everybody was that you went past: he’s about to be sacked, she’s in love, that one’s a cop. You’d asked her what she’d say about you. She’d thought for about a mile. “Home,” she had said, and been furious.",
      "It had been her birthday, or one of them. You’d made her a cake, and it was terrible, and she’d eaten all of it, a slice at a time, with somebody different’s manners for each. The last slice she’d eaten with her hands. She’d had icing on her nose. You’d thought, oh, there you are.",
    ],
    did: "You were a job. It was the first two weeks. Somebody had wanted to know who you worked for, and she’d been sent to find out, and it took her an afternoon. She had put in the report. She’d said that there was nothing there. Then she stayed for four months. She’s never known how to tell you which bit it was that was the lie. When they asked again she’d disappeared, so that they’d look at her and not at you. She did it twice.",
    didNote:
      "Nadia was sent to look into you, for two weeks. Then she stayed. Both times that she vanished it was to lead them off you.",
    keeps:
      "It’s in the lining of her coat, and she has to cut it to get it out. It’s a bus ticket. It’s for the pair of you, for a day that you’d both forgotten to go. “It’s still good,” says Nadia. She’s looked it up.",
    keepsNote: "Nadia has two unused bus tickets sewn into her coat.",
    saw: "“You always let me win at cards,” says Nadia. “I knew. You knew that I knew. Nobody’s ever been so bad at lying to me. I could’ve lived in it.”",
    after: {
      opened:
        "She has used it once. She went into a library, and got a card. She’s shown you the card.",
      shut: "It’s in a cistern somewhere. She’s moved it. She’s told you where, and that’s the first time that she has ever told anybody where anything is.",
      gave: "There’s a woman at the dumpling place, now and then, with her back to the wall. She doesn’t know you. She does it beautifully.",
    },
    gift: "Two bus tickets. They’re for a day, and she’s left it blank. She’ll ring, she says, and it will be her own number",
    near: { name: "Lin", who: "the cook, who’s only ever called her “you again”" },
    tell: "sits where she can see the door, and says that it’s a small thing",
  },
  "Emil Onobrakpeya": {
    gender: "male",
    home: {
      name: "Emil’s workshop",
      placeKey: "i3",
      room: room("Emil’s workshop", "workshop", ["bench", "shelves", "crates", "plants"], {
        light: "lamps",
        walls: "wood",
        color: "yellow",
        state: "worn",
      }),
      is: "There are arms hanging up all along one wall, small ones, for children, in bright colors. There’s soup. He’s laid three places. He’s washed the same spoon four times since you came in.",
      why: "Emil has rung you up, and he hasn’t asked how you’ve been.",
    },
    away: {
      name: "The lock-up",
      placeKey: "u3",
      room: room("The lock-up", "workshop", ["bench", "bed", "drums", "crates"], {
        light: "white",
        walls: "metal",
        color: "green",
        state: "worn",
      }),
      is: "You’d lived in it for a winter. There’s a line on the door frame where he’d measured you, for a joke, and then measured you again a month later and said that you’d grown.",
      why: "You’d had a lock-up, with a bench at one end and a bed at the other.",
    },
    thing: "the hand",
    thingIs:
      "a hand, the first that he’d ever made that worked. It’s in a biscuit tin, wrapped up in one of your shirts",
    one: {
      name: "Hana Weiss",
      first: "Hana",
      gender: "female",
      is: "a retired cardsharp, whom he’d made it for, and who had never come back to get it",
      voice: "talks to people’s hands, and is usually right about them",
      look: { as: "rich", gender: "female", hair: "tied", dye: "black", old: true, color: "red" },
    },
    pitch:
      "“Hello,” says Emil. “I’m going to ask you for something, and I’d like you to know that I’m not cross.” That’s how you know. “You’ll want to say no. You ought to. It’s the sort of work that I asked you to stop taking.” There’s something boiling over behind him, and he lets it. “I said that I wouldn’t ever ask you to. I’ve been standing here for an hour trying to find some other way that it could be put. There’s soup.”",
    then: "You had both been working on it: you’d stolen the parts, and he’d put them together, all winter, on that bench. It was for Hana. She’d had her own taken off her, over a game, by people who’d wanted to make a point. She used to come and sit on the bed and tell it what to do. The night that it picked up a card, all three of you had screamed. Then she’d looked at the both of you, and she said to keep it here a while. She said, I’ll come for it when you two have stopped being so happy, it’s unbearable. She’d made you promise not to give it to her until then.",
    thenNote:
      "You and Emil built Hana a hand. She said to keep it until the two of you had stopped being happy, and never came for it.",
    once: [
      "It had snowed, or something had come down that was white. He’d gone out in it without his shoes. He’d stood out there, laughing, with his arms held out, and you’d had to go and carry him in over your shoulder, and he had told the whole yard that he was being kidnapped by somebody wonderful.",
      "He’d been up for two days with a drill, and he had fallen asleep standing. You took the drill out of his hand. He’d said, without waking up, “It’s all right, they’ve got them,” as if he were telling somebody else. You’d never found out who.",
    ],
    did: "It was he who’d told them where you would be. It was the last job, the one after he’d asked you to stop. He had rung up, and he’d said that it was off, in your voice. He’d built a thing to do it. So nobody came, and you’d stood on a roof in the rain for four hours, and lost the work, and the name that went with it, and nearly everybody that you knew. He’d thought that you’d come home. You did. You’d been so happy to see him. He has never been able to eat since, he says, without thinking of you being pleased.",
    didNote:
      "Emil called off your last big job, in your own voice, so that you’d come home. It cost you nearly everything, and he’s never told you.",
    keeps:
      "In among the arms there’s one that’s yours. You’ve still got both of yours. “I had a mold,” says Emil. “From when you broke it.” He’d wanted to be ready, he says. He redoes it every year. It’s the right size for you now.",
    keepsNote: "Emil has made you a spare arm, every year, in case.",
    saw: "“You’d go first,” says Emil. “Any door. You’d just go first, and hold it open behind you, and not even notice. I’ve been thinking about it for years. I believe that you thought everybody did.”",
    after: {
      opened:
        "Hana has it on. She beats him at cards every Thursday, and he can see her doing it, and he’s so proud that he can’t speak.",
      shut: "It’s up on the wall with the others, only a bit higher. When the children ask him whose it is, he says that somebody’s coming for it.",
      gave: "They’ve got a line of them out now. They’re very good. There’s a small mark inside each wrist, that nobody at the factory has been able to explain, and it’s his.",
    },
    gift: "The arm. It’s only for in case. He’s painted it your color, and he hopes that you never have to look at it again",
    near: {
      name: "Tobias",
      who: "his partner, who is nice, and has gone out so that you can talk",
    },
    tell: "asks after people by name, and feeds you, and never brings it up",
  },
  "Sunny Okafor": {
    gender: "female",
    home: {
      name: "The empty club",
      placeKey: "q2",
      room: room("The empty club", "bar", ["speakers", "counter", "sofa", "screen"], {
        light: "white",
        walls: "panel",
        color: "purple",
        state: "worn",
      }),
      is: "The house lights are on. You’ve never seen it with them on. It’s a big scuffed room with tape on the floor, and Sunny’s in the middle of it, sitting on a flight case, in yesterday’s glitter, with a pen and a bill.",
      why: "Sunny’s at the club, and there’s no music.",
    },
    away: {
      name: "The roof on Ninth",
      placeKey: "h2",
      ground: {
        at: "rooftop",
        light: "neon",
        walls: "brick",
        state: "worn",
        things: ["skylight", "tank", "generator", "bags"],
      },
      is: "There’s still a string of bulbs up, and two of them work. There was a mattress, and a view, and the best three months of anybody’s life. It’s a lot smaller than it was.",
      why: "You’d lived on a roof, for a summer, since neither of you had got round to anything else.",
    },
    thing: "the cashbox",
    thingIs:
      "a dented cashbox with a sticker on it, that has the takings in it from the first night that Sunny ever put on",
    one: {
      name: "Dimitri Pappas",
      first: "Dimitri",
      gender: "male",
      is: "a doorman the size of a door, who’d done the lights, the coats and the worrying",
      voice: "apologizes for his size, and then for the noise, and then for you having to hear it",
      look: { as: "bouncer", gender: "male", hair: "short", dye: "black", color: "white" },
    },
    pitch:
      "It’s one in the morning. There’s no music behind it. That’s what makes you sit up. “I’m doing the boring part,” says Sunny. Her voice is very small. “I’ve got it all written down. I made a list. I’ve never finished one before, and I’m on number four, and it says: ring somebody.” She’s trying to laugh. “It isn’t a party. I want to be really clear about that. It’s going to be horrible. Would you come to it anyway?”",
    then: "It was the first one that she ever put on. She’d no license, and no money, and four hundred people had come up a fire escape. Dimitri had been on the door, and you’d been on the roof hatch with a boat hook. In the morning there’d been a box with more in it than any of you had ever seen. Sunny said that it was bad luck to count it. She’d said: let’s leave it here, and it’ll be what we come back for if it all goes wrong. She’d put it under the water tank. All three of you had shaken on it, and gone for breakfast, and none of you had been able to pay.",
    thenNote:
      "You, Sunny and Dimitri hid the takings from her first night under a water tank, for if it all went wrong.",
    once: [
      "She’d told four hundred people that it was your birthday. It wasn’t. They’d carried you round the room. Somebody had proposed to you. She’d stood on the bar, watching it, with her hands clasped, as if she’d made it all out of nothing, and she had.",
      "It had been a Tuesday, and there was nothing on, and she’d looked sad for a second, and then she’d gone into a laundromat and asked if she could borrow it. By midnight there’d been a band. You’d danced with a woman of ninety. All of the dryers had been going, for the warmth. You can’t smell soap without it.",
    ],
    did: "You’d been hurt. It was at the end of the summer. It was a bad one, and you had asked for her, and she’d come. She’d got as far as the ward. She could see you through the glass. She stood there for about a minute, and then went and got a cab. She’d told you that nobody had rung her. She’d sent balloons. She’s never told anybody about it, and it’s number one on the list. It says: say about the glass.",
    didNote:
      "When you were badly hurt Sunny did come. She looked at you through the glass, and left, and said that nobody had told her.",
    keeps:
      "There’s a hospital wristband on her keys, in with the bottle openers. It has your name on it. It had been on the floor outside the ward. “I took it,” says Sunny. “I thought that at least I’d have taken something.”",
    keepsNote: "Sunny has had your hospital wristband on her keys, all this time.",
    saw: "“You stayed to sweep up,” says Sunny. “Every time. I’d go off in a cab with nine people, and I would look back, and you’d be there with a broom. I used to think that you just liked sweeping.”",
    after: {
      opened:
        "It paid for the ward to be painted. She went there with a brush. She did three walls, and then she rang you to say that she was going to do the fourth.",
      shut: "It’s back under the tank. It turns out that it wasn’t for this. She says that she’s still saving going wrong for something good.",
      gave: "She’s having a wonderful time. Everybody says so. She’s stopped answering anybody.",
    },
    gift: "Her list. It has nine things on it, and they’re all crossed off. She’s never had one before, and she wants you to have it",
    near: { name: "Coco", who: "a drag queen of sixty, who does the books, and has seen them" },
    tell: "has a plan, and there’s a car outside, and it’s always just for an hour",
  },
  "Vero Lindqvist": {
    gender: "female",
    home: {
      name: "Vero’s kitchen",
      placeKey: "a1",
      room: room("Vero’s kitchen", "flat", ["kitchen", "table", "shelves", "plants"], {
        light: "lamps",
        walls: "plaster",
        color: "white",
        state: "kept",
      }),
      is: "There are two cups out, and a clock. There’s a folded dishcloth in the middle of the table, and there’s a gun under it. She’s sitting as far from it as you can in that kitchen. She’s checked the exits. You saw her do it.",
      why: "Vero has asked you round. She’s said to bring whatever you usually would.",
    },
    away: {
      name: "The boathouse",
      placeKey: "b7",
      ground: {
        at: "waterfront",
        light: "lamps",
        walls: "metal",
        state: "ruined",
        things: ["boat", "crates", "scrap", "bench"],
      },
      is: "Half of it’s gone into the water. The half that’s left has your two sets of initials on a beam, and the date, and under it, in her writing, in pencil: exits: 3.",
      why: "The two of you had lain low in a boathouse once, for five weeks. Neither of you had expected to see thirty.",
    },
    thing: "the tin box",
    thingIs:
      "a tin box from under the boathouse floor. It’s got two letters in it, one from each of you, for whoever was left",
    one: {
      name: "Mirek Sol",
      first: "Mirek",
      gender: "male",
      is: "an old getaway man with bad knees, who’d sat with her in the hospital every day for a year",
      voice: "gives the time before he says anything, and is never wrong about it",
      look: { as: "courier", gender: "male", hair: "hat", dye: "gray", old: true, color: "blue" },
    },
    pitch:
      "“It’s twenty past eleven,” says Vero. She’s perfectly calm. “I’ve got a rule. You know what it is. I’ve kept it for six years, and I haven’t needed to be brave about it once.” Something’s being put down, very gently, on a table. “I’m in a room with one now. It’s mine. I’ve been looking at it since nine. They’ve got Mirek, and I know how I’d do it, I worked it all out in about a minute, and I hadn’t forgotten anything. Come and sit in here, would you? I don’t want to be good at it.”",
    then: "There’d been a job in the morning that nobody was coming back from. You both knew it. Mirek was driving. He’d said that he would wait, and he’d said how long, and then he’d gone and sat in the car, to let you have the room. So you’d each of you written a letter, for the other one, for after. You didn’t show them. You’d put them in the tin, and she’d said: whoever’s left. And you had both come back. Mirek had waited forty minutes over. There’s never been any reason to open it.",
    thenNote:
      "You and Vero each wrote the other a letter, for whoever was left, and hid them. You both lived.",
    once: [
      "There’d been nothing to do for five weeks but fish, and neither of you could. You’d caught a boot. She’d cooked it. She had done it properly, with an onion, and served it, and you’d both sat up straight and used a napkin. You’ve had worse since, in places with stars.",
      "You’d been sure that you’d heard something. You were both flat on the floor in the dark, with everything loaded, for an hour. It was a seal. It had come right in and gone to sleep on the coats. She’d looked at you, over it, with her hand on her mouth, and you’ve never seen anybody be so happy so quietly.",
    ],
    did: "It was she who’d chosen which door. That was the job where her hand went. There’d been two ways out, and she had known which was the bad one, since it was she who’d checked. And you had been standing nearest to it. She’d said, “I’ll take that one,” as if it was nothing. She’d told you in the hospital that it had been bad luck. She’s let you be sorry for her for six years, and hasn’t been able to think how to say that it was the best thing that she ever did, and that she’d hate it if you thanked her.",
    didNote:
      "Vero knew which door was the bad one. She took it so that you wouldn’t, and told you that it had been luck.",
    keeps:
      "On the inside of the cupboard door, where you’d keep a shopping list, there’s a card with times on it. It’s in pencil, and she’s kept it up. It’s how long it would take her to get to you, from here, at any hour of the day.",
    keepsNote: "Vero has always known how long it would take her to get to you.",
    saw: "“You’d hum,” says Vero. “When it was really bad. You don’t know that you do it. I’d hear that and think, oh, good, we’re going to be all right, and then we’d run.”",
    after: {
      opened:
        "She’s got yours up inside the cupboard, by the card with the times on it. She has asked you not to say anything about hers. You wouldn’t know how to.",
      shut: "It’s on top of the wardrobe, still shut. She says that nobody’s left yet.",
      gave: "She has moved. It’s a very careful sort of moving. You only found out as there was somebody else’s name on the bell.",
    },
    gift: "The clock from her kitchen. She’s been looking at it for six years, whenever you came. She’d like not to",
    near: { name: "Mrs. Abara", who: "from downstairs, who thinks that Vero’s shy" },
    tell: "puts a cup in front of you, and doesn’t lecture, and looks at the clock",
  },
};

export const nightFlames = Object.keys(FLAMES);
export const flameOf = (name: string): OwnFlame | null => FLAMES[name] ?? null;
