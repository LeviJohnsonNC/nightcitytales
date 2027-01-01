/** The oldest job in the game, told again: seven people missing round the university, a
 * show with a coffin in it, and a client who is very sorry. New bones under an old coat,
 * house rule from end to end, and none of it playtested. Whoever plays this game should not
 * read on. */
import type { Story } from "./storyTypes";
import { CLEAR, NOTES, OPERA_PEOPLE, OPERA_SPOTS, SAVED, WHERE } from "./operaPeople";

const STUDY =
  "Huntver’s study: a cure for bad blood, paid for by Rocklin Augmentics. Seven volunteers. It worked, and then it left them cold, sick in daylight and unable to live without other people’s blood. Rocklin wrote “close out all samples”.";

export const A_NIGHT_AT_THE_OPERA: Story = {
  id: "story-a-night-at-the-opera",
  title: "A Night at the Opera",
  offer: {
    line: "somebody with a client in a hurry and a story that is all over the news",
    client: "Mr. Harrow",
    clientOrg: "for the Rhinemeyer family",
    introduced: true,
    pitch:
      "“You’ve seen it. Seven gone in five weeks, all from round the university, and the news has started saying ‘vampires’ with a straight face. The last one is Lucy Rhinemeyer, a nursing student. The family has a man called Harrow doing its talking. He wants her found, quietly, by the weekend. Eight hundred. He is on campus now, by the noodle truck.”",
    ask: "Find Lucy Rhinemeyer",
    risk: "Seven people have vanished without anybody seeing a thing. Five of them had tickets to the same show.",
    spot: "campus",
  },
  pays: 800,
  from: { jobs: 1, reputation: 0 },
  was: "night-at-the-opera",
  days: { most: 5, ends: "late" },
  quit: "quit",
  goal: [
    {
      when: { all: ["clear"] },
      short: "Get help for the seven",
      is: "All seven are alive, and none of them will be for long without help. Decide who hears about it.",
    },
    {
      when: { all: ["chapel.see"] },
      short: "Free the seven",
      is: "The seven are under the Union Chapel, and so is the man who took them there. Get them out of his hands.",
    },
    {
      when: { any: WHERE },
      short: "Reach the chapel cellar",
      is: "They are being kept in the cellar of the Union Chapel in South Night City. Get down there.",
    },
    {
      when: { any: [...NOTES, "carm.tells"] },
      short: "Find the missing volunteers",
      is: "It was not vampires. It was Professor Huntver’s study. Find out where he has taken the people who were in it.",
    },
    {
      when: { all: ["harrow.meet"] },
      short: "Find Lucy Rhinemeyer",
      is: "Find Lucy Rhinemeyer. Start with where she lived, who else is missing, and that show at the Symphony Hall.",
    },
    {
      short: "Find Lucy Rhinemeyer",
      is: "The family wants Lucy found quietly. Mr. Harrow speaks for them.",
    },
  ],

  turns: [
    { id: "clear", when: { any: CLEAR } },
    {
      id: "down",
      when: {
        any: ["watch.won", "watch.calm", "watch.talk", "watch.past", "watch.cloak", "watch.again"],
      },
    },
    {
      id: "rocklin.near",
      when: { any: ["harrow.truth", "office.left", "office.lost", "car", "george.seen"] },
    },
    { id: "rocklin.late", when: { from: 4 } },
  ],

  people: OPERA_PEOPLE,
  spots: OPERA_SPOTS,

  steps: [
    // Who is asking.
    {
      id: "harrow.meet",
      what: "hear what Mr. Harrow wants",
      with: "harrow",
      says: "Lucy Rhinemeyer, twenty-two, nursing. She did not come home six nights ago. He has a photograph, a cube number at University Cubes, and a contract with a great deal of small print. The family wants her located. It does not want the police, the news, or a conversation. He will take a call at any hour.",
      note: "Lucy Rhinemeyer, 22, a nursing student, has been gone six nights. She rents a cube at University Cubes. Harrow wants to be told where she is, and nobody else told anything.",
    },
    {
      id: "harrow.press",
      what: "get Mr. Harrow to say who he really works for, or catch him out about the family",
      with: "harrow",
      needs: { all: ["harrow.meet"], not: ["harrow.truth"] },
      roll: { resists: true },
      miss: {
        risk: "He could put you on record for asking.",
        says: "Harrow takes his Agent out. “Start that question again. I want them to hear who asked.” He leaves the recorder running.",
        sets: ["harrow.tape"],
      },
      says: "Asked what Lucy’s mother is called, he takes out a folder and looks it up. It is a Rocklin Augmentics folder. He puts it away again without hurry and says that grief takes people differently.",
      note: "Harrow had to look up Lucy’s mother’s name, and the folder he looked it up in was Rocklin Augmentics’.",
      hint: "Mr. Harrow says that he speaks for the family. Ask him something the family would know.",
    },
    {
      id: "harrow.truth",
      what: "tell Mr. Harrow what they know about the study, and see what he does",
      with: "harrow",
      needs: { any: [...NOTES, "george.meet"] },
      says: "He stops being sorry at once. He is with Rocklin, in Legal. There were seven people in a study that never took place, and it would be convenient for them all to be in one room. Two thousand, on top, for the address. He does not say what for. He asks where the player is standing.",
      note: "Harrow works for Rocklin’s lawyers. He offers 2,000eb for where the seven are, and he now knows how much you know.",
    },

    // The campus.
    {
      id: "campus.board",
      gain: "evidence",
      what: "look at the seven faces on the notice board",
      at: "campus",
      needs: { all: ["harrow.meet"] },
      says: "June Abbott went first, five weeks ago: a music student, cello, a gap in her front teeth. Then one or two a week. Nobody in the pictures looks like anybody else. Under every photocopy is the ghost of an older notice that has been torn down, and it is the same green paper each time.",
      note: "The first to vanish was June Abbott, a music student with a gap in her front teeth. Somebody has been tearing green notices off the board.",
      hint: "There are seven faces up on the notice board at the university. Look at all of them, not just Lucy’s.",
    },
    {
      id: "campus.ask",
      aim: "You find out what the seven missing people have in common.",
      what: "find out from the students what the seven had in common",
      at: "campus",
      needs: { all: ["harrow.meet"] },
      roll: { dv: 13 },
      another: [
        {
          via: "press",
          plan: {
            label: "You can protect a source.",
            words: "I leave a private tip line with the students. I’ll keep names out of print.",
          },
          risk: "Someone might post your number on the public feed.",
          says: "By the time you get back to the truck, your number is on the side of it. The first three calls are all the same kid asking if your fridge is running.",
          sets: ["campus.number"],
        },
        {
          via: "research",
          plan: {
            label: "You still have your research.",
            words: "I check my notes against the campus archives for a connection.",
          },
          risk: "The archive can send a copy of your request to campus security.",
          says: "There it is in the student paper, below a column on cheap eats. The archive sends the page to your Agent and a read receipt to campus security.",
          gets: true,
          sets: ["campus.receipt"],
        },
      ],
      miss: {
        risk: "You could end up in the student alert feed.",
        says: "A chirp goes round the queue. On six screens there’s a picture of you from behind, asking the girl in the yellow jacket a question. She steps out of line.",
        sets: ["campus.alert"],
      },
      says: "Everybody says the Vampyres, because everybody saw it on the news, and five of the seven did go to the show. Half the campus goes to the show. What all seven did, says a girl with a noodle on her chin, was answer the green notice: PAID VOLUNTEERS, 400eb, Dr. A. Huntver, Hematology. She was going to. She missed the bus.",
      note: "Five of the seven had been to the Vampyres’ show. All seven had answered a green notice: “Paid volunteers, 400eb, Dr. A. Huntver, Hematology”.",
      hint: "Ask round the university what those seven had in common, besides a night out.",
    },

    // Where she lived.
    {
      id: "cube.look",
      what: "look round Lucy’s cube",
      at: "cubes",
      says: "Whoever taped that window over could not bear a crack of light. There are three blankets and a coat on the bed, in a building this warm. In the little fridge, behind the milk, is a neat row of hospital blood bags. Three are empty, washed, and folded.",
      note: "Lucy had blacked out her window, piled on blankets, and was keeping hospital blood in her fridge. Some of it was gone.",
      hint: "Look at Lucy’s cube at University Cubes. Look in the fridge.",
    },
    {
      id: "cube.card",
      gain: "evidence",
      what: "search Lucy’s cube for something she would not have wanted found",
      at: "cubes",
      roll: { dv: 13 },
      miss: {
        risk: "The hall camera could catch you taking something.",
        says: "The spine gives way in your hand. A green slip flutters into the hall. The security camera follows your hand all the way down. It gets a clean shot of both sides before you can fold it up.",
        sets: ["cube.seen"],
        gets: true,
      },
      says: "Inside a textbook on wards and how to run them is a green notice for Dr. Huntver’s study. On the back, in her own handwriting, is a list of six names. June Abbott is at the top. There is a tick by every one of them, and a sum: 6 × 50.",
      note: "Lucy had a list of the other six who are missing, all ticked, with “6 × 50” beside it, on the back of a notice for Dr. Huntver’s study.",
      hint: "Lucy was tidy. If she was hiding something, it will be somewhere tidy in that cube.",
    },
    {
      id: "tamsin.tells",
      what: "get Tamsin to say where Lucy’s money was coming from",
      with: "tamsin",
      roll: { resists: true },
      miss: {
        risk: "She might shut you out and warn the floor.",
        says: "Tamsin puts her bowl down. The door slides shut. Then you hear her knock three times on the wall, and somebody knocks back.",
        sets: ["tamsin.warned"],
      },
      says: "It was a blood study. Four hundred for lying down, and fifty more for every friend you brought. Lucy brought six. She paid her rent to the end of term and bought Tamsin a coat. Tamsin tried to get in as well and was turned away for being anemic, and she did not speak to Lucy for a week, and it was that week.",
      note: "Lucy was in Dr. Huntver’s blood study, and was paid 50eb a head for bringing the other six into it. Her neighbor Tamsin was turned away.",
      hint: "Tamsin, in the next cube to Lucy’s, knows more about Lucy’s money than she is saying.",
    },

    // The show.
    {
      id: "hall.paper",
      gain: "evidence",
      what: "look at what the people who broke up the show left behind",
      at: "hall",
      needs: { all: ["opera.over"] },
      says: "A net, a horn, and a paper cone soaked through with grease. Fried onions. Printed round it in red is “CHAPEL STEPS — SIX CARTS — NO FIGHTING”.",
      note: "Whoever came for the girl in the coffin had been eating fried onions from the Chapel Steps in South Night City.",
    },
    {
      id: "hall.costume",
      what: "ask Renfield about the man missing from the cast list",
      with: "renfield",
      needs: { all: ["opera.over"] },
      says: "There is a name inked out on every program: Lord Ruthven. He joined them a year ago, a professor, very old school, wonderful hands. He never took the cloak off. In the end he would not answer to anything else. The Master knows. Renfield is not supposed to have said.",
      note: "The Vampyres had a member they do not talk about: “Lord Ruthven”, a professor who stopped taking the costume off.",
      hint: "Renfield, at the Symphony Hall, has been inking a name out of the programs.",
    },
    {
      id: "carm.tells",
      what: "get Carmilla to say who she really is and what is wrong with her",
      with: "carm",
      needs: { all: ["opera.over"] },
      roll: { resists: true },
      miss: {
        risk: "Carmilla may think you came for a story to tell your friends.",
        says: "She gives you her stage name, very slowly, then offers to spell it. The smile stays exactly where she put it.",
      },
      says: "Her name is June Abbott. She answered a notice for four hundred. A month later she could not get warm, and then the sun hurt, and then one night she was standing over her roommate with no idea how she had got there. The professor took her in, and she ran. She does not think that he is wicked. She thinks he is ill, the same as she is, and further along.",
      note: "Carmilla is June Abbott, the first to vanish. Dr. Huntver’s study made her ill: cold, sick in daylight, and hungry for blood. He has the same thing, and is worse.",
      hint: "Carmilla is not wearing makeup. Ask her about that somewhere quiet.",
    },
    {
      id: "carm.where",
      what: "ask her what she remembers about where he kept her",
      with: "carm",
      needs: { all: ["carm.tells"], not: ["down", ...WHERE] },
      says: "Stone steps, going round. Candles, and behind the candles somewhere as bright as a hospital. All day long there were feet overhead and a smell of onions frying, and it drove her nearly mad, because it did not smell of food any more. On Sundays somebody up there preached about the harvest.",
      note: "He kept June in a cellar under a church, with onions frying above it: under the Union Chapel in South Night City.",
      hint: "June was in that cellar for days before she ran. Ask her what she could hear.",
    },
    {
      id: "noodles.order",
      what: "find out what Renfield is doing in the noodle queue",
      with: "renfield",
      needs: { all: ["noodles"] },
      says: "He lifts the dark glasses, looks both ways, and presents a black envelope on a noodle tray. The Master requests the pleasure of their company at the Symphony Hall, tonight, alone. There is a matter of a monster. Would they mind paying for the noodles? He has come out without any money.",
      note: "The Master of the Philharmonic Vampyres wants to see you at the Symphony Hall. He says that it is about a monster.",
    },
    {
      id: "master.tells",
      what: "get the Master to say what he knows",
      with: "master",
      needs: { all: ["noodles.order"] },
      says: "He does the voice for about a minute, and then he stops, and he is a man called Morris from Heywood. Professor Huntver paid for their roof. He came to the parties, he was lonely, and they gave him a cloak and a name to wear. In the spring he bit a stagehand. They put him out, and told nobody. Then young June turned up at the stage door, shaking. He is under the Union Chapel. Morris has known for a week.",
      note: "The Master: “Lord Ruthven” is Professor Alden Huntver, and he is under the Union Chapel in South Night City. The Vampyres put him out in the spring and told nobody.",
      hint: "The Master of the Vampyres has been trying to work himself up to telling you something.",
    },
    {
      id: "master.cloak",
      what: "ask the Master for something that would get them past whoever keeps the door there",
      with: "master",
      at: "hall",
      needs: { all: ["master.tells"], not: ["down"] },
      says: "There were always two of every costume, in case of soup. Lord Ruthven’s second cloak is black velvet lined with red, and it smells of mothballs and a very good cologne. He fastens it on the player himself. He says that shoulders are everything.",
      note: "You have Lord Ruthven’s second cloak. In poor light it might be all that anybody looks at.",
    },

    // His office.
    {
      id: "office.go",
      what: "go up to Professor Huntver’s office",
      at: "office",
      says: "The notes on the door go from “Is there class today?” to “Please, are you all right?” It is standing open.",
    },
    {
      id: "office.notes",
      gain: "evidence",
      what: "read what was on the professor’s computer",
      at: "office",
      needs: { any: ["office.done", "office.calm"] },
      says: "He had been working on a cure for thin, bad blood, with his own as the first sample, and Rocklin Augmentics paid for all of it. It worked. Then it went on working. Seven volunteers, seven charts, getting colder every week. He told Rocklin so in eleven letters. The answer to the last one is a single line: “Close out all samples.” That was the week June Abbott vanished. He had gone to fetch them before anybody else did.",
      note: STUDY,
      hint: "The professor’s files are still on that machine in his office.",
    },
    {
      id: "office.ash",
      gain: "evidence",
      what: "put the shredded paper back together",
      at: "office",
      needs: { all: ["office.over"], not: ["office.done", "office.calm"] },
      says: "It takes a long time and most of a roll of tape. Seven charts, each one colder than the last. A letterhead: Rocklin Augmentics. One strip that is whole, because it was so short: “Close out all samples.” He had gone to fetch them before anybody else did.",
      note: STUDY,
      hint: "They shredded the professor’s files, but they did not have time to take the bags away.",
    },
    {
      id: "office.jars",
      aim: "You get inside the fridge and find a lead on Huntver.",
      what: "get into the little locked fridge",
      at: "office",
      needs: { all: ["office.over"] },
      roll: { dv: 13 },
      another: [
        {
          via: "picks",
          plan: {
            label: "You can work by touch.",
            words: "I use my Lock Picking Set to feel for the pins in the lock.",
          },
          risk: "A snapped pick could give away the break-in.",
          says: "The tip comes off inside the lock. Half a centimeter of steel sticks out of the keyhole.",
        },
        {
          via: "partner",
          plan: {
            label: "Take the door off together.",
            words: "I ask {partner} to hold the latch while I take the hinges off.",
          },
          risk: "Your partner could get caught on camera helping you.",
          says: "The door comes off. In the dark glass behind it you see a green square snap into focus around your partner’s face.",
          sets: ["office.print"],
          gets: true,
        },
        {
          via: "tool",
          plan: {
            label: "Go through the rivets.",
            words: "I drill through the rivets with my Tool Hand.",
          },
          risk: "Drilling through the casing could ruin the evidence.",
          says: "A jet of coolant whites out the glass. You pull back before the bit goes through a second wall. The drill mark is plain to see.",
        },
      ],
      miss: {
        risk: "Forcing it could trip the fridge alarm.",
        says: "A red light starts blinking over the seal. A little thermal printer spits out the time and the words TAMPER ATTEMPT.",
        sets: ["office.alarm"],
      },
      says: "Eight racks of little glass tubes, each with a name on it. The eighth name is his own, and that one goes back a year further than the rest. Somebody has been keeping the tubes upright in a paper cone that says “CHAPEL STEPS”. It has had onions in it.",
      note: "Huntver tested it on himself first, a year before anybody else. He has been eating at the Chapel Steps in South Night City.",
      hint: "There is a small locked fridge in the professor’s office. Whoever was clearing up had not got to it.",
    },
    {
      id: "office.photo",
      gain: "evidence",
      what: "look at the framed picture on his desk",
      at: "office",
      needs: { all: ["office.over"] },
      says: "Barbara Dahl, who reads the news on Network 54, signed. The student papers would make a great deal of that. Behind it in the frame is a letter in her own hand: “They have taken it off me. I’m so sorry. Go to somebody braver. B.”",
      note: "Barbara Dahl of Network 54 had the story of Huntver’s study, and it was taken off her. She drinks at The Studio Audience in New Westbrook.",
      hint: "There is a signed picture on the professor’s desk. It is not what it looks like.",
    },

    // Her father.
    {
      id: "george.meet",
      what: "ask George Rhinemeyer about his daughter, and who he has hired",
      with: "george",
      says: "He has not hired anybody. Legal told him that it was in hand. He has never spoken to a Mr. Harrow. He told Lucy about the study himself, over dinner: a friend at the company had said that it was vitamins, and she was short for the rent. He says that twice.",
      note: "Lucy’s father never hired anybody. Rocklin did. It was he who told Lucy about the study, and he had been told that it was vitamins.",
      hint: "Lucy’s father lives at the Rocklin Innovation Hub in New Westbrook. Ask him what he thinks of Mr. Harrow.",
    },
    {
      id: "george.cure",
      what: "ask George whether what was done to them can be undone",
      with: "george",
      needs: { all: ["george.meet"], any: [...NOTES, "carm.tells"] },
      roll: { dv: 13 },
      says: "He reads it standing up. It is only a pump that will not switch off, he says. He designs pumps. Rocklin made something to stop it, months ago, and did not send it, because sending it would have been admitting to something. It is in a cold store two floors below his flat. He goes and gets his coat.",
      note: "Rocklin has had a cure for months. George Rhinemeyer is taking it out of the building in a cold case, and will bring it when he is called.",
      hint: "George Rhinemeyer builds hearts for a living. Show him what is wrong with them.",
      miss: {
        risk: "He can get it out. Security might have his picture by then.",
        gets: true,
        sets: ["george.seen"],
        says: "He gets it, and an alarm goes off behind him. Somebody at Rocklin will be looking at pictures of him with a cold case under his coat.",
      },
    },

    // The news.
    {
      id: "barbara.tells",
      what: "ask Barbara Dahl about the professor",
      with: "barbara",
      says: "He wrote to her in the spring: a drug company, a study, people getting ill. She had it cut and ready. Then Rocklin bought every advertisement on the six o’clock for a year, and somebody upstairs told her that it needed more work. Last week she was handed a script that said “vampires”, and she read it out.",
      note: "Barbara Dahl had the story of the study in the spring, and Network 54 killed it for Rocklin’s advertising. It was Rocklin that wanted the word “vampires” on the news.",
      hint: "Barbara Dahl is in the corner booth at The Studio Audience after the late news.",
    },
    {
      id: "barbara.comes",
      what: "talk Barbara Dahl into putting it on the air",
      with: "barbara",
      needs: { all: ["barbara.tells"], any: [...NOTES, "carm.tells", "george.meet"] },
      roll: { resists: true },
      miss: {
        risk: "She could decide you haven’t got enough to go on air.",
        says: "Barbara turns a coaster over and writes down what she could prove in court. She has room left for a phone number.",
      },
      says: "She looks up at herself on the screen over the bar for a while. She says that there is a rig in the archive that goes out live and cannot be switched off from upstairs, because everybody upstairs has forgotten it exists. She will want faces, and she will want them to have said yes.",
      note: "Barbara Dahl will come with a camera nobody can switch off, once there is somebody to point it at.",
      hint: "Barbara Dahl would run it if somebody put enough of it in front of her.",
    },

    // The steps.
    {
      id: "carts.ask",
      what: "get Auntie Peg to say who comes out of that door",
      with: "onion",
      roll: { resists: true },
      miss: {
        risk: "You may have to ask in front of the whole queue.",
        says: "Peg turns the burner off to hear you better. By the time she’s answered, the spoons have stopped scraping all the way down the steps.",
        sets: ["carts.heard"],
        gets: true,
      },
      says: "An old gentleman with white hair and doctor’s hands, every night at closing. He buys six bowls of broth and nothing for himself. He says please. The ones who go in with the big sacks do not say please, and the sacks are not empty, and she would like that to stop. The door is behind the third cart. It is never locked.",
      note: "An old man with white hair and a doctor’s hands buys six bowls of broth every night and takes them down under the Union Chapel. Others take people down in sacks.",
      hint: "Auntie Peg’s cart on the Chapel Steps looks straight at the chapel door.",
    },
    {
      id: "carts.watch",
      aim: "You see who uses the chapel entrance and how they get in.",
      what: "sit on the Chapel Steps and watch those boarded-up doors",
      at: "steps",
      roll: { dv: 13 },
      another: [
        {
          via: "distance",
          plan: {
            label: "Watch from farther away.",
            words: "I cross the street and use my {lens} to watch the doors from cover.",
          },
          risk: "The glass could catch the light and give away your new position.",
          says: "A neon sign pops on behind you. A second later the mirror flashes pink in answer, and somebody draws the blinds.",
        },
      ],
      miss: {
        risk: "Somebody could spot you watching the door.",
        says: "A hand reaches through the boards and angles a little mirror until your face sits square in it. The hand stays there.",
        sets: ["carts.mirror"],
      },
      says: "It takes two bowls. Then a big man in face paint goes round behind the third cart with a sack over his shoulder, and the boards swing in as if they had been oiled. The sack has a boot sticking out of it, and the boot is kicking.",
      note: "People are being carried down under the Union Chapel in sacks, through a door behind the third cart.",
      hint: "Get a bowl of something on the Chapel Steps and keep an eye on the doors.",
    },

    // The stair.
    {
      id: "watch.talk",
      what: "talk Bell into letting them down",
      with: "bell",
      needs: { all: ["watch"], not: ["down", "watch.over"] },
      roll: { resists: true },
      miss: {
        risk: "She could let the people downstairs know you’re here.",
        says: "Bell keeps a boot on the top stair. She brings her wrist up to her mouth. “We’ve got company.”",
        sets: ["watch.called"],
      },
      says: "She thinks about it for a long time. Nobody has ever told her what the sacks are for. She stands to one side. If the player finds out, she says, she would like to be told, love.",
      note: "Bell let you by. She has asked to be told what is really going on down there.",
    },
    {
      id: "watch.past",
      gain: "access",
      what: "find some other way down, or slip by her",
      at: "chapel",
      needs: { all: ["watch"], not: ["down", "watch.over"] },
      roll: { dv: 15 },
      miss: {
        risk: "One noise could draw the watch to your hiding place.",
        says: "A pebble rattles all the way down. The light stops moving. Someone’s listening for the next one.",
      },
      says: "The coal chute is the width of a coffin and comes out behind the old boiler. Nobody has thought about it in forty years.",
      note: "You got down into the cellar without anybody seeing.",
    },
    {
      id: "watch.cloak",
      gain: "access",
      what: "walk straight past her in Lord Ruthven’s cloak",
      at: "chapel",
      needs: { all: ["watch", "master.cloak"], not: ["down", "watch.over"] },
      says: "She gets up off her stool and bows, with difficulty. She holds the candle for them. “Mind the fourth step, my lord,” she says.",
      note: "In the right cloak, nobody looks at the face.",
    },
    {
      id: "watch.again",
      what: "try the stair again now that nobody is expecting them back",
      at: "chapel",
      needs: { any: ["watch.lost", "watch.left"], not: ["down"] },
      says: "The stool at the top is empty and there is a card game going on in the vestry. They have seen the player off once, and that was tonight’s excitement.",
      note: "They were not expecting you to come back.",
    },

    // The cellar.
    {
      id: "chapel.see",
      what: "look round the cellar",
      at: "chapel",
      needs: { all: ["down"] },
      says: "The shapes along the wall are people, hung up by the wrists, with a tube in each arm. They are gangers, all of them. Eight have been dead for some time. The tubes run through the curtain into the white room, where the students who went missing lie under blankets with charts at their feet, being looked after very well.",
      note: "Huntver has been keeping the seven alive on blood out of gangers hung up along the wall. Eight of those are dead.",
    },
    {
      id: "ott.down",
      what: "cut down the one who is still breathing",
      at: "chapel",
      with: "ott",
      needs: { all: ["chapel.see"] },
      says: "He weighs nothing. He says, “Four thousand and six,” and then he says thank you.",
      note: "You cut Ott down from the wall alive.",
    },
    {
      id: "lucy.meet",
      what: "tell Lucy Rhinemeyer that they have come for her",
      with: "lucy",
      needs: { all: ["down"] },
      says: "She says to keep their voice down, there are people asleep. Nobody took her. The professor came in the night when she could not get up off the floor, and he carried her. The others are too ill to walk up those steps. She is not leaving them here, so whatever the player has in mind, it had better be for all of them.",
      note: "Lucy was not kidnapped. She came with Huntver because she was dying, and she will not leave without the others.",
    },
    {
      id: "lucy.owns",
      what: "ask Lucy about the list of names, or about where the blood comes from",
      with: "lucy",
      needs: { all: ["lucy.meet"], any: ["cube.card", "tamsin.tells", "chapel.see"] },
      roll: { resists: true },
      miss: {
        risk: "She might stop talking to keep the others out of it.",
        says: "Lucy draws a curtain and checks the gap at the bottom. “They can hear you.” She won’t go any further.",
      },
      says: "Fifty a head. She had thought she was doing them a favor. And yes, she knows what is on the other side of the curtain. She has known for four days. She changes the drips, and she does not go in there. She sits down on the end of a bed. Then she gets up again and says that it stops tonight.",
      note: "Lucy recruited the others, and she knows about the people on the wall. She says that it stops tonight.",
      hint: "Lucy keeps that curtain closed very carefully. Ask her why.",
    },
    {
      id: "huntver.lucy",
      what: "let Lucy be the one to tell him",
      with: "lucy",
      needs: { all: ["ruthven", "lucy.owns"], not: ["huntver.angry", "clear"] },
      sets: ["huntver.yields"],
      says: "She walks up to Lord Ruthven, who is seven feet tall, and holds out her hand for the needle. “Doctor,” she says. “You’re tired. Sit down.” Nobody has called him that in months. He looks at the needle. He sits down.",
      note: "Lucy talked the professor down. He has given himself up.",
    },
    {
      id: "huntver.notes",
      what: "read the professor his own notes, or ask him a question about blood",
      with: "huntver",
      needs: { all: ["ruthven"], any: [...NOTES, "office.jars"], not: ["huntver.angry", "clear"] },
      roll: { dv: 13 },
      sets: ["huntver.yields"],
      says: "“No,” says Lord Ruthven, “no, that’s the old figure,” and goes on, in a different voice, for nearly a minute. Then he hears himself. He takes the cloak off and looks at the lining. “Oh dear,” says Alden Huntver. “How many was it?”",
      note: "The professor came back to himself, and gave himself up.",
      miss: {
        risk: "The question could give away where you’ve been.",
        sets: ["huntver.angry"],
        says: "“You have been in my study,” he says, and the lecturer is gone from his voice as if somebody had shut a door on him.",
      },
    },
    {
      id: "huntver.talk",
      what: "talk to Alden Huntver, and not to the cloak",
      with: "huntver",
      needs: { all: ["ruthven"], not: ["huntver.angry", "clear"] },
      roll: { resists: true },
      sets: ["huntver.yields"],
      says: "It takes a long time to find him. He is in there, quite a way down. He asks if they are all still alive, all seven, and when the player says yes he lets go of the pew, and there are the marks of his fingers in it.",
      note: "The professor came back to himself, and gave himself up.",
      miss: {
        risk: "He might retreat further into the part.",
        sets: ["huntver.angry"],
        says: "“There is nobody here of that name,” he says.",
      },
    },
    {
      id: "huntver.dare",
      what: "tell him that he is not having them, and start unhooking the drips",
      at: "chapel",
      needs: { all: ["ruthven"], not: ["huntver.angry", "clear"] },
      sets: ["huntver.angry"],
      says: "He watches the first needle come out. The sound he makes is not theatrical at all.",
    },

    // Rocklin.
    {
      id: "vans.air",
      what: "have Barbara Dahl turn her light on",
      with: "barbara",
      needs: { all: ["vans", "barbara.comes"], not: ["vans.over"] },
      says: "“Good evening,” says Barbara Dahl, in the voice the whole city falls asleep to, and the little light on her shoulder goes red. “I’m live, by the way.” Sorrel Vane looks at the light, and at the bags. She says that they seem to have the wrong address.",
      note: "Rocklin’s people left when they saw that they were on the air.",
    },
    {
      id: "vans.talk",
      what: "make Sorrel Vane look at who is in the beds",
      with: "vane",
      needs: { all: ["vans"], not: ["vans.over"] },
      roll: { resists: true },
      miss: {
        risk: "Vane could make this an official visit.",
        says: "Vane switches on the body camera and says the time out loud. The little red light faces you.",
      },
      says: "She reads one chart, and then the next one. The third girl has a university scarf on, and so does somebody at home. She puts the folder back in her coat. They got here, she says, and the place was empty. Everybody had better make sure that it is, by the time she has finished writing that down.",
      note: "Vane has told Rocklin that the cellar was empty. It had better be, soon.",
    },

    // What becomes of them.
    {
      id: "end.air",
      what: "put all seven of them on the air with Barbara Dahl, names and faces",
      with: "barbara",
      at: "chapel",
      needs: { all: ["clear", "barbara.comes"] },
      final: true,
      ends: "aired",
      says: "She asks each of them first. All seven say yes. Lucy goes last, and tells the part about the fifty eddies.",
    },
    {
      id: "end.cure",
      what: "let George Rhinemeyer give them what is in the cold case, and nobody say a word",
      with: "george",
      at: "chapel",
      needs: { all: ["clear", "george.cure"] },
      final: true,
      ends: "cured",
      says: "He is very good with needles and very bad at the rest of it. He does Lucy last. She has to tell him that he can let go of her hand.",
    },
    {
      id: "end.patrons",
      what: "ask the Master to take the seven in, and to feed them honestly",
      with: "master",
      needs: { all: ["clear", "master.tells"] },
      final: true,
      ends: "patrons",
      says: "There is a silence on the line. Then the accent comes back, all of it, every r. “Forty Vampyres,” says the Master, “and a full house on Saturdays. My dear friend. We shall have a blood drive.”",
    },
    {
      id: "end.hospital",
      what: "get all seven to an ordinary hospital and leave them there",
      at: "chapel",
      needs: { all: ["clear"] },
      final: true,
      ends: "hospital",
      says: "It takes three trips and one of the food carts. Auntie Peg pushes.",
    },
    {
      id: "end.harrow",
      what: "give Mr. Harrow the address",
      with: "harrow",
      needs: { all: ["harrow.meet"], any: WHERE },
      final: true,
      ends: "signed",
      says: "He writes it down, and reads it back. He says that the family will be very grateful. He thinks that is all.",
    },
  ],

  events: [
    {
      id: "vans",
      at: "chapel",
      when: { all: ["clear"], any: ["rocklin.near", "rocklin.late"] },
      is: "There are tires on the gravel over their heads, more than one set, and doors, and no voices. Three people come down the stair with their weapons low and their faces covered. The first pulls hers down. “I’m Sorrel,” she says. “This’ll go easier if everybody stays in bed.” She has a folder with seven photographs in it, and one with nobody’s.",
      note: "Rocklin has sent a team to the chapel to make sure that there was never any study.",
      threat: { who: "vane", over: "getting between her and the beds" },
      until: { any: ["vans.over", "vans.air", "vans.talk"] },
    },
    {
      id: "ruthven.turns",
      at: "chapel",
      when: { all: ["huntver.angry"], not: ["ruthven.over", "huntver.yields"] },
      is: "Lord Ruthven rises, without bending his knees, up out of the candles and on to the back of a pew. He has steel to the hip and he has not slept since the spring. “You came into my house,” he says, “and you frightened my children.” Every candle on that side of the room goes out. Over the white beds the big surgical lamps are switched off at the wall, and he is keeping well away from the switch.",
      fight: "ruthven",
    },
    {
      id: "ruthven",
      at: "chapel",
      when: { all: ["chapel.see", "lucy.meet"], not: ["clear"] },
      is: "The candles lean over, all together. An old man in a black cloak is standing on the bottom stair with a cardboard tray of soup. He is a great deal too tall. He puts the tray down with care. “Child,” he says to Lucy, “we have a guest,” and then, to the player, in a much smaller voice, “They mustn’t be moved, you know. Not at this stage.”",
      note: "Professor Huntver came home while you were in the cellar.",
      threat: { who: "huntver", over: "touching any of the seven" },
      until: { any: ["huntver.angry", "clear", "ruthven.over"] },
    },
    {
      id: "watch",
      at: "chapel",
      when: { not: ["down"] },
      is: "Behind the font a stair goes down, with a candle on every step. A very large woman with a white mohawk is sitting at the head of it, on a stool that is suffering. “Sorry, love,” she says. “There’s poorly people down there.”",
      threat: { who: "bell", over: "trying to get by her on the stair" },
      until: { any: ["down", "watch.over"] },
    },
    {
      id: "opera",
      at: "hall",
      when: { all: ["harrow.meet"] },
      is: "The lights go down. On stage a coffin opens, and a very pale girl sits up in it and looks at the house as if she would like to apologize. Then the doors at the back bang open, and down the aisle comes a man in clown paint with a net, a giant in a monk’s robe, and somebody with a bucket. The audience claps. “There she is,” the Clown says, delighted. “Doctor wants you home, sweetheart.” The girl has stopped acting. The people in the front row are still clapping.",
      note: "Three gangers broke into the show at the Symphony Hall to take the girl who plays Carmilla. One of them said that the doctor wanted her home.",
      fight: "opera",
    },
    {
      id: "office",
      at: "office",
      when: { all: ["office.go"] },
      is: "Two men in Rocklin Augmentics windbreakers are clearing the professor out. One is feeding a shredder. The other is standing in front of a computer, and on the screen behind him a bar is filling up: ERASING, 40%. “Facilities,” says the one with the shredder. He looks at the player, and at the door, and sighs, and puts down his list.",
      note: "Rocklin Augmentics sent two men to wipe Professor Huntver’s files.",
      fight: "office",
    },
    {
      id: "noodles",
      at: "campus",
      when: { all: ["opera.over"], not: ["down"] },
      is: "The queue at the noodle truck has a gap in it. In the gap stands a thin young man in dark glasses and an opera cape, holding a tray and looking hard at the menu. He sees the player and gives a tiny bow. Then he remembers that he is in disguise, and looks at the menu again.",
      note: "Renfield, from the Symphony Hall, is in the noodle queue at the university, in what he thinks is a disguise.",
    },
    {
      id: "car",
      when: { heat: 2, all: ["harrow.meet"], not: ["harrow.truth", "clear"] },
      is: "A long gray car has pulled in beside the player, and the window comes down two inches. Mr. Harrow hopes that they are well. He could not help noticing how many people they have been to see. He had understood that this was to be a quiet matter. The window goes up again.",
      note: "Harrow is having you followed. Rocklin will know where you go.",
    },
  ],

  fights: [
    {
      id: "opera",
      who: [{ who: "clown" }, { who: "monk" }, { who: "acolyte" }],
      wants: "rob",
      crowd: "packed",
      at: "hall",
      beside: [{ who: "carm" }],
      plan: {
        as: { clown: "tough", monk: "brawler", acolyte: "knifer", carm: "minded" },
        goal: [
          {
            kind: "out",
            guard: "carm",
            says: "Get Carmilla to the way out",
            met: "The doors swung shut behind them, and the applause went on for some time. Carmilla bowed to it, from habit, and then sat down on the floor.",
            hurt: "Carmilla was hurt. She did not bleed the way that people do. It was too slow, and too pale.",
          },
        ],
      },
    },
    {
      id: "office",
      who: [{ who: "cole" }, { who: "brandt" }],
      wants: "beat",
      crowd: "empty",
      at: "office",
      plan: {
        as: { cole: "guard", brandt: "tough" },
        goal: [
          {
            kind: "work",
            rounds: 5,
            says: "Stop the files being erased",
            work: {
              need: 3,
              name: "The professor’s computer",
              near: ["data-term", "terminal", "console", "server-rack", "cabinet"],
            },
            met: "The bar stopped at ninety-one percent. Everything that mattered was in the other nine.",
            missed:
              "The bar filled up, and the screen thanked them. There is still all that paper.",
          },
        ],
      },
    },
    {
      id: "watch",
      who: [{ who: "bell" }, { who: "clown" }, { who: "monk" }],
      wants: "beat",
      crowd: "empty",
      at: "chapel",
      plan: { as: { bell: "brawler", clown: "tough", monk: "brawler" } },
    },
    {
      id: "ruthven",
      who: [{ who: "huntver" }, { when: { not: ["watch.won"] }, who: "monk" }],
      wants: "kill",
      crowd: "few",
      at: "chapel",
      plan: {
        as: { huntver: "chromer", monk: "brawler" },
        goal: [
          {
            kind: "work",
            rounds: 7,
            says: "Get the surgical lamps on",
            work: {
              need: 5,
              name: "The lamp switch",
              near: ["junction-box", "cabinet", "console", "terminal"],
            },
            met: "The lamps came on all at once, white as noon. He folded up on the flagstones with both arms over his eyes, and after that there was only an old man down there, asking somebody to please turn it off.",
            missed:
              "He put his fist through the switch. There would be no light down there now but the candles.",
          },
        ],
        waves: [
          {
            when: { not: ["lucy.owns"] },
            round: 3,
            warned: 2,
            foes: [{ role: "tough", name: "One of the faithful" }],
          },
        ],
      },
    },
    {
      id: "vans",
      who: [{ who: "vane" }, { who: "orlo" }, { who: "pike" }],
      wants: "kill",
      crowd: "few",
      at: "chapel",
      plan: {
        as: { vane: "gunner", orlo: "tough", pike: "guard" },
        goal: [
          {
            kind: "hold",
            rounds: 4,
            says: "Keep them off the beds until the carts hear it",
            met: "There was a noise on the stair like a kitchen falling down it. It was Auntie Peg, and behind her every cook on the Chapel Steps with whatever they had been holding. Vane counted them. Then she whistled, once, and her people went up the other way.",
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["office.print"] },
      place: {
        spot: "office",
        sight:
          "A still of your partner lifting the door sits under a strip of glass at the security desk.",
      },
    },
    {
      when: { any: ["campus.number"] },
      place: {
        spot: "campus",
        sight:
          "Somebody has added a little drawing of a refrigerator beside your number on the truck.",
      },
    },
    {
      when: { any: ["campus.receipt"] },
      place: {
        spot: "campus",
        sight:
          "Your archive request made the bulletin by the turnstiles. The student paper has circled the title in yellow.",
      },
    },
    {
      when: { any: ["campus.alert"] },
      place: {
        spot: "campus",
        sight:
          "The student alert still has your picture. Someone has drawn a question mark on the back of your jacket.",
      },
    },
    {
      when: { any: ["office.alarm"] },
      place: {
        spot: "office",
        sight: "A loop of pink wire holds the fridge shut. A fresh thermal slip hangs off it.",
      },
    },
    {
      when: { any: ["harrow.tape"] },
      place: {
        spot: "campus",
        sight: "Harrow’s recording has made the rounds. Somebody in the queue can do your voice.",
      },
    },
    {
      when: { any: ["cube.seen"] },
      place: {
        spot: "cubes",
        sight:
          "The hall camera over the cubes has a second lens now, pointed straight down at your hands.",
      },
    },
    {
      when: { any: ["tamsin.warned"] },
      place: {
        spot: "cubes",
        sight: "Three knocks travel up the wall as you pass. The last one comes back twice.",
      },
    },
    {
      when: { any: ["carts.mirror"] },
      place: {
        spot: "steps",
        sight:
          "There’s another little mirror under the boards. Between the two of them you can see both ends of the steps.",
      },
    },
    {
      when: { any: ["carts.heard"] },
      place: {
        spot: "steps",
        sight: "The woman at the cart puts a spoon down to hear what you’re asking this time.",
      },
    },
    {
      when: { any: ["watch.called"] },
      place: {
        spot: "chapel",
        sight:
          "There’s a thumb switch on the rail where Bell made the call. A red light comes on when you brush past it.",
      },
    },
    {
      when: { any: ["george.seen"] },
      person: {
        who: "george",
        call: "Rocklin sent over a picture of me with that cold case. Can we talk somewhere without cameras?",
        cost: "George got caught on camera fetching the cure for you.",
      },
    },
    {
      when: { any: ["huntver.angry"] },
      place: {
        spot: "chapel",
        sight: "Somebody has crossed out the professor’s name on the bill in a very straight line.",
      },
    },
    {
      endings: ["aired"],
      place: {
        spot: "campus",
        sight: "Seven names in seven different hands fill the glass of the noticeboard.",
      },
      person: {
        who: "barbara",
        call: "They want to run the interview again. Will you sit with us while we watch it?",
      },
    },
    {
      endings: ["cured"],
      place: {
        spot: "campus",
        sight:
          "The seven applications for medical leave have come down. Somebody has pinned up Monday’s lecture notes instead.",
      },
      person: {
        who: "george",
        call: "I’ve got an empty cold case and a lab key that still works. I could use a second opinion.",
      },
    },
    {
      endings: ["patrons"],
      place: {
        spot: "hall",
        sight: "The Saturday blood drive has a new sign. A biscuit tin holds the door.",
      },
      person: {
        who: "carm",
        call: "There’s a seat going spare on Saturday. Will you sit next to me?",
      },
    },
    {
      endings: ["hospital"],
      person: {
        who: "lucy",
        call: "I’m trying to write a visiting list. Can you help me put a name to somebody?",
      },
    },
    {
      // The personal invitation follows her confidence. If she never
      // opened up, leave the line to the person involved in the ending.
      endings: ["aired", "cured", "patrons"],
      when: { all: ["lucy.owns"] },
      person: {
        who: "lucy",
        call: "I’m getting the others together for a meal. Can I put you down for one?",
      },
    },
  ],
  endings: [
    {
      id: "aired",
      title: "Good evening, Night City",
      over: "All seven of them said their own names on the evening news.",
      news: [
        {
          headline: "“It was never vampires”",
          deck: "Seven missing students turned up live on Network 54, on a channel nobody at Network 54 could find the switch for. Rocklin Augmentics is preparing a statement.",
        },
      ],
      after: [
        {
          is: "Rocklin found the cure it had never heard of, and gave it away in front of cameras by the end of the week. All seven were in the pictures. None of them smiled for it.",
        },
        {
          when: { all: ["george.cure"] },
          is: "By then George Rhinemeyer had already done it, with a cold case and a borrowed chair. The company did not find a way to sack somebody for that.",
        },
        {
          is: "Barbara Dahl was let go the next morning. She has a cardboard sign in the window of an old shop on Copeland, and on it, in felt pen, is “NEWS”.",
        },
        {
          when: { any: ["huntver.yields", "ruthven.calm", "ruthven.won"], not: ["huntver.dead"] },
          is: "Alden Huntver asked to be asked how many it was. He said the names he knew, and that he was sorry about the ones he did not.",
        },
        {
          when: { all: ["ott.down"] },
          is: "Ott was on it too, for eleven seconds. His brother rang the station.",
        },
        {
          when: { not: ["ott.down"] },
          is: "There was somebody still breathing on that wall when the cameras came. By the time anybody noticed, there was not.",
        },
      ],
      pay: [
        {
          when: { all: ["george.meet"] },
          share: 1.25,
          says: "Harrow’s number no longer exists. Lucy’s father paid it himself, and more, in cash, in a Rocklin envelope with the name crossed out.",
        },
        {
          share: 0.75,
          says: "Harrow’s number no longer exists. The seven of them had a whip-round.",
        },
      ],
      broker: 2,
      keeps: [
        { who: "lucy", by: 3, is: "You came for all of them." },
        { who: "barbara", by: 3, is: "You gave her the story back." },
        { when: { any: ["carm.tells"] }, who: "carm", by: 2, is: "You did not flinch." },
        {
          when: { all: ["master.tells"] },
          who: "master",
          by: 1,
          is: "You kept his people’s name out of it.",
        },
      ],
      leaves: [
        {
          key: "opera-rocklin",
          title: "Rocklin’s lawyers have a folder on you",
          summary:
            "You put Rocklin Augmentics on the evening news. A man in gray gloves is said to be asking, politely, what else you do for a living.",
          days: 14,
        },
      ],
    },
    {
      id: "cured",
      title: "Out of hours",
      over: "They were all warm by morning.",
      after: [
        {
          is: "Seven people went back to their classes on a Monday and said that they had been ill. It was more or less true.",
        },
        {
          is: "Rocklin has noticed that a cold store is empty, and has decided not to say what was in it. Its lawyers sent George Rhinemeyer a clock for his thirty years.",
        },
        {
          is: "Nobody has been told that there were eight dead people on that wall. Lucy wrote the names down, the ones there were. She has not decided who to send it to.",
        },
        {
          when: { any: ["huntver.yields", "ruthven.calm", "ruthven.won"], not: ["huntver.dead"] },
          is: "Alden Huntver had the last of it. He is a good deal shorter now, and sleeps. He has asked which police station would be the most convenient.",
        },
        {
          when: { all: ["huntver.dead"] },
          is: "There was a dose left over with the professor’s name on it. George Rhinemeyer poured it down the sink.",
        },
        {
          when: { all: ["ott.down"] },
          is: "Ott has taken the rest of the paint off. He works on the onion cart.",
        },
      ],
      pay: [
        {
          share: 1.25,
          says: "Harrow never rang back. George Rhinemeyer paid it out of thirty years’ savings, and would not hear a word about it.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "lucy", by: 3, is: "You came for all of them." },
        { who: "george", by: 3, is: "You let him be the one to fix it." },
        { when: { any: ["carm.tells"] }, who: "carm", by: 2, is: "You did not flinch." },
      ],
      news: [
        {
          headline: "The missing seven are found",
          deck: "All back in class, all with the flu, says the university. Tickets to the show at the Symphony Hall are half price.",
        },
      ],
    },
    {
      id: "patrons",
      title: "Friends of the opera",
      over: "The Philharmonic Vampyres have taken in seven more.",
      after: [
        {
          is: "There is a blood drive in the foyer of the Symphony Hall every Saturday, with biscuits. It is the longest queue in the University District. Everybody gets a pair of plastic teeth.",
        },
        {
          is: "They will never be able to sit in the sun again, any of them. Lucy runs the ward, in the old green room, and is the only person in the building who can make the Master go to bed.",
        },
        {
          when: { any: ["huntver.yields", "ruthven.calm", "ruthven.won"], not: ["huntver.dead"] },
          is: "There is a small locked room under the stage with good light and a great many books. The professor asked for the lock. He is working on it. He gets a figure wrong now and then, and Lucy checks.",
        },
        {
          when: { all: ["huntver.dead"] },
          is: "They buried Lord Ruthven in the second-best cloak. Quite a few people came. Nobody was sure which of him they were sorry for.",
        },
        {
          is: "Eight people died on that wall, and the show has gone on without a word about it. The Master has started to say something, two or three times, at the curtain.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "Harrow never rang back. The Master paid it out of the night’s takings, in small notes, from a hat.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "master", by: 3, is: "You gave him the chance to do it properly." },
        { who: "lucy", by: 2, is: "You came for all of them." },
        { who: "carm", by: 3, is: "You found her somewhere that she does not have to explain." },
        { who: "renfield", by: 2, is: "He has you down on the list, plus one, forever." },
      ],
      news: [
        {
          headline: "Give generously",
          deck: "The Symphony Hall wants your blood, on Saturdays, from noon. The seven missing students have been found backstage and say that they have joined the company.",
        },
      ],
    },
    {
      id: "hospital",
      title: "Visiting hours",
      over: "Seven beds, in an ordinary ward, under their own names.",
      after: [
        {
          is: "The doctors had never seen anything like it, and wrote that down. Four of the seven got better slowly. Three did not.",
        },
        {
          is: "Lucy Rhinemeyer was one of the four. On the second day a man in gray gloves came to visit, with flowers and something for everybody to sign.",
        },
        {
          when: { all: ["george.meet"] },
          is: "Her father was there before him. George Rhinemeyer sat by that bed for eleven days with his badge in his pocket, and nobody from Rocklin got past the chair.",
        },
        {
          when: { any: [...NOTES] },
          is: "You gave the doctors what you had from the professor’s office. They said that it was probably what saved the four.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "Harrow paid. She had been located, he said, and that was what the contract asked for. He did not say thank you.",
        },
      ],
      broker: 1,
      keeps: [
        {
          who: "lucy",
          by: 1,
          is: "You came for all of them. It was not your fault about the rest.",
        },
      ],
      news: [
        {
          headline: "Seven found",
          deck: "The missing students are in the hospital with what the university calls a virus. Three are poorly.",
        },
      ],
    },
    {
      id: "signed",
      when: { any: ["vans.lost", "vans.left"] },
      title: "No study took place",
      over: "Rocklin got to all seven of them first.",
      after: [
        {
          is: "The cellar under the Union Chapel smells of bleach. The carts on the steps have all moved two along, without discussing it.",
        },
        {
          when: { all: ["george.meet"] },
          is: "George Rhinemeyer was told that she had gone abroad. He asked the name of the country. He has asked every day since.",
        },
        {
          when: { all: ["tamsin.tells"] },
          is: "Tamsin still knocks on the wall sometimes. The cube next door has been let.",
        },
        {
          is: "The faces came down off the notice board one at a time. There is a new notice up. It is blue.",
        },
      ],
      pay: [
        {
          when: { any: ["vans.lost", "vans.left"] },
          share: 0,
          says: "Nobody paid you. Nobody at Rocklin had ever heard of you.",
        },
        {
          when: { all: ["harrow.truth"] },
          share: 3.5,
          says: "Harrow paid all of it, and the two thousand on top. It came with a receipt for something else.",
        },
        { share: 1, says: "Harrow paid what he promised, the same afternoon." },
      ],
      broker: 0,
      news: [
        {
          headline: "Vampires: who’s next?",
          deck: "No sign of the seven. The Symphony Hall has added a second show.",
        },
      ],
    },
    {
      id: "gone",
      when: { any: ["ruthven.lost", "ruthven.left"] },
      title: "A pint short",
      over: "By the time you could stand, he had moved them.",
      after: [
        {
          when: { all: ["ruthven.lost"] },
          is: "You woke on the Chapel Steps with a blanket round you and a neat square of cotton taped inside your elbow. Somebody had left a bowl of soup.",
        },
        {
          when: { all: ["ruthven.left"] },
          is: "You got out. When you went back with a light there were six empty camp beds down there, made up with hospital corners.",
        },
        {
          is: "One postcard came for Tamsin, with no stamp. “Warm enough. Don’t look. L.”",
        },
        {
          when: { any: SAVED },
          is: "June Abbott is still in the show. She is very good. She does not go out by the stage door any more.",
        },
      ],
      pay: [
        {
          share: 0.25,
          says: "Harrow paid for the days. He wanted to know, several times, which cellar.",
        },
      ],
      broker: -1,
      leaves: [
        {
          key: "opera-ruthven",
          title: "Lord Ruthven is still out there",
          summary:
            "Professor Huntver got away with the people he took, and they still have to eat. A Bozo went missing from the Glen last night.",
          who: "huntver",
          days: 14,
        },
      ],
      news: [
        {
          headline: "Vampires: now they’re moving house",
          deck: "Six camp beds and a great deal of candle wax found under a church in South Night City.",
        },
      ],
    },
    {
      id: "late",
      title: "Seven chairs",
      over: "Nobody got to them in time.",
      after: [
        {
          is: "Rocklin found the place on its own in the end. Two vans, an hour before dawn. The people with the food carts say that they did not see anything, and one of them will not sell onions any more.",
        },
        {
          is: "The university left seven chairs empty at the end of term. By the spring they needed them back.",
        },
        {
          when: { any: SAVED },
          is: "June Abbott went back to look for the others, by herself. She is not in the show now.",
        },
      ],
      pay: [
        { share: 0, says: "Harrow sent a note saying that your services were no longer required." },
      ],
      broker: -1,
      news: [
        {
          headline: "Still missing",
          deck: "Five weeks, seven students, no answers. The university asks that people stop drawing on the posters.",
        },
      ],
    },
    {
      id: "quit",
      title: "Somebody else’s daughter",
      over: "You let it go.",
      after: [
        {
          is: "Harrow said that he quite understood. There was another crew on it by the evening. They were not the sort who ask questions.",
        },
      ],
      pay: [{ share: 0, says: "Nobody pays for that." }],
      broker: -1,
    },
  ],
};
