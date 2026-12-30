/** What there is behind each of the enemies a player can have, for the night that they ask to see
 * the player themselves. House rule from end to end. Whoever plays this game should not read on. */
import type { PersonLook } from "../personLook";
import { room, type Spot } from "./friends";

export type OwnFoe = {
  gender: "male" | "female";
  /** Where they have asked the player to come, by themselves. */
  home: Spot;
  /** Where whoever they are afraid for is. */
  away: Spot;
  /** Whoever that is. */
  one: {
    name: string;
    first: string;
    gender: "male" | "female";
    /** What they are to the enemy: "sister". */
    kin: string;
    is: string;
    voice: string;
    look: PersonLook;
  };
  /** What they say when they ring. */
  pitch: string;
  /** What they have got to ask, once the player has sat down. */
  asks: string;
  asksNote: string;
  /** What it was that they had been so angry about, underneath. */
  sore: string;
  soreNote: string;
  /** What they were doing on the night that they first decided on it. */
  first: string;
  firstNote: string;
  /** What they had noticed about the player, from having them followed for weeks. */
  saw: string;
  /** What whoever it is says about them, that nobody else would. */
  told: string;
  toldNote: string;
  /** What they have in the drawer, that they had meant for the player. */
  meant: string;
  meantNote: string;
  /** The end of it: said out loud, shaken on, and left where they lie. */
  over: { side: string; peace: string; beaten: string };
  after: { side: string; peace: string; beaten: string; worse: string };
  /** What they give the player to take home. */
  gift: string;
  /** Somebody who works for them, and would sooner that all this stopped. */
  near: { name: string; who: string };
  /** What they always do. */
  tell: string;
};

