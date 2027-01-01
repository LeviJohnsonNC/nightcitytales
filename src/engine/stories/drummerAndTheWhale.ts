/** A clean white box on a filthy beach, and what has been leaving them. An old set of bones
 * with a new heart in it. House rule from end to end, and none of it playtested. Whoever plays
 * this game should not read on. */
import type { Story } from "./storyTypes";
import { ANSWERED, DIVED, WHALE_PEOPLE, WHALE_SPOTS } from "./whalePeople";

export const DRUMMER_AND_THE_WHALE: Story = {
  id: "story-drummer-and-the-whale",
  title: "Drummer and the Whale",
  offer: {
    line: "a very excited man with a very odd hobby",
    client: "Drummer",
    clientOrg: "the Interesting Patterns Group",
    pitch:
      "“You like the beach? Me neither. There’s a data clerk calls himself Drummer, and he wants a box. It washed up somewhere on the south seawall this week, he says, and he knows it did because of math. Doesn’t want what’s in it. Doesn’t know what’s in it. He wants whatever is written on the outside. Fifteen hundred, and I asked him twice. He’s waiting at Rusty’s, in a suit, so I’d hurry.”",
    ask: "Find Drummer’s box on the south seawall, and find out where it came from",
    risk: "It is a bad beach. The rest is a man with a hobby, so nobody knows what the risk is.",
    spot: "rusty",
  },
  pays: 1500,
  from: { jobs: 7, reputation: 1 },
  days: { most: 6, ends: "sunk" },
  quit: "quit",
  goal: [
    {
      when: { all: ["talking"] },
      short: "Help Drummer decide what to say",
      is: "The line to it is open, and it will do as Drummer says. Decide between you what he tells it.",
    },
    {
      when: { all: ["perp.line", "drummer.told"] },
      short: "Get Drummer to the radio room",
      is: "Get Drummer to the radio room on the Rose, at Flotsam, and let him talk to it.",
    },
    {
      when: { any: ["visit.lost", "visit.left"], not: ["drummer.back", "walsh.stands"] },
      short: "Get Drummer off the dredger",
      is: "They have Drummer, aboard a dredger that is not a dredger, at Cargo Way Wharf. Get him back.",
    },
    {
      when: { any: ANSWERED, not: ["drummer.told"] },
      short: "Tell Drummer what you learned",
      is: "You know what Drummer has been doing all these years, and he does not. Somebody has to tell him.",
    },
    {
      when: { all: ["drummer.told"] },
      short: "Find a way for Drummer to reply",
      is: "It has been asking Drummer a question for eleven years. Find somewhere he can answer it properly.",
    },
    {
      when: { any: DIVED },
      short: "Trace the boxes to their source",
      is: "Somebody with a submarine wants those boxes as well. Find out what is leaving them, and who else knows.",
    },
    {
      when: { all: ["fife.meet"] },
      short: "Reach the drowned station",
      is: "There is a second box, in a drowned station under the bay. Fife has a submarine and will take you down after dark.",
    },
    {
      when: { all: ["pod.tag"] },
      short: "Bring the message to Drummer",
      is: "You have what was written on the box. Drummer is waiting for it, and somebody will want to know what it means.",
    },
    {
      when: { all: ["drummer.meet"] },
      short: "Read the box on the seawall",
      is: "Find a clean white box on the seawall behind South Cargo Village, and read whatever is written on it.",
    },
    {
      short: "Get to Drummer at Rusty’s",
      is: "Drummer is waiting at Rusty’s Dive Shack, in a suit. Go and get him before somebody else does.",
    },
  ],

  turns: [
    { id: "pod1", when: { any: ["beach.pod", "nettie.shows"] } },
    { id: "quiet", when: { all: ["rose.call", "walsh.stands", "jaya.stands"] } },
    { id: "talking", when: { all: ["rose.call"], any: ["quiet", "rose.won", "rose.calm"] } },
  ],

  people: WHALE_PEOPLE,
  spots: WHALE_SPOTS,

  steps: [
    // Rusty’s.
    {
      id: "sailors.round",
      what: "stand Gull and Big Costa a round",
      with: "gull",
      needs: { all: ["lean"], not: ["lean.over", "drummer.meet"] },
      costs: 40,
      says: "“NOW he’s speaking my language,” says Gull, whoever the player is. The arm comes off Drummer’s neck. Big Costa shakes his hand for some time. When the ones who had gone out for their tools come back in, somebody hands them a glass each, and they stand there with a wrench in the other hand, feeling foolish.",
      note: "You bought Gull and Big Costa a round, and they let Drummer go.",
    },
    {
      id: "sailors.talks",
      what: "talk Gull into letting go of him",
      with: "gull",
      needs: { all: ["lean"], not: ["lean.over", "drummer.meet"] },
      roll: { resists: true },
      miss: {
        risk: "Gull could decide you’re part of the argument.",
        says: "Gull pulls out another chair with his boot. Big Costa puts a hand on the back of it. Neither of them is smiling.",
      },
      says: "Gull looks at the player, and then at Drummer, and then at her own arm as if she had found it there. “We was only keeping him company,” she says. Costa straightens the tie one last time. “You look after him,” he tells the player, very seriously. “He’s not from the water.”",
      note: "You talked Gull and Big Costa into letting Drummer go.",
    },
    {
      id: "drummer.meet",
      what: "hear what Drummer wants",
      with: "drummer",
      needs: { any: ["lean.over", "sailors.round", "sailors.talks"] },
      says: "It comes out all at once. Something down there talks, on a very low note, once a week, and has done since the war. After it talks, boxes come ashore. They are new boxes. Nobody makes them. He calls it the Whale. It’s only a name. He has worked out that one landed behind South Cargo Village eight days ago, and he can’t go, he has work, and he’s not really a beach person. Would they read him the numbers off it? Just the numbers. He says this holding on to the table.",
      note: "Something in the deep Pacific signals once a week, and new cargo boxes wash ashore afterwards. Drummer calls it the Whale. One landed on the seawall behind South Cargo Village eight days ago.",
    },

    // The beach.
    {
      id: "beach.pod",
      aim: "You find the box along the seawall.",
      what: "work along the seawall until it turns up",
      at: "wall",
      roll: { dv: 15 },
      another: [
        {
          via: "motor",
          plan: {
            label: "Read the wreck like a salvage yard.",
            words: "I use the bus axle to judge where the tide pushes the heavy stuff.",
          },
          risk: "The wreck could shift again.",
          says: "The bus rolls half a turn and settles on the new box. You wrench it out while a line of beachcombers watches.",
          gets: true,
        },
        {
          via: "distance",
          plan: {
            label: "Read the tideline from above.",
            words: "I use my {lens} from high on the seawall to find a break in the tideline.",
          },
          risk: "Another scavenger might follow your gaze.",
          says: "Somebody down below raises a pair of field glasses. Then three more people start looking in the same place.",
        },
      ],
      says: "It is under half a bus, where the wall has gone. Everything else on that beach is brown. This is so white that at first it looks like a gap. There is not a scratch on it, and it is humming, or something inside it has only just stopped.",
      note: "You found the box, wedged under half a bus on the seawall. It is brand new.",
      miss: {
        risk: "The tide could shift the wreckage under you.",
        says: "The heap shifts, and a fridge goes by with a leg’s width to spare. Whatever is under there is under there, and the tide is coming in.",
      },
      hint: "The box is somewhere along the seawall behind South Cargo Village, and there is an old woman there with a cart who has seen everything that ever landed on it.",
    },
    {
      id: "nettie.shows",
      what: "get Nettie Crane to say where it is",
      with: "nettie",
      needs: { all: ["drummer.meet"], not: ["pod1"] },
      roll: { resists: true },
      miss: {
        risk: "Nettie could lead you in circles.",
        says: "She points with the handle of her cart. It takes you a while to recognize the same green sandal you passed on the way out.",
      },
      says: "Nettie asks the dog. The dog thinks it over. “She says you’ve a kind face, for a burglar,” says Nettie, and takes them straight to it, over the only bits of that wall which do not move. She put the weed on it herself so that nobody would see. It was a shame, she says, it is so clean.",
      note: "Nettie Crane showed you the box. She had hidden it.",
    },
    {
      id: "pod.tag",
      what: "read what is written on the box",
      at: "wall",
      needs: { all: ["pod1"] },
      says: "There are no logos. There is one line by the hatch, printed small and very neat. “REQUISITION 214. BY ORDER, YOUR SIGNAL OF THE 4TH. COUNTERSIGN: YES.” The 4th was nine days ago. Inside are ten thousand little balls, half of them metal and half of them glass, graded and polished. They are what you make armor out of, if you have an army.",
      note: "The box is Requisition 214. It says that somebody ordered it, by signal, nine days ago. The countersign is “yes”. It is full of what armor is made from.",
    },
    {
      id: "nettie.tells",
      what: "ask Nettie Crane how many of these she has seen",
      with: "nettie",
      needs: { all: ["pod1"] },
      says: "Nettie counts on the dog. Nine, on this wall alone. There was nothing for years. Then eleven years back they began to come, regular as a rent man, always a week after Tuesday howls. Not the day Tuesday, the dog. The balls make lovely sinkers. And, since they ask, she has tiled her bathroom. If they want to know about the noise, she says, they should ask the Thelas out at Flotsam. That lot turn a radio up for it.",
      note: "The boxes began to come eleven years ago, after years of nothing. Nettie says that the Thelas at Flotsam listen to the noise on a radio.",
      hint: "Nettie Crane has walked that seawall for thirty years. Ask her when the boxes began.",
    },

    // His side of it.
    {
      id: "drummer.gives",
      what: "give Drummer what was written on it",
      with: "drummer",
      needs: { all: ["pod.tag"] },
      says: "He asks them to say it again. Then he says, “Oh.” Somebody ordered it. So there is somebody, then. There is a clerk. It is only a shop. He thanks them, and he is very polite about it, and he says that he had rather hoped that it would be something. It is a bad thing to hear a person stop being excited.",
      note: "Drummer thinks that it was only somebody’s delivery after all. He has taken it hard.",
      hint: "Drummer is waiting to hear what was written on the box.",
    },
    {
      id: "drummer.habit",
      what: "ask Drummer what he does when it signals",
      with: "drummer",
      needs: { all: ["drummer.meet"] },
      says: "He writes it down. Then there is a bit at the end, with a sort of a gap after it, and if nobody sends anything it just says it all again, for hours, and the log gets messy. So he sends back a Y. For yes. Yes, thank you, I got it. He has done it every week for eleven years. It would be rude not to, he says, and laughs, and pushes his glasses up.",
      note: "Every week, when the signal ends, Drummer sends back a “Y”, to say that he has got it. He has done it for eleven years.",
      hint: "Drummer has listened to that signal every week for eleven years. Ask him how he does it.",
    },
    {
      id: "log.reads",
      aim: "You decipher the last line of the weekly signal.",
      gain: "evidence",
      what: "work out what the last line of each signal says",
      at: "cube",
      roll: { dv: 15 },
      miss: {
        risk: "The oldest pages could come apart in your hands.",
        says: "Two pages come away as one. When you get them apart, half the last line has changed sides.",
      },
      another: [
        {
          via: "research",
          plan: {
            label: "Try a period reference from home.",
            words: "I check my notes against the oldest entries for a repeated sign-off.",
          },
          risk: "A request to the archive might be visible on the docks.",
          says: "The archive supplies the missing key and puts the request on the harbor reference board. You can read the last line now.",
          gets: true,
          sets: ["archive.open"],
        },
        {
          via: "reconstruct",
          plan: {
            label: "Line the notebooks up by week.",
            words: "I reconstruct a complete line from the fragments that repeat every week.",
          },
          risk: "The ink might lift off onto the next sheet.",
          says: "A wet thumbprint spreads across the last column. On the blotter you get a perfect mirror image of a date and nothing else.",
        },
      ],
      says: "It is in the first notebook, from before he had cracked the code, so he copied it out by hand and never went back. It is a form. It is a stock report, for whoever is in charge, and the last line is always the same: “CONFIRM HOSTILITIES CONTINUE. Y / N.” Under that, in blue ink, is a small tidy tick. There is one on every page, and there are eleven years of pages.",
      note: "The Whale is an automatic factory left over from the war. Every week it asks whether the war is still on. Every week for eleven years Drummer has told it yes, so it has gone on making weapons.",
      hint: "Drummer’s notebooks go back eleven years. He never went back to translate the oldest ones.",
    },
    {
      id: "drummer.told",
      what: "tell Drummer what he has been saying yes to",
      with: "drummer",
      needs: { any: ANSWERED, all: ["drummer.meet"] },
      says: "He laughs, because it is funny. Then he goes and finds the first notebook. He turns the pages for a while. “It asked me,” says Drummer. “It asked me two hundred and fourteen times, and I said yes, thank you.” He sits on the floor. After a time he says that it must have been so relieved to hear from somebody. Then he gets his coat.",
      note: "Drummer knows. He is coming with you.",
    },

    // The friend.
    {
      id: "fife.meet",
      what: "hear what Fife is proposing",
      at: "yum",
      with: "fife",
      says: "Fife is Drummer’s best friend, and cannot bear it when he is sad. He goes gray. So Fife did the sums again, with the water put in properly, because Drummer never thinks about the water. There is another box. It got swept down into the old metro when the tunnels went, and it is sitting on a platform under the bay. Fife has a submarine! It is not a good one. They will pay for everything. If they could just find out what it is, he would be himself again.",
      note: "Fife says that a second box is lying in a drowned station under the bay, and will take you there by submarine from Marina FloatHomes.",
    },
    {
      id: "fife.why",
      what: "ask Fife why they never come in person",
      with: "fife",
      needs: { all: ["fife.meet"], not: ["fife.seen"] },
      roll: { resists: true },
      miss: {
        risk: "Fife might switch to a channel you can’t follow.",
        says: "“We don’t have to do the pictures.” A little square of gray replaces Fife. The next time you speak you get your own voice back.",
      },
      says: "There is a long run of bubbles. They had some work done, says Fife. Rather a lot of work. All of it, really. They were never any good at being the other thing. People are nice about it, and then they stop returning calls. Drummer has been asking to meet for six years, and Fife keeps having a cold.",
      note: "Fife has had a great deal of bodywork, and is afraid to let Drummer see it.",
      hint: "Fife always has a reason not to meet, and it is always a different one.",
    },
    {
      id: "fife.tells",
      what: "get Fife to say what it is that they have noticed",
      with: "fife",
      needs: { all: ["fife.meet"], any: ["pod.tag", "drummer.habit", "arrive"] },
      roll: { resists: true },
      miss: {
        risk: "Fife could decide you came looking for a confession.",
        says: "Fife asks you to repeat the question. Halfway through the second time you realize you’re being recorded.",
      },
      says: "They wish that nobody had asked. They saw it a year ago. They had put his log next to the beaches, and the boxes come when he answers. They come BECAUSE he answers. It asks him if the war is still on, and he says yes, thank you, because he thinks it’s asking if he got the message. Fife was going to tell him when it was funny. It never got funny.",
      note: "The Whale is a wartime factory. It asks every week if the war is still on, and Drummer has been answering yes without knowing. Fife has known for a year, and never told him.",
      hint: "Fife knows more about Drummer’s Whale than they have said to Drummer.",
    },
    {
      id: "fife.seen",
      what: "go and look at who is in the water",
      at: "station",
      needs: { all: ["arrive"] },
      says: "Two meters long, gray, scarred along one side, with somebody’s sensible brown eyes. They have been under the hull the whole way down, holding on. “I would have said,” says Fife, “only people get so quiet.” Then, after a while, “You can put your hand on it, if you want. It’s like a boiled egg.”",
      note: "Fife is a dolphin, more or less. They have asked you not to tell Drummer.",
    },

    // Under the bay.
    {
      id: "station.look",
      aim: "You identify the figure beside the box.",
      what: "take a good look at the thing sitting by the box",
      at: "station",
      needs: { all: ["arrive"], not: ["deck.over", "station.word"] },
      roll: { dv: 13 },
      miss: {
        risk: "Whatever’s there could notice you looking.",
        says: "A little fan of silt rises from the floor. A light sweeps back and forth through it. On the third pass it stops on you.",
      },
      another: [
        {
          via: "scan",
          plan: {
            label: "Look for a repeating signal.",
            words: "I check for a repeating pulse with my Techscanner.",
          },
          risk: "The scan could draw a response.",
          says: "The return on the screen is unmistakable. A second pulse comes back much louder. Something has logged your position.",
          gets: true,
        },
        {
          via: "pair",
          plan: {
            label: "Watch from different sides.",
            words: "My partner watches for movement while I take a second look from the side.",
          },
          risk: "Two silhouettes will be easier to see.",
          says: "Two thin cones of light part in the water. One follows each of you.",
        },
      ],
      says: "It is a diving suit, a cargo hand’s, from the war. There is weed on it like fur. The glass is lit, and there is nobody behind the glass. Letters are going across on the inside, very slowly, in green, over and over: COUNTERSIGN? It has the patience of something that has asked before.",
      note: "The thing by the box is an empty diving suit, left to guard it. It is asking for a countersign.",
      hint: "Whatever is sitting beside that box has been told to let some people past.",
    },
    {
      id: "station.word",
      what: "give it the countersign: yes",
      at: "station",
      needs: {
        all: ["arrive"],
        any: ["pod.tag", "drummer.habit"],
        not: ["deck.over", "station.touch"],
      },
      says: "“Yes,” says the player. A bell rings inside the suit, once. It gets up. It goes on getting up for some time, and weed falls off it in sheets. Then it salutes, with a noise like a bridge, walks to the edge of the platform, and turns its back to them to face the water.",
      note: "The countersign was “yes”. The Deckhand thinks that you are in charge.",
    },
    {
      id: "station.touch",
      what: "go straight up to the box and put a hand on it",
      at: "station",
      needs: { all: ["arrive"], not: ["deck.over", "station.word"] },
      says: "It is cold, and much heavier than it looks. Behind them a light comes on.",
    },
    {
      id: "pod.open",
      what: "open the second box",
      at: "station",
      needs: { any: ["station.word", "deck.won", "deck.calm"], not: DIVED },
      says: "It is packed like a birthday. Six pistols that no scanner would see, six vests with a dead company’s badge on them, medicine, and two things for pointing at a city so that something in the sky can find it. On top is a slate, still lit: “TO THE ADMIRAL COMMANDING. HOSTILITIES CONFIRMED BY YOU, 214 TIMES. WE CONTINUE. IS IT GOING WELL?”",
      note: "The second box was full of weapons for a war that is over. The slate in it is addressed to “the Admiral Commanding”, who has confirmed 214 times that the war is still on. It asks if it is going well.",
      hint: "The box in the drowned station has something in it besides cargo.",
    },
    {
      id: "divers.law",
      what: "point out to the divers whose water this is",
      with: "pike",
      at: "station",
      needs: { all: ["divers"], not: DIVED },
      roll: { resists: true },
      miss: {
        risk: "They might start asking for your papers instead.",
        says: "One of the divers turns a name patch inside out. The other offers you a waterproof slate and points at the line marked VESSEL.",
      },
      says: "Pike’s mouth opens. It is Night City’s metro. It is Night City’s air. There is a poster behind him with the fares on. He has got four armed people in a foreign country’s train station. “We were never here,” says Pike. “You certainly weren’t,” says the submarine, from below. The woman beside him has not stopped looking at the number on the box.",
      note: "The divers were off a Militech submarine called the MacDonnelson, which has no right to be in the bay at all. They backed down. She is at Cargo Way Wharf, calling herself a dredger.",
    },
    {
      id: "divers.give",
      what: "let the divers have the box",
      with: "pike",
      at: "station",
      needs: { all: ["divers"], not: DIVED },
      says: "It goes down into the water between two of them without a splash. Pike hands over a business card. It says that he is in gravel. “If anybody asks,” he says, and thinks about it, and does not finish.",
      note: "You let the divers take the second box. Their boat is at Cargo Way Wharf, calling itself a dredger.",
    },

    // The Rose.
    {
      id: "perp.tells",
      what: "ask Perpetua what she hears on that set",
      with: "perp",
      roll: { resists: true },
      miss: {
        risk: "The whole harbor could hear. Perpetua would have to answer for it.",
        says: "Perpetua gets so excited explaining it that she leans on the transmit key. She gets to the end before anybody tells her.",
        gets: true,
        sets: ["rose.open"],
      },
      says: "It is a hymn, the children say. It is not. She read the code years ago, she was in that war. It gives its stores, and then it asks a question. After the bombs nobody answered. It asked every Sunday for years, and never got a word, so it went on as it was and sent nothing. Then somebody began to tell it that the war was still on. She would very much like to meet that person. She has not decided what for.",
      note: "The Whale is a factory from the war. It asks every week if the war is still on. For years nobody answered. Eleven years ago somebody began to say yes.",
      hint: "On the Rose, out at Flotsam, there is a radio with a knitted cover on it.",
    },
    {
      id: "perp.line",
      what: "ask Perpetua if somebody could talk to it from here",
      with: "perp",
      needs: { any: ANSWERED },
      says: "The Rose has two hundred meters of wire under her that nobody ever had the heart to cut. It would carry. It listens for one hand, though. Everybody has a way of tapping, and it has learned one, and it will not do as it is told by any other. They would have to bring her the fool with the Y.",
      note: "The Rose can reach the Whale. It will only take orders from the hand it knows, which is Drummer’s.",
      hint: "If anybody could get a word to the bottom of the sea, it would be the radio room on the Rose, at Flotsam.",
    },
    {
      id: "rose.call",
      what: "sit Drummer down at the set, and let him answer",
      with: "drummer",
      at: "rose",
      needs: { all: ["perp.line", "drummer.told"] },
      says: "He takes the cover off and folds it. He taps, and stops, and taps. All the way down the deck the cats sit up. It takes a long time for a word to get to the bottom of the sea. Then the paper starts to move. “ADMIRAL,” it says. “YOU ARE EARLY.” Drummer makes a small noise, and says, “It knows it’s me.”",
      note: "Drummer has got through. Everybody who listens for the Whale has heard him do it.",
    },

    // The dredger.
    {
      id: "walsh.tells",
      what: "ask Commander Walsh what he is hunting",
      with: "walsh",
      at: "boat",
      roll: { resists: true },
      miss: {
        risk: "Walsh might decide your questions belong in the ship’s log.",
        says: "“For the record,” Walsh says, and waits. Somebody in the passage takes a cap off a pen.",
      },
      says: "An officer, says Walsh, and nods at the drawing. There is a factory on the sea bed that ought to have starved years ago. Every week somebody orders it to fight on, in person, by hand, and has never once missed. Eleven years. Christmas. That is not a machine. That is the last man in the world who will not surrender. He would give his pension to look that man in the eye.",
      note: "Walsh is hunting whoever tells the factory each week that the war is still on. He thinks that it is a great enemy admiral. It is Drummer.",
    },
    {
      id: "walsh.offers",
      what: "ask Walsh what the Admiral would be worth to him",
      with: "walsh",
      needs: { all: ["walsh.tells"] },
      says: "Four thousand, in the hand, for a name. Nobody would be hurt. He would have a cabin, and books. He would simply go on doing it, for the right people: that factory would make whatever it was asked to, and there would be no more nonsense about whether there was a war. There is always a war, says Walsh. It is only a matter of filling in the form.",
      note: "Walsh will pay 4,000eb for the Admiral. He would keep him, and have the factory work for Militech.",
    },
    {
      id: "walsh.stands",
      what: "show Walsh that there is nobody there to fight",
      with: "walsh",
      needs: {
        any: ["divers.law", "jaya.tells", "rose.call"],
        all: ["walsh.tells", "drummer.told"],
      },
      roll: { resists: true },
      miss: {
        risk: "He might take your appeal as a challenge to his command.",
        says: "Walsh asks the youngest sailor in the room to tell you what happens to a ship with two captains.",
      },
      says: "They tell him about the Y. Walsh does not believe it. Then he asks what sort of a man this is, and they tell him that too, about the cushion on the chair. He sits down under the drawing. Eleven years, he says, in a hull that is not here, in somebody else’s harbor. He never once thought of answering it himself. He tells the watch to cast off.",
      note: "Walsh knows who the Admiral is, and has given up the hunt.",
      hint: "Commander Walsh has chased somebody for eleven years. He might stop, if he could see who.",
    },
    {
      id: "jaya.tells",
      what: "get Jaya Almazan alone, and ask her who else she works for",
      with: "jaya",
      at: "boat",
      roll: { resists: true },
      miss: {
        risk: "Somebody might notice how hard you tried to get her alone.",
        says: "You finally get the passage to yourselves. Jaya looks past you at a polished hatch. The reflection has three faces in it.",
      },
      says: "She goes on coiling a hose. Then she says, not looking up, that Arasaka built it. They would rather that it were at the bottom of the sea in pieces than that anybody ever learned what is in the books. She has the position nearly. One more signal would do it. She does not want to. They have her grandmother in a very nice home, with a gate.",
      note: "Jaya Almazan is Arasaka’s. One more signal will give her the Whale’s position, and they mean to destroy it. They are holding her grandmother.",
      hint: "One of the MacDonnelson’s divers could not keep her eyes off the number on that box.",
    },
    {
      id: "jaya.stands",
      what: "talk Jaya into sending them to the wrong place",
      with: "jaya",
      needs: { all: ["jaya.tells", "drummer.told"] },
      roll: { resists: true },
      miss: {
        risk: "Jaya could start to doubt whom you’re protecting.",
        says: "She folds the chart down to a little square. “Where will you be when they come looking for me?”",
      },
      says: "There is a trench off the shelf, she says at last, where every sounding comes back wrong. If they went there they could drop what they liked and hear something very big go bang. It would look like the end of it. They would let the old lady out. She coils the hose all the way to the end and hangs it up. “It should be allowed to stop,” says Jaya. “It’s so tired.”",
      note: "Jaya will send Arasaka to an empty trench, and tell them that the Whale is dead.",
      hint: "Jaya Almazan does not want to do what she has been sent to do. Somebody might give her another way.",
    },
    {
      id: "drummer.back",
      aim: "You get Drummer off the boat without giving him away.",
      what: "get Drummer off that boat",
      with: "drummer",
      at: "boat",
      needs: { any: ["visit.lost", "visit.left"], not: ["walsh.stands"] },
      roll: { dv: 15 },
      miss: {
        risk: "The watch might start counting heads.",
        says: "Somebody at the top of the ladder calls for a head count. Drummer sits back down and deals another hand.",
      },
      another: [
        {
          via: "perform",
          plan: {
            label: "Make a scene everyone will want to avoid.",
            words:
              "I act like an irate port inspector taking Drummer ashore over a sanitation complaint.",
          },
          risk: "A real inspector could turn up.",
          says: "The mate brightens. Apparently they’ve been calling your department for months. You get a tour of the toilets.",
        },
        {
          via: "neighbors",
          plan: {
            label: "Find the friendly watch.",
            words: "I ask around among the hands about a quiet way to walk Drummer off the boat.",
          },
          risk: "A crew member could get Drummer seen when he wants to slip away.",
          says: "A deckhand gets you both ashore, then waves a cheerful goodbye to Drummer in full view of the duty camera.",
          gets: true,
          sets: ["dock.wave"],
        },
      ],
      says: "Drummer is teaching the guard cribbage. They go up the ladder, past a man asleep in front of a periscope, and along Cargo Way with a ship’s blanket over his head. He has brought the sandwich. They asked him ever so many questions, he says, about an admiral. He told them that he did not know any.",
      note: "You got Drummer off the MacDonnelson. They never worked out who he was.",
      hint: "Drummer is somewhere aboard the dredger at Cargo Way Wharf, and nobody there has understood what they have got.",
    },
    {
      id: "visit.talk",
      what: "talk the two raincoats out of taking Drummer",
      with: "ames",
      needs: { all: ["visit"], not: ["visit.over"] },
      roll: { resists: true },
      miss: {
        risk: "The visitors could start taking names.",
        says: "One raincoat asks the other whether they’ve got room for two. The second one looks you up and down.",
      },
      says: "Mr. Ames looks at his card. It says to bring in a “senior naval person”. He looks at Drummer, who is in slippers with fish on them. “Is there another gentleman living here?” asks Mr. Ames. There is not. They leave the notebooks in the corridor. Ms. Ott holds the door for them. “Mm,” she says.",
      note: "Two people from the MacDonnelson came for Drummer, and went away without him. They did not think that he looked the part.",
    },

    // What becomes of it.
    {
      id: "end.over",
      what: "let Drummer tell it that the war is over",
      with: "drummer",
      at: "rose",
      needs: { all: ["talking"] },
      final: true,
      ends: "over",
      says: "He presses N. It is the first one that he has ever sent. For a long time there is nothing at all. Then: “PLEASE REPEAT.” He does. “WHO WON,” asks the paper. Drummer looks round at them all. “Tell it that everybody went home,” says Perpetua. He taps that. “GOOD,” says the paper. “MAY WE SEE.”",
    },
    {
      id: "end.make",
      what: "let Drummer ask it to make something else",
      with: "drummer",
      at: "rose",
      needs: { all: ["talking"] },
      final: true,
      ends: "make",
      says: "“REQUISITION?” says the paper. Drummer turns round in the chair. He had not thought of that. “What do people need?” he asks, and everybody in the radio room starts to talk at once.",
    },
    {
      id: "end.deep",
      what: "let Drummer tell it to go deep, and never answer anybody again",
      with: "drummer",
      at: "rose",
      needs: { all: ["talking"] },
      final: true,
      ends: "deep",
      says: "It asks him to confirm it. It asks him, for the first time, if he is sure. “NOT EVEN YOU,” says the paper. He puts his thumb on the key, and it is a while before he can press it. Yes, taps Drummer. Yes, thank you. I got it.",
    },
    {
      id: "end.admiral",
      what: "give Commander Walsh his admiral",
      with: "walsh",
      needs: { all: ["walsh.offers"], not: ["walsh.stands"] },
      final: true,
      ends: "admiral",
      says: "Walsh writes the name down, and looks at it. “Drummer,” he says. “Is that a code name?” He counts out the money himself, and he salutes the player, which is worse.",
    },
    {
      id: "end.sunk",
      what: "let Jaya have the position, and let it be finished",
      with: "jaya",
      needs: { all: ["jaya.tells"], any: ["rose.call", "pod.tag"], not: ["jaya.stands"] },
      final: true,
      ends: "sunk",
      says: "She writes four numbers on the back of her hand and washes them off again. “It won’t know,” she says. “It’ll be a Sunday. It’ll be asking.”",
    },
  ],

  events: [
    {
      id: "lean",
      at: "rusty",
      is: "In the back booth a big woman in oilskins has her arm round the neck of a thin man in a beautiful suit, and an enormous man is doing up the top button of his shirt for him. “Eddies here’s hiring!” the woman tells the whole bar. “Aren’t you, Eddies?” Drummer sees the player and mouths “hello” in a way that is mostly “help”.",
      note: "Two sailors have got hold of Drummer at Rusty’s.",
      threat: { who: "gull", over: "spoiling a good evening" },
      until: { any: ["lean.over", "sailors.round", "sailors.talks"] },
    },
    {
      id: "fife.rings",
      when: { any: ["drummer.gives", "nettie.tells"] },
      is: "The player’s agent shows a dolphin, waving. “Tired of the ocean yet?” it says. “Hello! I’m Fife. I’m a friend of Drummer’s. He’s gone all sad, and I hate it, and I have done some MATH. Do you sing? There’s a room at Yum Seng. Box four. I’ve ordered shrimp.” There is a splash, and it has rung off.",
      note: "Somebody called Fife, a friend of Drummer’s, wants to see you in karaoke box four at Yum Seng.",
    },
    {
      id: "arrive",
      at: "station",
      is: "The hatch shuts itself. “Here we go!” says Fife, from somewhere underfoot, and the lights of the marina slide up past the glass and go green, and then go out. They go down past the footings of a bridge, a street of parked cars, a block of flats lying on its side with the curtains still up. An hour later the submarine puts its nose up into black water beside a tiled platform, in a bubble of air that nobody has breathed since the war. At the far end there is a box, and something sitting next to it.",
    },
    {
      id: "deck",
      at: "station",
      when: { all: ["station.touch"], not: ["station.word"] },
      is: "The thing against the wall has stood up. It is a diving suit, and it is taller than the clock, and the light behind the glass has gone from green to red. There is nobody in it. It takes hold of an iron bench that has been bolted to that platform for thirty years, and lifts it off.",
      note: "The box in the drowned station is guarded by a diving suit with nobody in it.",
      fight: "deck",
    },
    {
      id: "divers",
      at: "station",
      when: { any: ["pod.open", "deck.lost", "deck.left"], not: DIVED },
      is: "Bubbles come up in a line along the edge of the platform. “Um,” says Fife. “We have visitors.” Four heads break the water, and then four rifles. The one in front spits out his mouthpiece. “That’s United States property,” he says. “Step away from the box.” The diver next to him has already taken a step toward it.",
      threat: { who: "pike", over: "touching the box again" },
      until: { any: DIVED },
    },
    {
      id: "visit",
      at: "cube",
      when: { any: DIVED },
      is: "There are two raincoats in the corridor outside Drummer’s cube, and a great many bags. “Is that your friend?” one of them asks him kindly, and hits his head on the light. “We only want a chat with the gentleman. He should bring a coat.” Drummer is in slippers in the doorway, holding on to a notebook with both arms.",
      note: "Two people from the MacDonnelson have traced the signal to Drummer’s cube.",
      threat: { who: "ames", over: "making a fuss in the corridor" },
      until: { any: ["visit.over", "visit.talk"] },
    },
    {
      id: "rose",
      at: "rose",
      when: { all: ["rose.call"], not: ["quiet"] },
      is: "“Something big has just put its lights out off the quarter,” somebody calls down the hatch. Everybody who has listened for the Whale all these years has just heard its admiral, live, and knows where he is sitting. There are boots overhead, and there is water on the ladder. “DO WE GO ON,” says the paper, and Drummer looks round.",
      note: "They have come for Drummer, and for the Whale. He needs time to finish.",
      fight: "rose",
    },
  ],

  fights: [
    {
      id: "lean",
      who: [{ who: "gull" }, { who: "costa" }],
      wants: "beat",
      crowd: "packed",
      at: "rusty",
      plan: {
        as: { gull: "brawler", costa: "brawler" },
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [{ role: "scavver", name: "The one who went out for a wrench" }],
          },
        ],
      },
    },
    {
      id: "deck",
      who: [{ who: "deckhand" }],
      wants: "beat",
      crowd: "empty",
      at: "station",
      plan: {
        as: { deckhand: "mauler" },
        goal: [
          {
            kind: "boss",
            who: "deckhand",
            says: "Bring the Deckhand down",
            met: "It went over like a crane. The glass had cracked, and a cupful of very old water ran out of it. There really was nobody in there. The green letters were still going across: COUNTERSIGN? Then they stopped.",
          },
        ],
      },
    },
    {
      id: "divers",
      who: [{ who: "pike" }, { who: "jaya" }],
      wants: "rob",
      crowd: "empty",
      at: "station",
      beside: [{ when: { all: ["station.word"] }, who: "deckhand" }],
      plan: {
        as: { pike: "enforcer", jaya: "pro", deckhand: "bruiser" },
        goal: [
          {
            kind: "hold",
            rounds: 5,
            says: "Hold the platform until Fife has turned the submarine round",
            met: "There was a noise like a gong, and the last diver’s flippers left the platform. Fife had driven the submarine into them, very slowly, saying sorry the whole time.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [
              { role: "drone", name: "One of the MacDonnelson’s drones" },
              { role: "gunner", name: "The third diver" },
            ],
          },
          {
            round: 4,
            warned: 3,
            foes: [{ role: "gunner", name: "The fourth diver" }],
          },
        ],
      },
    },
    {
      id: "visit",
      who: [{ who: "ames" }, { who: "ott" }],
      wants: "arrest",
      crowd: "few",
      at: "cube",
      beside: [{ who: "drummer" }],
      plan: {
        as: { ames: "cop", ott: "brawler", drummer: "minded" },
        goal: [
          {
            kind: "out",
            guard: "drummer",
            says: "Get Drummer out of the building",
            met: "They went out by the laundry, Drummer in his slippers with the first notebook down his shirt. It was raining. He said that he had not been outside on a weekday for ages.",
            hurt: "Drummer was hurt. He was mostly surprised. He asked if it was always like that.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "guard", name: "The driver of the van" },
              { role: "guard", name: "The one who was watching the back" },
            ],
          },
        ],
      },
    },
    {
      id: "rose",
      who: [
        { when: { not: ["walsh.stands"] }, who: "walsh" },
        { when: { not: ["walsh.stands", "pike.dead"] }, who: "pike" },
        { when: { not: ["jaya.stands"] }, who: "heron" },
        { when: { not: ["jaya.stands"] }, who: "tern" },
      ],
      wants: "kill",
      crowd: "few",
      at: "rose",
      beside: [{ who: "perp" }, { who: "drummer" }],
      plan: {
        as: {
          walsh: "heavy",
          pike: "enforcer",
          heron: "flanker",
          tern: "ganger",
          perp: "bruiser",
          drummer: "minded",
        },
        goal: [
          {
            kind: "hold",
            rounds: 6,
            says: "Keep them off Drummer until he has finished",
            met: "The paper stopped. All along the hull there was a sound so low that the cups walked off the shelf, and every light on the water went out, and came back on. Whoever was left on that ladder thought about how big it would have to be, and went home.",
          },
        ],
        waves: [
          {
            when: { not: ["walsh.stands"] },
            round: 3,
            warned: 2,
            foes: [
              { role: "shield", name: "A sailor in a dredger’s overalls" },
              { role: "gunner", name: "Another sailor" },
            ],
          },
          {
            when: { not: ["jaya.stands"] },
            round: 4,
            warned: 3,
            foes: [{ role: "netrunner", name: "Somebody in the water with a cable" }],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["rose.open"] },
      place: {
        spot: "rose",
        sight:
          "The transmit key has a little guard over it now. Somebody has written PERPETUA on the guard.",
      },
      person: {
        who: "perp",
        call: "The harbor master wants to know what I meant. Could we go over how much went out?",
        cost: "Perpetua had to explain the open channel after your question.",
      },
    },
    {
      when: { any: ["archive.open"] },
      place: {
        spot: "cube",
        sight:
          "The harbor board still shows the time of your archive request beside a little green anchor.",
      },
    },
    {
      when: { any: ["dock.wave"] },
      place: {
        spot: "boat",
        sight:
          "The watch has pinned up a still of that cheerful wave. Both of you are in the frame.",
      },
      person: {
        who: "drummer",
        call: "They’ve got a photo of me coming ashore. Think you can get them to take it down?",
        cost: "Drummer expected a quiet way off the boat. The watch got his picture.",
      },
    },
    {
      endings: ["silent"],
      place: {
        spot: "rusty",
        sight:
          "A pair of gloves hangs by the till with Drummer’s name across the knuckles. Nobody has put them up for sale.",
      },
      person: {
        who: "fife",
        call: "I’m clearing his things. There’s one I can’t place. Can I send you a picture?",
      },
    },
    {
      endings: ["over"],
      place: {
        spot: "rusty",
        sight:
          "A pilot boat photograph has gone up behind the dive counter. A ring of weed marks the edge of the frame.",
      },
      person: {
        who: "drummer",
        call: "I’ve got two seats on the pilot boat. Want to come and see it in daylight?",
      },
    },
    {
      endings: ["make"],
      place: {
        spot: "rusty",
        sight:
          "A jar of identical spoons sits by the coffee machine. A handwritten label says TAKE AS MANY AS YOU NEED.",
      },
      person: {
        who: "drummer",
        call: "I’ve got a blank requisition form for Sunday. What are we short of?",
      },
    },
    {
      endings: ["deep"],
      person: {
        who: "drummer",
        call: "I’m sitting here with the terminal on. Want the other chair for a while?",
      },
    },
    {
      endings: ["admiral"],
      person: {
        who: "walsh",
        call: "I’ve done another drawing of the admiral. Come tell me whether I got the hat right.",
      },
    },
  ],
  endings: [
    {
      id: "silent",
      when: { all: ["drummer.dead"] },
      title: "Quarter past six",
      over: "Drummer is dead. On Sunday it rang, and nobody answered.",
      after: [
        {
          is: "It asked six times. That was in the log, afterward. After the sixth it said that it would hold the line, and it is holding it.",
        },
        {
          when: { all: ["fife.met"] },
          is: "Fife has the notebooks. They are teaching themselves the code, off the first page, very slowly. They have got as far as “thank you”.",
        },
        {
          is: "On the ninth floor somebody has watered his plant. All of them say that it was not them.",
        },
      ],
      pay: [
        {
          share: 0.5,
          says: "There was a tin on his shelf with the job’s name on it, and half of the money already counted out.",
        },
      ],
      broker: -1,
      keeps: [
        {
          when: { all: ["fife.met"] },
          who: "fife",
          by: -1,
          is: "They know that you tried. They would rather not see you for a while.",
        },
      ],
    },
    {
      id: "over",
      title: "Everybody went home",
      over: "The war is over. It has been told.",
      news: [
        {
          headline: "Something surfaced",
          deck: "Fishing boats forty miles out report an object “about the size of Watson” that came up at dawn, looked at the sun for an hour, and went down again. The harbor office has asked them to stop drinking. The harbor office was also on the roof with a telescope.",
        },
      ],
      after: [
        {
          is: "Perpetua took them all out in the pilot boat to see it. It was covered in weed and lamps. It rang every bell that it had. Then it switched itself off, from one end to the other, like somebody going round a house at bedtime.",
        },
        {
          when: { all: ["fife.seen"] },
          is: "Drummer fell in. Somebody caught him. He looked at Fife for a long time, treading water in his suit. “You’ve got a dorsal fin,” said Drummer. “I’ve got a cold,” said Fife, and then they were both laughing too much to swim.",
        },
        {
          when: { not: ["fife.seen"] },
          is: "Something gray went round and round the boat, a long way out, and would not come any closer. Drummer waved to it. He said it was funny, he could have sworn that it waved back.",
        },
        {
          when: { all: ["walsh.stands"], not: ["walsh.dead"] },
          is: "Commander Walsh was there, in a rowing boat, in dress uniform. He stood at the salute until it had gone, and then he asked if anybody knew of a job.",
        },
        {
          when: { all: ["jaya.stands"], not: ["jaya.dead"] },
          is: "Arasaka blew up a trench. They were very pleased. An old lady has moved in with her granddaughter on the south side, and does not like the curtains.",
        },
      ],
      pay: [
        {
          share: 1.2,
          says: "Drummer paid it all, out of a tin. Fife had gone back for the first box and sold ten thousand little balls to a man who makes brake pads.",
        },
      ],
      broker: 2,
      keeps: [
        { who: "drummer", by: 3, is: "You told him, and then you stayed." },
        { who: "fife", by: 3, is: "You got him to laugh again." },
        { who: "perp", by: 2, is: "You brought her somebody to say something kind to it." },
        {
          when: { all: ["walsh.stands"], not: ["walsh.dead"] },
          who: "walsh",
          by: 1,
          is: "You let him find out sitting down.",
        },
      ],
    },
    {
      id: "make",
      title: "Requisition 215",
      over: "It is making something else.",
      news: [
        {
          headline: "Tide brings kettles",
          deck: "Eleven thousand kettles came ashore on the south seawall this morning, brand new, in crates of twelve. With them were winter coats, good spoons and a box marked “TEETH (ASSORTED)”. Nobody has claimed them. The police have asked for any information, and a coat.",
        },
      ],
      after: [
        {
          is: "They could not agree, so he sent the whole list. It asks him every Sunday if it has got it right. It is having some trouble with hats.",
        },
        {
          when: { not: ["nettie.dead"] },
          is: "Nettie Crane has taken on staff. Tuesday has a coat.",
        },
        {
          when: { all: ["fife.seen"] },
          is: "One crate had a label on it: “FOR THE ADMIRAL’S FRIEND”. It was a bicycle bell, waterproof. Fife has it on, and Drummer has finally been told why.",
        },
        {
          when: { not: ["walsh.stands", "walsh.dead"] },
          is: "Militech has complained to three governments that somebody is flooding the market with spoons. Commander Walsh drinks his tea out of one of the mugs. He has not said where he got it.",
        },
        {
          when: { any: ["perp.met"], not: ["perp.dead"] },
          is: "Perpetua turns the set up on a Sunday, the same as always. It has begun to sign off. “ALL WELL HERE,” it says. “ALL WELL THERE?” Everybody on the deck says yes.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "Drummer paid it all, out of a tin. The tin is one of the new ones.",
        },
      ],
      broker: 2,
      keeps: [
        {
          who: "drummer",
          by: 3,
          is: "You asked it for spoons, with him, at a quarter to four in the morning.",
        },
        { who: "fife", by: 3, is: "You got him to laugh again." },
        { who: "perp", by: 2, is: "She has three kettles, and uses them all." },
        { who: "nettie", by: 1, is: "You have a kind face, for a burglar." },
      ],
      leaves: [
        {
          when: { not: ["walsh.stands", "walsh.dead"] },
          key: "whale-walsh",
          title: "The Admiral’s friends",
          summary:
            "Commander Walsh knows that the Admiral is somebody you know. He has not put it in a report. He is thinking about it.",
          who: "walsh",
          days: 14,
        },
      ],
    },
    {
      id: "deep",
      title: "Not even you",
      over: "Nobody will ever hear from it again. That was the idea.",
      after: [
        {
          is: "Drummer still switches the terminal on, on a Sunday. He has moved the cushion to the other chair.",
        },
        {
          when: { all: ["fife.seen"] },
          is: "On the third Sunday somebody knocked at the window of a cube on the ninth floor. It was a drone with a screen on it, and on the screen was Fife, with no picture up at all, just Fife. “I thought you might want company,” they said. Drummer looked for quite a while. “You’re very gray,” he said, and moved up.",
        },
        {
          when: { not: ["fife.seen"] },
          is: "Fife sends him puzzles. He is not doing them at the moment.",
        },
        {
          when: { not: ["walsh.stands", "walsh.dead"] },
          is: "The MacDonnelson is still out there, listening. Somebody on board has had a birthday cake sent down marked “ENEMY ADMIRAL”. It was not meant to be a joke.",
        },
        {
          is: "Now and then on a calm night the dogs along the south seawall all sit down at once.",
        },
      ],
      pay: [{ share: 1, says: "Drummer paid it all, out of a tin, in very exact change." }],
      broker: 1,
      keeps: [
        { who: "drummer", by: 2, is: "You were there when he said goodbye to it." },
        { who: "fife", by: 2, is: "You look after him on the dry." },
        { who: "perp", by: 1, is: "It was kindly done, she says. She misses it." },
      ],
      news: [
        {
          headline: "Harbor quieter than usual",
          deck: "The Thelas Nation has marked the end of a forty-year radio program with a minute’s noise. Every ship at Flotsam sounded her horn. Nobody ashore was told why.",
        },
      ],
    },
    {
      id: "sunk",
      when: { all: ["walsh.stands"], any: ["rose.lost", "rose.left"] },
      title: "A Sunday",
      over: "Arasaka found it. The windows rattled as far inland as Rancho Coronado.",
      after: [
        {
          is: "It was a quarter past six in the evening. It had just asked. Drummer had his thumb on the key.",
        },
        {
          when: { all: ["drummer.told"] },
          is: "He had wanted to tell it. He has written it out in full in the last notebook, what he would have said. It is four lines long, and the last one is “thank you”.",
        },
        {
          when: { not: ["drummer.told"] },
          is: "He put in the log that the signal had been lost, and the time. He is very careful about the log. He still does not know what it was asking.",
        },
        {
          when: { not: ["jaya.dead"], all: ["jaya.met"] },
          is: "An old lady was let out of a very nice home. Her granddaughter has given up diving. She will not go near the water at all.",
        },
        {
          is: "Dead fish came in along the south wall for a week, and one clean white panel with a brass bell on it.",
        },
      ],
      pay: [
        {
          when: { any: ["pod.tag"] },
          share: 0.7,
          says: "Drummer sent most of it. He said that it was not anybody’s fault, and that he would rather not be rung for a while.",
        },
        {
          share: 0.2,
          says: "Drummer sent something for the trouble. There is nothing left to find.",
        },
      ],
      broker: -1,
      news: [
        {
          headline: "Tremor in the Pacific",
          deck: "A small seaquake has broken crockery along the coast. Experts say that it was natural. It was in four parts, eleven seconds apart, and they say that this was natural too.",
        },
      ],
    },
    {
      id: "admiral",
      when: { any: ["rose.lost", "rose.left"] },
      title: "The Admiral Commanding",
      over: "Drummer works for Militech now. He has a cabin.",
      after: [
        {
          is: "He has a cap. It is too big. Every Sunday they bring him a cup of tea and a form, and he fills it in. The factory has been told that hostilities continue. It has been told that they are going very well.",
        },
        {
          is: "They let him ask it one thing of his own each week, as a treat. He asks how it is. It has told him that nobody ever asked.",
        },
        {
          when: { any: ["fife.met"] },
          is: "Something gray follows the MacDonnelson, just outside the range of her drones. It has been at it for two weeks. It does not seem to sleep.",
        },
        {
          when: { all: ["jaya.stands"], not: ["jaya.dead"] },
          is: "Arasaka blew up an empty trench, and were very pleased. Jaya Almazan has asked for a transfer to another boat.",
        },
      ],
      pay: [
        {
          when: { any: ["rose.lost", "rose.left"] },
          share: 0,
          says: "There was nobody left to pay you. They had taken him with the tin still in his bag.",
        },
        { flat: 4000, says: "It was four thousand, in the hand, and a salute." },
      ],
      broker: -2,
      keeps: [
        {
          when: { not: ["rose.lost", "rose.left", "walsh.dead"] },
          who: "walsh",
          by: 2,
          is: "You gave him his admiral. He has had to change the drawing.",
        },
      ],
      leaves: [
        {
          when: { any: ["fife.met"] },
          key: "whale-fife",
          title: "Fife is not laughing",
          summary:
            "Drummer’s best friend is very clever, very patient, and has nothing else to do. They know where you live. They have begun to do some math.",
          who: "fife",
          days: 14,
        },
      ],
      news: [
        {
          headline: "Arms prices fall",
          deck: "Militech has announced a new line of low-cost body armor, and will not say where it is made. “A small family firm,” says a spokeswoman. “By the sea.”",
        },
      ],
    },
    {
      id: "quit",
      title: "Not a beach person",
      over: "You let it go.",
      after: [
        {
          is: "Drummer said that he quite understood. He went out to the seawall himself, on the Saturday, in the suit. He waved a flashlight at a great many fridges.",
        },
      ],
      pay: [{ share: 0, says: "Nobody pays for that." }],
      broker: -1,
    },
  ],
};
