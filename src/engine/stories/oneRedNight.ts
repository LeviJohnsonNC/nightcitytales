/** Somebody has to stop the Red Knight. An old set of bones with a new heart in it. House rule
 * from end to end, and none of it playtested. Whoever plays this game should not read on. */
import { CARDED, NAMED, RED_NIGHT_PEOPLE, RED_NIGHT_SPOTS } from "./redNightPeople";
import type { Story } from "./storyTypes";

export const ONE_RED_NIGHT: Story = {
  id: "story-one-red-night",
  title: "One Red Night",
  offer: {
    line: "an executive with a grudge against a helmet",
    client: "Michael Deckard",
    clientOrg: "Biotechnica, lately",
    pitch:
      "“Are you ready for a little knight hunt? Sorry. I’ve been saving that. The Red Knight, the one off the news, the one that took all those headsets hostage. It’s done another one, some student called Deckard, with drones, and it put the video out. The uncle wants it stopped, and by stopped he means dead. Three thousand, and he’s throwing in dinner. And listen, I don’t like it, but your picture’s going round with that video. Somebody thinks you’re IN it.”",
    ask: "Find the Red Knight for Michael Deckard, and kill whoever it is",
    risk: "Everybody who gets near this ends up on the news. You are already on it.",
    spot: "flat",
  },
  pays: 3000,
  from: { jobs: 10, reputation: 2 },
  days: { most: 5, ends: "late" },
  quit: "quit",
  goal: [
    {
      when: { all: ["down"] },
      short: "Decide what the city hears",
      is: "It was Michael Deckard in the Red Knight’s armor, and he is finished. Decide what the city is told about who did what.",
    },
    {
      when: { all: ["grove"] },
      short: "Face the Red Knight at Seral Grove",
      is: "The Red Knight is standing at the Deckard plot, in Seral Grove. End it.",
    },
    {
      when: { any: CARDED },
      short: "Reach the Deckard plot",
      is: "The silver card opens Seral Grove, a buried garden under Charter Hill. The Deckards have a plot there.",
    },
    {
      when: { all: ["ab.tells"] },
      short: "Identify the impostor",
      is: "The Red Knight is forty people who lost somebody to the water, and they never killed anyone. Somebody else is wearing their helmet. Find out who, and where that silver card goes.",
    },
    {
      when: { any: ["concert.over", "helmets.follow", "helmet.reads"] },
      short: "Follow the trail from the concert",
      is: "Somebody at that concert left a silver card behind, and forty people left in paper helmets. Follow either of them.",
    },
    {
      when: { all: ["raegan.tells"] },
      short: "Watch the crowd at Night City Plaza",
      is: "Protocon are playing Night City Plaza tonight, with a song meant to bring the Red Knight out. Help them put it on, and watch the crowd.",
    },
    {
      when: { all: ["raegan.calms"] },
      short: "Ask Raegan about Layla",
      is: "Raegan does not think that you are the Red Knight any more. Find out what she knows about Layla Deckard.",
    },
    {
      when: { all: ["michael.meet"] },
      short: "Have dinner at Mister Rice Guy",
      is: "Have dinner at Mister Rice Guy, next door. Michael Deckard says that it comes with a clue.",
    },
    {
      short: "Meet Michael in apartment 8C",
      is: "Michael Deckard is in apartment 8C at Pleasant Valley, and has a job for you.",
    },
  ],

  turns: [{ id: "down", when: { any: ["knight.won", "knight.calm"] } }],

  people: RED_NIGHT_PEOPLE,
  spots: RED_NIGHT_SPOTS,

  steps: [
    // 8C.
    {
      id: "michael.meet",
      what: "hear what Michael Deckard wants done",
      with: "michael",
      says: "His daughter. Then his boy, at that ghastly club. Now his sister’s son, who only ever worked in the laboratory in the summers. Michael Deckard counts them on his fingers, and looks at the hand. He does not want this Red Knight arrested, he says. He has had enough of the news. He wants it dead, he wants the helmet ON, and he would like a picture. He hands over two vouchers for the restaurant next door. “Have the eel,” says Michael. “That’s your first clue, Tiger. I just gave it to you.”",
      note: "Michael Deckard wants the Red Knight killed, with the helmet on, and a photograph. He says that your first clue is at Mister Rice Guy, next door.",
    },
    {
      id: "anya.tells",
      what: "talk to Anya up in the aviary, on her own",
      with: "anya",
      needs: { all: ["michael.meet"], not: ["grove"] },
      roll: { resists: true },
      miss: {
        risk: "Michael could hear that you went looking for a private word.",
        says: "Anya whistles softly through her teeth. A bird answers. From the next room a man asks who she’s talking to.",
      },
      says: "She does not say “y’know” once. The nephew was on the news at six, says Anya. Michael had his black tie out at four. She used to do his diary. The daughter, the lab boy, everybody who ever knew what came out of that pump: she has got it all in the diary, and beside each of them there is a dentist’s appointment. He has not got a dentist. “He asked me to marry him,” she says, “because I asked him about the dentist.”",
      note: "Anya says that Michael Deckard knew about his nephew’s death two hours before it was on the news. In his diary there is a “dentist’s appointment” on the day of every one of those deaths.",
      hint: "Anya goes up to the aviary at Pleasant Valley to get away from somebody. She might talk there.",
    },

    // Dinner.
    {
      id: "raegan.calms",
      what: "convince Raegan that they are not the Red Knight",
      with: "raegan",
      needs: { all: ["accuse"] },
      roll: { resists: true },
      says: "Raegan looks at them. She has a good stare, she has practiced it. She looks at the plate in her hand, which has a prawn on it, and she puts it down. “You’d have got me by now,” she says. “Wouldn’t you. I’ve been standing here with a PRAWN.” Then her face goes, all at once, and Shannah is there before it gets any further.",
      note: "Raegan Halley, who sings for Protocon, thought that you were the Red Knight. She does not think so now.",
      miss: {
        risk: "Raegan could start throwing things.",
        says: "“That’s EXACTLY what you’d say!” says Raegan. A plate goes past the player’s ear and is replaced, on the belt, by another plate.",
      },
      hint: "Raegan Halley is quite sure that you are the Red Knight, and she has got there by herself. She could be talked round.",
    },
    {
      id: "kin.act",
      what: "pretend to fight the band, all the way to the Inquisitors’ table",
      at: "sushi",
      needs: { all: ["accuse"], not: ["accuse.over"] },
      roll: { dv: 15 },
      says: "It is Kinneth who sees what they are doing. “Whatever you think,” he mutters, and swings at the player with a guitar, and misses by a careful meter. Four seconds later Brother Tern is in the miso and Sister Mercy is going round on belt six with a tray over her. The whole restaurant stands up and claps. Nobody likes those people.",
      note: "You and the band pretended to fight, and dealt with the Inquisitors by accident on purpose.",
      miss: {
        risk: "Somebody might take a real hit.",
        says: "The guitar connects. “Oh no,” says Kinneth. “Oh, I’m so sorry.” Sister Mercy has stood up.",
      },
    },
    {
      id: "raegan.tells",
      what: "ask Raegan about Layla Deckard",
      with: "raegan",
      needs: { any: ["raegan.calms"] },
      says: "She drank it, says Raegan. In every ad. Everybody else on the set had a bottle of something decent, and Layla said that would be lying. By the spring she could not hold a glass. Everyone says that the Red Knight killed her. The Red Knight never went near her: it was the water, and nobody would say so. That is what the song is about. They are doing it tonight in the Plaza, and she has leaked the title. It is called “Out of a Tap”. If that doesn’t bring them out, nothing will.",
      note: "Layla Deckard died of drinking her father’s water, and not at anybody’s hands. Protocon have written a song that says so, and will play it tonight at Night City Plaza to draw the Red Knight out.",
    },
    {
      id: "tip.traces",
      aim: "You trace the tip that brought Raegan here.",
      what: "find out who told Raegan that they would be here",
      with: "raegan",
      needs: { all: ["raegan.calms"] },
      roll: { dv: 15 },
      another: [
        {
          via: "network",
          plan: {
            label: "Check the first connection.",
            words: "I check the handshake on the oldest copy of Raegan’s message.",
          },
          risk: "The sender might get a read receipt.",
          says: "The address comes up. Raegan gets a little check mark beside it. So does whoever sent the tip.",
          gets: true,
          sets: ["tip.seen"],
        },
        {
          via: "press",
          plan: {
            label: "Ask a source to check the forwarding trail.",
            words: "I have a source check the route of Raegan’s message off the record.",
          },
          risk: "Your source might want the scoop.",
          says: "The first line of the reply is a proposed headline. The second is a request for comment.",
        },
      ],
      says: "It came to the band’s hotline, an hour ago. RED KNIGHT EATING AT MISTER RICE GUY. BRING FRIENDS. With a picture. It was not sent from an agent at all. It came over a wire, from the house telephone of a building that does not have anything else. Somebody has to lean out of the window to be sure of which one. It is right there. It is the eighth floor.",
      note: "The tip that set Raegan on you was sent from the house telephone at Pleasant Valley, on Michael Deckard’s floor.",
      miss: {
        risk: "You could lose the trail in all the forwards.",
        says: "It has been through so many hands that it has got somebody’s shopping list stuck to it. “Try it again tomorrow,” says Shannah.",
      },
      hint: "Somebody told Raegan that the Red Knight would be eating at Mister Rice Guy. She still has the message.",
    },

    // The show.
    {
      id: "show.sound",
      aim: "You get the sound working in time for the show.",
      what: "help Shannah get the sound working",
      with: "shan",
      at: "plaza",
      needs: { not: ["song"] },
      roll: { dv: 13 },
      another: [
        {
          via: "rig",
          plan: {
            label: "Listen to one channel at a time.",
            words: "I use my tools to isolate each channel for Shannah.",
          },
          risk: "A line check could go out live.",
          says: "You find the bad channel. Everybody hears Shannah tell you exactly what she thinks of the promoter before the music kicks in.",
          gets: true,
          sets: ["show.live"],
        },
        {
          via: "perform",
          plan: {
            label: "Make the sound check part of the show.",
            words: "I improvise a call and response so Shannah can test the sound.",
          },
          risk: "The crowd might refuse to give the stage back.",
          says: "The front row has a better chant. Shannah takes one earphone off, listens to it develop a second verse and shakes her head.",
        },
      ],
      says: "Every cable is black. They do it by pulling one end and seeing who shouts. When it comes on there is a hum that goes right through the grass and up into people’s teeth, and four thousand of them say “ooh”. Shannah counts to four. “You’re hired,” she says.",
      note: "You got the sound working for Protocon.",
      miss: {
        risk: "Everybody in the Plaza could hear the mistake.",
        says: "There is a noise like a cow going down a well. It is heard in Watson.",
      },
    },
    {
      id: "show.solo",
      what: "tell Kinneth that he should have a solo",
      with: "kin",
      at: "plaza",
      needs: { not: ["song"] },
      says: "“Oh, I don’t,” says Kinneth. “I mean, whatever the others.” The others look at each other. It turns out that everybody had always thought that he did not want one. He goes and stands behind an amplifier for a while. When he comes back he has retuned.",
      note: "Kinneth is getting a solo.",
    },
    {
      id: "show.watch",
      aim: "You spot the pattern in the crowd.",
      what: "get up somewhere high, and watch the crowd",
      at: "plaza",
      needs: { not: ["song"] },
      roll: { dv: 15 },
      miss: {
        risk: "Whoever you’re watching could pick you out against the lights.",
        says: "A spotlight catches you instead of the singer. You’re on both screens for just long enough to wave.",
      },
      another: [
        {
          via: "distance",
          plan: {
            label: "Get out of the lights.",
            words: "I use my {lens} to watch the rows from outside the light spill.",
          },
          risk: "The reflection might point right back at you.",
          says: "You catch the pattern just as the spotlight finds your glass. A dozen heads turn toward you.",
          gets: true,
        },
        {
          via: "pair",
          plan: {
            label: "Divide the crowd down the middle.",
            words: "My partner watches the aisles while I scan the seats.",
          },
          risk: "Both of you could wind up on the big screen.",
          says: "The kiss cam cuts from your face to your partner’s. Several thousand people wait to see what happens.",
        },
      ],
      says: "Four thousand people, and all of them are looking at the stage. There is one who is not. Gray hood, by the fountain, with a box on a strap. And there is something else. Here and there all over the grass, one to a row, there are people who are not dressed for it. A bus driver. Somebody’s gran. A girl with a cough. Each of them is holding a flat piece of red paper, and waiting.",
      note: "There was somebody in a gray hood at the concert with a control box. There were also forty people, one to a row, holding folded red paper.",
      hint: "It would be a good idea for somebody to be watching that crowd, and not the band.",
    },
    {
      id: "show.start",
      what: "tell Raegan that it is time",
      with: "raegan",
      at: "plaza",
      needs: { not: ["song"] },
      says: "Raegan has got hold of the thing that she wears round her neck. “If I stop in the middle,” she says, “it’s not because I’m scared.” Shannah counts to four.",
    },
    {
      id: "helmets.follow",
      what: "follow the people in the paper helmets",
      at: "plaza",
      needs: { any: ["concert.over"] },
      says: "They do not know how to be followed. They fold their hats up and put them in their shopping. They wait for the lights at every crossing. In the end there are forty of them on a number nine bus, driven by one of their own, and it stops outside a church in Little Europe. They go down some steps in single file. Somebody holds the door.",
      note: "The people in the paper helmets went to the hall under Holy Angels, in Little Europe.",
      hint: "Forty people in red paper helmets went home from that concert, and not one of them looked behind.",
    },
    {
      id: "helmet.reads",
      gain: "evidence",
      what: "unfold one of the paper helmets",
      at: "plaza",
      needs: { any: ["concert.over"] },
      says: "It is made out of a hymn sheet. It has got the number of the hymn on it, and a tea stain, and on the back in pencil somebody has written “Tues. Bring chairs in. NOT the helmet, Alan.” At the bottom it says HOLY ANGELS.",
      note: "The paper helmets are folded out of hymn sheets from Holy Angels, in Little Europe.",
    },

    // The hall.
    {
      id: "ab.tells",
      what: "ask Mr. Abernathy which of them is the Red Knight",
      with: "ab",
      roll: { resists: true },
      miss: {
        risk: "The room could think you came to name names.",
        says: "The scrape of a chair. Then another. Without anybody saying a word, the circle has closed in front of you.",
      },
      says: "There is a long silence. An old lady puts up her hand. Then the man beside her does, and then a girl, and then it goes all the way round the ring. “We take turns,” says Mr. Abernathy. They all lost somebody to that water. There is a rota. They write letters, they did the headsets, and the money went to the families, every penny, there are receipts. They have never hurt anybody. He has to stop there. But people are dead, he says, and it was the Red Knight, it said so on the news. So every one of them has been sitting here every Tuesday wondering which of the others it was.",
      note: "The Red Knight is forty people who lost somebody to Cactus Water. They take turns. They never killed anybody, and each of them is afraid that one of the others did.",
      hint: "There are forty people under Holy Angels who say that they are a choir.",
    },
    {
      id: "opal.book",
      what: "ask Opal to show them the book",
      with: "opal",
      needs: { all: ["ab.tells"] },
      says: "It is sixty-one names, one to a page, with a photograph, and the batch number off the bottle. There are letters. There is one from the laboratory, from a boy who worked there in the summers, saying that he had kept the samples and that he would swear to it. It has two dates on it, the day that he wrote it and, in Opal’s small square writing, the day that he died. They are a week apart. “He was going to help us,” says Opal. “So why would one of us?”",
      note: "Opal’s book has sixty-one names, with proof that Cactus Water killed them. Michael Deckard’s nephew had promised to testify for them, a week before he was killed.",
      hint: "There is a girl at Holy Angels who has got both arms round a book.",
    },
    {
      id: "ab.other",
      aim: "You narrow down who could have reached all three victims.",
      what: "go through the dates with them, one death at a time",
      with: "ab",
      needs: { all: ["opal.book"] },
      roll: { dv: 13 },
      another: [
        {
          via: "research",
          plan: {
            label: "Check records against the disputed dates.",
            words:
              "I compare my notes with the dates people wrote down, starting with the ones in dispute.",
          },
          risk: "Some of those notes might end up in circulation.",
          says: "The dates finally work. As the room empties you catch sight of a copy of your notes folded into a hymn book.",
          gets: true,
          sets: ["hall.copy"],
        },
        {
          via: "reconstruct",
          plan: {
            label: "Build a timeline people can correct.",
            words:
              "I reconstruct the sequence on a board and ask people to move just their own dates.",
          },
          risk: "The exercise could revive a private argument.",
          says: "Two people move the same card. Each is ready to explain, in detail, why the other has no business touching it.",
        },
      ],
      says: "It takes the back of three hymn sheets. On the night of the first one they were all at the hospital with Alan. For the second there was a bring-and-buy. For the third, twelve of them were in a bus. They go round the ring, and round again. It gets quieter. “It wasn’t any of us,” says an old lady. “It wasn’t ANY of us.” Somebody starts to cry, and it spreads. So then they put down who did know where all three of those people would be. There is only one name on that list. It is a family name.",
      note: "None of the forty can have killed anybody. The one person who knew where to find all three victims was Michael Deckard.",
      miss: {
        risk: "One disputed date could split the room.",
        says: "Nobody can agree about which Tuesday was the bring-and-buy. There is nearly a fight. Mr. Abernathy puts the urn on.",
      },
      hint: "Everybody at Holy Angels suspects everybody else, and nobody has ever sat down and compared diaries.",
    },

    // The card.
    {
      id: "card.raegan",
      what: "show the silver card to Raegan",
      with: "raegan",
      needs: { all: ["card"] },
      says: "“That’s a grave,” says Raegan. She went once. There is a garden under Charter Hill where rich people go when they are dead, all lights, no dirt. Layla used to say that she would hate it. “They’ll have put her in there anyway,” says Raegan. She turns it over. “This is a family card. You’d have to be a Deckard.”",
      note: "The silver card opens Seral Grove, a buried memorial garden under Charter Hill. It is a family card, so whoever carried it got it from a Deckard.",
      hint: "A silver card with nothing on it was dropped at the concert. Somebody who has been rich, or has loved somebody rich, would know it.",
    },
    {
      id: "card.michael",
      what: "show the silver card to Michael Deckard",
      with: "michael",
      needs: { all: ["card"] },
      says: "He looks at it for exactly as long as an innocent man would. “Seral Grove,” says Michael Deckard. “That’s where my girl is. That it should be hiding THERE.” He closes the player’s fingers round the card. His hands are very cold. “Go tonight, Tiger,” he says. “And I should go alone, if I were you. You don’t want to share the money.”",
      note: "Michael Deckard says that the card opens Seral Grove, under Charter Hill, and that you should go tonight, and alone.",
    },
    {
      id: "card.ab",
      what: "show the silver card to Mr. Abernathy",
      with: "ab",
      needs: { all: ["card", "ab.tells"] },
      says: "It goes round the ring. It stops at a very old man near the urn, who has not spoken before. He has cleaned that place for eleven years, he says, nights. Seral Grove. It is ever so nice. You polish the leaves. There has been somebody sleeping in there this month, by the Deckard girl. He had thought it was grief.",
      note: "The silver card opens Seral Grove, under Charter Hill. Somebody has been staying by the Deckard plot.",
    },

    // The Grove.
    {
      id: "grove.listens",
      what: "turn the sound back on, and hear what Layla is saying",
      at: "grove",
      needs: { all: ["grove"], not: ["knight.over"] },
      roll: { dv: 15 },
      miss: {
        risk: "The whole grove could hear. Raegan is counting on your discretion.",
        says: "The volume jumps straight to full. Every mourner on the path hears the message with you. Somebody sets down a bunch of carnations to listen.",
        gets: true,
        sets: ["grove.public"],
      },
      says: "It is a little brass switch, under a leaf. “…for the family plot,” says Layla Deckard. She is in a hospital gown, and somebody has put flowers round her out of light. “Hi, Mom. Hi, Ro. It’s the water. I told Dad in March. He said to finish the campaign.” She holds a glass up, and it shakes. “So. Finished.” The figure in the armor has not moved at all. “She was always dramatic,” it says.",
      note: "Layla Deckard left a message at her own grave. She told her father in March that the water was killing her, and he told her to finish the advertisements.",
      hint: "The picture of Layla Deckard in Seral Grove is saying something, and somebody has turned it off.",
    },
    {
      id: "knight.named",
      what: "call the Red Knight by his name",
      with: "knight",
      at: "grove",
      needs: { all: ["grove"], any: NAMED, not: ["knight.over"] },
      says: "“Michael,” says the player. Nothing happens for a moment. Then he puts up both hands and takes the helmet off, and he shakes his head to settle his hair. There is a smell of limes. “I did wonder,” says Michael Deckard, in his ordinary voice. “You see my difficulty. Somebody has got to be found in this. I had thought that it would be you.” He looks at the helmet. “But I’m a reasonable man, Tiger. What would it take for you to go home?”",
      note: "The Red Knight who does the killing is Michael Deckard, your client. He meant you to be found dead in the armor, and is offering you money instead.",
    },
    {
      id: "knight.go",
      what: "go for the Red Knight, whatever he offers",
      with: "knight",
      at: "grove",
      needs: { all: ["grove"], not: ["knight.over"] },
      says: "“I did ask nicely,” it says. It is taller than it had looked. All over the garden, in the steel trees, things unfold their wings.",
    },

    // What becomes of it.
    {
      id: "end.light",
      what: "put all of it out, with everybody’s name on it",
      at: "grove",
      needs: { all: ["down"], any: ["ab.tells", "raegan.tells"] },
      final: true,
      ends: "light",
      says: "The helmet comes off, in front of a camera. It is a very good picture. There is not a hair out of place. Behind him his daughter holds up a glass, and it shakes, and she says it again from the beginning.",
    },
    {
      id: "end.quiet",
      what: "say that the Red Knight is dead, and leave the forty out of it",
      at: "grove",
      needs: { all: ["down", "ab.tells"] },
      final: true,
      ends: "quiet",
      says: "They ring the news from the bus. It was one man, they say, and it always was. Mr. Abernathy listens with his hand over his mouth. Then he takes the papier-mâché helmet off his knees, and does not know where to put it.",
    },
    {
      id: "end.circle",
      what: "give Michael Deckard to the forty",
      at: "grove",
      needs: { all: ["down", "ab.tells"], not: ["knight.dead"] },
      final: true,
      ends: "circle",
      says: "They have brought a chair for him. They put it in the middle of the ring. Opal opens the book at the first page, and turns it round so that he can see. Somebody has filled a glass. “You don’t have to,” Mr. Abernathy tells him. “We’d only like you to look at it, while we read.”",
    },
    {
      id: "end.bury",
      what: "take what Michael Deckard offers, and see nothing",
      with: "knight",
      at: "grove",
      needs: { any: ["knight.named"], not: ["knight.over"] },
      final: true,
      ends: "bury",
      says: "“Eight thousand,” says Michael Deckard, “and nobody has to be found in it at all. It can simply stop.” He holds out his hand. It is very cold, even through the glove. “I knew you were a professional, Tiger.”",
    },
    {
      id: "end.names",
      what: "give Michael Deckard the names of the forty",
      with: "michael",
      needs: { all: ["ab.tells"] },
      final: true,
      ends: "names",
      says: "“Forty,” says Michael Deckard. He has got out a pen. “A bus driver. Oh, that IS sad.” He writes them all down in his diary, one to a day. By each one he puts: dentist.",
    },
  ],

  events: [
    {
      id: "accuse",
      at: "sushi",
      is: "“Welcome!” says the cat on the wall. “Your lucky treat is: SOMEBODY NEW!” There is a hand on the player’s shoulder. It is purple. “I know who you are,” somebody says into their ear. Then she says it again so that the whole restaurant can hear. “This is the RED KNIGHT! You killed Layla! You killed her brother!” All over the room chopsticks stop. At the next table a gaunt man in white has got to his feet, and a big woman with him. They have not been listening to her. They are looking at everybody’s chrome. “What a lot of sin,” says the man, and takes a saw out of his sleeve.",
      note: "Raegan Halley, the singer, has told a whole restaurant that you are the Red Knight. There were Inquisitors at the next table.",
      threat: { who: "dov", over: "refusing to be saved" },
      until: { any: ["accuse.over", "kin.act"] },
    },
    {
      id: "song",
      at: "plaza",
      when: { all: ["show.start"] },
      is: "She gets as far as the name. “This is for Layla Deckard,” says Raegan, and every light in the park goes out. There is a second of nothing. Then one person on the grass turns on a flashlight and holds it over their head, and they have a red paper helmet on. Then another. There are forty of them, one to a row, not saying a word. Raegan goes on, with no microphone, and four thousand people shut up so as to hear her. And over the top of the trees come three real lights, very fast, and they are not part of it.",
      note: "Forty people in the crowd put on red paper helmets when Raegan sang, and stood there. Then somebody sent drones at the stage.",
      fight: "concert",
    },
    {
      id: "card",
      when: { any: ["concert.over"] },
      is: "Kinneth has found something by the fountain, where the one in the hood had been. He holds it out to the player on his palm. It is a card, solid silver, quite heavy, with nothing on it at all. “It’s probably nothing,” says Kinneth.",
      note: "Whoever was flying those drones dropped a heavy silver card with nothing written on it.",
    },
    {
      id: "grove",
      at: "grove",
      is: "“You came by yourself?” says a voice, all round them, out of the trees. It is pleasant. It is in no hurry. “Or did you bring people? It doesn’t matter.” The river of numbers stops. There is a figure at the end of the path in red armor, real armor, with a plume. In front of it a girl made of light is talking and talking, and there is no sound. “I have been thinking about how they’ll find you,” says the Red Knight. “I think kneeling. I think that you’ll have been sorry.”",
      note: "The Red Knight was waiting for you in Seral Grove, in real armor, and means you to be found dead there.",
    },
    {
      id: "knight",
      at: "grove",
      when: { all: ["knight.go"], not: ["down"] },
      is: "The visor comes down. A cable as thick as a wrist drops from the back of the armor and plugs itself into the root of a steel tree, and every leaf in Seral Grove turns red.",
      fight: "knight",
    },
  ],

  fights: [
    {
      id: "accuse",
      who: [{ who: "dov" }, { who: "mercy" }],
      wants: "beat",
      crowd: "packed",
      at: "sushi",
      beside: [{ when: { all: ["raegan.calms"] }, who: "shan" }],
      plan: {
        as: { dov: "knifer", mercy: "brawler", shan: "bruiser" },
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "knifer", name: "Another Inquisitor, from upstairs" },
              { role: "burner", name: "One with a blowtorch" },
            ],
          },
        ],
      },
    },
    {
      id: "concert",
      who: [{ who: "wasp" }],
      wants: "kill",
      crowd: "packed",
      at: "plaza",
      beside: [{ who: "shan" }],
      plan: {
        as: { wasp: "handler", shan: "bruiser" },
        goal: [
          {
            kind: "hold",
            rounds: 5,
            says: "Keep them off the stage until the song is finished",
            met: "She held the last note. Nobody clapped. Four thousand people stood there in the dark, and then somebody near the back said, “It’s the water,” and somebody else said it. By the time that the lights came on they were all saying it. The hood by the fountain had gone.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [
              { role: "drone", name: "A drone with claws" },
              { role: "drone", name: "Another one, lower" },
            ],
          },
          {
            when: { not: ["show.watch"] },
            round: 3,
            warned: 2,
            foes: [{ role: "gunner", name: "Somebody nobody had been watching" }],
          },
          {
            when: { not: ["show.sound"] },
            round: 4,
            warned: 3,
            foes: [{ role: "brawler", name: "Somebody who wants their money back" }],
          },
        ],
      },
    },
    {
      id: "knight",
      who: [{ who: "knight" }],
      wants: "kill",
      crowd: "empty",
      at: "grove",
      plan: {
        as: { knight: "conductor" },
        goal: [
          {
            kind: "boss",
            who: "knight",
            box: true,
            says: "Bring the Red Knight down, or break the box on his back",
            met: "The armor went down on both knees in the silver leaves, just as he had said that somebody would. The visor came up by itself. There was a smell of limes. It was Michael Deckard, and he looked extremely surprised.",
            broke:
              "The box on his back went out, and so did every red leaf in the place. The armor stopped where it was, with one arm up. It was a coffin with a man standing up in it, and the man was Michael Deckard.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [{ role: "drone", name: "A drone out of the steel trees" }],
          },
          {
            when: { not: ["grove.listens"] },
            round: 4,
            warned: 3,
            foes: [
              { role: "drone", name: "Another, with claws" },
              { role: "drone", name: "And another" },
            ],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["tip.seen"] },
      place: {
        spot: "flat",
        sight:
          "The house phone shows two ticks against a call from Michael’s floor. The second one has your time on it.",
      },
    },
    {
      when: { any: ["show.live"] },
      place: {
        spot: "plaza",
        sight: "The stagehands have taped Shannah’s opinion of the promoter over the live switch.",
      },
      person: {
        who: "shan",
        call: "Somebody’s using my sound check as a ringtone. I want to know how it got out.",
        cost: "Shannah’s private line check went out over the plaza.",
      },
    },
    {
      when: { any: ["hall.copy"] },
      place: {
        spot: "chapel",
        sight: "A hymn book falls open at the page where somebody tucked a copy of your dates.",
      },
      person: {
        who: "ab",
        call: "One of the books came back with notes in it. I need to know who else saw those dates.",
        cost: "Your notes got out of the room. That matters to the people who meet there.",
      },
    },
    {
      when: { any: ["grove.public"] },
      place: {
        spot: "grove",
        sight:
          "A bunch of carnations lies across the speaker grille. Somebody has tied the volume knob down with ribbon.",
      },
      person: {
        who: "raegan",
        call: "I’ve just had a call from a stranger who heard it in the grove. Can we go over what she heard?",
        cost: "The message carried all the way down the path. Raegan heard about it.",
      },
    },
    {
      endings: ["light"],
      person: {
        who: "raegan",
        call: "They want a statement about the set. Do you remember which song he was playing?",
      },
    },
    {
      endings: ["quiet"],
      person: {
        who: "opal",
        call: "Tuesday again. I’ve made too much tea. Can you stay for a cup this time?",
      },
    },
    {
      endings: ["circle"],
      person: {
        who: "ab",
        call: "There’s a chair to put away. Could you come and help me with that one?",
      },
    },
    {
      endings: ["bury"],
      person: {
        who: "raegan",
        call: "I’ve given you time. I’m going to ask you again what you found out.",
      },
    },
    {
      endings: ["names"],
      person: {
        who: "raegan",
        call: "I know where he got that list. Pick up. I want to hear you say it.",
      },
    },
    {
      endings: ["quiet", "circle"],
      place: {
        spot: "chapel",
        sight: "There’s a ring of clean patches on the floor where the chairs stand every Tuesday.",
      },
    },
  ],
  endings: [
    {
      id: "light",
      title: "Out of a tap",
      over: "It is all out. It has got everybody’s name on it.",
      news: [
        {
          headline: "Under the helmet",
          deck: "The Red Knight has been unmasked as Michael Deckard, who founded the company that it had been hounding. A recording left by his daughter has been heard eleven million times. The song is at number one.",
        },
      ],
      after: [
        {
          when: { all: ["ab.tells"] },
          is: "The forty went to the precinct together, on the bus, to say that it had been them as well, for the headsets. The desk sergeant took one look at the line, and at the time, and told them to go home. His mother used to drink that stuff.",
        },
        {
          when: { not: ["ab.tells"] },
          is: "Forty people in Little Europe took a red helmet down off a peg, and burned it in a biscuit tin, and shook hands. You never did find out what they had to do with it.",
        },
        {
          when: { any: ["anya.tells"], not: ["anya.dead"] },
          is: "Anya gave them the diary. She read bits of it out in court, in her own voice, and it was not in the least breathy.",
        },
        {
          is: "Raegan had them move Layla. She is up on a hill now, in dirt, with a real tree. She would have loved it, says Raegan. It has got worms.",
        },
      ],
      pay: [
        {
          share: 0.8,
          says: "The client did not pay, naturally. Protocon did, out of the door money, and Shannah counted it to four before she handed it over.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "raegan", by: 4, is: "You wanted it out in the light, and you put it there." },
        { who: "shan", by: 3, is: "Raegan was alive at the end of the set." },
        { when: { all: ["show.solo"] }, who: "kin", by: 3, is: "He got a solo." },
        {
          when: { all: ["ab.tells"] },
          who: "ab",
          by: 2,
          is: "You heard them out, and there was tea.",
        },
        { when: { all: ["anya.tells"] }, who: "anya", by: 2, is: "You asked about the dentist." },
      ],
    },
    {
      id: "quiet",
      title: "One man, and it always was",
      over: "As far as anybody knows, there was only ever one Red Knight.",
      news: [
        {
          headline: "Red Knight stopped",
          deck: "Michael Deckard has been found in Seral Grove, wearing the armor. Police say that he acted alone, and that it explains everything. A church choir has announced that it is disbanding, owing to “musical differences”.",
        },
      ],
      after: [
        {
          is: "They still meet on Tuesdays. It turned out that they did not know what else to do with a Tuesday. They have started to learn some hymns.",
        },
        {
          when: { all: ["opal.book"] },
          is: "Opal sent the book to every newspaper in the city, with no name on it. Four of them printed it. She is having her cough looked at, now that there is some money for it.",
        },
        {
          is: "Raegan knows that there is something you have not told her. She has written a song about it. It is called “Tiger”, and she got that from a recording, and she would love to know what it means.",
        },
      ],
      pay: [
        {
          share: 0.6,
          says: "The forty had a whip-round. There is eighteen hundred, in envelopes, and each has got somebody’s name on it. They are not the names of the people who gave it.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "ab", by: 4, is: "You said that it was one man." },
        { who: "opal", by: 4, is: "It was none of them. You are the one who told her so." },
        { who: "raegan", by: 1, is: "You are not telling her something. She can wait." },
      ],
    },
    {
      id: "circle",
      title: "Sixty-one names",
      over: "You left him with the people that he did it to.",
      after: [
        {
          is: "It took them until morning. They read out each one, and they told him something about them: what they liked, what they were bad at. He asked for a drink of water at about the fortieth. They showed him the glass.",
        },
        {
          is: "Nobody touched him. Mr. Abernathy is very firm about that. They unlocked the door at six, and he walked out on his own feet, straight to the precinct. He asked them to put him somewhere with no tap.",
        },
        {
          when: { any: ["opal.book"] },
          is: "Opal has written one more name in the book. It is Layla’s. They had not been sure, before, if she counted.",
        },
      ],
      pay: [
        {
          share: 0.5,
          says: "There was an envelope from the forty. They had wanted it to be more.",
        },
      ],
      broker: 0,
      keeps: [
        { who: "ab", by: 3, is: "You gave them a chair for him." },
        { who: "opal", by: 3, is: "She read every page, and did not cough once." },
        {
          when: { all: ["raegan.calms"] },
          who: "raegan",
          by: 1,
          is: "She says that she would have used the glass.",
        },
      ],
      news: [
        {
          headline: "Founder confesses",
          deck: "Michael Deckard, the founder of Cactus Water, has walked into a precinct and confessed to four murders and sixty-one deaths. He knew all of the names. He would not say who had taught him them.",
        },
      ],
    },
    {
      id: "bury",
      title: "A professional",
      over: "You shook his hand.",
      news: [
        {
          headline: "Red Knight falls silent",
          deck: "It has been a week without a word from the Red Knight. Michael Deckard has remarried, and has launched a new water, purified by sunlight. “It’s about healing,” he says.",
        },
      ],
      after: [
        {
          when: { all: ["anya.tells"] },
          is: "Anya wore white. She looked for you at the wedding, over his shoulder, for quite some time. There is something in his diary about a dentist, for March.",
        },
        {
          when: { not: ["anya.tells"] },
          is: "They say that the bride was very quiet.",
        },
        {
          is: "He sends you a case of it every month. There is a card with each one. It says: “Cheers, Tiger.”",
        },
      ],
      pay: [
        {
          flat: 8000,
          says: "It was eight thousand, by the next morning, from a company that does not exist.",
        },
      ],
      broker: 0,
      keeps: [
        {
          when: { all: ["raegan.calms"] },
          who: "raegan",
          by: -3,
          is: "You told her that you never found out. She does not believe you.",
        },
        {
          when: { all: ["ab.tells"] },
          who: "ab",
          by: -4,
          is: "He is still putting out the chairs, and he still thinks that it was one of them.",
        },
      ],
      leaves: [
        {
          key: "red-tiger",
          title: "Cheers, Tiger",
          summary:
            "Michael Deckard keeps a diary, and you are the last person who knows what the dentist is. He has not put you in for a date yet. He is thinking about June.",
          days: 21,
        },
      ],
    },
    {
      id: "names",
      title: "One to a day",
      over: "You gave him forty names, and he paid you for one.",
      news: [
        {
          headline: "Bus tragedy",
          deck: "Thirty-one members of a church choir have been killed when their bus left the road in Little Europe. A red helmet was found on board. Police believe that the Red Knight was among them, and the case is closed.",
        },
      ],
      after: [
        {
          is: "He had meant to do it one to a day. Then he saw that they had a bus.",
        },
        {
          is: "Opal was home that evening with her cough. She has got the book. She has turned over to a clean page, and she has written your name at the top, and so far nothing else.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "Michael Deckard paid it all. He was very pleased. He said that it was tidy.",
        },
      ],
      broker: 0,
      keeps: [
        {
          when: { all: ["raegan.calms"] },
          who: "raegan",
          by: -5,
          is: "She worked out who told him.",
        },
      ],
      leaves: [
        {
          key: "red-opal",
          title: "A clean page",
          summary:
            "Opal is nineteen, and very clever with other people’s machines, and has no more Tuesdays. There is one red helmet left. She has it.",
          who: "opal",
          days: 14,
        },
      ],
    },
    {
      id: "late",
      when: { any: ["knight.lost", "knight.left"] },
      title: "Kneeling",
      over: "The city thinks that it was you.",
      news: [
        {
          headline: "Red Knight named",
          deck: "Police have released a picture of the person that they believe to be the Red Knight. It was sent in by a grieving father. It was taken from quite close up.",
        },
      ],
      after: [
        {
          when: { any: ["knight.lost", "knight.left"] },
          is: "They found you on your knees, in the silver leaves, with the helmet on. It did not fit. That is the only reason that you are walking about. It was made for a much bigger man, and one constable said so, and would not stop saying it.",
        },
        {
          when: { not: ["knight.lost", "knight.left"] },
          is: "It blew over in the end, for want of a body. Michael Deckard told the cameras that he forgave you.",
        },
        {
          when: { all: ["raegan.tells"], not: ["song"] },
          is: "Protocon did the show without you. The drones came in over the trees on the word “Layla”. Shannah got in front of her. Shannah is going to be all right. She will not be a drummer.",
        },
      ],
      pay: [{ share: 0, says: "You were not paid. He did send a card." }],
      broker: -2,
    },
    {
      id: "quit",
      title: "Somebody else’s knight",
      over: "You let it go.",
      after: [
        {
          is: "Michael Deckard was charming about it. A week later the news had a picture of somebody else, kneeling, in a red helmet. It was not anybody that you knew.",
        },
      ],
      pay: [{ share: 0, says: "You kept the restaurant voucher." }],
      broker: -1,
    },
  ],
};