const FOES: Record<string, OwnFoe> = {
  'Corrado "Razor" Villanueva': {
    gender: "male",
    home: {
      name: "The showroom",
      placeKey: "h3",
      room: room("The showroom", "workshop", ["bike", "desk", "sofa", "crates"], {
        light: "white",
        walls: "panel",
        color: "red",
        state: "worn",
      }),
      is: "There’s one car left on the floor, under a sheet. Razor is sitting on the bonnet in a clean shirt. He’s sent everybody home, and you can tell, since nobody’s laughing at anything.",
      why: "Razor has told you to come to the showroom, and that the door will be open.",
    },
    away: {
      name: "The flat over the tire shop",
      placeKey: "u3",
      room: room("The flat over the tire shop", "flat", ["kitchen", "table", "sofa", "plants"], {
        light: "lamps",
        walls: "plaster",
        color: "yellow",
        state: "kept",
      }),
      is: "It’s very clean. There are nine photographs of Razor on the wall, and he’s smiling in all of them, and in the last one he’s about twelve.",
      why: "There’s a flat that Razor pays for, and that none of his people know about.",
    },
    one: {
      name: "Luz Villanueva",
      first: "Luz",
      gender: "female",
      kin: "grandmother",
      is: "a tiny seamstress of eighty, who has been told that he sells cars",
      voice:
        "calls him Corradito, and everybody else “you”, and is never once wrong about anything",
      look: { as: "worker", gender: "female", hair: "tied", old: true, color: "yellow" },
    },
    pitch:
      "“You know who it is,” says Razor. There’s none of the usual behind him, no engine, nobody whooping. “I’m not going to say it twice, and you’re not going to repeat it. I’ve got a thing. It’s nothing to do with you and me. You and me is still you and me.” You can hear him pick something up and put it down. “I went through who’s scared of me, and I went through who’s any good. There’s one name on both lists that’s only on one. So. Come over. Wear what you like.”",
    asks: "“They’ve got my grandmother,” says Razor. He says it to the car. “My crew thinks that she’s dead. I told them that. I had a wreath. If I say that she isn’t, then I’ve been lying to them for six years, and she’s a thing that anybody can pick up. And somebody did. I can’t send one of mine. I can’t go in there shouting. I need somebody who’s walked out of everything that I ever put them in.”",
    asksNote: "Somebody has taken Razor’s grandmother, and he can’t tell his own crew.",
    sore: "“They laughed,” says Razor. “You weren’t even looking. You’d done it, and you’d gone past, and they were all laughing, and you never turned round to see it land. I could have stood it if you’d enjoyed it.” He rubs his jaw. “I was nineteen again. I was on the floor of the school bus.”",
    soreNote: "What Razor couldn’t stand was that you never looked round.",
    first:
      "He’d gone to her flat that night, to be fed. She had asked who’d upset him. He’d told her that there was a customer. “What did you do to the customer?” she had said. He’d got as far as the door with his plate still full.",
    firstNote: "The night it began, Razor’s grandmother took your side without knowing it.",
    saw: "“You check the back seat,” says Razor. “Every car. My guys said it’s nerves. I said, no, somebody was in the back seat once. Who was it?” He doesn’t wait for an answer. “I check it too.”",
    told: "“He wasn’t called that,” says Luz. “It was the children. He’d cut himself shaving. He was twelve, there was nothing there to shave! He’d wanted to look nice, for a photograph. He came home with paper stuck all over his face, and they called him that for years, and one day he told them that it was for something else, and hit one of them. I’ve got the photograph. Would you like to see?”",
    toldNote: "Razor got the name from cutting himself shaving, at twelve, for a photograph.",
    meant:
      "It’s a license plate. It has your name stamped on it. “I’ve got one for everybody that I finish,” says Razor. “They go on the wall. I had yours made in the first week.” There’s a hook up there with nothing on it. He’s looked at it, he says, every morning, with his coffee.",
    meantNote: "Razor had a plate made with your name on, for the wall.",
    over: {
      side: "“If anybody asks,” says Razor, “I had you on the ropes.” He waits. He’s actually waiting to be told that it’s all right. Then he laughs, and it’s a completely different laugh, high, and rather silly, and you can see why he never does it.",
      peace:
        "Razor spits on his hand, and holds it out, and looks at it, and wipes it on his shirt, and holds it out again. “She raised me better,” he says. It’s a good grip. He doesn’t squeeze.",
      beaten:
        "He goes over backwards across the bonnet, and the sheet comes down on top of him. He doesn’t try to get out from under it. “Go on, then,” he says, in there. “Have a good look.” So you do the thing that he wanted all along, and look.",
    },
    after: {
      side: "Razor’s crew has been told that you’re family. They’ve also been told that if anybody asks how, it was a car thing.",
      peace:
        "Your street doesn’t pay any more. Nobody has said so. A boy in a red jacket came round, and gave back last month’s.",
      beaten:
        "He sold the lot. There’s a tire shop now with his name over the door, and it’s the real one. It takes him all day to be polite to people, and he’s in bed by nine.",
      worse:
        "Razor put the sheet back over the car. Then he rang everybody up, and told them to come in.",
    },
    gift: "The license plate with your name on. He’s hung it on a chain, so that it’s for a door",
    near: { name: "Beto", who: "his cousin, who has worked out more than he’s let on" },
    tell: "says that it’s only business, and has gone red to the ears",
  },
  "Song Ha-eun": {
    gender: "female",
    home: {
      name: "Meeting room nine",
      placeKey: "g10",
      room: room("Meeting room nine", "office", ["table", "screen", "plants", "cabinets"], {
        light: "white",
        walls: "panel",
        color: "white",
        state: "kept",
      }),
      is: "It’s eleven at night. There’s a jug of water and two glasses, and she has taken the batteries out of the clock. She’s got her shoes off under the table, and thinks that you can’t see.",
      why: "Ha-eun has sent you a calendar invitation. The subject line is blank.",
    },
    away: {
      name: "The student cube",
      placeKey: "f8",
      room: room("The student cube", "bedsit", ["bed", "computers", "books", "plants"], {
        light: "neon",
        walls: "plaster",
        color: "green",
        state: "worn",
      }),
      is: "There’s barely room to turn round. Every wall has writing on it, in marker, and it’s all sums, and in the middle of them somebody has written: ring Ha-eun back.",
      why: "There’s a cube at the university that has been paid for, in cash, for three years, by nobody.",
    },
    one: {
      name: "Min-jun Song",
      first: "Min-jun",
      gender: "male",
      kin: "brother",
      is: "a mathematician of twenty-two, who’d found a hole in her employer’s accounts, and had thought that she would want to know",
      voice: "is thrilled by everything, and explains it, and draws it on whatever’s nearest",
      look: { as: "office", gender: "male", hair: "short", dye: "black", color: "green" },
    },
    pitch:
      "“Good evening. It’s Song Ha-eun. I hope that this isn’t a bad time.” It’s the same voice that’s been on all of the letters. “I’d like to pause our matter. It’s not a settlement. I’ll put it in writing that it isn’t. I find that I need a contractor, and I have a list of four hundred, and I’ve been reading it since noon.” There’s a silence, and it has a crack right through it. “Every one of them reports to somebody that I work with. You’re the only person I know who doesn’t work for us. I ought to know. I’ve checked.”",
    asks: "“My company has my brother,” says Ha-eun. She has got it on one page, and turns it round so that you can read. “He found something, and he sent it to me, at work, with three exclamation marks. So it was opened. I was in the room. They asked me which it was: a lawyer, or a settlement, or a contractor. I said that I’d need until Friday.” She straightens the page. “I have done that to four hundred and eleven people. I had it looked up.”",
    asksNote:
      "Ha-eun’s own company has taken her brother, and it was she who was asked to price it.",
    sore: "“You cost me one point four percent,” says Ha-eun. “It was the quarter that I’d said it was safe to have him move here. I’d promised him a window.” She turns her glass a little, and turns it back. “I couldn’t be angry at a quarter. There’s nobody there. So I looked for the line that had a name on it.”",
    soreNote:
      "Ha-eun lost her brother a flat with a window over what you did, and you were the line with a name on it.",
    first:
      "She had filled in the form at her desk. It has a box for the reason. She’d never had any trouble with it. That time she had sat there until the lights went out by themselves, and had to wave her arms about, alone, to have them come on. Then she’d typed: other.",
    firstNote: "On the form with your name on it, under reason, Ha-eun had put “other”.",
    saw: "“You tip,” says Ha-eun. “I had it itemized. You tip when you can’t cover the bill. It made you extremely hard to forecast.” She has a drink of water. “I started doing it. I thought that it’d tell me what you were getting out of it.”",
    told: "“She taught me to count,” says Min-jun. “It was on the stairs. Every time our parents were shouting we’d go out there, and count the steps, and she’d say, now do it in sevens. She’d hold my ears shut and I could see her mouth go. She still does it. When she’s on the phone and says nothing? She’s at about ninety-one.”",
    toldNote:
      "When Ha-eun goes quiet, she’s counting in sevens. She learned it holding her brother’s ears shut.",
    meant:
      "It’s a folder, and it’s yours. It’s got tabs. The last one says closure. There’s a letter of condolence in it, to whoever was going to be sent it, and it’s good. It’s kind. It mentions something about you that you hadn’t thought anybody knew. “I write them myself,” says Ha-eun. “I don’t think that anyone else would do it properly.”",
    meantNote:
      "Ha-eun had already written the letter that would have gone out after you died. It was kind.",
    over: {
      side: "“I’d like to minute something,” says Ha-eun, and then there isn’t anybody to minute it. She looks for her shoes. “Would you stay for a bit?” she says. “I’m told that people do.” So the two of you sit in meeting room nine with the lights going off every ten minutes, waving your arms.",
      peace:
        "It’s two pages, and she has read every word of it aloud. She signs with a fountain pen, and blows on it. “That’s binding,” says Ha-eun. “It’s binding on me as well. I’ve never put that in before.”",
      beaten:
        "She sits down on the carpet, quite neatly, with a hand over it. She’s never been hurt before. You can see her being interested. “Oh,” says Ha-eun. “That’s what that is.” She asks if you’d mind passing her the phone, and rings nobody, and closes the file.",
    },
    after: {
      side: "She’s still at the same desk. Things go missing out of the in-tray, and they’re always people. She rings you on Fridays, and says nothing for a while, and you can hear her get to about ninety-one.",
      peace:
        "A letter comes on the first of each month to confirm that there’s no action pending. It’s always on time. There’s been one with a pressed flower in it, and no explanation.",
      beaten:
        "She resigned, with four weeks’ notice, and worked every day of it. She does the books for a school.",
      worse:
        "The invitation was withdrawn. There was another one, for a time that you hadn’t agreed to.",
    },
    gift: "The fountain pen. It has signed for four hundred and eleven people, and she doesn’t want it in the building",
    near: { name: "Dae", who: "the night cleaner, who has been leaving the lights on for her" },
    tell: "thanks people for coming, and takes notes, and means all of it",
  },
  "Deacon Ferris": {
    gender: "male",
    home: {
      name: "The projection booth",
      placeKey: "o1",
      room: room("The projection booth", "chapel", ["shrine", "bench", "crates", "books"], {
        light: "lamps",
        walls: "brick",
        color: "brown",
        state: "worn",
      }),
      is: "You can see the whole hall through the little window, and three hundred empty seats. The Deacon has a kettle up here, and one mug, and he’s given it to you.",
      why: "The Deacon has asked you to the hall, after the service, when there’s nobody left to be seen by.",
    },
    away: {
      name: "The room behind the clinic",
      placeKey: "x6",
      room: room("The room behind the clinic", "clinic", ["surgery", "bed", "cabinets", "plants"], {
        light: "lamps",
        walls: "tile",
        color: "blue",
        state: "kept",
      }),
      is: "There’s a drip, and a radio, and a pair of legs standing in the corner by themselves, with socks on. Somebody has drawn faces on the knees.",
      why: "There’s a room behind a clinic that the Deacon walks to at night, with his collar up.",
    },
    one: {
      name: "Ruth Ferris",
      first: "Ruth",
      gender: "female",
      kin: "daughter",
      is: "a dancer of twenty-six, who is steel from the hips down and has never been sorry",
      voice: "swears like a docker, mostly at her own knees, and laughs before the end of the joke",
      look: { as: "chromer", gender: "female", hair: "short", dye: "red", color: "blue" },
    },
    pitch:
      "“Forgive the hour,” says the Deacon. He’s always sounded as if there were a hall behind him, and there isn’t one now. “I’ve asked for a good deal of forgiveness tonight, and I’d run out of people. So I thought of you.” He breathes for a bit. “I’ve told three hundred souls what you are. I would like to be told what I am. Come up by the side stairs. Mind the fourth one. I’ve never had it seen to.”",
    asks: "“I have a daughter,” says the Deacon. “I’ve said from that stage that I had one, and that the city took her. It took her legs. There was a tram. She was nineteen, and I sat by the bed, and they asked me, and I signed.” He turns his hands over. “I’ve been preaching against it ever since. I pay for the clinic out of the plate. And somebody has found out, and has got her, and says that I’m to say so on Sunday, or to have it said.”",
    asksNote:
      "The Deacon’s daughter has two steel legs. He signed for them himself, and somebody has got hold of her.",
    sore: "“You came to a service once,” says the Deacon. “You’ll have been looking for somebody else. You stood at the back, and I’d got to the part about the hands, and you looked down at your own. And you shrugged.” He’s smiling, a very little. “I’ve been heckled by experts. I’ve never had a shrug before. I went up to bed and I couldn’t find what I believed.”",
    soreNote:
      "You shrugged, once, at the back of the hall. The Deacon hasn’t slept properly since.",
    first:
      "He’d gone to see her, that same night. She had been dancing, on the bed, to keep her hand in, she said. He’d stood in the door. He had thought that it was the most beautiful thing that he’d ever seen in his life, and then he’d gone home, and got up in front of three hundred people, and used your name.",
    firstNote: "The night that the Deacon named you, he’d just watched his daughter dance.",
    saw: "“You say sorry to them,” says the Deacon. “After. I had it from two different boys. You’d knocked one of them down the stairs at the station, and you’d said, ‘Sorry, mate.’ I built a whole sermon on you having no soul, and I’d had to leave that out.”",
    told: "“He carried me,” says Ruth. “I’d these on for a month and I wouldn’t stand up. I threw a bedpan at him. So he picked me up and stood me on his feet, like you do with a kid, and he went round and round the ward with me, singing, and he can’t sing for shit. Three nights. He’d blisters like eggs. These things weigh forty kilos! And then he goes on stage and calls it a sin. Yeah. I know. I’ve told him.”",
    toldNote: "The Deacon taught his daughter to walk again, standing on his own feet.",
    meant:
      "It’s a sermon. It’s got a date at the top, with a gap in it, and it’s for the Sunday after you were dead. He’s written that you’d been lost, and that you might have been found. There’s a line crossed out so hard that it’s gone through the paper. You can still read it from the back. It says: I would have liked them.",
    meantNote:
      "The Deacon had written a sermon for after you were dead, and had crossed out that he’d have liked you.",
    over: {
      side: "The Deacon goes down, and turns the hall lights on, all of them, and stands there in the middle of the aisle, being nobody in particular. “Would you sit at the front?” he says. “On Sunday? I’d like to have one face that I don’t have to be anything for.”",
      peace:
        "He takes both of your hands and turns them palm up, and looks at them, whatever they’re made of. “There’s nothing the matter with these,” says the Deacon. He seems to be telling himself. He lets go last.",
      beaten:
        "He never puts his hands up. He goes down against the kettle, and slides, and there’s tea everywhere. “There,” says the Deacon. “There. I’ve wondered for years what I’d do. I’d have said a prayer. All I thought was, ow.” And he starts to laugh.",
    },
    after: {
      side: "He told them on Sunday. A hundred and ten people got up and left. He says that it’s the first time he’s ever been able to see who’s there.",
      peace:
        "The hall is still full. It’s about something else now. Nobody can quite say what, but there’s a woman who dances at the end.",
      beaten:
        "The hall is showing films again. There’s an old man on the door who tears the tickets, and he says sorry to everyone, and it suits him.",
      worse:
        "He preached on Sunday, on ingratitude. He didn’t need to use your name. They all turned round to look at the back.",
    },
    gift: "The mug. There’s only ever been the one, and he says that he will have to get two now, and he’d been putting it off",
    near: { name: "Sister Agnes", who: "who counts the plate, and knows that it’s always short" },
    tell: "asks after people’s implants, gently, and remembers every answer",
  },
  "Mirela Ionescu": {
    gender: "female",
    home: {
      name: "The good table",
      placeKey: "q2",
      room: room("The good table", "diner", ["table", "counter", "plants", "kitchen"], {
        light: "lamps",
        walls: "wood",
        color: "red",
        state: "kept",
      }),
      is: "She’s ordered for you, and it’s exactly what you’d have had. The place on her left has been laid as well, and there’s nobody in it. She keeps moving the fork.",
      why: "Mirela has booked a table for two. It’s under your name.",
    },
    away: {
      name: "The back office",
      placeKey: "c6",
      room: room("The back office", "office", ["desk", "cabinets", "sofa", "shelves"], {
        light: "lamps",
        walls: "wood",
        color: "green",
        state: "worn",
      }),
      is: "There are two desks, pushed together, face to face. One of them hasn’t been touched in years. There’s a coat still on the chair.",
      why: "There’s an office with two names on the door, and only one of them has been scratched out.",
    },
    one: {
      name: "Viorel Dinu",
      first: "Viorel",
      gender: "male",
      kin: "old partner",
      is: "a mournful, enormous fixer in a good coat, who’d taught her everything and lost it all on the same day that she had",
      voice: "speaks as though he were reading out the menu at a funeral, and is very funny",
      look: { as: "rich", gender: "male", hair: "bald", old: true, color: "brown" },
    },
    pitch:
      "“Darling,” says Mirela. “Don’t hang up. If you do I’ll only have to ring back, and we’ll both feel cheap.” There’s a piano. “I’ve a proposition. It’s appalling. You’d make nothing on it, and it’s for me, and I’ve tried to have you killed. I’ve been sitting here trying to dress that up. I’m good at it, you know. I couldn’t find the thing that it would go with.” The piano stops. “I’ve ordered. Do come.”",
    asks: "“There’s a man called Viorel,” says Mirela. “We had two desks. I told everyone that he’d sold us out. I said it so well. It was a bad season, that’s all that it was, and nobody would hire me if it was that, so I made it somebody’s fault, and he let me.” She’s cut up all of her food and hasn’t eaten any. “He never said a word. He took it, and went off, and has been nobody for eight years. And now somebody’s remembered that he owes them for it.”",
    asksNote:
      "Mirela blamed her old partner for a thing that nobody had done, and somebody has taken him over it.",
    sore: "“You didn’t gloat,” says Mirela. “It was a perfectly good job, and you’d had it out from under me, and I sat by the phone with something very cutting to say. You never rang.” She looks at the fork. “I’d thought that I was at least somebody you’d beaten. You hadn’t noticed that there was anyone else in it.”",
    soreNote:
      "Mirela waited by the phone for you to gloat, and you hadn’t known that she was in it.",
    first:
      "It was his birthday. She’d gone to the office, as she does, and sat at her desk, and told the other one all about you. She does the both of the voices. He’d have said to let it go. So she’d argued with him, out loud, until past midnight, and she had won.",
    firstNote:
      "Mirela talked it over with an empty desk before she sold you. It had told her not to.",
    saw: "“You always sit facing the kitchen,” says Mirela. “Everybody else in our line has to see the door. I sold that, you know. I got six hundred for it. They’d asked me why you do. I said it was tactical.” She has gone rather pink. “You like to watch them cook.”",
    told: "“She’d ring people up,” says Viorel. “When a job went bad. The mothers. I couldn’t do it, I’d weep. She’d have a list, and a glass of water, and she would do all of them, and stay on for as long as they’d want, and then she would put on lipstick, and go out, and be amusing until four. Nobody ever knew but me. I expect that she’s told you she’s unsentimental.”",
    toldNote:
      "Mirela used to ring the families herself, one after another. She made sure that nobody knew.",
    meant:
      "It’s a list of numbers. There are eleven of them. It’s everybody that would have to be told, if you were dead. She’s been thorough. There’s one there that you’d lost years ago. “I’d have done it properly,” says Mirela. “I’d bought the lipstick.”",
    meantNote:
      "Mirela had made a list of everybody who would need to be rung if you died. She’d meant to do it herself.",
    over: {
      side: "“I’ll be dreadful to you in public,” says Mirela. “It’ll be so good for business.” Then she reaches over, and takes a chip off your plate, and doesn’t seem to notice that she has. She used to have somebody to do that to.",
      peace:
        "She pays. She puts the card down before you’ve seen the bill, and says that it’s to come out of nobody’s end. “That’s us straight,” says Mirela. “I haven’t been straight with anybody since I was thirty. It’s terribly drafty.”",
      beaten:
        "She had a small gun, in a small bag, and she’d forgotten to take the safety off. She sits there on the floor among the plates and looks at it. “I’ve sold four hundred of these,” says Mirela. “Nobody ever said.” When you put a hand out she takes it, and then holds on.",
    },
    after: {
      side: "She sends you things. It’s a time and a street, and nothing else, and it’s always somebody who had been about to rob you. It’s signed with a kiss, and an invoice for nought.",
      peace:
        "She’s told everybody what really happened in the bad season. She lost three clients over it, and got two back. There’s a second fork on the table, and it’s being used.",
      beaten:
        "She’s given up her book. She’s got a stall that sells buttons. She can tell what anybody’s about to buy, and it’s driving her mad with boredom, and she’s alive.",
      worse:
        "She settled up, and tipped, and kissed you on both cheeks. She’d sold where you were sitting before you’d got your coat on.",
    },
    gift: "The lipstick. It hasn’t been opened. She says that you’re to put it somewhere that you’ll see it, and be careful",
    near: {
      name: "Costin",
      who: "the waiter, who has been keeping that second place laid for years",
    },
    tell: "is charming, and says exactly what it’ll cost, and it’s true",
  },
  "Tobias Kanu": {
    gender: "male",
    home: {
      name: "Interview room two",
      placeKey: "s3",
      room: room("Interview room two", "police", ["table", "cabinets", "lockers", "desk"], {
        light: "white",
        walls: "concrete",
        color: "grey",
        state: "kept",
      }),
      is: "He has put a sign up to say that the camera’s off. He’s taken his license off, and it’s lying in the middle of the table, with the lanyard wound round it. He looks as if he’d come without his trousers.",
      why: "Kanu has given you the address, the time, the parking and three separate ways out.",
    },
    away: {
      name: "The halfway house",
      placeKey: "l1",
      room: room("The halfway house", "hostel", ["bunks", "table", "lockers", "screen"], {
        light: "lamps",
        walls: "plaster",
        color: "yellow",
        state: "worn",
      }),
      is: "There are ten beds, all made. There’s a chart on the wall for whose turn it is to wash up, and somebody’s name has been on it every day this week.",
      why: "There’s a house for people who’ve just got out, and somebody has been paying its light bill.",
    },
    one: {
      name: "Femi Kanu",
      first: "Femi",
      gender: "male",
      kin: "brother",
      is: "a cheerful ex-thief with nine years behind him, who’d been brought in by his own brother",
      voice: "remembers everybody’s name, and what they like on their toast",
      look: { as: "worker", gender: "male", hair: "short", dye: "black", color: "yellow" },
    },
    pitch:
      "“This is Tobias Kanu, license four four oh nine,” says Kanu. “This call isn’t being recorded. I’m obliged to tell you that. I’m also obliged to tell you that I have an open instruction in respect of you, and that it’s suspended until dawn on Friday. I’ve done the form.” You can hear him looking for the next line, and there isn’t one. “I would like to ask for some help. I don’t know what the wording is.”",
    asks: "“I had a warrant once for my brother,” says Kanu. “It was in the pile. There’s a box to say that you know the subject. I ticked it, and they sent it back, and said that it made no difference. So I went and got him. He made me tea first. He did nine years, and I had been exactly right.” He squares up the license with the edge of the table. “He’s been out since spring. Somebody has filed on him again. It isn’t a real warrant. I’ve checked it eleven times. It’s correct in every particular, and it’s not real, and they’ll have him by Friday.”",
    asksNote:
      "Kanu brought in his own brother once, by the book. Now somebody has him on a false warrant.",
    sore: "“You stopped,” says Kanu. “I announced myself, and you stopped, and put your hands where I could see them. You did it right. And then you were gone. I’d looked down to get the wording.” It’s costing him something. “I’d never had one break the rules by keeping them. I had to put on the form that I had been discourteous.”",
    soreNote: "You got away from Kanu once by doing exactly as he said. He’d had to write it down.",
    first:
      "He’d gone round to the prison, that week. He goes on the second Tuesday. Femi had laughed until the guard came over. He said that he’d like to meet you. Kanu had gone out to the car, and opened a file, and had put your name on the front, and underlined it, with a ruler.",
    firstNote:
      "Kanu’s brother, in prison, had laughed out loud at how you got away. That’s when Kanu opened the file.",
    saw: "“You go home a different way each night,” says Kanu. “There are eleven. I’ve walked them all. The seventh one’s twenty minutes longer, and there’s no reason for it. So I went at that time of day, and there’s a wall there, and it gets the sun.” He clears his throat. “I left it out of the report.”",
    told: "“He was seven,” says Femi. “There was a jar of sweets went missing. I’d had them. And our dad’s going, who was it, and Toby sticks his hand up. He’d never touched them! He couldn’t stand nobody having done it. He got such a belting. Then he comes upstairs and he says to me, it’s all right, it’s been dealt with now. That’s him. That’s all he’s ever been doing.”",
    toldNote:
      "When he was seven, Kanu took a beating for his brother, because somebody had to have done it.",
    meant:
      "It’s a pair of handcuffs, and they’re new. He’s lined them with felt. It’s been done by hand, and the stitches are very even. “You’ve a scar there,” says Kanu. “On the left. I’d noticed that you don’t like it touched.” He doesn’t seem to know that there’s anything odd about it.",
    meantNote:
      "Kanu had lined the handcuffs that he’d meant for you, so that they wouldn’t catch on your scar.",
    over: {
      side: "Kanu picks up the license. He reads it through, both sides. Then he puts it in his pocket and not round his neck. “I’ve no idea what I do now,” says Kanu. “Is there a procedure?” You tell him that people mostly get something to eat. He writes it down.",
      peace:
        "He has the form with him. It’s the one that says that no further action will be taken. He’s filled in all of it but the date, and he gives you the pen. “It’s customary for the subject to witness it,” says Kanu. It isn’t. He’s made that up.",
      beaten:
        "He says, “I yield,” quite clearly. He’s lying on his back with both his hands where you can see them. When you don’t do anything he looks worried. “That’s the correct word,” says Kanu. “You’re supposed to stop.” And you’ve already stopped.",
    },
    after: {
      side: "He takes the other side’s warrants to pieces now. He’s found eleven that weren’t real. He rings you up each time to announce himself.",
      peace:
        "You’re in the system as deceased, he’s sorry to say, since there was no other box. It’s made your taxes a great deal simpler.",
      beaten:
        "He handed in his license, with a covering letter. He’s on the washing-up chart. It’s been his turn every day this week, as he says that it’s only fair.",
      worse: "The suspension was lifted, at dawn, on the Friday. He sent you a copy.",
    },
    gift: "The handcuffs, with the felt in, and both keys. He says that he’d feel better if he knew where they were",
    near: { name: "Marguerite", who: "who runs the house, and has never let him past the hall" },
    tell: "announces himself, and says what the terms are, and never lies",
  },
  "Lark Ferreira": {
    gender: "female",
    home: {
      name: "The photo booth",
      placeKey: "w5",
      room: room("The photo booth", "den", ["arcade", "screen", "sofa", "vending"], {
        light: "neon",
        walls: "metal",
        color: "pink",
        state: "worn",
      }),
      is: "It’s the middle of a funfair. She’s dressed as if she’d been invited to six different parties, and she’s got a stick of cotton candy, and it’s shaking.",
      why: "Every screen on your street has said the same thing since this morning: PHOTO BOOTH, BRING NOBODY, PLS.",
    },
    away: {
      name: "Room 616",
      placeKey: "b12",
      room: room("Room 616", "hotel", ["bed", "computers", "clothes", "screen"], {
        light: "dark",
        walls: "panel",
        color: "purple",
        state: "filthy",
      }),
      is: "There are three beds, and three sets of clothes, and three toothbrushes. Two of the toothbrushes are dry. There’s dust on the beds.",
      why: "There’s a hotel room that’s been let to three people for four years, and only one ever comes down for breakfast.",
    },
    one: {
      name: "Wren Ferreira",
      first: "Wren",
      gender: "female",
      kin: "sister",
      is: "the quiet one, thin as a pin, who’d been the first person ever to use the name",
      voice: "speaks very low, and leaves gaps where somebody else used to finish it for her",
      look: { as: "tech", gender: "female", hair: "long", dye: "purple", color: "black" },
    },
    pitch:
      "“Hiii,” says your fridge. “It’s Lark! Don’t unplug it, I’ll only do the lamp.” It’s very bright. It goes on being bright for a bit too long. “So this is so random. You know how I’ve been ruining your life? I need a tiny favor. It’s super embarrassing. You’re the only one on the list who ever… look, everybody else moved. You just got a better lock.” The fridge hums. “Can you come? Please? I don’t really do please, I had to look at how it’s spelled.”",
    asks: "“So there’s three of me,” says Lark. “There was. Everybody always gets that right, and they think that it’s a joke!” She pulls a bit off the cotton candy and doesn’t eat it. “It was me and my sisters. We did it in shifts. Pip got out. She’s got a baby, she won’t pick up. And Wren went to get us milk, on Monday, and there’s a man who’s got her, and he thinks that she’s Lark. He thinks that she’s all of it. She hasn’t told him that she isn’t.” She’s still smiling. She doesn’t seem able to get it off.",
    asksNote:
      "Lark used to be three sisters. Somebody has got one, and thinks that she’s all of them.",
    sore: "“I did your address,” says Lark. “And your doctor. And I did that thing with your lift. And I was watching, right, for your face, that’s the whole bit, that’s what it’s for. And you got home, and you looked at it all, and you put the kettle on.” She’s stopped smiling, for a second. “I was by myself that night. It was the first one. I really needed somebody to go nuts.”",
    soreNote:
      "Lark leaked your life on the first night she’d ever been alone, and you put the kettle on.",
    first:
      "Pip had gone that morning. She had left a note that said it wasn’t funny any more. Lark had put your name at the top of the list, out of the whole city, and it was because you’d been on the news, for about a second, walking out of somewhere that was on fire, and you were holding the door for someone.",
    firstNote: "Lark picked you because she’d seen you on the news, holding a door open.",
    saw: "“You talk to it,” says Lark. “Your kettle. You go, come on, then. I’ve got hours of it. I used to have it on to go to sleep.” She hides behind the cotton candy. “That’s so weird. Don’t tell anyone. I’ll tell everyone that you’ve got a fake toe.”",
    told: "“She’s the one who can’t do voices,” says Wren. “Pip did the scary ones. I did … yes. And she’d only ever do herself. So when we’d ring people up, it’s her that they’d get cross at. She thought that it was because she was the star.” There’s a gap, and nobody fills it. “She was nine. We let her think so. She’s never once been anyone else.”",
    toldNote: "Out of the three of them, Lark was the only one who’d never been pretending.",
    meant:
      "It’s a photograph. It’s of you, and it’s through your own window, and you’re asleep in a chair. She’s drawn a little hat on it. On the back there’s the price that she had been offered for it, and it’s a lot. It’s been crossed out, and under it she’s put: no, mine. “I was going to post it at your funeral,” says Lark. “Big. On the side of a building. It’d have been so good.”",
    meantNote: "Lark was offered a fortune for a photograph of you asleep, and she’d kept it.",
    over: {
      side: "“So are we friends?” says Lark. “How does it work? Do I stop?” She doesn’t wait for you to answer. She’s pulled you into the booth, and there isn’t room, and it goes off four times. In three of them she’s making a face. In the last one she’s just looking at you, to see if it’s all right.",
      peace:
        "“Okay, off the list,” says Lark, and she shows you. She has to scroll for a long time. She does your doctor, and your lift, and the kettle. “That’s everything,” says Lark. “It’s going to be so quiet.”",
      beaten:
        "She goes down in a heap of sequins, and sits there with her nose bleeding, and she’s astonished. “You really hit me,” says Lark. “You actually … nobody’s ever been there. When I do it. They’re always miles away.” She holds the cotton candy up against her face. “Ow,” she says. “Oh, wow. Okay. Ow.”",
    },
    after: {
      side: "Nothing about you gets out any more. If somebody goes looking, they’ll find that you’re a retired dentist called Keith. Some nights the fridge says good night.",
      peace:
        "Your lift works. Your doctor has had flowers. Somebody has sent you a kettle, and it’s a really good one.",
      beaten:
        "She does the lights at the funfair. She shows up every day, in person. She says that it’s wild how people just come up and talk to you.",
      worse:
        "Every screen on your street came on at once, at four in the morning. It was your face. It said: AW.",
    },
    gift: "The strip from the photo booth, all four of them. She’s cut the last one off, and written on the back of the rest that she needed it",
    near: {
      name: "Dodge",
      who: "the boy on the rifle range, who’s got a fair idea that she lives here",
    },
    tell: "is delighted, whatever it is, and has already told somebody",
  },
};
export const nightFoes = Object.keys(FOES);
export const foeOf = (name: string): OwnFoe | null => FOES[name] ?? null;
