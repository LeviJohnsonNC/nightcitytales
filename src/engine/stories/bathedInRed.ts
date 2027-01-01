/** A dead heir, and five kids in false teeth. An old set of bones with a new heart in it. House
 * rule from end to end, and none of it playtested. Whoever plays this game should not read on. */
import { BATHED_PEOPLE, BATHED_SPOTS, FOLLOWED, LAWED, TRUSTED } from "./bathedPeople";
import type { Story } from "./storyTypes";

export const BATHED_IN_RED: Story = {
  id: "story-bathed-in-red",
  title: "Bathed in Red",
  offer: {
    line: "somebody who has lost a rich boy",
    client: "Anya",
    clientOrg: "a friend of the Deckard family, she says",
    pitch:
      "“How do you look in black? There’s a kid called Roman Deckard, twenty-two, heir to that water in the green bottles, and he’s stopped picking up. A friend of the family wants him found, nicely, and told to ring home. He’s been haunting that vampire place in Little Europe, Delirium. Fourteen hundred. She’ll meet you there tonight, she says, and she’s got pink hair, and she doesn’t like machines. It’s a missing person at a disco. What could POSSIBLY.”",
    ask: "Find Roman Deckard, who was last seen at Delirium",
    risk: "It is a night out. It pays rather well for a night out.",
    spot: "club",
  },
  pays: 1400,
  from: { jobs: 8, reputation: 1 },
  days: { most: 4, ends: "late" },
  quit: "quit",
  goal: [
    {
      when: { all: ["clear"] },
      short: "Decide what the city hears",
      is: "Dave and Lilah are both alive, and the camera is still running. Decide what the city is told, and about whom.",
    },
    {
      when: { all: ["loose"] },
      short: "Get Lilah and Dave out",
      is: "Dave is free, and whoever set this up has sent people in to finish it. Get Lilah and Dave out of the shed.",
    },
    {
      when: { all: ["choice"] },
      short: "Decide who leaves the shed",
      is: "One of them is meant to die here. Pick one, or find a way of breaking what is holding Dave’s teeth.",
    },
    {
      when: { all: ["call"] },
      short: "Reach Dave and Lilah at Dock 13",
      is: "The Red Knight has Dave and Lilah Deckard at Dock 13, and says that only one of them may leave. Get there.",
    },
    {
      when: { all: ["roman.found", "fever"] },
      short: "Find out who knows Roman is alive",
      is: "Roman Deckard is alive, and somebody has found out. They are asking through Dave. His mother may know who it is.",
    },
    {
      when: { all: ["roman.found"] },
      short: "Find out who Roman fears",
      is: "Roman Deckard is not dead at all, and would like to keep it to himself. Find out what he is hiding from.",
    },
    {
      when: { any: TRUSTED },
      short: "Ask the kids about Roman",
      is: "The kids have decided that you are all right. Find out what they know about Roman Deckard.",
    },
    {
      when: { any: FOLLOWED },
      short: "Earn the kids’ trust",
      is: "The kids with the teeth live under Jesse James’ Kosher Deli. They know something, and they do not trust you yet.",
    },
    {
      when: { all: ["body"] },
      short: "Find the kids before the police do",
      is: "Roman Deckard has been found dead at Delirium, with two holes in his neck. Look at the body, and find the five kids in vampire teeth before the police do.",
    },
    {
      short: "Meet Anya at Delirium",
      is: "Meet Anya at Delirium, in Little Europe, and find Roman Deckard.",
    },
  ],

  turns: [
    { id: "loose", when: { any: ["dave.reset", "relay.cut"] } },
    { id: "clear", when: { any: ["masks.won", "masks.calm", "masks.missed"] } },
  ],

  people: BATHED_PEOPLE,
  spots: BATHED_SPOTS,

  steps: [
    // The club.
    {
      id: "anya.meet",
      what: "hear what Anya wants",
      with: "anya",
      says: "He is just SO sensitive, says Anya. He is twenty-two, brown hair, he wears his sister’s ring on a chain. He had a terrible year, he lost his sister, and then he started to come here, and now he does not answer. His father is out of his mind. She only wants to be able to say that he has been seen. She did look, but she will not put one of those things on her head. All of this comes out at the player’s shoulder, while she looks past it at the stairs.",
      note: "Roman Deckard is twenty-two and wears his dead sister’s ring on a chain. Anya wants to tell his father that he has been found.",
    },
    {
      id: "club.shapes",
      aim: "You spot who stayed out of the dream and where they stood.",
      what: "look for the people who are not in the dream",
      at: "club",
      needs: { all: ["anya.meet"], not: ["law"] },
      roll: { dv: 13 },
      miss: {
        risk: "A watcher might notice you looking past the dream.",
        says: "A face in the dark turns when yours does. Then the house lights pulse and all the silhouettes trade places.",
      },
      another: [
        {
          via: "distance",
          plan: {
            label: "Watch the gaps in the crowd.",
            words: "I use my {lens} from the edge of the club to count the bare faces.",
          },
          risk: "A lookout could catch the glint.",
          says: "You count them. The last one raises two fingers to their eyes and points right back at you.",
          gets: true,
        },
        {
          via: "reconstruct",
          plan: {
            label: "Start with the empty spaces.",
            words: "I reconstruct the crowd’s movements from the patches of floor nobody crosses.",
          },
          risk: "Someone might notice you moving against the crowd.",
          says: "You cut across the tide of dancers. A hand comes down on your shoulder. Security wants to see your wristband.",
        },
      ],
      says: "The headset gives them a ballroom, a hundred couples, chandeliers. There are seven dark shapes in it that nobody has painted in. One is Anya. One is a man who is only there for the cocktails. The other five are standing in a row in front of the staff stairs, close together, like people who are hiding a stain.",
      note: "Five people at Delirium were not wearing headsets. They were standing together in front of the staff stairs.",
    },
    {
      id: "body.reads",
      gain: "evidence",
      what: "take a proper look at the body",
      at: "club",
      needs: { all: ["body"], not: LAWED },
      roll: { dv: 13 },
      miss: {
        risk: "You might get in somebody’s evidence photo.",
        says: "You get a good look at the orange thread. A flash goes off. The photographer asks you to spell your name for the file.",
        gets: true,
        sets: ["club.photo"],
      },
      says: "White as paper, and two neat holes. There is not a drop of blood on his collar, or under him, or anywhere. The coat is a size too small. The brown in his hair comes off on a thumb. He is cold, not as a dead man gets cold, but like something out of a drawer, and under the cologne is another smell, sweet and clean. There is a loop of orange thread on one big toe. Whoever this is, he has been dead for a week, and somebody has taken very good care of him.",
      note: "The body at Delirium had been dead for days, and embalmed, and its hair had been dyed. It had an undertaker’s orange thread on one toe. It may not be Roman Deckard at all.",
      hint: "Nobody has looked at that body properly. They have all been too busy with the holes.",
    },
    {
      id: "haggard.tells",
      what: "get Magnus Haggard to open the bathroom door",
      with: "haggard",
      needs: { all: ["body"] },
      roll: { resists: true },
      miss: {
        risk: "Haggard could decide the bathroom is a good place to stay.",
        says: "“Just a minute.” A toothbrush tumbles into the basin. The lock turns once more.",
      },
      says: "The door opens as far as the chain. The headsets are his whole life, says Haggard, and somebody else had them for ninety seconds. He has recorded it. He plays it. “You are a sinner. Do penance. Send ten thousand to the people on this list.” It is a gruff voice, and you can hear a page being turned. At the end somebody else says, away from the microphone, “Was that all right?” The list is eleven bank accounts. They are all ordinary people. It is signed: THE RED KNIGHT.",
      note: "The Red Knight held the club’s headsets to ransom, and wanted the money sent to eleven ordinary families. On the recording there is more than one person, and they sound nervous.",
      hint: "Magnus Haggard is hiding upstairs at Delirium, and he has kept a copy of the message.",
    },
    {
      id: "ash.frees",
      what: "get the bouncers to let go of the kid they have caught",
      at: "club",
      needs: { all: ["kids"], not: FOLLOWED },
      roll: { dv: 15 },
      says: "It takes a look, and a word, and somewhere to put one foot. The bouncer finds that he is holding a cape. The kid is already ten meters off, white hair, big teeth, eyes like saucers. She stops at the bar. She looks at the player for a second. Then she jerks her head: come ON.",
      note: "You got one of the kids away from the bouncers, and they took you with them, down to a place that they call Home.",
      miss: {
        risk: "The bouncers may take hold of you too.",
        says: "“Another vampire?” says the bouncer, and gets hold of the player’s collar as well. There are elbows everywhere.",
      },
    },
    {
      id: "kids.follow",
      what: "go after the kids through the crowd",
      at: "club",
      needs: { all: ["kids"], not: FOLLOWED },
      roll: { dv: 15 },
      says: "Over a table, under a harp, and through somebody else’s funeral. There is a grate in the floor behind the coat check that has been loose for years. They go through it like letters through a slot. The player goes through it like a parcel.",
      note: "You followed the kids out of the club to a place under a deli, which they call Home.",
      miss: {
        risk: "You could lose them at the door.",
        says: "Two hundred people all want the same door. When it clears there is only a cape on the floor, and a smell of kibble.",
      },
      hint: "Five kids in vampire teeth left Delirium by a way that nobody else knows. Somebody who works there must.",
    },
    {
      id: "zero.shows",
      what: "ask Zero Gees where the kids went",
      with: "zero",
      needs: { all: ["kids"], not: FOLLOWED },
      roll: { resists: true },
      miss: {
        risk: "Zero might decide you’d lead trouble right to them.",
        says: "Zero waits until you’ve finished and asks who you think would follow you there. Both of you look at the door.",
      },
      says: "“If you hurt them, baby,” says Zero Gees, “I’ll know what you drink.” She lifts up the mat behind the bar. There is a hatch, and a ladder, and a paper bag with five sandwiches in it that she had not found a way to send down. “Give them that. Under the deli. Knock twice, and then don’t.”",
      note: "Zero Gees told you where the kids live: under Jesse James’ Kosher Deli. They call it Home.",
      hint: "The bartender at Delirium has five straws in one milkshake.",
    },
    {
      id: "law.talks",
      what: "talk Sergeant Boyle out of it",
      with: "boyle",
      needs: { all: ["law"], not: LAWED },
      roll: { resists: true },
      miss: {
        risk: "Boyle might decide you deserve a closer look.",
        says: "Boyle puts away the notebook and takes out a much bigger one. There’s a stamp pad in the back.",
      },
      says: "They ask him who broke the window. Officer Pell looks at the Sergeant’s elbow, which has glass in it. There is a pause. “Go home,” says Boyle. “We’re only collecting. There’s a lady at the Highcourt Plaza pays by the head for anybody who was near her boy, no paperwork.” He says that he will tell her that the player was no trouble. “She won’t thank me.”",
      note: "The police let you go. Lilah Deckard, Roman’s mother, is at the Highcourt Plaza, and is paying them to bring her anybody who was near him.",
    },
    {
      id: "law.pays",
      what: "buy Sergeant Boyle his coffee",
      with: "boyle",
      needs: { all: ["law"], not: LAWED },
      costs: 300,
      says: "“With a pastry,” says Boyle, counting it. He is much nicer now. He tells them all about it. It is the mother, she is up at the Highcourt Plaza, and she pays by the head for anybody who saw her boy. So he gets it at both ends. Officer Pell is studying the ceiling, very red.",
      note: "You paid the police off. Lilah Deckard, Roman’s mother, is at the Highcourt Plaza, and is paying them to bring her anybody who was near him.",
    },

    // Home.
    {
      id: "chores.heat",
      aim: "You get the heat back on and earn the kids’ trust.",
      what: "help them get the heaters going",
      at: "home",
      needs: { not: ["call"] },
      roll: { dv: 13 },
      another: [
        {
          via: "rig",
          plan: {
            label: "Try a single heater on its own.",
            words: "I use my tools to check one heater away from the others.",
          },
          risk: "Everybody might see just how temporary the fix is.",
          says: "The heaters come on. Each one has to be kicked in a different place. A kid writes your name beside the diagram of where to kick.",
          gets: true,
          sets: ["heat.patch"],
        },
        {
          via: "scan",
          plan: {
            label: "Find the draw on the circuit.",
            words: "I check the heaters one at a time with my Techscanner.",
          },
          risk: "The fault could take another circuit with it.",
          says: "A long descending whistle comes from the next room. Somebody had a good score going on that machine.",
        },
      ],
      says: "Nine heaters, no two of them alike, and all of them were thrown away for a reason. It takes three hours and most of a toaster. When the last one comes on, a very small kid comes and stands in front of it with their arms out like a cormorant. After that somebody brings the player a cup of something. It has got sugar in it. Sugar is a big thing, here.",
      note: "You mended the heaters at Home, and the kids have decided that you will do.",
      miss: {
        risk: "You could put the room in the dark.",
        says: "There is a blue flash, and all of the lamps go out. In the dark somebody says, kindly, “That happens to everybody.”",
      },
      hint: "Nobody at Home will talk to somebody who only came to ask questions. There is a great deal down there that wants doing.",
    },
    {
      id: "chores.queue",
      aim: "You help Dave tend to the kids and earn their trust.",
      what: "help Dave with the sick line",
      with: "dave",
      at: "home",
      needs: { not: ["call"] },
      roll: { dv: 13 },
      another: [
        {
          via: "medical",
          plan: {
            label: "See who needs Dave first.",
            words: "I set up triage with Dave at the front of the line.",
          },
          risk: "Dave could end up taking the complaints for you.",
          says: "The line moves and the sick kids get seen. Dave spends the rest of the evening explaining why a cough went ahead of a broken finger.",
          gets: true,
          sets: ["dave.wait"],
        },
        {
          via: "pair",
          plan: {
            label: "Have somebody else keep the line moving.",
            words: "My partner keeps track of the queue while I give Dave a second pair of eyes.",
          },
          risk: "Someone may feel left out.",
          says: "Two strips of paper have the same number. It takes three people to convince the smaller kid that he still gets a turn.",
        },
      ],
      says: "Fifteen of them, sitting on the floor in order of how bad it is, which they worked out for themselves. A cough. A bad foot. One who only wants a bandage because the one in front has got one. Dave does not say a word for two hours. Then he says, “You’re all right,” to the tin.",
      note: "You helped Dave look after the sick kids, and they have decided that you will do.",
      miss: {
        risk: "The line might get ahead of you.",
        says: "The one with the foot yells, and all of the others look at the player. Dave takes over. He is not cross. He moves the player along one, to the coughs.",
      },
    },
    {
      id: "impaler.trusts",
      what: "convince the Impaler that they mean no harm",
      with: "impaler",
      needs: { not: ["call"] },
      roll: { resists: true },
      miss: {
        risk: "A bad answer could make the whole room go quiet.",
        says: "The Impaler listens very carefully, then moves his chair a few inches. Now he’s between you and the little ones.",
      },
      says: "He looks at them for a long time, without blinking, and one of his eyes starts to water. “It’s the contacts,” says the Impaler. He takes the cape off. Under it is a cardigan. “I’m twenty-one in three weeks,” he says, “and then I’ve got to go. That’s the rule. It’s my rule. So I’ve got to get good at knowing who’s all right.”",
      note: "The Impaler has decided to trust you.",
    },
    {
      id: "roman.found",
      what: "ask who the new one is, in the kitchen",
      at: "home",
      needs: { any: TRUSTED },
      says: "He is about twenty-two, in a borrowed jumper, taking the peel off a potato and most of the potato with it. There is a ring on a chain round his neck. He sees them see it. “Ah,” he says. He puts the knife down very carefully. “I’m Rowan. I do the potatoes. I don’t suppose you’d consider that?” He has got brown dye on his cuffs.",
      note: "Roman Deckard is alive. He is hiding at Home, and doing the potatoes.",
      hint: "There is somebody in the kitchen at Home who has never peeled a potato before.",
    },
    {
      id: "roman.why",
      what: "ask Roman why he is dead",
      with: "roman",
      needs: { all: ["roman.found"] },
      says: "It comes out of a tap, says Roman. That is the whole secret of Cactus Water. They did not even boil it. People got sick, and his sister drank it in every single advertisement, out of loyalty, and she got sickest. When she died he said that he would tell. Two days later the brakes went on his car. So he thought: what do you do if somebody wants you dead? You let them have it. The kids got the teeth from some beta test, a hundred eurobucks each. The undertaker was very kind. It was supposed to be FUNNY, he says.",
      note: "Cactus Water is tap water, and it killed people, Roman’s sister Layla among them. He said that he would talk, and somebody tried to kill him, so he faked his own death with the kids’ help and a body from Herschel’s Crematorium.",
      hint: "Roman Deckard went to a great deal of trouble to be found dead. Ask him what for.",
    },
    {
      id: "teeth.learn",
      aim: "Two Thee shows you how to reset the teeth.",
      what: "work out with Two Thee how the teeth come off",
      with: "twothee",
      needs: { any: TRUSTED },
      roll: { dv: 15 },
      another: [
        {
          via: "network",
          plan: {
            label: "Watch the controls answer each other.",
            words: "I compare the timing of the signals in the device log with Two Thee.",
          },
          risk: "The set could send a signal back.",
          says: "Two Thee finds the sequence. An answering light comes on at the other end of the bench. Neither of you plugged that one in.",
          gets: true,
        },
        {
          via: "record",
          plan: {
            label: "Watch the spare set in slow motion.",
            words: "I film the spare teeth in slow motion while Two Thee works the controls.",
          },
          risk: "The test might crack a lens cover.",
          says: "The picture jumps just as the mechanism closes. There’s a new white crescent across the bottom of every frame.",
        },
      ],
      says: "“Yo, so, they’re not teeth,” says Two Thee. “They’re a heater with teeth ON.” It takes one spare set, a spoon, and somebody else’s hearing aid. There is a reset. It is under the tongue, at the back, you hold it down for ten and you do not let go, whatever the person says, or does, or bites. They make the player practice on a grapefruit.",
      note: "Two Thee has shown you how to reset the teeth. Hold down the stud under the tongue, count to ten, and do not let go.",
      miss: {
        risk: "The spare set could snap shut.",
        says: "The spare set goes off like a mousetrap, and takes a bite out of the table. “Okay,” says Two Thee. “Not THAT one.”",
      },
      hint: "Two Thee, at Home, has been wanting to take a set of those teeth to pieces.",
    },

    // Mr. Novak.
    {
      id: "crem.tells",
      what: "ask Herschel who is missing from his shelf",
      with: "herschel",
      roll: { resists: true },
      miss: {
        risk: "Herschel could put the register away.",
        says: "Herschel blots the page. He closes the book, ties it with cotton tape and lays both hands on it.",
      },
      says: "His name is Mr. Novak, says Herschel, and he drives a crane. Nobody came for him. A frightened boy did, and asked if he might borrow him. So Herschel asked Mr. Novak, and sat with him, and thought that on the whole he would find it funny. What troubles him is the other one. A gentleman came the next morning, in a very good coat. He said he was sorry for the boy’s loss, and then he asked if anybody else had lost somebody lately. He had such cold hands. He smelled of limes.",
      note: "The body is a crane driver called Mr. Novak. Herschel lent him to Roman. The next day a well-dressed man who smelled of limes came asking questions, so somebody worked out that Roman is alive.",
      hint: "An orange thread on the toe is how Herschel’s Crematorium looks after its people.",
    },

    // The mother.
    {
      id: "lilah.meet",
      what: "give Lilah Deckard her hour",
      with: "lilah",
      says: "She pours them something, and it is not the water. She does not think that it was them. She has had a letter, after her daughter, and another one tonight, and she puts them side by side on the piano: a red helmet, drawn with a pen. THE RED KNIGHT. She does not know what it wants. It never asks for money. She will pay a thousand on top of whatever they are getting, she says, and get the police off them, and off those children, if they will find it. She says “children” with some difficulty.",
      note: "Lilah Deckard has been getting letters from somebody called the Red Knight since her daughter died. She will pay you a thousand more to find them, and has called off the police.",
      hint: "Roman’s mother is at the Highcourt Plaza, and she has not slept.",
    },
    {
      id: "lilah.water",
      what: "ask Lilah Deckard what is in the bottles",
      with: "lilah",
      needs: { all: ["lilah.meet"] },
      roll: { resists: true },
      miss: {
        risk: "Lilah could have somebody take down every word.",
        says: "She presses a silver button under the table. A very young man comes in carrying two pens. He gives you one.",
      },
      says: "“Water,” says Lilah. Then, a good while later: “It was his idea. My husband’s. He walked out one morning for a paper, and they gave me his desk, and it was all in the drawer. Sixty-one people. I was going to say something. I had a date for it. Then Layla got sick, and if I said it then, I’d have to say that I’d known.” She has turned every bottle on the piano round so that the label faces the wall.",
      note: "Lilah knew that the water had killed sixty-one people, and said nothing. It was her husband Michael who started it. He walked out, and nobody knows where he is.",
      hint: "There are fifty bottles of Cactus Water in Lilah Deckard’s suite, and she has not opened one.",
    },
    {
      id: "lilah.lil",
      what: "ask her who calls her Lil",
      with: "lilah",
      needs: { all: ["lilah.meet", "fever"] },
      says: "She puts down the glass. She puts it down next to the table, and it breaks, and she does not look at it. “Nobody,” says Lilah. “One person. He thought it was funny, because I hated it.” She is quiet for some time. “Did it smell of anything? When it was talking? No. No, how could it.” She has had enough, she says, she is tired. She has written LIMES on the hotel notepad, very small, and is crossing it out.",
      note: "Only one person ever called Lilah “Lil”, and that was her husband, Michael, who vanished. She does not want to think about it.",
      hint: "Whoever spoke through Dave called Lilah Deckard “Lil”. She might know who does that.",
    },
    {
      id: "lilah.told",
      what: "tell Lilah Deckard that her son is alive",
      with: "lilah",
      needs: { all: ["roman.found", "lilah.meet"] },
      says: "She does not say anything. She sits down where there is no chair. “Is he eating?” says Lilah Deckard, from the floor. They tell her about the potatoes. It is quite a long time before she can be got to stop laughing, and it was not all of it laughing.",
      note: "Lilah knows that Roman is alive.",
      hint: "Roman Deckard’s mother thinks that he is dead. You know better.",
    },

    // The shed.
    {
      id: "dave.reset",
      what: "hold down the stud under Dave’s tongue, and count to ten",
      with: "dave",
      at: "dock",
      needs: { all: ["choice", "teeth.learn"], not: ["loose"] },
      roll: { dv: 13 },
      says: "It is not a bit like the grapefruit. Three. Four. He bites, and it is not him, and he is crying, and saying sorry with his eyes. Seven. The loudspeaker has stopped being polite. Nine. There is a click. A set of porcelain teeth drops out onto the floor and goes on snapping there by itself, like a toy.",
      note: "You got the teeth out of Dave.",
      miss: {
        risk: "You’ll get them off, but Dave may bite down first.",
        says: "He bites down at eight, right to the bone. They do not let go. Nine. Ten. There is a click, and the teeth drop out, and quite a lot of the blood on the floor is the player’s.",
        gets: true,
      },
    },
    {
      id: "relay.cut",
      what: "find whatever is telling the teeth what to do, and break it",
      at: "dock",
      needs: { all: ["choice"], not: ["loose"] },
      roll: { dv: 17 },
      says: "It has to be close, and it has to be able to see. It is inside the loudspeaker. It is twelve meters up on a chain, and then it is not up there any more. In the quiet Dave says, “Oh,” in his own voice, and is sick, and says sorry.",
      note: "You broke the thing that was working Dave’s teeth.",
      miss: {
        risk: "Another attempt could hurt Dave.",
        says: "“I wouldn’t,” says the loudspeaker, and Dave screams, and there is a smell of hot pennies. “Try again. I’ve got all night. He hasn’t.”",
      },
      hint: "Something in that shed is telling Dave’s teeth what to do. Two Thee would know how to get them off him.",
    },
    {
      id: "end.dave",
      what: "save Dave, and let Lilah Deckard drink it",
      at: "dock",
      with: "dave",
      needs: { all: ["choice"], not: ["loose"] },
      final: true,
      ends: "dave",
      says: "“Good,” says the loudspeaker. Lilah Deckard looks into the glass. It is perfectly clear. “It’s only water,” she says, to nobody in particular, and she raises it, a very little, to the camera, like a toast.",
    },
    {
      id: "end.lilah",
      what: "save Lilah Deckard, and let Dave go",
      at: "dock",
      with: "lilah",
      needs: { all: ["choice"], not: ["loose"] },
      final: true,
      ends: "lilah",
      says: "The glass goes over, and breaks. “Really?” says the loudspeaker. It sounds interested. Dave nods, as if that was what he would have said too. It does not take as long as they were afraid that it would.",
    },

    // What becomes of it.
    {
      id: "end.home",
      what: "take Dave home",
      with: "dave",
      at: "dock",
      needs: { all: ["clear", "lilah.dead"] },
      final: true,
      ends: "dave",
      says: "He can walk, if somebody else does the steering. He stops in the doorway, and he goes back, and he puts his second coat over her. “She was all ready to,” says Dave. “She looked at me, and she was all ready to.”",
    },
    {
      id: "end.truth",
      what: "have Lilah Deckard say it all to the camera",
      with: "lilah",
      needs: { all: ["clear"] },
      final: true,
      ends: "truth",
      says: "It is still running. She looks at it for a while. Then she picks the bottle up off the floor, and turns the label round to face the front. “My name is Lilah Deckard,” she says. “I run Cactus Water. It comes out of a tap.” She tells them all sixty-one names. She does not have to look them up.",
    },
    {
      id: "end.dead",
      what: "let Roman Deckard stay dead",
      with: "roman",
      needs: { all: ["clear", "roman.found"] },
      final: true,
      ends: "dead",
      says: "“You’d do that?” says Roman. “You’d just not have found me?” He thinks about it. He holds out his hand, and it has got potato on it. “Rowan,” he says. “How do you do.”",
    },
    {
      id: "end.anya",
      what: "tell Anya that you have found Roman, and where",
      with: "anya",
      needs: { all: ["roman.found"] },
      final: true,
      ends: "sold",
      says: "“Oh, thank GOD,” says Anya. There is a man’s voice in the room with her, and she puts her hand over the phone. When she comes back she does not say “y’know” at all. “Where, exactly? Which grate?”",
    },
    {
      id: "end.kids",
      what: "give the kids to Sergeant Boyle",
      with: "boyle",
      needs: { all: ["law"], not: LAWED },
      final: true,
      ends: "kids",
      says: "“Under the DELI,” says Boyle, writing it down. Officer Pell says, “Sarge?” There is no answer. Pell unpins the badge, and puts it on the bar next to a milkshake with five straws in it, and walks out through the broken window.",
    },
  ],

  events: [
    {
      id: "body",
      at: "club",
      when: { all: ["anya.meet"] },
      is: "The scream comes from the second floor. It goes on for longer than the music does. A young man in a good coat is lying on his face under the stage lights. Somebody turns him over, and he is as white as a plate, with two round holes in the side of his neck. “ROMAN!” screams Anya. All over the club people begin to clap.",
      note: "A young man has been found dead at Delirium, with two holes in his neck and no blood in him. Anya says that it is Roman Deckard.",
    },
    {
      id: "kids",
      at: "club",
      when: { all: ["body"], not: FOLLOWED },
      is: "Every agent in the building chimes at once: TEEN VAMPIRES SOUGHT IN DEATH OF WATER HEIR. REWARD. Then two hundred headsets lock, all together, with a clunk, and a voice in each of them starts to talk about sin. In the middle of it five kids in dusty capes are going down the staff stairs, very fast. They have white faces and long teeth. A bouncer has got the last one by the scruff. “GO!” she yells at the others. “I’ll see you at Home!”",
      note: "Five kids in vampire teeth are wanted for it. They ran.",
    },
    {
      id: "law",
      at: "club",
      when: { all: ["kids"], any: ["body.reads", "haggard.tells", "zero.shows"] },
      is: "The front window comes in all at once, and Sergeant Boyle comes in after it, brushing at his elbow. “Would you look at that,” he says. “Somebody’s broken a window. Now I’ve got to come in.” Officer Pell climbs in behind him. The Sergeant looks round two hundred people, takes out his agent, looks at that, and turns it to show the player. It is a picture of the player. WANTED, it says. It was taken about ten minutes ago.",
      note: "The police have come to Delirium, and somebody has sent them your picture.",
      threat: { who: "boyle", over: "resisting, and everybody saw it" },
      until: { any: LAWED },
    },
    {
      id: "fever",
      at: "home",
      when: { any: TRUSTED },
      is: "Dave has stopped in the middle of a bandage. His eyes have gone from brown to red, and there is a snick as his teeth come down. He puts both hands over his mouth. It does not help. “Hello,” says his mouth. It is not Dave’s voice. It is pleasant, and it is not in any hurry. “I have been to see an undertaker. Where’s the boy? No? Then ask Lil. Lil knows what she did.” There is steam coming off the back of his neck. Then it lets him go, and he folds up, and all the kids run to him at once.",
      note: "The Red Knight can work Dave’s teeth from a distance, and can cook him with them. It knows that Roman is alive, and wants him. It said “ask Lil”.",
    },
    {
      id: "call",
      when: { all: ["fever", "lilah.meet"] },
      is: "Two messages come in at once, from two newspapers. DECKARD, LILAH, 50, SUDDENLY, AT DOCK 13. And: DAVE, 20, NO KNOWN FAMILY, AT DOCK 13. They are dated tomorrow. Then there is a third. “One of these is going to be a correction,” it says. “You choose. The rule is that there is only one. Come and see.” It is signed with a little red helmet.",
      note: "The Red Knight has taken Dave and Lilah Deckard to an empty shed at Dock 13, and says that you must choose which of them lives.",
    },
    {
      id: "choice",
      at: "dock",
      is: "“You came,” says the loudspeaker. It is the voice that came out of Dave. “He’s been so patient. Now, she has a glass of her own water. It’s from the first batch. I kept some. If she drinks it, he can go home. If she won’t, he gets warmer. She was all ready to, you know. I thought that somebody ought to have to watch.” Dave’s eyes are red, and running, and fixed on the player. Lilah has got the glass halfway up. “It’s all right,” she says. “I’ve looked. There isn’t another way.”",
      note: "Either Lilah Deckard drinks poisoned water, or the teeth will kill Dave. The Red Knight is watching.",
    },
    {
      id: "masks",
      at: "dock",
      when: { all: ["loose"] },
      is: "There is a silence on the loudspeaker, or what is left of it. “Now that’s a pity,” it says. “I did ask nicely.” Up on the gallery two people in red plastic visors have stood up. One has a camera. The other is doing up his gloves. “Everybody, then,” says the voice.",
      note: "You broke the Red Knight’s rule. It has sent people in to finish everybody.",
      fight: "masks",
    },
  ],

  fights: [
    {
      id: "law",
      who: [{ who: "boyle" }, { who: "pell" }],
      wants: "arrest",
      crowd: "packed",
      at: "club",
      plan: {
        as: { boyle: "cop", pell: "cop" },
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [{ role: "shield", name: "One who was guarding the van" }],
          },
        ],
      },
    },
    {
      id: "masks",
      who: [{ who: "maskone" }, { who: "masktwo" }],
      wants: "kill",
      crowd: "empty",
      at: "dock",
      beside: [{ who: "lilah" }],
      plan: {
        as: { maskone: "heavy", masktwo: "pro", lilah: "minded" },
        goal: [
          {
            kind: "out",
            guard: "lilah",
            says: "Get Lilah Deckard and Dave out of the shed",
            met: "They went out through the side, Dave over the player’s shoulder and Lilah Deckard with no shoes on. Behind them the flares had got into the drums. It went up in the shape of a helmet, near enough, and then in the shape of a shed.",
            hurt: "Lilah Deckard was hit. She said that it was nothing. She said it in her boardroom voice, holding on to a wall.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [{ role: "drone", name: "A drone with a red helmet painted on it" }],
          },
          {
            round: 4,
            warned: 3,
            foes: [
              { role: "gunner", name: "Another red visor" },
              { role: "knifer", name: "And another" },
            ],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["club.photo"] },
      place: {
        spot: "club",
        sight:
          "Your elbow is in the evidence photo under the plexi by the till. Somebody has filled in a name in pencil.",
      },
    },
    {
      when: { any: ["dave.wait"] },
      place: {
        spot: "home",
        sight:
          "A list of who gets seen first is pinned by the door. A broken finger comes up three times.",
      },
      person: {
        who: "dave",
        call: "That kid with the finger wants an apology. Can I get you down here to explain the queue?",
        cost: "Dave took the complaints about the order you saw people in.",
      },
    },
    {
      when: { any: ["heat.patch"] },
      place: {
        spot: "home",
        sight:
          "Every heater has a chalk footprint right where you have to kick it. Your name is under the diagram.",
      },
    },
    {
      endings: ["truth"],
      person: {
        who: "lilah",
        call: "They’ve asked me to watch the tape and mark any corrections. Will you hold the remote?",
      },
    },
    {
      endings: ["dead"],
      person: {
        who: "roman",
        call: "It’s Rowan. We’ve got a whole sack of potatoes to get through. Know how to use a peeler?",
      },
    },
    {
      endings: ["sold"],
      person: {
        who: "impaler",
        call: "I’ve still got your seat saved. Come sit in it and tell me why you gave him up.",
      },
    },
    {
      endings: ["dave"],
      person: {
        who: "dave",
        call: "I’d like to know one thing about her. Can you tell me how close she got?",
      },
    },
    {
      endings: ["lilah"],
      person: {
        who: "impaler",
        call: "I’ve got a birthday coming up on the calendar. I want to tell you whose it was.",
      },
    },
    {
      endings: ["kids"],
      person: {
        who: "zero",
        call: "Know what you’ll have? I can still pour it from memory. Come tell me what happened under the deli.",
      },
    },
    {
      endings: ["truth", "dead", "dave"],
      place: {
        spot: "home",
        sight:
          "A seat has been added to the supper table. The new place has a spoon waiting upside down.",
      },
    },
  ],
  endings: [
    {
      id: "truth",
      title: "Out of a tap",
      over: "Lilah Deckard said it all, on camera, in the rain.",
      news: [
        {
          headline: "It was tap water",
          deck: "Cactus Water is finished. Its chief executive read out sixty-one names on a live feed at two in the morning, and then asked if somebody would be good enough to arrest her. It took them until lunchtime to find anybody who would.",
        },
      ],
      after: [
        {
          when: { all: ["roman.found"] },
          is: "Roman was on the steps when they let her out. She walked straight past him, because of the jumper. Then she stopped.",
        },
        {
          when: { not: ["roman.found"] },
          is: "On the third day a letter came for her with no stamp on it. It had a ring inside, on a chain, and a potato peeling. She has not told anybody. She has been seen to laugh.",
        },
        {
          is: "She spent the money on a building with sixty beds in it, and a boiler. It has no rule about birthdays. The Impaler was twenty-one on Friday, and he has the room by the stairs.",
        },
        {
          when: { any: ["crem.tells"] },
          is: "Mr. Novak went home as well. The kids carried him. There was quite a crowd, for a crane driver.",
        },
        {
          is: "There was one more message, that night. It was only the little helmet, and four words. “That one was mine.” Whoever it is, they are still out there.",
        },
      ],
      pay: [
        {
          when: { all: ["lilah.meet"] },
          flat: 2400,
          says: "Lilah paid all of it, hers and Anya’s. Anya’s number does not work any more.",
        },
        { share: 1, says: "Lilah paid it all." },
      ],
      broker: 2,
      keeps: [
        { when: { not: ["lilah.dead"] }, who: "lilah", by: 3, is: "You would not pick." },
        { who: "dave", by: 3, is: "You held on until ten." },
        { who: "impaler", by: 2, is: "Colin. You can call him Colin." },
        {
          when: { all: ["roman.found"] },
          who: "roman",
          by: 2,
          is: "You gave him his mother back.",
        },
      ],
    },
    {
      id: "dead",
      title: "The late Roman Deckard",
      over: "Roman Deckard is dead. Rowan does the potatoes.",
      after: [
        {
          when: { all: ["lilah.dead"] },
          is: "There were two coffins. He watched it on somebody’s agent, right to the end, and then he went and did the potatoes.",
        },
        {
          is: "They held a very expensive funeral for Mr. Novak, by mistake. Herschel went, and says that he has never known a man to have so many flowers.",
        },
        {
          when: { all: ["lilah.told"], not: ["lilah.dead"] },
          is: "She wore a veil. It was as well, because she kept having to bite it. On Sundays somebody leaves a cake on a grate behind a deli.",
        },
        {
          when: { not: ["lilah.told", "lilah.dead"] },
          is: "His mother stood at the front, very straight, with nobody next to her. He watched it on somebody’s agent. He has asked if you think that he should have told her. He asks quite often.",
        },
        {
          is: "He has got a good deal better at potatoes. He is writing it all down, in the evenings, about the water. It is nearly long enough. He says that he will know when.",
        },
      ],
      pay: [
        {
          when: { all: ["lilah.meet"], not: ["lilah.dead"] },
          flat: 1000,
          says: "Lilah paid you what she had promised. Anya has not been told anything, and has paid you nothing.",
        },
        {
          share: 0.1,
          says: "The kids had a collection. It came to a hundred and forty, in very small change.",
        },
      ],
      broker: 0,
      keeps: [
        { who: "roman", by: 4, is: "You never found him." },
        { who: "impaler", by: 3, is: "You kept Home’s secret." },
        { who: "dave", by: 3, is: "You held on until ten." },
        { when: { all: ["anya.met"] }, who: "anya", by: -1, is: "She does not believe you." },
      ],
      leaves: [
        {
          key: "bathed-limes",
          title: "Somebody is still counting",
          summary:
            "The Red Knight knows that the body was not Roman Deckard, and knows that you know. They are in no hurry. They have always got all night.",
          days: 20,
        },
      ],
    },
    {
      id: "sold",
      title: "Told to ring home",
      over: "You were asked to find Roman Deckard, and you found him.",
      news: [
        {
          headline: "Water heir found dead, again",
          deck: "Roman Deckard, whose murder was reported this week, has been murdered. Police say that this time they are fairly sure. A letter with a red helmet on it was found with the body.",
        },
      ],
      after: [
        {
          is: "A car came for him the next morning. He got in quite willingly. He had been told that it was his father.",
        },
        {
          is: "Home was empty by the time that anybody looked. They had taken everything, even the curtains. Over the way in there was a new rule. It was number six, and it was your name.",
        },
      ],
      pay: [
        {
          share: 1.5,
          says: "Anya paid it all, that same hour, and half as much again. She said that he was so grateful. She did not say who.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "anya", by: 2, is: "You were so helpful." },
        { when: { all: ["impaler.met"] }, who: "impaler", by: -5, is: "He had saved you a seat." },
        {
          when: { all: ["lilah.told"], not: ["lilah.dead"] },
          who: "lilah",
          by: -5,
          is: "You told her that he was eating. Then you sold him.",
        },
      ],
    },
    {
      id: "dave",
      title: "One correction",
      over: "Dave lived. Lilah Deckard did not.",
      news: [
        {
          headline: "Second tragedy for water family",
          deck: "Lilah Deckard has died, days after her son. Cactus Water has called it a private matter. The first edition of one newspaper is said to have had it the night before.",
        },
      ],
      after: [
        {
          when: { all: ["clear"] },
          is: "You had broken the rule, and it had very nearly worked. She had got as far as the door.",
        },
        {
          when: { not: ["clear"] },
          is: "It was not quick. She had told him to look at the player, and not at her, so he did.",
        },
        {
          when: { all: ["roman.found"] },
          is: "Roman had seen it on the feed. He has not peeled anything since. He sits with his back to the wall and turns the ring round.",
        },
        {
          is: "Dave is back on the sick line. He has a new notice up. It says that you do not have to say what is wrong with you if you do not want to.",
        },
      ],
      pay: [
        {
          when: { all: ["clear"] },
          share: 0.5,
          says: "Half of it came from the Highcourt Plaza. She had left it at the desk, in an envelope, before anybody took her anywhere.",
        },
        {
          share: 0.5,
          says: "Half of it came through on its own, with a little red helmet where the name should be. “You were very fair,” it said.",
        },
      ],
      broker: -1,
      keeps: [
        { when: { all: ["clear"] }, who: "dave", by: 3, is: "You held on until ten." },
        {
          when: { not: ["clear"] },
          who: "dave",
          by: 2,
          is: "You chose him. He has never been chosen before. He wishes that you had not had to.",
        },
        { when: { all: ["impaler.met"] }, who: "impaler", by: 2, is: "You brought Dave home." },
        { when: { all: ["roman.found"] }, who: "roman", by: -3, is: "It was his mother." },
      ],
    },
    {
      id: "lilah",
      title: "No known family",
      over: "Lilah Deckard lived. Dave did not.",
      news: [
        {
          headline: "Water boss resigns",
          deck: "Lilah Deckard has stepped down from Cactus Water and has given no reason. She has paid for a stone in Little Europe. It says DAVE, and underneath: HE WAS USEFUL.",
        },
      ],
      after: [
        {
          is: "They all came to it, all sixty. They stood in order of size. Nobody had told them to. Nobody said anything to you at all.",
        },
        {
          when: { all: ["roman.found"] },
          is: "Roman has gone back to her. He says that somebody had better be worth it.",
        },
        {
          is: "The other four had their teeth out, at a good clinic, and she paid. They have moved Home. You do not know where it is now.",
        },
      ],
      pay: [
        {
          when: { all: ["lilah.meet"] },
          flat: 1800,
          says: "She paid you all of it, and could not look at you while she did it.",
        },
        { share: 1, says: "She paid you all of it, and could not look at you while she did it." },
      ],
      broker: 0,
      keeps: [
        { who: "lilah", by: 1, is: "She would not have chosen herself." },
        {
          when: { all: ["impaler.met"] },
          who: "impaler",
          by: -4,
          is: "He knew all of their birthdays.",
        },
      ],
    },
    {
      id: "kids",
      title: "Under the deli",
      over: "You told the police where the kids were.",
      news: [
        {
          headline: "Vampire nest cleared",
          deck: "Sixty minors have been removed from a drain in Little Europe. Five are to be charged. A bartender has been arrested for throwing a stool.",
        },
      ],
      after: [
        {
          is: "The case fell apart in a week. It turned out that the body belonged to a crane driver. By then they had been sent to eleven different places.",
        },
        {
          is: "A young constable has been going round all eleven, in an old coat, with a list of birthdays.",
        },
      ],
      pay: [{ share: 0.8, says: "There was a reward. Boyle had kept some of it back for coffee." }],
      broker: -1,
      keeps: [
        { when: { all: ["zero.met"] }, who: "zero", by: -4, is: "She knows what you drink." },
        { who: "boyle", by: 1, is: "You were no trouble." },
      ],
    },
    {
      id: "late",
      when: { any: ["masks.lost", "masks.left"] },
      title: "Two obituaries",
      over: "Nobody chose, so the Red Knight did. Neither of them came back.",
      news: [
        {
          headline: "Two dead at Dock 13",
          deck: "Water executive Lilah Deckard and an unnamed young man have been found in a burned-out shed on the docks. A red helmet was drawn on the floor. Police say that they have several pictures of a suspect, and that they are all of the same person.",
        },
      ],
      after: [
        {
          when: { any: ["masks.lost", "masks.left"] },
          is: "You woke up on the wet side of the wall. Somebody had pulled you out, and had gone back in for him. It was his cape that was under your head.",
        },
        {
          when: { not: ["masks.lost", "masks.left"] },
          is: "“I did wait,” said the message. “You were busy.”",
        },
        {
          when: { all: ["roman.found"] },
          is: "Roman Deckard has gone. He left the ring on the kitchen table, with the potatoes.",
        },
      ],
      pay: [{ share: 0, says: "Anya’s number does not work any more." }],
      broker: -2,
    },
    {
      id: "quit",
      title: "A missing person at a disco",
      over: "You let it go.",
      after: [
        {
          is: "Anya said that it was fine, y’know, really. She said that she would get somebody who was a bit more of a people person.",
        },
      ],
      pay: [{ share: 0, says: "She let you keep the drink ticket." }],
      broker: -1,
    },
  ],
};
