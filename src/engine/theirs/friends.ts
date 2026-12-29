/** What there is behind each of the friends a player can have, for the nights that are about
 * them. House rule from end to end. Whoever plays this game should not read on. */
import type { MadeUpRoom } from "../indoors";
import type { FightGround } from "../outdoors";
import type { PersonLook } from "../personLook";

export type Spot = {
  name: string;
  placeKey: string;
  room?: MadeUpRoom;
  ground?: FightGround;
  /** What it is like in there. */
  is: string;
  why: string;
};
export type Own = {
  gender: "male" | "female";
  /** Where they are when it starts, and where they have not been in years. */
  home: Spot;
  old: Spot;
  /** Somebody they lost. */
  one: {
    name: string;
    first: string;
    gender: "male" | "female";
    /** Who that is to them: "her sister". */
    was: string;
    is: string;
    voice: string;
    look: PersonLook;
  };
  /** What happened today, and how it is told. */
  pitch: string;
  ask: string;
  lost: string;
  knew: string;
  /** What was wrong in it, on purpose. */
  wrong: string;
  wrongNote: string;
  /** What they do with their hands where it happened. */
  there: string;
  /** What somebody would want them for. */
  wanted: string;
  wantedNote: string;
  /** What was done with them, if it was done to them. */
  kept: string;
  keptNote: string;
  /** What the other one has made of the time. */
  grown: string;
  grownNote: string;
  /** What they did, and have never told anybody. */
  deed: string;
  deedNote: string;
  /** Who comes when they ask everybody they know. */
  all: string;
  came: string;
  /** Afterwards. */
  after: { home: string; bye: string; gone: string };
  /** What they give the player to take home, and what they say about it. */
  gift: string;
  /** Somebody else they would not see hurt, for the other night. */
  near: { name: string; who: string };
  /** What they always say, and what it means when they do not. */
  tell: string;
};

const HOUR = ["lamps", "neon", "dark"] as const;
type Things = MadeUpRoom["things"];
export const room = (
  name: string,
  kind: MadeUpRoom["kind"],
  things: Things,
  more: Partial<MadeUpRoom> = {},
): MadeUpRoom => ({ name, kind, things, light: HOUR[0], ...more });

