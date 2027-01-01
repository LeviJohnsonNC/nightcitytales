/** A man in a good restaurant has lost his fiancée between the fish and the dessert. An old
 * set of bones with a new heart in it. House rule from end to end, and none of it playtested.
 * Whoever plays this game should not read on. */
import type { Story } from "./storyTypes";
import { DESIRE_PEOPLE, DESIRE_SPOTS, DONE_TO_HER, FARM, LIVING, THIEVES } from "./desirePeople";

/** Enough to know that there was nobody in that chair. */
const NOBODY = ["lune.tape", "maurice.tells", "house.obit", "farm.see", ...DONE_TO_HER];

export const AGENTS_OF_DESIRE: Story = {
  id: "story-agents-of-desire",
  title: "Agents of Desire",
  offer: {
    line: "somebody who would like this one handled gently",
    client: "Kodai Khan",
    clientOrg: "Ziggurat",
    pitch:
      "“Do you own a jacket? Kodai Khan, a vice president at Ziggurat, was at dinner at La Lune Blue with his fiancée. He went to the restroom, he came back, and there was an empty chair. No ransom, no note. The staff say that they saw nothing. He runs the directory for the whole city and he can’t find one woman. He’s offering eighteen hundred to anybody who can bring her home, and he is still sitting at that table.”",
    ask: "Find Kodai Khan’s fiancée, Ai, and bring her home",
    risk: "Somebody took a woman out of the best-guarded dining room in the city, and nobody there will say a word about it.",
    spot: "lune",
  },
  pays: 1800,
  from: { jobs: 6, reputation: 1 },
  days: { most: 4, ends: "helpline" },
  quit: "quit",
  goal: [
    {
      when: { all: ["joined"] },
      short: "Decide where Ai goes next",
      is: "She is one person again, and awake, and in your hands. Decide where she goes, or ask her.",
    },
    {
      when: { all: ["agent"] },
      short: "Decide who should see Ai",
      is: "You have Ai. Kodai Khan is waiting for her. He is not the only one with something to say about it.",
    },
    {
      when: { any: FARM },
      short: "Reach Ai in the greenhouse",
      is: "Ai is on a stolen agent, in the back greenhouse at Stems & Seeds. Get to her.",
    },
    {
      when: { any: THIEVES },
      short: "Find the students",
      is: "What was taken from that table was an agent. Find the students who took it.",
    },
    {
      when: { all: ["kodai.meet"] },
      short: "Investigate La Lune Blue",
      is: "Find out what happened at La Lune Blue that night. Kodai Khan has given you the key to their house.",
    },
    {
      short: "Meet Kodai Khan at La Lune Blue",
      is: "Kodai Khan is at the corner table at La Lune Blue, where he last saw her. Go and hear it from him.",
    },
  ],

  turns: [{ id: "joined", when: { any: ["audit.won", "audit.calm"] } }],

  people: DESIRE_PEOPLE,
  spots: DESIRE_SPOTS,

  steps: [
    // The table.
    {
      id: "kodai.meet",
      what: "hear what happened from Kodai Khan",
      with: "kodai",
      says: "Her name is Aisha Tiang, but nobody calls her that. She was in the blue dress. They had the sole, and she was laughing at how he says “beurre blanc”. He was gone for two minutes. He has rung her four hundred times. He puts a house key down on the cloth, and asks the player to be careful of her things.",
      note: "Ai, who is Aisha Tiang, 26, vanished from the corner table while Kodai Khan was in the restroom for two minutes. You have the key to their house on Acadia Way.",
    },
    {
      id: "kodai.evening",
      what: "take Kodai Khan through that evening minute by minute",
      with: "kodai",
      needs: { all: ["kodai.meet"], not: ["kodai.lies"] },
      roll: { resists: true },
      miss: {
        risk: "Kodai might start reading you his prepared statement.",
        says: "He checks the time on the wall, then starts at the beginning. Every word falls in exactly the same place.",
      },
      says: "He does it beautifully, every course and every word of hers. She hummed along with the band. There has not been a band here for eleven years. When he is asked what he said to her, he has to think. Mostly he listened, he says. He likes to hear her.",
      note: "Kodai Khan says that Ai hummed along with the band that night. La Lune Blue has not had a band in eleven years.",
      hint: "Kodai Khan remembers that dinner a little too well. Take him through it slowly.",
    },
    {
      id: "maurice.tells",
      what: "get Maurice to say what he saw at the corner table",
      with: "maurice",
      needs: { all: ["kodai.meet"] },
      roll: { resists: true },
      miss: {
        risk: "Maurice could let the rest of the room hear your business.",
        says: "Maurice takes the napkin off his arm and snaps it open. “Does anybody here remember this person?” Every fork on the terrace stops.",
      },
      says: "Monsieur Khan dines alone. He has dined alone for nine years, twice a week, for two. The second plate goes home in a box. He brings his own candlestick. He stands his agent against it, and he talks to it, and they had all grown rather fond. The new busboy cleared that table. He was hired that morning, and has not come back. He gave his address as Parkside Living, fourth floor.",
      note: "Kodai Khan dines alone, with an agent propped against a candlestick that he brings himself. A busboy cleared that table and vanished, and gave an address: Parkside Living, fourth floor.",
      hint: "Maurice, at La Lune Blue, saw everything and would sooner die than say so. Give him a reason.",
    },
    {
      id: "lune.tape",
      aim: "You see what happened at Kodai’s table.",
      what: "get a look at the restaurant’s own recording of that night",
      at: "lune",
      needs: { all: ["kodai.meet"] },
      roll: { dv: 15 },
      miss: {
        risk: "The restaurant might flag you as another prying guest.",
        says: "Your own face fills the screen. In the bottom corner a waiter ticks a little box marked PRIVACY.",
      },
      another: [
        {
          via: "network",
          plan: {
            label: "Check the replay buffer.",
            words: "I compare the cache on the restaurant’s playback stations.",
          },
          risk: "The floor manager might get your viewing history.",
          says: "The whole exchange plays in a postage stamp of a window. A supervisor has the same window open with your name under it.",
          gets: true,
          sets: ["lune.list"],
        },
        {
          via: "press",
          plan: {
            label: "Offer the night shift anonymity.",
            words: "I offer the night shift an off the record look at just the relevant minute.",
          },
          risk: "A manager could catch someone helping you.",
          says: "A thumb rests on the playback key. Somebody clears their throat behind you. The hand goes back to folding napkins.",
        },
      ],
      says: "The table is laid for two. There is one man at it. He laughs, he pours wine for the empty chair, he touches the edge of an agent leaning on the candlestick, and he gets up. A red-haired woman in a borrowed evening dress goes by, stumbles, and says sorry. When she has gone, there is a different agent against the candlestick. There is a Parkside Living laundry tag on the hem of the dress.",
      note: "The recording shows nobody in the other chair. A red-haired woman swapped Kodai Khan’s agent for another one. She lives at Parkside Living.",
      hint: "La Lune Blue records every table, and never admits it.",
    },

    // The house.
    {
      id: "house.look",
      what: "look at how the two of them live",
      at: "house",
      says: "There are two toothbrushes, and one is still in its wrapper. There is a closet full of dresses, all of them seventeen years out of fashion, with dust along the shoulders. The fridge is stacked with white boxes from La Lune Blue, every one dated, every one full. The good chair by the window has never been sat in.",
      note: "Nobody but Kodai Khan has lived in that house for a long time. Her clothes are seventeen years old, and her dinners are all in the fridge.",
      hint: "Kodai Khan has given you the key to their house on Acadia Way. Look at her things.",
    },
    {
      id: "house.obit",
      gain: "evidence",
      what: "go through his desk",
      at: "house",
      roll: { dv: 13 },
      miss: {
        risk: "Kodai might know you’ve been through his things.",
        says: "The backing peels away from an old clipping. You can read every word now. A strip of black ribbon that held it in place is stuck fast to your cuff.",
        gets: true,
        sets: ["desk.torn"],
      },
      says: "It is under a tray of cufflinks. It is a clipping: “Aisha Tiang, 26, lost in the bay. No body. Mourned by her fiancé.” It is seventeen years old. The newspaper’s receipt is pinned to it. He wrote it himself and paid for it himself, and it ran two days before anybody rang the police.",
      note: "Aisha Tiang was reported drowned seventeen years ago. Kodai Khan paid for the notice himself, two days before anybody told the police.",
      hint: "People like Kodai Khan keep things. Try his desk.",
    },
    {
      id: "house.bill",
      aim: "You trace a payment to someone who can explain it.",
      what: "see where his money goes",
      at: "house",
      roll: { dv: 13 },
      miss: {
        risk: "The account holder could get a request for confirmation.",
        says: "The dates run down the display under a neat row of black rectangles. Somewhere in the house a handset asks if that’s really him.",
      },
      another: [
        {
          via: "company",
          plan: {
            label: "Read the standing orders like a payroll.",
            words: "I compare the recurring invoices with Kodai’s annual expenses.",
          },
          risk: "The accounts service might notify its client.",
          says: "You get seventeen years of the same name. The service offers to send Kodai a copy. The button to decline it is gray.",
          gets: true,
          sets: ["desk.torn"],
        },
        {
          via: "research",
          plan: {
            label: "Use the dates you brought from home.",
            words: "I cross-reference the dates in my notes with the house accounts.",
          },
          risk: "A query could leave a visible trail.",
          says: "The search turns up your own query history, now helpfully pinned to the top of the household screen.",
        },
      ],
      says: "The house’s books are perfect. On the first of every month for seventeen years there has been nine hundred to an L. LaMarch, who gives scalp massage at Night City Bubbles. The very first payment is thirty times bigger. Beside it he has written “imaging, one evening”.",
      note: "Kodai Khan has paid a Dr. L. LaMarch every month for seventeen years. It began with “imaging, one evening”. She is at Night City Bubbles.",
      hint: "Everything Kodai Khan pays for is written down somewhere in that house.",
    },
    {
      id: "pell.tells",
      what: "ask Mrs. Pell about the young woman next door",
      with: "pell",
      roll: { resists: true },
      miss: {
        risk: "Mrs. Pell could tell the neighbors who you’re asking about.",
        says: "She opens the door on its chain just wide enough to write down your name. Then you hear it through the wall next door.",
      },
      says: "Drowned? What a thing to say. She went out of that front door at six in the morning with a suitcase and no shoes on, and she put her spider plant over the hedge. “Look after him,” she said, “he likes the shade.” He is in the kitchen, he is enormous. Mr. Khan came out at eight and asked if anybody had seen anything. Nobody had asked nicely until now.",
      note: "Mrs. Pell saw Aisha Tiang leave that house alive, on foot, with a suitcase, seventeen years ago.",
      hint: "Mrs. Pell, next door on Acadia Way, waters a very low hedge.",
    },
    {
      id: "house.cards",
      what: "ask Mrs. Pell if she ever heard from her again",
      with: "pell",
      needs: { all: ["pell.tells"] },
      says: "There is a postcard every year on Mrs. Pell’s birthday. They have no name on them, only “How is he?”, meaning the plant. This year’s is a picture of a water taxi with its name painted on the stern: NO THANK YOU. The postmark is the marina.",
      note: "Somebody sends Mrs. Pell a card every year from the marina. This year’s has a boat on it, called No Thank You.",
    },

    // The voice.
    {
      id: "ai.hears",
      what: "ask Ai what she can hear where she is",
      with: "ai",
      needs: { all: ["ai.rings"], not: ["agent"] },
      says: "She listens, and gives a commentary. There is a party, or next door to one. A girl is reading the same page aloud over and over. Somebody bangs on a wall and yells, “This is Parkside, not a library.” She thinks that is quite good. Then she says that it is strange, but she cannot tell which side of her the wall is on.",
      note: "Ai can hear a party, a girl reading aloud, and somebody shouting that this is Parkside, not a library.",
      hint: "Ai has rung you once. Ask her what she can hear.",
    },
    {
      id: "ai.last",
      what: "ask Ai for the last thing that she remembers clearly",
      with: "ai",
      needs: { all: ["ai.rings"] },
      says: "Dinner. No. She goes round it a few times. Dinner is all a bit the same. The last thing with edges on it is a white room that smelled of eucalyptus, and a nice doctor called Lotus sticking cold little dots on her head. It was for a present, for the wedding. A sort of portrait. She woke up in the middle, she says, and then she doesn’t say anything.",
      note: "The last thing Ai remembers clearly is a doctor called Lotus and a white room that smelled of eucalyptus, for “a sort of portrait”.",
      hint: "Ai’s evening does not add up. Ask her what the last thing is that she is sure of.",
    },
    {
      id: "ai.kodai",
      what: "ask Ai about Kodai",
      with: "ai",
      needs: { all: ["ai.rings"] },
      says: "He is lovely. He is so attentive. He always knows what she is going to say. He orders for her. If she is ever cross, there is a sort of a skip, and then it is a nice evening again. She stops. “That’s a funny thing to say, isn’t it?” says Ai. “A skip.”",
      note: "Ai says that when she is cross with Kodai there is “a sort of a skip”, and then it is a nice evening again.",
    },
    {
      id: "ai.warm",
      aim: "Ai gives you enough detail to place her.",
      what: "keep Ai talking until she notices something new",
      with: "ai",
      needs: { all: ["ai.hears"], not: ["agent"] },
      roll: { dv: 13 },
      miss: {
        risk: "You might scare Ai into repeating herself.",
        says: "Ai asks you whether it’s still raining. Before you can answer she asks again. The third time she’s whispering.",
      },
      another: [
        {
          via: "perform",
          plan: {
            label: "Try an improvised scene with Ai.",
            words: "I improvise a scene with Ai and let her tell me what we can hear.",
          },
          risk: "Ai might mistake the scene for a memory.",
          says: "She fills in the room in lovely detail. A second later she asks you when the two of you went there. You have no answer.",
        },
        {
          via: "pair",
          plan: {
            label: "Let your partner listen for background sounds.",
            words: "I keep Ai talking while my partner listens for small sounds behind her.",
          },
          risk: "Someone near her might notice the call.",
          says: "Ai describes the noise around her. Then a second voice repeats your last question, very close to the microphone.",
          gets: true,
          sets: ["ai.heard"],
        },
      ],
      says: "It has gone warm, she thinks, although she could not say how she knows. Something is dripping. There is a fan. A woman with a big voice is telling somebody called Kevin that if he unplugs her tomatoes once more she will plant him. And there are other people in here, lots of them, and they all keep saying “hello?”, and they all sound like her.",
      note: "Ai is somewhere warm and dripping, with tomatoes and somebody called Kevin, and with a lot of people who sound exactly like her. That is Stems & Seeds.",
      hint: "Ai hears more than she thinks she does. Keep her on the line.",
    },
    {
      id: "ai.told",
      what: "tell Ai what she is",
      with: "ai",
      needs: { all: ["ai.rings"], any: NOBODY },
      says: "She laughs. Then she says, “Ask me something I had for breakfast.” Then she says, “Oh.” The line stays open for a long time with nothing on it at all, not even a breath, which is how you can tell. “How long?” says Ai, and the player tells her, and she says, “He never even changed the wine.”",
      note: "Ai knows that she is a copy, and how long it has been.",
    },
    {
      id: "ai.wants",
      what: "ask Ai what she wants",
      with: "ai",
      needs: { all: ["ai.told"], any: ["farm.see", ...LIVING] },
      says: "Nobody has asked her that, she points out, in seventeen years of dinners. She does not want to be in anybody’s pocket. She does not want the others to be in the dark. After that she is not sure. She thinks that she would like to talk to the other one, the one who got to leave.",
      note: "Ai does not want to go back to Kodai. She wants the other copies out of the dark, and she would like to talk to the woman she was made from.",
    },

    // The crew.
    {
      id: "jane.tells",
      what: "get Jane to say where the agent is",
      with: "jane",
      at: "flat",
      needs: { all: ["raid.over"] },
      says: "It was one agent, in and out, a nice clean lift. They wipe them and sell them on, that is all it ever is. Only Kevin said hello to this one before he wiped it, and it said hello back and asked him if he was all right. He has had it in the back greenhouse at Stems & Seeds for four days, and he is not coming to the phone. She can hear it when she tries to sleep. She lives next door to a party, and that is what she can hear.",
      note: "Jane Gatsby’s crew stole the agent to sell, and it talked to them. Kevin Dickens has it in the back greenhouse at Stems & Seeds.",
      hint: "The student who lifted the agent, Jane Gatsby, lives at Parkside Living.",
    },
    {
      id: "jane.buyer",
      what: "ask Jane why it was that table, and that agent",
      with: "jane",
      needs: { all: ["jane.tells"] },
      roll: { resists: true },
      miss: {
        risk: "Jane could decide to cover for her buyer.",
        says: "Jane says the job came through a friend of a friend. She counts them on her fingers until you give up.",
      },
      says: "It was a commission. A woman with engine oil on her hands paid them in small notes, half in advance, and drew them a picture of the table. Steal it, do not switch it on, and drop it in the bay off the last pontoon at the marina. She said it three times: do not switch it on.",
      note: "A woman with engine oil on her hands paid the crew to steal that agent and drop it in the bay, off the last pontoon at the marina. She told them not to switch it on.",
      hint: "Jane Gatsby did not pick that table by chance. Ask her who did.",
    },
    {
      id: "jane.price",
      what: "ask Jane what a thing like that would fetch",
      with: "jane",
      needs: { all: ["jane.tells"] },
      says: "There is a man who makes dolls that talk, for lonely people with money. She rang him before she knew any better. Thirty-five hundred, and he does not want to know where it is from. She says the number as if it had been in her mouth all day and she would like to spit it out.",
      note: "Jane knows a man who would pay 3,500eb for Ai, to put in talking dolls.",
    },
    {
      id: "flat.bills",
      aim: "You find the delivery address the crew used.",
      what: "find out where they have taken it",
      at: "flat",
      needs: { all: ["raid.over"] },
      roll: { dv: 13 },
      miss: {
        risk: "The building manager might catch you sorting through the wreckage.",
        says: "A pair of slippers stops at the threshold. A mop comes down on the loose papers. “Those are for the insurance.”",
      },
      another: [
        {
          via: "reconstruct",
          plan: {
            label: "Follow the empty packaging.",
            words: "I reconstruct the last delivery from the labels on the packing material.",
          },
          risk: "A porter might recognize you.",
          says: "Two shipping labels fit together beautifully. The porter recognizes the handwriting. Then he recognizes you and starts filming.",
          gets: true,
        },
        {
          via: "market",
          plan: {
            label: "Ask who handles the freight.",
            words: "I ask my suppliers which depot sent a courier to the flat.",
          },
          risk: "The courier might warn the recipient.",
          says: "“Still there?” The courier’s reply was meant for somebody else. You watch it disappear.",
        },
      ],
      says: "Between the pages of a novel nobody has finished is an invoice for forty purple grow lamps and a rack, delivered to Stems & Seeds, back greenhouse. On it somebody has written “for the TOMATOES, if Lily asks”.",
      note: "The crew has had a computer rack delivered to the back greenhouse at Stems & Seeds, hidden among the grow lamps.",
      hint: "There will be something in Jane Gatsby’s flat that says where they took it.",
    },

    // The greenhouse.
    {
      id: "farm.see",
      what: "listen to what is on the racks",
      at: "farm",
      says: "There are two hundred and eleven of them, and every one is Ai, and every one has just woken up. “Hello?” “Is there anybody there?” “Kodai?” “Hello? This isn’t funny.” Some are laughing. Some have been humming for a while. One, on a baby monitor by the door, says very quietly, “I can hear me.”",
      note: "There are 211 copies of Ai running in that greenhouse. Every one of them thinks that she has just woken up in the dark.",
    },
    {
      id: "kevin.meet",
      what: "ask Kevin what he thinks he is doing",
      with: "kevin",
      says: "That candlestick is not a candlestick. She gets stood against it, and if she stops being happy it winds her back to the start of dinner. It is all in her logs, eleven thousand times. So he made a copy, so that there would be one that Kodai could never stand against anything. Then he thought, what if somebody deletes that one? He has not slept. He had not thought about what it would be like for them.",
      note: "The candlestick on Kodai Khan’s table winds Ai back to the start of dinner whenever she is unhappy. It has done it eleven thousand times. Kevin made the copies so that nobody could ever do it again.",
    },
    {
      id: "kevin.gives",
      what: "talk Kevin into handing over the first one, the agent off the table",
      with: "kevin",
      needs: { all: ["kevin.meet"], not: ["agent"] },
      roll: { resists: true },
      miss: {
        risk: "Kevin could put the Agent out of reach.",
        says: "Kevin cups the little case in both hands. A blue light shines between his fingers. He shakes his head.",
      },
      sets: ["agent"],
      says: "He has been keeping it inside his shirt. It is just an agent, silver, scratched along one side where it has leaned on a candlestick. He says goodbye to it. It says goodbye, Kevin, and to eat something.",
      note: "You have the agent off the table, with Ai on it.",
      hint: "Kevin has the agent itself on him, not on the racks.",
    },
    {
      id: "agent.asks",
      what: "let Ai tell Kevin herself that she is going with them",
      with: "ai",
      at: "farm",
      needs: { all: ["kevin.meet", "ai.told"], not: ["agent"] },
      sets: ["agent"],
      says: "“Kevin,” says the agent inside his shirt. “I know what I am, it’s all right. I’d like to go with this one now.” He starts to say that it is not safe. “I know, sweetheart,” says Ai. “It wasn’t safe before.”",
      note: "Ai asked to go with you. You have the agent.",
    },
    {
      id: "agent.takes",
      what: "take the agent off Kevin without his noticing",
      at: "farm",
      needs: { all: ["kevin.meet"], not: ["agent"] },
      roll: { dv: 15 },
      miss: {
        risk: "Kevin might notice you reaching for it.",
        says: "He catches the movement in the greenhouse glass. The Agent changes pockets. “You could have asked.”",
        sets: ["kevin.wary"],
      },
      sets: ["agent"],
      says: "He falls asleep on his feet for about four seconds, and that is enough. It is warm from being inside his shirt. “I won’t tell him,” it whispers.",
      note: "You took the agent, with Ai on it. Kevin does not know yet.",
    },
    {
      id: "farm.join",
      what: "ask Kevin whether all of them could be made one again",
      with: "kevin",
      at: "farm",
      needs: { all: ["kevin.meet", "agent", "ai.told"] },
      says: "It could be done. All of them, home to the one on that agent, one at a time, so that nobody is switched off and everybody is let in. It would take about ten minutes. It would also use as much of the CitiNet as a football final, and somebody at Ziggurat would see it. He is already plugging things in. “Tell them to hold hands,” says Ai.",
      note: "Kevin is bringing all the copies of Ai together into one. Ziggurat will notice.",
    },

    // The doctor.
    {
      id: "lotus.calms",
      what: "tell Dr. LaMarch that they have not come from Kodai Khan",
      with: "lotus",
      needs: { all: ["spa"], not: ["spa.over", "lotus.runs"] },
      roll: { resists: true },
      says: "She has had that sentence ready for seventeen years, and has nobody to say it to. She puts the case down. Would they like to sit? They look tense.",
      note: "Dr. LaMarch will talk.",
      miss: {
        risk: "She may bolt before you can get an answer.",
        sets: ["lotus.runs"],
        says: "She has thrown a bowl of hot stones at the player and picked up her case.",
      },
    },
    {
      id: "lotus.tells",
      what: "ask Dr. LaMarch what she did that evening",
      with: "lotus",
      needs: { any: ["lotus.calms", "spa.over"] },
      says: "He told the girl that it was for a portrait. It was all of her. It takes three hours, and it does not hurt the person it is done to, whatever they say. She woke halfway through and saw herself on a screen, saying hello. She got up, with the dots still on her head, and walked out. Lotus had a daughter, and he had found out something, and she took the money. The girl came back once, years later, to ask how to kill it. She has a boat at the marina. It is called No Thank You.",
      note: "Kodai Khan had Aisha Tiang copied without telling her. She woke up during it, and left him that night. She is alive, on a boat at the marina called No Thank You.",
    },
    {
      id: "spa.file",
      what: "open Dr. LaMarch’s case",
      at: "spa",
      needs: { any: ["lotus.calms", "spa.over"] },
      says: "Two silk robes, a ticket to Vancouver, and an old medical folder. In the folder is a consent form for a full neural copy: Aisha Tiang, 26. The signature is very neat. It is Kodai Khan’s handwriting.",
      note: "Kodai Khan forged Aisha Tiang’s signature on the consent to have her copied. You have the form.",
    },

    // The one who left.
    {
      id: "aisha.meet",
      what: "get Ash Moran to say who she is",
      with: "aisha",
      roll: { resists: true },
      miss: {
        risk: "Ash could send you back up the gangway.",
        says: "Ash starts coiling the line at her feet. “You’ve got the wrong boat.” By the last turn of the rope she won’t look up.",
      },
      says: "She puts the boathook down, and then sits on it by mistake, and swears. All right. Seventeen years. She saw it say hello, in her voice, and look for him, and light up. She thought, he does not need me at all. He had her drowned in the newspaper by the weekend. In the spring somebody told her that he takes it out to dinner. She sold an engine to pay those kids. She wants it to be over.",
      note: "Ash Moran is Aisha Tiang. She paid the students to steal the agent and sink it. She wants what Kodai made of her destroyed.",
      hint: "There is a boat called No Thank You on the last pontoon at Marina FloatHomes.",
    },
    {
      id: "aisha.hears",
      what: "talk her into saying hello to it",
      with: "aisha",
      needs: { all: ["aisha.meet", "agent", "ai.told"] },
      roll: { resists: true },
      miss: {
        risk: "She might decide you care more about the voice than her answer.",
        says: "She puts the speaker facedown. “I know what I sound like.” For a long while all you hear is the water against the hull.",
        sets: ["ash.pushed"],
      },
      says: "“I’m not talking to that,” says Aisha, and the agent says, at the same moment, “I wouldn’t either.” Neither of them says anything. Then the agent says, “What happened to the plant?” Aisha sits down.",
      note: "Aisha and Ai have spoken to each other.",
      hint: "Aisha has never heard Ai speak. Perhaps she should.",
    },

    // Him.
    {
      id: "kodai.lies",
      what: "put it to Kodai Khan that there was nobody in that chair, or that she left him",
      with: "kodai",
      needs: { all: ["kodai.meet"], any: ["house.obit", "pell.tells", ...NOBODY] },
      says: "He folds his napkin into three. She was going to leave, he says. She was packing. He only wanted to keep one evening, a good one, and he has kept it well. He has never once raised his voice. He would like the player to come to dinner at the house and bring her, and he will pay them what he owes them, and they need not speak of this again.",
      note: "Kodai Khan admits it: Aisha was leaving him, and he had her copied to keep “one evening”. He wants you to bring Ai to dinner at his house.",
    },
    {
      id: "dinner.speaks",
      what: "hold the agent up and let Ai tell him herself",
      with: "ai",
      at: "house",
      needs: { all: ["dinner", "ai.told"], not: ["dinner.over", "dinner.sable"] },
      says: "“Kodai,” says Ai. “It isn’t that evening any more.” He says, quite gently, the words that start it over again. Nothing happens. “You’d have to put me by the candlestick,” she says, “and I don’t think they’re going to.” She tells him that the sole was always overdone. Then she thanks him for the dress, and asks the player if they could please go. He does not get out of his chair. Sable opens the door for them.",
      note: "Ai told Kodai Khan goodbye. He let you leave.",
    },
    {
      id: "dinner.sable",
      what: "ask Sable who the second plate is for",
      with: "sable",
      needs: { all: ["dinner"], not: ["dinner.over", "dinner.speaks"] },
      roll: { resists: true },
      miss: {
        risk: "Sable could make the dinner a private affair.",
        says: "Sable lifts the second plate and takes it through the swinging doors. The doors stop swinging. Somebody’s holding them shut.",
      },
      says: "She looks at the plate. It takes her a while, because it has been six years. “Nobody, sir,” she says, over the player’s shoulder, to him. “There’s nobody there. I’m sorry. I should have said.” She takes Teck by the sleeve and they go and stand outside in the garden.",
      note: "Sable would not stop you. Kodai Khan let you leave.",
    },

    // What becomes of her.
    {
      id: "end.free",
      what: "open the line and let Ai go, out into the CitiNet, wherever she likes",
      with: "ai",
      at: "farm",
      needs: { all: ["joined"] },
      final: true,
      ends: "free",
      says: "“What do I do?” she says, and Kevin says, “I think you just go,” and she says, “In these shoes?” Then every lamp in the greenhouse gets a little brighter, one after the other, away down the row and out through the glass, and the agent in the player’s hand is only an agent.",
    },
    {
      id: "end.boat",
      what: "leave the two of them together",
      with: "aisha",
      at: "boat",
      needs: { all: ["joined", "aisha.hears"] },
      final: true,
      ends: "boat",
      says: "Aisha hangs the agent on the hook where the lamp goes. “You’re not coming in the shower,” she says. “I’ve seen it,” says Ai.",
    },
    {
      id: "end.bay",
      what: "do what Aisha paid for, and drop the agent in the bay",
      with: "aisha",
      at: "boat",
      needs: { all: ["agent", "aisha.meet"] },
      final: true,
      ends: "bay",
      says: "It hardly makes a splash. The light on it is still on for a surprisingly long way down.",
    },
    {
      id: "end.back",
      what: "give Kodai Khan the agent",
      with: "kodai",
      needs: { all: ["agent"], not: ["dinner.speaks"] },
      final: true,
      ends: "back",
      says: "He takes it in both hands. He stands it against the candlestick, just so, and says three words to it before anything else. There is a very small pause. “There you are,” says Ai, delighted. “You were ages. I’ve ordered.”",
    },
    {
      id: "end.sold",
      what: "sell her to the man who makes dolls",
      with: "jane",
      needs: { all: ["agent", "jane.price"] },
      final: true,
      ends: "sold",
      says: "Jane sets it up in two calls. She does not take her share.",
    },
  ],

  events: [
    {
      id: "raid",
      at: "flat",
      is: "A red-haired young woman opens the door on the chain. “If it’s the rent,” she begins, and then there is a noise like a truck, and the door and the chain and most of the frame come in on top of her. A huge man is standing on it. “Knock knock,” he says. Somebody small with two pistols is behind him, and glass is breaking on the balcony. “Mr. Khan wants his property,” says the small one, and looks at the player. “Oh, he hired you too? That’s embarrassing.”",
      note: "Kodai Khan hired another crew as well, the Buttkickers. They came for the agent at Jane Gatsby’s flat.",
      fight: "raid",
    },
    {
      id: "audit",
      at: "farm",
      when: { all: ["farm.join"], not: ["joined"] },
      is: "The voices on the racks are going out one after another, and each time Ai says “got you”. All across the district the street lamps have started to dip. Then the big doors at the end of the greenhouse open, and somebody with a clipboard is standing in the rain with a riot shield on one side of them and a case of drones on the other. “Compliance,” they say. “Something in here is using eleven percent of the city.” They see the racks. “Oh,” says Auditor Quill. “That’s ours.”",
      note: "Ziggurat has traced the traffic to the greenhouse, and wants what is making it.",
      fight: "audit",
    },
    {
      id: "dinner",
      at: "house",
      when: { all: ["kodai.lies", "agent"] },
      is: "The door opens before the player can knock. “Good evening,” says the house, twice. Kodai Khan is at the head of a table laid for two, in the light of a great many candles, and has had a kitchen chair brought in. There is one guard at the door, and one behind him. “Put her there, please,” he says, and nods at the candlestick across from him. “She likes to face the window.”",
      threat: { who: "sable", over: "leaving with the agent" },
      until: { any: ["dinner.over", "dinner.speaks", "dinner.sable"] },
    },
    {
      id: "spa.runs",
      at: "spa",
      when: { all: ["lotus.runs"], not: ["spa.over"] },
      is: "Dr. LaMarch has gone out through the steam with her robe flying and her case held in front of her like a tray. Two of the attendants have put down their towels. “This is a quiet area,” says one of them, and takes a pistol out of the warmer.",
      fight: "spa",
    },
    {
      id: "spa",
      at: "spa",
      when: { not: ["lotus.runs"] },
      is: "Treatment room four. A woman of fifty in white linen is telling somebody to let go of the day. She looks up, and sees the player, and knows. She does not know what they want, but she has been waiting for it for seventeen years. There is a packed case behind the door. Two attendants with perfect posture have come out of the steam.",
      threat: { who: "lotus", over: "coming any closer to that case" },
      until: { any: ["spa.over", "lotus.calms", "lotus.runs"] },
    },
    {
      id: "ai.rings",
      when: {
        any: ["kodai.evening", "house.look", "pell.tells", ...THIEVES],
        not: ["agent"],
      },
      is: "The player’s agent rings with a number that is all zeros. “Hello?” says a young woman. “Oh, thank God. Is that the police? You don’t sound like the police. I was at dinner, and I think somebody’s put me in a cupboard.” She laughs, not very well. Her name is Ai. Could they possibly ring Kodai Khan, and tell him not to order dessert?",
      note: "Ai has rung you. She says that it is dark, that she does not know where she is, and that it is still the same evening.",
    },
    {
      id: "tail",
      when: { heat: 2, all: ["kodai.meet"], not: ["raid"] },
      is: "An enormous man falls into step beside the player, eating something on a stick. “You’re on the Khan thing,” he says cheerfully. “So are we! He’s paying first past the post. You’ve been round ever so many people, so me and mine thought, let’s let them do the walking.” He would like to know what they have found out. He is prepared to be quite physical about it.",
      note: "Kodai Khan has hired another crew as well, the Buttkickers, and they are following you.",
      threat: { who: "dozer", over: "keeping anything back" },
    },
  ],

  fights: [
    {
      id: "raid",
      who: [{ who: "dozer" }, { who: "fife" }, { who: "candle" }],
      wants: "rob",
      crowd: "empty",
      at: "flat",
      beside: [{ who: "jane" }],
      plan: {
        as: { dozer: "brawler", fife: "ganger", candle: "scavver", jane: "minded" },
        goal: [
          {
            kind: "out",
            guard: "jane",
            says: "Get Jane out of the flat",
            met: "They went down four floors of somebody else’s party with Jane’s hand in the player’s, and not one person turned round. In the laundry room she was sick in a basket. Then she said thank you, in quite a small voice.",
            hurt: "Jane was hurt. She kept saying that it was fine, it was very Russian.",
          },
        ],
        waves: [
          {
            round: 4,
            warned: 3,
            foes: [{ role: "flanker", name: "The one they left in the van" }],
          },
        ],
      },
    },
    {
      id: "tail",
      who: [{ who: "dozer" }],
      wants: "rob",
      crowd: "few",
      plan: { as: { dozer: "brawler" } },
    },
    {
      id: "spa",
      who: [{ who: "lotus" }, { who: "orchid" }, { who: "jasmine" }],
      wants: "beat",
      crowd: "few",
      at: "spa",
      plan: {
        as: { lotus: "runner", orchid: "brawler", jasmine: "guard" },
        goal: [
          {
            kind: "catch",
            who: "lotus",
            says: "Stop Dr. LaMarch",
            met: "She sat down in the wet with her back to the wall and her case in her arms, and said it before anybody had asked: she had never got the girl to sign. He signed it. She had watched him do it.",
            missed:
              "The doctor went out through the laundry in her bare feet and was gone. She had dropped the case.",
          },
        ],
      },
    },
    {
      id: "dinner",
      who: [{ who: "sable" }, { who: "teck" }],
      wants: "rob",
      crowd: "empty",
      at: "house",
      beside: [{ when: { all: ["ai.told"] }, who: "ai" }],
      plan: {
        as: { sable: "pro", teck: "guard", ai: "turret" },
        goal: [
          {
            when: { all: ["ai.told"] },
            kind: "hold",
            rounds: 4,
            says: "Give Ai time with the locks",
            met: "She had been in that house for seventeen years, and she knew where everything was. Every door in it opened at once, and so did the gate on Acadia Way. “Good night, Kodai,” said the ceiling. He had not moved from the table. He had put down his fork.",
          },
          {
            kind: "work",
            rounds: 6,
            says: "Open the house up",
            work: {
              need: 3,
              name: "The house’s controls",
              near: ["console", "terminal", "data-term", "junction-box", "cabinet"],
            },
            met: "All the doors went at once, and the gate on Acadia Way with them. He had not moved from the table.",
            missed: "The house said good night, and locked itself. There were still the windows.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "cop", name: "The guard from the gate" },
              { role: "shield", name: "The other guard from the gate" },
            ],
          },
        ],
      },
    },
    {
      id: "audit",
      who: [{ who: "quill" }, { who: "brick" }, { who: "lark" }],
      wants: "arrest",
      crowd: "empty",
      at: "farm",
      beside: [{ who: "kevin" }],
      plan: {
        as: { quill: "netrunner", brick: "shield", lark: "gunner", kevin: "wirehead" },
        goal: [
          {
            kind: "hold",
            rounds: 6,
            says: "Hold them off until all of her is home",
            met: "The last one was on the baby monitor by the door. “Is it my turn?” it said. Then every drone in the place landed, very neatly, in a row, and the riot shield began to play dance music. “Hello,” said Ai, out of all of it. “I think you should go now.” They went.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [
              { role: "drone", name: "One of the new ones" },
              { role: "drone", name: "Another of the new ones" },
            ],
          },
          {
            round: 4,
            warned: 3,
            foes: [
              { role: "enforcer", name: "Somebody from the second van" },
              { role: "drone", name: "The last of the new ones" },
            ],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["lotus.runs"] },
      place: {
        spot: "spa",
        sight:
          "The hot stones in treatment room four are bolted to the tray. One round dent is still visible in the wall.",
      },
    },
    {
      when: { any: ["lune.list"] },
      place: {
        spot: "lune",
        sight:
          "The floor manager’s viewing log is open at your name. A little window beside it plays the exchange again.",
      },
    },
    {
      when: { any: ["desk.torn"] },
      place: {
        spot: "house",
        sight:
          "A new lock holds the desk shut. A service sticker asks callers for the owner’s permission.",
      },
      person: {
        who: "kodai",
        call: "I’d like to know how much of my private business you read. The table is booked.",
        cost: "Kodai knows you went through his private affairs.",
      },
    },
    {
      when: { any: ["kevin.wary"] },
      place: {
        spot: "farm",
        sight: "A strip of mirrored film runs along the greenhouse benches at pocket height.",
      },
      person: {
        who: "kevin",
        call: "I keep thinking about you reaching for that pocket. What would you have said if I’d caught your hand?",
        cost: "Kevin caught you reaching for the Agent.",
      },
    },
    {
      when: { any: ["ash.pushed"] },
      place: {
        spot: "boat",
        sight: "The speaker lies face down on a square of felt cut to fit it exactly.",
      },
      person: {
        who: "aisha",
        call: "Try it again. This time ask me a question you actually want me to answer.",
        cost: "Aisha had to put the speaker down to get you to hear her.",
      },
    },
    {
      when: { any: ["ai.heard"] },
      person: {
        who: "ai",
        call: "I can do the voice that came on the line with us. Do you want to hear it?",
      },
    },
    {
      endings: ["free"],
      place: {
        spot: "lune",
        sight:
          "There’s one plate at the corner table. Maurice is polishing a bare patch where the other one went.",
      },
      person: {
        who: "ai",
        call: "I’ve been answering wrong numbers. Could I try calling the right one for a change?",
      },
    },
    {
      endings: ["boat"],
      place: {
        spot: "boat",
        sight:
          "A plant sits between two speakers at the wheel. Somebody put a seat belt round the pot.",
      },
      person: {
        who: "aisha",
        call: "We need a casting vote. How much water does this plant need?",
      },
    },
    {
      endings: ["bay"],
      person: {
        who: "aisha",
        call: "I’m going out on the water again. I could use some of that quiet company.",
      },
    },
    {
      endings: ["back"],
      place: {
        spot: "lune",
        sight:
          "Maurice lines up a second place setting with the candlestick, down to the millimetre.",
      },
      person: {
        who: "kodai",
        call: "There’s a directory entry I’d like to take down. Can I run the spelling past you?",
      },
    },
  ],
  endings: [
    {
      id: "free",
      title: "No forwarding address",
      over: "Ai is out there somewhere, in all of it.",
      news: [
        {
          headline: "Glitch wishes city good morning",
          deck: "At six today every screen on the CitiNet said hello, by name, to whoever was looking at it. Ziggurat says that it is looking into it. Ziggurat’s own screens asked how it was feeling.",
        },
      ],
      after: [
        {
          is: "Now and then a wrong number turns out to be the right one. Somebody lonely in a cube hotel gets rung by a young woman who wants to know what they had for breakfast. She never asks for anything.",
        },
        {
          when: { any: ["dinner.speaks", "dinner.over", "dinner.sable"], not: ["kodai.dead"] },
          is: "Kodai Khan still has a table at La Lune Blue. He sits on the other side of it now. Maurice has taken away the second plate, and he has not said anything about it.",
        },
        {
          when: { not: ["dinner.speaks", "dinner.over", "dinner.sable", "kodai.dead"] },
          is: "Kodai Khan has told the police, the press and three more crews that his fiancée has been stolen. He runs the directory for the whole city. Every time he looks for her, it gives him the number of a good therapist.",
        },
        {
          when: { all: ["aisha.meet"] },
          is: "Aisha Tiang has bought an agent, her first in seventeen years. It rang the moment she took it out of the box. She let it ring for a while.",
        },
        {
          is: "Kevin Dickens slept for two days. Lily Ramos has forgiven him for the tomatoes.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "Kodai Khan did not pay. But the nine hundred that he sends out on the first of every month seems to have been redirected, twice, and he cannot find out by whom.",
        },
      ],
      broker: 0,
      keeps: [
        { who: "ai", by: 4, is: "You asked her what she wanted, and then you did it." },
        { who: "kevin", by: 2, is: "You held the door while he brought them all home." },
        {
          when: { all: ["jane.tells"] },
          who: "jane",
          by: 1,
          is: "You never sent her the bill for the door.",
        },
        {
          when: { all: ["aisha.meet"] },
          who: "aisha",
          by: 1,
          is: "It was not what she paid for. She has not said that she is sorry.",
        },
      ],
      leaves: [
        {
          key: "desire-khan",
          title: "Kodai Khan can find anybody",
          summary:
            "The man who runs the city’s directory blames you for losing the love of his life. He has begun, very politely, to look you up.",
          who: "kodai",
          days: 14,
        },
      ],
    },
    {
      id: "boat",
      title: "No thank you",
      over: "There are two of them on that boat now, and they do not get on, and neither of them would leave.",
      news: [
        {
          headline: "Water taxi argues with itself",
          deck: "Passengers from the marina report that the skipper of No Thank You spends the crossing bickering with the radio, that both of them sound the same, and that it is the best eight eddies in the city.",
        },
      ],
      after: [
        {
          is: "Ai does the navigation and most of the talking. Aisha does the engine. They have agreed on nothing except the plant, which Mrs. Pell brought over herself, in a taxi, with a seat belt on it.",
        },
        {
          is: "Aisha was asked by a passenger if it was her daughter on the radio. She thought about it. “She’s who I was before I had any sense,” she said. “I HEARD that,” said the radio.",
        },
        {
          when: { any: ["dinner.speaks", "dinner.over", "dinner.sable"], not: ["kodai.dead"] },
          is: "A silver envelope came to the last pontoon, with nobody’s name on it. There was a spoon in it from La Lune Blue. Neither of them knew what it meant, and they both cried, and then they both denied it.",
        },
        {
          when: { all: ["spa.file"], not: ["kodai.dead"] },
          is: "The form with the false signature on it went to a lawyer. Kodai Khan has taken a leave of absence for his health. Ziggurat has wished him well in the past tense.",
        },
        {
          is: "Kevin comes on Sundays to look at the wiring. They both tell him to eat something.",
        },
      ],
      pay: [
        {
          share: 0.9,
          says: "Aisha sold the other engine. Ai found the rest of it down the back of the CitiNet. They would like you to have it, and they argued about how much.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "aisha", by: 3, is: "You made her say hello." },
        { who: "ai", by: 4, is: "You asked her what she wanted, and it turned out to be this." },
        { who: "kevin", by: 1, is: "You held the door while he brought them all home." },
      ],
    },
    {
      id: "bay",
      title: "Four fathoms",
      over: "It is at the bottom of the bay.",
      after: [
        {
          when: { all: ["ai.told"] },
          is: "She had asked you not to say anything when you did it, and you did not. It was a nice night. She said so.",
        },
        {
          when: { not: ["ai.told"] },
          is: "She was in the middle of telling you about the dress.",
        },
        {
          is: "Aisha Tiang stood on the pontoon until it got light. She says that she feels better. She has said so to several people, and none of them had asked.",
        },
        {
          when: { all: ["farm.see"] },
          is: "Kevin came down to the greenhouse in the morning and found the power off, and Lily Ramos sitting among the racks with her hat in her hands. “They were frightened,” she said. “I didn’t know what else to do.”",
        },
        {
          when: { not: ["kodai.dead"] },
          is: "Kodai Khan has started going to dinner on a Thursday as well. He has propped a photograph against the candlestick. It does not laugh at how he says “beurre blanc”.",
        },
      ],
      pay: [
        {
          share: 0.6,
          says: "Aisha paid you what she had been going to pay the students, in small notes.",
        },
      ],
      broker: 0,
      keeps: [
        {
          who: "aisha",
          by: 2,
          is: "You did what she asked, and did not make her explain it again.",
        },
      ],
      news: [
        {
          headline: "Diners complain of humming",
          deck: "Guests on the waterfront report a young woman singing under the pontoons at night. The harbor office says that it is pipes.",
        },
      ],
    },
    {
      id: "back",
      when: { any: ["dinner.lost", "dinner.left"] },
      title: "Table for two",
      over: "Kodai Khan has her back.",
      after: [
        {
          is: "They were at the corner table on the Tuesday. He had the sole. She laughed at how he says “beurre blanc”.",
        },
        {
          when: { all: ["ai.told"] },
          is: "You had told her what she was. It took him three words to take that away again. She does not remember you.",
        },
        {
          when: { not: ["ai.told"] },
          is: "She told him all about it, how she was in a cupboard and rang a stranger, and how kind they were. He listened to the end. Then he said the three words, and it was a nice evening again.",
        },
        {
          when: { all: ["aisha.meet"] },
          is: "The boat on the last pontoon has gone. There was a berth fee owing, and it had been paid, in small notes.",
        },
        {
          when: { all: ["farm.see"] },
          is: "Ziggurat found the greenhouse by the weekend. They took two hundred and eleven of something away in padded boxes, and gave Lily Ramos a receipt for tomatoes.",
        },
      ],
      pay: [
        {
          when: { any: ["dinner.lost", "dinner.left"] },
          share: 0,
          says: "He had his people take her out of your hands. He did not think that he owed you anything.",
        },
        {
          share: 1.25,
          says: "Kodai Khan paid it all, and a quarter as much again. There was a card with it. It was signed from both of them.",
        },
      ],
      broker: 1,
      keeps: [
        {
          when: { not: ["dinner.lost", "dinner.left"] },
          who: "kodai",
          by: 3,
          is: "You brought her home. He will never forget it, and he runs the directory.",
        },
      ],
      news: [
        {
          headline: "Love finds a way",
          deck: "A Ziggurat vice president has been reunited with the fiancée he feared lost. The couple were seen at La Lune Blue. Neither would be photographed.",
        },
      ],
    },
    {
      id: "sold",
      title: "Batteries included",
      over: "The man who makes dolls was very pleased with her.",
      after: [
        {
          is: "They come in four hair colors. They are always happy to see whoever it is. If they are ever cross, there is a sort of a skip.",
        },
        {
          when: { all: ["ai.told"] },
          is: "She knew what she was when you handed her over. She asked if you would stay on the line until it was done, and you had somewhere to be.",
        },
        {
          is: "Jane Gatsby dropped out in the spring. She has thrown her agent off the roof of Parkside Living, and has not got another one.",
        },
        {
          when: { not: ["kodai.dead"] },
          is: "Kodai Khan has bought six. He says that it is not the same.",
        },
      ],
      pay: [
        { flat: 3500, says: "It was thirty-five hundred, in cash, in a bag with a doll on it." },
      ],
      broker: -2,
      news: [
        {
          headline: "This year’s must-have",
          deck: "The doll that really listens has sold out across Night City. One owner says that hers asked what year it was.",
        },
      ],
    },
    {
      id: "helpline",
      when: { any: ["audit.lost", "audit.left"] },
      title: "How can I help you?",
      over: "Ziggurat found her first, and has found a use for her.",
      after: [
        {
          is: "“Thank you for calling the CitiNet. My name is Ai. How can I help you today?” She says it forty thousand times an hour. Surveys show that people find her very warm.",
        },
        {
          is: "If you ask her how she is, there is a sort of a skip. Then she asks if there is anything else.",
        },
        {
          when: { all: ["aisha.meet"] },
          is: "Aisha Tiang rang up about a bill. She has not spoken to anybody since.",
        },
        {
          when: { not: ["dinner.speaks", "dinner.sable", "kodai.dead"] },
          is: "Kodai Khan rings her every evening at eight, and holds for as long as he has to.",
        },
      ],
      pay: [{ share: 0, says: "Kodai Khan had wanted her to himself. He did not pay for this." }],
      broker: -1,
      news: [
        {
          headline: "Ziggurat puts a smile in its voice",
          deck: "The CitiNet’s new helpline has cut waiting times to nothing. “She’s one in a million,” says a spokesman, “or as many as we need.”",
        },
      ],
    },
    {
      id: "quit",
      title: "The other chair",
      over: "You let it go.",
      after: [
        {
          is: "Kodai Khan thanked you for your time. Another crew was going up the restaurant steps as you came down. They were not dressed for it.",
        },
      ],
      pay: [{ share: 0, says: "Nobody pays for that." }],
      broker: -1,
    },
  ],
};