const FRIENDS: Record<string, Own> = {
  'Teodora "Teo" Vasquez': {
    gender: "female",
    home: {
      name: "Teo’s place",
      placeKey: "f5",
      room: room("Teo’s flat", "flat", ["sofa", "table", "kitchen", "screen"], {
        walls: "plaster",
        color: "yellow",
        state: "kept",
      }),
      is: "Everything has a hook and is on it. There is a rota on the fridge, and Teo is the only name on the rota. Every Sunday has a little telephone drawn on it.",
      why: "Teo is up, with the lights on and her boots on.",
    },
    old: {
      name: "The service tunnel",
      placeKey: "l4",
      ground: {
        at: "street",
        light: "neon",
        walls: "concrete",
        state: "ruined",
        things: ["barriers", "pallets", "scrap"],
      },
      is: "A loading bay that nobody loads. The shutter came down six years ago and nobody has ever had a reason to put it up. There is a bunch of supermarket flowers tied to the handle, and under it the wire off a great many other bunches.",
      why: "Teo can drive to every door in three districts. She has always gone round this one.",
    },
    one: {
      name: "Marisol Vasquez",
      first: "Marisol",
      gender: "female",
      was: "her sister",
      is: "Teo’s little sister: quick, funny, light on her feet, and older than she ought to be by a good deal more than six years",
      voice: "teases first and says it second, exactly the way Teo does",
      look: { as: "courier", gender: "female", hair: "tied", dye: "black", color: "orange" },
    },
    pitch:
      "“You know I call my sister on Sundays. Everybody knows that. What I don’t tell people is that nobody picks up. It’s six years. I pay for the line so that I can hear her say to leave a message.” There’s a long bit with only the engine in it. “It’s Sunday. Somebody picked up. I can’t pay you, and I don’t know what it is. I’m not asking you to do anything clever. I’m asking you to come.”",
    ask: "Go with Teo, and find out who answered her sister’s phone",
    lost: "Marisol did runs with her, in the van, the first year. It was Teo’s license and Marisol’s jokes. One night there was a package that neither of them had asked about. They came for it in the tunnel, six or seven of them. Teo had gone round to the front to sign for something. When she got back the shutter was down. She heard it. She never got it up again. Nobody found anything of Marisol to bury, only a shoe. So Teo pays for a phone.",
    knew: "Marisol Vasquez has been dead for six years. She was in the back of the van when they came for a package, and Teo was round the front.",
    wrong:
      "She has it on the van’s recorder, and plays it. “Hey, you’ve reached Marisol, except this time you really have. Come and get me, Teo. Bring the van. You can sign for me.” Teo stops it there. Teo has signed for everything since the day that she could write. Marisol used to say it when a customer was going to be trouble. You can sign for this one. It meant don’t get out of the van.",
    wrongNote:
      "“You can sign for me.” Between the two of them that always meant: don’t get out of the van.",
    there:
      "Teo turns the engine off, which she never does. She puts one hand flat on the shutter, low down, where somebody shorter would have been banging on it. She says that she had thought it would be smaller. She has the flowers with her. She had bought them on Friday, like always.",
    wanted:
      "Teo knows every service road, ramp and blocked-off cut in three districts. There is something that has to be driven through all of them in one night, with every checkpoint asleep. They could buy a driver. What they cannot buy is one who will not ask what is in the back, and Teo never has.",
    wantedNote:
      "They want Teo for one drive, with something in the back that she isn’t to ask about.",
    kept: "They had wanted the package and got a driver with it. She has driven for them for six years, the same nine streets, at night, with somebody in the other seat holding on to her sleeve. She’s never once been allowed to turn left at the lights by the bridge, since her sister lives that way. She has a tin, and in the tin is every message that Teo ever left.",
    keptNote: "They kept Marisol to drive for them. She has six years of Teo’s messages in a tin.",
    grown:
      "It was never six or seven of them. It was three, and Marisol had rung them. The package was worth a new name and a start. She went with them, and ran errands, and then ran the errands, and now she runs them. She routes half of what moves under this city by night. She does it all from memory, on roads that her sister taught her.",
    grownNote: "Marisol set it up herself. She runs them now, on roads that Teo taught her.",
    deed: "There was no front door to sign at. Teo had seen the headlights. She had got out and walked, not even run, and stood in a doorway across the road with her hands over her ears. She could have put the van through that shutter. She has worked out the speed. She has done it every night for six years, and in the sum Marisol always lives.",
    deedNote:
      "Teo saw them coming, and walked away from the van. She could have gone through the shutter.",
    all: "She gets on the drivers’ channel. She says her number, and the name of a street. She says please. There is nothing, for a bit, but static. Then somebody says a number, and then somebody else.",
    came: "Eleven delivery vans came round the corner in a line, with their hazard lights on, and parked across every way out, and nobody in any of them asked what for.",
    gift: "The phone out of the van. It only ever rang on Sundays. She says that it can stop now, and that you should have it where she can’t hear it",
    after: {
      home: "There are two names on the rota now, and one of them has been crossed out and drawn over with something rude. Teo still calls on Sundays. It rings in the next room.",
      bye: "Teo has stopped paying for the line. On Sundays she calls you instead, and says that she isn’t calling about anything.",
      gone: "Teo has let the line go. She still picks up at four in the morning. She sounds as if she’d been awake.",
    },
    near: { name: "Pim", who: "the one who loads her van, and wants to drive it" },
    tell: "asks the right question, and then waits for the answer",
  },

  "Nnamdi Cole": {
    gender: "male",
    home: {
      name: "Nnamdi’s place",
      placeKey: "a1",
      room: room("Nnamdi’s flat", "flat", ["table", "kitchen", "sofa", "plants"], {
        walls: "wood",
        color: "green",
        state: "kept",
      }),
      is: "There are nine chairs, and no two are the same. For the first time since anybody can remember, there is nobody in them. Something has been left on the stove and has gone out by itself.",
      why: "Nnamdi has sent everybody home. Nobody has ever seen him do that.",
    },
    old: {
      name: "Where they burn them",
      placeKey: "k1",
      room: room("the back office", "office", ["cabinets", "desk", "shelves", "shrine"], {
        walls: "tile",
        color: "white",
        state: "worn",
      }),
      is: "A tidy room with a wall of small steel drawers. It is warm in here, all the year round, and nobody remarks on it.",
      why: "Everybody whom the hospital has no name for comes here. Nnamdi signs for them, and has never once come to see where they go.",
    },
    one: {
      name: "Obinna Cole",
      first: "Obinna",
      gender: "male",
      was: "his brother",
      is: "Nnamdi’s big brother: broad, gentle, laughs at the wrong moment, and holds his left arm as if it belonged to somebody else",
      voice: "calls everybody “small” whatever size they are, and takes his time",
      look: { as: "worker", gender: "male", hair: "short", dye: "black", color: "brown" },
    },
    pitch:
      "“Somebody came through my doors tonight. A cut hand, four stitches. He gave a name, and I typed it in, and the system told me that he was dead. It’s right. I should know, I’m the one who told it.” He laughs, not in the usual way. “He gave my brother’s name. I looked up and there was an empty chair. I can tell you what made every hole in everybody, and I can’t tell you what that was. Come over. I’m not paying you. I’ll cook.”",
    ask: "Go with Nnamdi, and find out who gave his dead brother’s name",
    lost: "Eight years ago Obinna was a night porter in the same hospital. There was a shooting in the waiting room, the kind that is over before anybody has put down their cup. It was Nnamdi’s first month on the desk. They brought him a list of nine to sign. Number six was a big man with no face left and Obinna’s badge. Nnamdi signed. He has never forgotten a face since. He thinks that is probably why.",
    knew: "Obinna Cole died in the hospital’s waiting room eight years ago. Nnamdi signed for him, and there was no face to know him by.",
    wrong:
      "Nnamdi has the form. The name is right, and the date of birth. Under allergies somebody has put PEANUTS, in capitals. Obinna used to eat them out of a sack. When they were small, and there was a man at the door about the rent, their mother would shout to ask if anybody wanted peanuts. It meant go out of the back window, now, and don’t stop for shoes.",
    wrongNote:
      "“Peanuts” on the form. In their family that always meant: out of the back window, now.",
    there:
      "Nnamdi reads the drawers. He gets as far as number six and puts his thumb on the label, and it comes away clean. Somebody dusts this one. He says that he has sent four thousand people here, and thought of it, all this time, as a sort of door.",
    wanted:
      "Nnamdi decides who is dead. He types it, and then it is so: debts stop, warrants close, somebody’s insurers pay. They have eleven people who would like to be dead by Friday, and in good health. A machine would leave a record. Nnamdi remembers everything, and has never written any of it down.",
    wantedNote: "They want Nnamdi to sign eleven living people dead by Friday.",
    kept: "He’d lent the man his jacket, since it was cold, with the badge on it. Then he’d seen a face that he was not meant to see. They took him out through the laundry. It turned out that they needed somebody large and gentle to sit with the people whom they were not finished with. He’s been a night porter all this time, only not in a hospital. He has kept them alive with peanuts, and jokes, and one good arm.",
    keptNote:
      "Obinna had lent out his jacket. They took him because of a face he had seen, and he’s been nursing their prisoners ever since.",
    grown:
      "Obinna had counted the shooters in and out. That night he saw what a badge on the wrong body could do, and put his own on number six. He has been selling it ever since: a fire, a fall, a name on a list, and a new life by the back door. Half of the dead men in this city send him something at New Year. He never needed his brother’s signature before. He had always thought that he would not have to ask.",
    grownNote:
      "Obinna put his own badge on the body. He has been selling people their deaths ever since, and it is his outfit.",
    deed: "Number six was still breathing. Nnamdi saw it. There was one theater, and one team, and number four was a girl of nineteen with a chance. He looked at that badge, and he thought: that isn’t him. He would have known him anywhere. He let himself think it. He signed, and they shut the door. Then for eight years he has asked everybody to dinner.",
    deedNote:
      "The man with Obinna’s badge was alive when Nnamdi signed for him, and Nnamdi saw that he was.",
    all: "He has everybody’s number. He has never once asked any of them for anything. He sits on the floor of his hall with the agent on speaker and works down the list from A. Every one of them says: is it dinner?",
    came: "Two ambulances came the wrong way up the street with everything lit, and a night bus, and a cab with somebody’s cousin on the bonnet. They were all people who had eaten at his table, and they had brought whatever they use at work.",
    gift: "Peanuts, a whole sack. He says that they were for somebody who’d have liked you",
    after: {
      home: "There are ten chairs now. The tenth is a big one, and he’s in it, laughing at the wrong moment. There is a sack of peanuts under it.",
      bye: "Nnamdi has taken a drawer’s label home and put it on the fridge. He has started to ask people their names twice.",
      gone: "Nnamdi has gone back to asking everybody to dinner. He counts them, now, when they leave.",
    },
    near: {
      name: "Lottie",
      who: "a student nurse who eats at his place on Tuesdays and never brings anything",
    },
    tell: "makes an awful joke first, so that there’s somewhere to stand",
  },

  "Sasha Bright-Ito": {
    gender: "female",
    home: {
      name: "Sasha’s place",
      placeKey: "i4",
      room: room("Sasha’s practice room", "den", ["speakers", "sofa", "crates"], {
        light: "neon",
        walls: "brick",
        color: "pink",
        state: "worn",
      }),
      is: "Egg boxes on the walls, and a sofa with an arm off. Everything here is always on. Tonight nothing is, and you can hear the building.",
      why: "Sasha played half a set tonight and walked off. She has never walked off anything.",
    },
    old: {
      name: "The chapel",
      placeKey: "i7",
      room: room("the vestry", "chapel", ["crates", "speakers", "fire"], {
        light: "dark",
        walls: "brick",
        color: "black",
        state: "ruined",
      }),
      is: "It burnt with two hundred people in it, and the walls are still black as high as anybody could reach. There is a stage. There is a hole in the stage. There are candles round the hole.",
      why: "The first band played its last night here. Sasha has never written a song about it, and has told everybody so.",
    },
    one: {
      name: "Dezi Fontenot",
      first: "Dezi",
      gender: "female",
      was: "the other voice in her first band",
      is: "the other half of every song that Sasha wrote before she was twenty: tiny, enormous voice once, burnt all down one side, and very amused about it",
      voice: "a scraped-out whisper, so that everybody has to come closer",
      look: { as: "rocker", gender: "female", hair: "mohawk", dye: "white", color: "black" },
    },
    pitch:
      "“So I’m on. Eighty people. And there’s somebody down at the front with a hood on, singing along. Fine. Only I’m trying a thing out, I’ve never played it. There’s two people in the world who ever knew that song, and one of them is me.” It’s the first time you’ve ever heard her stop for breath. “The other one burnt to death. I put down the guitar and she’d gone. I’ve got nothing to pay you with. I’ve got half a door take and a van. Are you coming or what?”",
    ask: "Go with Sasha, and find out who was singing a dead woman’s song",
    lost: "There were four of them, and two who mattered. Dezi sang and Sasha shouted. They were nineteen, and about to be signed. The night of the showcase there was a fire at the back of the chapel. Sasha got out of the front with her hair alight, and went back in twice. They found a drummer. They never found Dezi. The song was called Your Half. They wrote it that afternoon on the roof, and nobody else ever heard it.",
    knew: "Dezi Fontenot died when the chapel burnt, seven years ago. She and Sasha wrote a song that afternoon that nobody else ever heard.",
    wrong:
      "Sasha plays it, once, quietly, which she never does. Then she plays it the way that it came back from the front row tonight. There’s a line gone. Your half, my half, run. Whoever it was sang your half, my half, and then stood there with her mouth shut, looking straight at the stage. Sasha says that nobody forgets that line. It’s the only good one.",
    wrongNote:
      "She left one word out of the song, and looked straight at the stage while she did it. The word was “run”.",
    there:
      "Sasha gets up on the stage and stands on the left of it. She leaves room. She doesn’t seem to know that she has done it. After a while she says that it was the wrong side. Dezi was always on the left.",
    wanted:
      "Sasha can get anybody into anywhere. There is a party on Saturday, uptown, on the forty-first floor, with a dead-man’s lock on the lift, and the band goes up in the service car, and nobody searches a drum. They need one drum taken up. They have been quite open about what would be in it.",
    wantedNote: "They want Sasha to carry a drum up to a party on Saturday, with something in it.",
    kept: "She did not come out by the front. Somebody dragged her out of the back, and took her to a doctor who does not advertise, and it was the best work that money could buy. It was not her money. She has been working off half a face for seven years. They send her in ahead, to be looked at, when they are going to burn somebody out. It saves a lot of talking. She hums while she does it. It’s always the same song.",
    keptNote:
      "They paid for Dezi’s face, and she has been working it off for seven years by frightening people for them.",
    grown:
      "Dezi lit it. The label had wanted one of them, and it was not going to be the shouter, and she did not know how to say so. It was only to be a small fire, to stop the show. She walked out of the back with half a face and a contract that nobody would honor. So she took up the thing that she turned out to be good at. When somebody in this city wants a building not to be there in the morning, it is Dezi’s people who are sent for. She has never been late.",
    grownNote: "Dezi lit the fire. She burns things down for money now, and the crew is hers.",
    deed: "It’s in every song, if you know. She went back in twice. The second time she got as far as the hole, and there was a hand. She had it. It was hot, and it was slipping, and there was a man behind her shouting that the roof was going, and she let go. She tells people that she never found her. She has rhymed it eleven ways.",
    deedNote: "Sasha had Dezi by the hand, and let go.",
    all: "She plugs one guitar in, turns everything up as far as it goes, opens the window, and hits it once. Dogs go off for six blocks. Then she sits down on the amplifier to wait. You would be amazed, she says, how many people live near here because of the rent.",
    came: "Everybody whom Sasha had ever lent an amplifier to came down that street at once, singing, with the stands and the poles and a kick drum on somebody’s head. It was the best crowd that she has ever had, and it was not there for the music.",
    gift: "The second microphone. It works. She says to leave it switched off, and that it’s only so there is one here",
    after: {
      home: "There are two microphones up now. One of them is turned all the way up. You have to lean in, and everybody does.",
      bye: "She played Your Half at last, all of it, to eighty people. She sang the one side, and stood there through the other.",
      gone: "There’s a new song. You’re in it. You don’t come out of it badly, or well.",
    },
    near: { name: "Bug", who: "her roadie, who is nineteen and says thirty" },
    tell: "takes the last of whatever anybody else is eating",
  },

  "Wren Kovalenko": {
    gender: "female",
    home: {
      name: "Wren’s workshop",
      placeKey: "u2",
      room: room("Wren’s workshop", "workshop", ["bench", "shelves", "computers", "vending"], {
        light: "white",
        walls: "metal",
        color: "blue",
        state: "worn",
      }),
      is: "A bench in the middle of about nine tons of parts. A drinks machine lies on its back on the bench with its front off and all its lights going. A chair has been pulled up to it, as if to a bed.",
      why: "Wren rang. With her voice. She has not done that since you met.",
    },
    old: {
      name: "Under the stands",
      placeKey: "x3",
      room: room("the plant room", "workshop", ["bench", "cabinets", "drums"], {
        light: "dark",
        walls: "concrete",
        color: "grey",
        state: "ruined",
      }),
      is: "A plant room under forty thousand empty seats. Somebody lived here once: there’s a hook for a coat and, lower down, another hook for a smaller coat. Everything that could be stripped has been, but for one panel, which still hums.",
      why: "Wren grew up here, more or less. She has told you that she grew up in Watson.",
    },
    one: {
      name: "Pavlo Hnatiuk",
      first: "Pavlo",
      gender: "male",
      was: "the old man who brought her up",
      is: "the old man who found Wren asleep in a ticket machine when she was seven, and gave her a screwdriver: thin, exact, half blind, still correcting everybody’s wiring",
      voice: "grumbles in short words, and is never so rude as when he is pleased",
      look: { as: "tech", gender: "male", old: true, hair: "hat", dye: "gray", color: "green" },
    },
    pitch:
      "“It’s Wren. I’m on the phone. I hate this.” Something hums, a long way back. “I had a drinks machine in. Off the street, just dead. I put it on the bench and asked it what was wrong, and it told me. In our code. There’s a code. It’s me and one other person, he made it up so I’d learn. It said HELLO SPARROW. He’s been dead for five years. I’ve asked it four times and it keeps saying it. I don’t want money for this. I mean I haven’t any. I mean please come.”",
    ask: "Go with Wren, and find out who is talking through the machines",
    lost: "Pavlo looked after the machines at the stadium and, when he found one in a ticket machine, a child. He taught her everything. When she was nineteen some people came who wanted a door opened, a big one, uptown. He said that he was too old. They came back and he was not there, and there was a great deal of blood, and his glasses. She went on oiling everything for a month in case he came back and shouted about it. Then she took her hook and left. She left his.",
    knew: "Pavlo Hnatiuk brought Wren up under the stadium. Five years ago some people came about a door, and left nothing of him but blood and his glasses.",
    wrong:
      "Wren makes the machine say it again, and writes it down, dots and all. HELLO SPARROW COME HOME I LEFT THE LIGHT ON. She looks at it for a very long time. He would never. He used to go round after her turning them off. He said it was the one thing that he would come back from the dead for. If a light was on when she came home it meant that somebody was in there who should not be.",
    wrongNote:
      "“I left the light on.” Pavlo never did. A light left on meant that somebody was in there.",
    there:
      "Wren finds her own hook without looking, by hand, and has to bend for it. She hangs her coat on it. It drags on the floor. Then she goes round the whole room, touching things that are not there, and says the name of each.",
    wanted:
      "There’s a door, the same door, uptown, and there have been five years of new locks on it. The old man’s eyes have gone. He told them that there was only one other person who could do it. They had been hurting him at the time. They are quite clear that they only want her hands and, if it comes to that, that they could manage with the hands.",
    wantedNote:
      "They want Wren to open a door uptown that Pavlo can’t see well enough to open anymore.",
    kept: "They had left the blood on purpose, so that nobody would look. He has opened doors for them for five years, in rooms without a window, and when his eyes began to go they bought him better lamps. He put a word in every lock that he ever closed for them, very small, where only one other person alive would ever think to look. She has seen eleven of them. She had thought it was a maker’s name. It says SPARROW.",
    keptNote:
      "They have kept Pavlo opening doors for five years. He’s been signing the locks with Wren’s name.",
    grown:
      "It was his own blood, and he had been saving it up in a jar. He had opened that door already. What was behind it bought him a street of workshops with no sign on them, and forty people who can stop a lift between floors from a chair. He could not take a child into that. He watched her, though, through every machine that she ever mended. He used to break them for her, a little harder each time.",
    grownNote:
      "Pavlo staged it. He runs the people who did it, and has been breaking machines for Wren to mend for five years.",
    deed: "They had asked her first. She was nineteen, and proud, and she could not open it. They laughed. So she told them who could. She gave them the room, and the times that he was in it, and what he was frightened of. She thought that they would pay him. She has never told anybody a password, or a name, or what she had for lunch, from that day to this.",
    deedNote: "Wren told them about Pavlo. She gave them the room, and the times.",
    all: "She doesn’t know anybody. She says so. Then she thinks about it and opens a little gray box and types a line into it. All over the district there are things that she has mended and never charged for: gates, lights, lifts, a tram. She asks them, one at a time, if they are busy.",
    came: "Every shutter in the street came down at once, and every light went out, and then a tram that has not run for eleven years came round the corner by itself, ringing its bell, and stopped right across the door.",
    gift: "It gives you a drink, if you ask it nicely. It’s nearly always the wrong one. She has fixed it so that it won’t say GOODNIGHT",
    after: {
      home: "There are two hooks by the workshop door, a high one and a low one. The low one’s his now. They have not agreed about a single thing since, and neither of them has forgotten to eat.",
      bye: "The drinks machine stays on the bench. Every so often it says GOODNIGHT SPARROW, and she tells it to turn the light off.",
      gone: "Wren has taken the drinks machine back to the street. It works. It gives you the wrong drink, every time, and she says that it’s meant to.",
    },
    near: { name: "Ottoline", who: "an old neighbor, who hands her the wrong screwdriver" },
    tell: "forgets that there’s anybody else in the room, which is the nicest thing that she does",
  },

  'Beniamino "Benny" Sarto': {
    gender: "male",
    home: {
      name: "Benny’s counter",
      placeKey: "j7",
      room: room("Benny’s counter", "diner", ["counter", "kitchen", "fridge"], {
        light: "lamps",
        walls: "tile",
        color: "red",
        state: "kept",
      }),
      is: "Nine stools, all of them upside down on the counter. The sign says CLOSED, and it’s so new to being turned round that it is still swinging. There is one plate, laid for one person, going cold.",
      why: "Benny has closed. The whole street is standing about outside, not knowing what to do.",
    },
    old: {
      name: "Princessland",
      placeKey: "f6",
      ground: {
        at: "park",
        light: "dark",
        state: "ruined",
        things: ["stall", "scrap", "fountain", "bench"],
      },
      is: "A plaster castle with its face off. There is a row of stalls down one side, and the last of them still says SARTO, very faintly, over a painting of a fish that is winking.",
      why: "Benny had a stall here, before the counter, before it shut. He tells people that he has never been.",
    },
    one: {
      name: "Allegra Sarto",
      first: "Allegra",
      gender: "female",
      was: "his daughter",
      is: "Benny’s daughter: his nose, his hands, none of his patience, and something in the way she looks at a door that he never taught her",
      voice: "polite and quick, and drops into the dialect of his kitchen when she forgets",
      look: { as: "solo", gender: "female", hair: "long", dye: "brown", color: "red" },
    },
    pitch:
      "“You’ve eaten? No, listen. I had an order. For delivery, paid, no name. It’s for stars in milk. That’s not on the menu, nobody knows it, it’s not even good. I made it for one person. She was six and she had a fever.” Behind him there’s no noise at all, and there’s always noise. “I had a daughter. I don’t talk about it, so now I’m talking about it. I’ve closed. I can’t pay you. I’ll feed you until you die. Come, please, before I go there by myself with a pan in my hand.”",
    ask: "Go with Benny, and find out who ordered his daughter’s dish",
    lost: "Her name’s Allegra. He had her on his own, on a stool at the end of a stall, from when she could sit up. She was fourteen. It was a Saturday, there was a queue, and she wanted to go to see the castle lit. He gave her five minutes. The lights failed, the whole park, with four thousand people in it. When they came back on there was a shoe shop’s worth of shoes, and people crying, and no Allegra. He looked for two years. Then he opened a place with nine stools, where everybody in the city would come sooner or later, and listened.",
    knew: "Benny’s daughter, Allegra, vanished in the crowd at Princessland eleven years ago. She was fourteen. He opened the counter so as to listen for her.",
    wrong:
      "He has the slip. STARS IN MILK X1. NO CINNAMON. Benny reads it out, and reads it out again more slowly. She put cinnamon on everything. She put it on fish. When there was somebody at the stall whom she did not like the look of, she would call across, no cinnamon on that one, papa. He would keep them talking and put his hand under the counter.",
    wrongNote:
      "“No cinnamon.” When she was small, that was how Allegra told her father that a customer was dangerous.",
    there:
      "Benny goes behind what is left of the counter, and stands where he stood. He turns round to the end stool. There is no stool. He holds his hand out flat at about the height of a child sitting on one. Then he measures it again, higher, and higher, and does not know where to stop.",
    wanted:
      "Everybody eats at Benny’s. A week tomorrow four people are going to eat there who have not been in one room for six years, and they’ll come without guns, since it is Benny’s. It would only need to be in the one dish. He’d not even have to carry it himself. And afterwards there would be nobody in the whole city who would ever sit down with anybody again.",
    wantedNote: "They want Benny to poison one dish, for four people who trust his counter.",
    kept: "She was the wrong girl. They had come for a councilman’s daughter in the same yellow coat. By the time that they’d worked it out she had heard all their names, so they kept her. She cooked for them. It was the only thing that she knew how to do. She has been in one kitchen after another for eleven years with a lock on the outside, and there’s not one of them that has ever dared to be rude about the food.",
    keptNote:
      "They took Allegra by mistake, for a girl in the same coat, and kept her to cook for them.",
    grown:
      "Nobody took her. The lights had been paid for, so that somebody could be stabbed in the dark, and she was standing next to him. She did not scream. The woman who had done it looked at her for a while and said that was unusual. Allegra had been fourteen for a week. She’s very good at it. She’s got people of her own. She has sat outside his window in a car on every birthday that she’s had, and never once been hungry enough to come in.",
    grownNote:
      "Allegra went with the people who put the lights out. She kills for a living now, and runs the ones who came with her.",
    deed: "There was a man at the end of the queue who’d been lending him money. He had said, nicely, that there were other ways to settle up, and had looked at the end stool. Benny gave her five minutes to see the castle because he wanted her away from that man. So he told himself. But he had watched the man get up and go after her. He had a queue. He served four more people. He could tell you what they had.",
    deedNote:
      "Benny saw the man he owed money to follow Allegra into the crowd. He went on serving.",
    all: "He goes outside, where the whole street is standing about. He wipes his hands. He says that he’s got to go and get his daughter. That’s all he says. A cop takes off his cap and puts it inside his coat. There’s a Tyger Claw folding up his sleeves.",
    came: "It was the nine stools. It was everybody who has ever sat on them: cops, gangers, two fixers, a corporate boy with a chair leg, some of whom had not spoken for years. They came in behind the player side by side, and it went very quiet, and somebody said good evening, Benny sent us.",
    gift: "The bowl with the chip in it, washed. He doesn’t want it back. He’d like it if you ate something",
    after: {
      home: "There are ten stools. There’s cinnamon on the fish. Nobody has dared to say anything about it.",
      bye: "On the first of the month somebody orders stars in milk, for delivery, and pays. He puts a great deal of cinnamon on it.",
      gone: "He’s opened again. He tells people that they look thin. He’s got quite thin.",
    },
    near: { name: "Gustavo", who: "the old man who washes his dishes, and can’t hear" },
    tell: "brings something that nobody ordered, and stands there until it’s eaten",
  },

  "Halima Osei": {
    gender: "female",
    home: {
      name: "Halima’s office",
      placeKey: "t1",
      room: room("the storefront practice", "office", ["desk", "cabinets", "books", "table"], {
        light: "lamps",
        walls: "plaster",
        color: "green",
        state: "worn",
      }),
      is: "Two desks. Halima’s is nine inches deep in other people’s evictions. The other one’s bare, and dusted. There’s one sheet of paper on it with a glass turned upside down over it, as you would over a wasp.",
      why: "Halima has found something in a contract. She sounds as if it had found her.",
    },
    old: {
      name: "The Ashcroft",
      placeKey: "d1",
      room: room("the signing room", "hotel", ["table", "books"], {
        light: "dark",
        walls: "panel",
        color: "red",
        state: "ruined",
      }),
      is: "A hotel that nobody has stayed in for years. On the third floor there’s a long table, and nine chairs down one side of it, and one on the other. There’s a pen on the floor.",
      why: "The biggest case that they ever had was settled here. Halima has never told you that they lost it.",
    },
    one: {
      name: "Constance Merriweather",
      first: "Constance",
      gender: "female",
      was: "her partner, whose name is still on the door",
      is: "the other name on the door: sixty, upright, beautifully turned out in one good suit, and the only person who has ever won an argument with Halima",
      voice: "in complete sentences, with the clauses numbered",
      look: { as: "suit", gender: "female", old: true, hair: "short", dye: "gray", color: "gray" },
    },
    pitch:
      "“I need you to look at something and tell me that I’m tired. It’s a supply contract, forty pages, it’s garbage. It’s witnessed on Tuesday. I know the hand.” A page turns. “I’ve got four hundred of those signatures in a cabinet behind me. She taught me to read. I don’t mean letters. I spoke at her funeral, seven years ago, and I was very good.” She clears her throat. “I can’t offer you terms. There’s no consideration, so it isn’t even a contract. I’m just asking.”",
    ask: "Go with Halima, and find out who is signing a dead woman’s name",
    lost: "Constance opened the practice and gave Halima a key, a desk and a dictionary. They took on a tower: nine hundred tenants, bad air, forty-one of them dead. They had it won. The other side asked for one more meeting, in a hotel, at night, and Constance went alone, since it only wanted one signature. She went off the roof at ten past two. There was a note. It was in perfect English and it had a comma splice in it. Halima has been furious ever since, and you had thought that it was just how she was.",
    knew: "Constance Merriweather went off the roof of the Ashcroft seven years ago, on the night that she was to settle the tower case. Halima never believed the note.",
    wrong:
      "Halima turns the lamp on it. It’s the date. Constance wrote the month in full: she said that a number was an invitation. This has it in figures, twice, with the day and the month the wrong way about. When they were in a room with somebody who was lying, one of them would get a date wrong, and the other would pack up the papers and say that they had a train to catch.",
    wrongNote:
      "The date’s written wrong. Between Constance and Halima that meant: somebody here is lying, get out.",
    there:
      "Halima does not sit down. She walks down the side with nine chairs, and says who was in each of them, and what they’re worth now. Then she goes to the other side. She picks up the pen, and tries it on her palm, and it still writes.",
    wanted:
      "She reads the thing once and has it forever. There’s an archive uptown that nothing electronic can go into, or come out of. One person’s let in, for one hour, to look for one deed. They want her to look at all the rest of it on the way past. Then they’d like her to sit in a room and say it out loud, all of it, for however long that takes. They have not said that she would be going home.",
    wantedNote:
      "They want Halima to walk through a sealed archive, and remember all of it for them.",
    kept: "She did sign, in the end. They’d held her over the edge by the belt while she did it, and they dropped a coat with somebody else in it. A dead woman’s a very good witness. She can’t be called. She has sat in one room for seven years with a pen, and put her name to every wicked thing that’s been bought and sold in this city, and read each one first, right to the end, and she’s kept a list in her head.",
    keptNote:
      "They faked Constance’s death, and have kept her for seven years to witness what nobody else would sign.",
    grown:
      "She had read what they offered her, on the roof, and it was the best contract that she’d ever seen. They would drop the case and she’d have the building. All of it. She put the note in bad English so that Halima would know. Halima never worked it out, which has been a disappointment. She owns eleven towers now. The air is very good. Nobody pays late. She has people for that.",
    grownNote:
      "Constance took the other side’s offer. She owns eleven towers now, and these are her collectors.",
    deed: "They had rung the office first. It was Halima who had picked up. It’s one signature, they said, and either of the partners would do. She could hear what it was. She’s always been able to hear it. She was thirty-one, and she had a daughter then, and she said that Ms. Merriweather would be delighted. She put it in the diary. In ink.",
    deedNote:
      "They had asked for either of them. Halima knew what sort of meeting it was, and sent Constance.",
    all: "She opens the cabinet and takes out a drawer, the whole drawer, and puts it on the floor. It’s everybody whom she ever kept in their home. She has never invoiced most of them. She rings the first, and gives her name, and says that she is calling in regard to an outstanding balance.",
    came: "Nine hundred people had lived in that tower, and it seemed that a good half of them had kept the number. They came on foot, in slippers, some of them with the actual eviction notice in their hand. Nobody had ever seen a landlord’s man run before.",
    gift: "The pen. It still writes. She has included the receipt",
    after: {
      home: "Both the desks are nine inches deep. They argue until two in the morning, with footnotes. The door’s been repainted, and nothing on it has changed.",
      bye: "There’s a card, every quarter, with the date written out in full. Halima files it. She has a file for them.",
      gone: "The second desk has gone. There’s a square on the floor where it was. She puts your chair there when you come.",
    },
    near: { name: "Mrs. Abernathy", who: "a client of hers, eighty-one, who pays her in oranges" },
    tell: "reads whatever’s on the table upside down, and says not to sign it",
  },
};

export const nightFriends = Object.keys(FRIENDS);
export const ownOf = (name: string | null | undefined): Own | null =>
  (name && FRIENDS[name]) || null;
