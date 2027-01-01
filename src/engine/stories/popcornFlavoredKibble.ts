/** A film that keeps having accidents, and one last shot to get. An old set of bones with a
 * new heart in it, and the silly one. House rule from end to end, and none of it playtested.
 * Whoever plays this game should not read on. */
import type { Story } from "./storyTypes";
import { POPCORN_PEOPLE, POPCORN_SPOTS, STAR, STUNTS } from "./popcornPeople";

export const POPCORN_FLAVORED_KIBBLE: Story = {
  id: "story-popcorn-flavored-kibble",
  title: "Popcorn-Flavored Kibble",
  offer: {
    line: "somebody making a zombie film in a dead shopping mall, and it is trying to kill them",
    client: "Fanta Senait",
    clientOrg: "Senait Sisters Pictures",
    pitch:
      "“How do you feel about zombies? Pretend ones. Two sisters called Senait are shooting a picture out at Minimallism, and things keep falling on it. A light came down, the coffee caught fire, and somebody let the snake out. Don’t ask me about the snake. There’s one shot left to get, and the director wants somebody on set who’s good at things going wrong. A thousand, and all the kibble you can eat. They’ve got a sponsor.”",
    ask: "Get Fanta Senait’s film finished, with everybody in it still alive",
    risk: "Somebody is wrecking that picture on purpose. Nobody has been hurt yet, and that is the odd part.",
    spot: "set",
  },
  pays: 1000,
  from: { jobs: 3, reputation: 0 },
  days: { most: 4, ends: "late" },
  quit: "quit",
  goal: [
    {
      when: { all: ["canned"] },
      short: "Decide what Fanta hears",
      is: "The last shot is in the can. Fanta still does not know about any of it. Decide what she hears, and from whom.",
    },
    {
      when: { all: ["called"] },
      short: "Give Fanta the all clear",
      is: "Softly Bose has called his people off. Tell Fanta that she can roll.",
    },
    {
      when: { any: STAR },
      short: "Keep Mael alive through the last shot",
      is: "Somebody means Mael Cartaret to die in the last shot, for real. Stop it, or be there when Fanta rolls.",
    },
    {
      when: { any: ["rustle.tells", "teresa.tells"] },
      short: "Investigate the last shot",
      is: "The accidents were meant to close the film down before the last shot. Find out what is so bad about the last shot.",
    },
    {
      when: { any: STUNTS },
      short: "Look into the Understudies",
      is: "The accidents are the work of stunt people. The Understudies have a school under the stands at Eagle Rock Stadium.",
    },
    {
      when: { all: ["fanta.meet"] },
      short: "Find out who’s sabotaging the shoot",
      is: "Find out who keeps breaking Fanta’s film, before she shoots the last scene. Everybody on that set has seen something, and everybody wants something.",
    },
    {
      short: "Meet Fanta on set",
      is: "Fanta Senait is shooting a film in Minimallism, the dead mall in Rancho Coronado. Go and see.",
    },
  ],

  turns: [
    { id: "called", when: { any: ["softly.off", "softly.told", "supper.won"] } },
    { id: "canned", when: { any: ["take.won", "take.calm", "roll.easy", "roll.swept"] } },
    { id: "safe", when: { any: ["called", "swept", "canned"] } },
  ],

  people: POPCORN_PEOPLE,
  spots: POPCORN_SPOTS,

  steps: [
    // The set.
    {
      id: "fanta.meet",
      what: "hear about the film from Fanta",
      with: "fanta",
      says: "It is called “Dead Mall”. It is about grief. One shot is left, all in one take, at golden hour: Mael Cartaret walks through sixty of the dead to a chalk mark, Etan Sim shoots him, he falls, the snake comes down, and he says the last word in the picture. Contractually, the last word in the picture is “popcorn”. She has tears in her eyes. She gives the player a card with 27 on it, in case they need an extra.",
      note: "Fanta has one shot left: Mael Cartaret walks through the zombies, Etan Sim shoots him, and he says the last line. She has had a falling light, a fire and an escaped snake.",
    },
    {
      id: "set.light",
      aim: "You find out why the light fell and where to look next.",
      gain: "evidence",
      what: "look at the light that fell",
      at: "set",
      needs: { all: ["fanta.meet"] },
      roll: { dv: 13 },
      miss: {
        risk: "Moving the lamp could cost Fanta a take.",
        says: "The lamp rocks on its rim. Somewhere high above you a bell goes off. The crew resets a quarter of a street while Fanta marks the lost take on the back of her hand.",
        sets: ["set.delay"],
      },
      another: [
        {
          via: "record",
          plan: {
            label: "Check the shadows in the dailies.",
            words: "I photograph the playback monitor and compare the shadows frame by frame.",
          },
          risk: "Fanta might lose a take if she catches you copying unreleased footage.",
          says: "Fanta snatches the monitor round. While she makes you erase the copy you see the label on the mat. She puts your name on the lost time.",
          gets: true,
          sets: ["set.delay"],
        },
        {
          via: "rig",
          plan: {
            label: "Test the release without shifting the lamp.",
            words: "I use my tools to put a little tension back on the rig.",
          },
          risk: "The electrics crew could spot the strain.",
          says: "The cable hums. A hand in a yellow glove ties a red tag right above yours. Nobody touches it again today.",
        },
      ],
      says: "It weighs as much as a motorcycle, and it came down exactly on the one square of floor where nobody was standing. The rope was not cut. It was let go, by a very pretty quick-release knot, and there is a dent in a crash mat three meters away where whoever did it got down. A label in the mat says PROPERTY OF THE UNDERSTUDIES, EAGLE ROCK. PLEASE LAND IN THE MIDDLE.",
      note: "The light was dropped on purpose, and very carefully, where nobody would be hurt. The Understudies, a stunt crew at Eagle Rock Stadium, left a mat behind.",
      hint: "A light fell on Fanta’s set. It is still lying where it landed.",
    },
    {
      id: "buck.tells",
      what: "help Buck coax Duchess out of the ducts",
      with: "buck",
      needs: { all: ["fanta.meet"] },
      roll: { dv: 13 },
      says: "Six meters of steel cobra comes out of the ceiling like toothpaste, sniffs the player, and puts her whole head in their lap. She weighs as much as a door. There is glitter in her teeth, and a scrap of orange spandex. “That’s an Understudy,” says Buck. “That’s Tumble’s. She’d never bite Tumble. Tumble’s who taught her to roll over.”",
      note: "Duchess the snake is back in her basket. She had a scrap of an Understudy’s costume in her teeth. They are a stunt crew, and they train at Eagle Rock Stadium.",
      hint: "Buck’s snake is loose in the ceiling at Minimallism, and he would dearly like a hand.",
      miss: {
        risk: "Duchess might go straight back up the duct with a souvenir.",
        says: "Duchess has come out, had a look, eaten the felt rat, the player’s hat or something else they were fond of, and gone back up.",
      },
    },
    {
      id: "cookie.list",
      what: "ask Cookie about the crew",
      with: "cookie",
      says: "She feeds eighty, she has counted every bowl, and since yesterday she has not liked the count. But she is not going to stand here and gossip when Mael Cartaret has been promised a real lemon in his tea and she has a bottle that says LEMON-TYPE. There is one lemon in this city. It is at Jack ‘N’ the Green, and the woman there has a shotgun.",
      note: "Cookie has noticed something wrong with the number of people she is feeding. She will talk for a real lemon. There is one at Jack ‘N’ the Green.",
    },
    {
      id: "lettice.gives",
      what: "talk Lettice out of the lemon",
      with: "lettice",
      needs: { all: ["cookie.list"] },
      roll: { resists: true },
      miss: {
        risk: "Lettice could raise her asking price to something you can’t pay.",
        says: "Lettice wants a credit. Just below the title, above the names. She polishes the lemon with her sleeve.",
      },
      says: "She thinks about it for a very long time. She has been waiting for it to be wanted for something, she says. She cuts it down herself, with scissors, and wraps it in a sock.",
      note: "You have the lemon.",
      sets: ["lemon"],
      hint: "Lettice, at Jack ‘N’ the Green, has a lemon that she does not want to part with.",
    },
    {
      id: "lettice.part",
      what: "offer Lettice a part in the film",
      with: "lettice",
      needs: { all: ["cookie.list"], not: ["lemon"] },
      says: "She says that she would not know how. She says that she did do a bit, at school. Then she lets out a groan so awful that a cat leaves. She has been practicing. She has been practicing for years. She takes the lemon, the tree and the shotgun, and goes to get her coat.",
      note: "Lettice is going to be a zombie. You have the lemon.",
      sets: ["lemon"],
    },
    {
      id: "cookie.tells",
      what: "give Cookie her lemon and hear about the count",
      with: "cookie",
      needs: { all: ["lemon"] },
      says: "She smells it with her eyes shut. Right. Sixty zombies, twenty crew, eighty bowls. Yesterday three of the dead did not want any soup. In this city! One had shoes on that cost more than her van. And number eighty, a nice boy called Oswin, turned up tied to a radiator in the old shoe shop, in his underwear. She has fed enough killers to know them in the queue. All three asked the same thing. They asked where Mael would be standing.",
      note: "Three of the zombies are not extras. They turned down soup, one has very expensive shoes, and all of them asked where Mael Cartaret would be standing in the last shot.",
    },

    // The trailers.
    {
      id: "mael.eyes",
      what: "ask Mael why he talks to the coat stand",
      with: "mael",
      roll: { resists: true },
      miss: {
        risk: "Somebody could overhear a question he’d rather keep private.",
        says: "The boom dips into view. Mael turns to the coat stand. “We have an audience, darling.” The boom goes up too late.",
        sets: ["mael.mic"],
      },
      says: "He shuts the door, on the second try. It has been a year. He can tell light from dark, dear heart, and he can tell a woman from a door if she is kind enough to move. He learns every set by paces, at night, when they have all gone home. Forty-one to the chalk mark. If anybody finds out, he will never work again. He has rather liked this one.",
      note: "Mael Cartaret is nearly blind, and has told nobody. He finds his marks by counting. It is forty-one paces to the last one.",
      hint: "Mael Cartaret greets the furniture. There may be a reason.",
    },
    {
      id: "mael.told",
      what: "tell Mael that somebody means to kill him in the last shot",
      with: "mael",
      needs: { any: STAR, not: ["canned"] },
      says: "He sits quite still. “In the last shot?” he says. “In the LIGHT?” He has been killed on camera thirty-one times, and has never once been good enough. He asks, very politely, if they could try to stop it, and if they could try not to stop it until he has said the line.",
      note: "Mael knows. He wants to do the last shot anyway.",
    },
    {
      id: "etan.box",
      what: "ask Etan what has frightened him",
      with: "etan",
      says: "It is nothing. It is nerves. It is only that he would feel better if this got to Darrel, in Camden Court, before the last day. It is a box, tied with ribbon, that says FRAGILE on six sides and SORRY on the bottom. He cannot take it himself. The last time they spoke, a plate was thrown. If Darrel takes it, then he will have been brave once this week, and he will see if he can do it again.",
      note: "Etan Sim knows something, and is afraid to say it. He has asked you to take a very fragile box to his ex-husband, Darrel Marchant, at Camden Court.",
    },
    {
      id: "etan.tells",
      what: "get Etan to say what he heard",
      with: "etan",
      needs: { all: ["etan.box"] },
      roll: { resists: true },
      miss: {
        risk: "Etan could freeze up in front of the crew.",
        says: "“I didn’t see anything.” He says it just like he’s been practicing. Then he asks you, very quietly, how that sounded.",
      },
      says: "The walls of these trailers are paper. There was a man in a very low voice, like a gangster in a film. He said, “After the actor fires. Everybody will be looking at the actor. The whole city will think that he did it.” Etan is the actor. Etan has a prop rifle and a face like a murderer. He would like to know if the player thinks that it is only a prop.",
      note: "Etan overheard somebody planning something for the moment when he fires the prop rifle in the last shot, so that he would get the blame. He is afraid that the rifle is not a prop.",
      hint: "Etan Sim has heard something through a trailer wall.",
    },
    {
      id: "etan.brave",
      what: "tell Etan that Darrel opened the box",
      with: "etan",
      needs: { all: ["darrel.opens"] },
      sets: ["etan.tells"],
      says: "He has to sit on the floor. Then he says it all in one breath. A man in a whisper, through the wall: “After the actor fires. Everybody will be looking at the actor. The whole city will think that he did it.” It is Etan who fires. Etan has the face for it. And yesterday the prop rifle was heavier.",
      note: "Etan overheard somebody planning something for the moment when he fires the prop rifle in the last shot, so that he would get the blame. The rifle has been getting heavier.",
    },
    {
      id: "set.guns",
      aim: "You and Lazar make the prop guns safe for the take.",
      gain: "evidence",
      what: "go through the prop guns with Lazar",
      with: "lazar",
      roll: { dv: 15 },
      miss: {
        risk: "Lazar could call for a prop count and close his cart.",
        says: "Lazar lines up all the rubber pistols, frowns, and starts again. The cart shutters come down with his pencil still sticking out.",
      },
      another: [
        {
          via: "pair",
          plan: {
            label: "Check the cart against the continuity stills together.",
            words: "My partner checks the continuity stills while Lazar and I match each prop.",
          },
          risk: "The stills could start a panic and cost Fanta a take.",
          says: "Your partner holds up a picture. The prop assistant takes one look and blows the emergency whistle. Lazar gets the real guns into the safe in the uproar.",
          gets: true,
          sets: ["set.delay"],
        },
        {
          via: "badge",
          plan: {
            label: "Follow the custody tags.",
            words: "I build an evidence log from Lazar’s prop tags and the sign-out sheet.",
          },
          risk: "A missing signature could put Lazar under suspicion.",
          says: "The line for yesterday’s pickup is blank. An assistant draws a circle around Lazar’s initials. Lazar folds the sheet up very small.",
        },
      ],
      says: "Rubber, rubber, rubber, blank, rubber. Lazar takes the pins out of his mouth. The rifle for the last scene is not his rifle. It is somebody’s very good real one, with his paint on it, and the blanks in it are not blanks. A violin case that he has never seen before is under the hats. He puts both of them in the safe, sits on the safe, and says that in twenty-six years nobody has ever, EVER touched his props.",
      note: "Somebody swapped the prop rifle in the last scene for a real one, loaded. You and Lazar have locked it up, along with a second gun hidden among the hats.",
      hint: "Lazar looks after every gun in the film. He ought to look at them again.",
    },
    {
      id: "lazar.costumes",
      what: "ask Lazar about the costume that somebody altered",
      with: "lazar",
      says: "It is a zombie, a plain zombie, from the bus-stop scene. And somebody has let out the side seam and put in a pocket the length of an arm. With a BLANKET stitch. Three costumes have been done like that. He would like the player to look at the stitching and tell him what sort of person does that. He does not mean the pocket.",
      note: "Three of the zombie costumes have been altered to hide something as long as an arm. Lazar looks after the prop guns too, and has not checked them this week.",
    },

    // The stunt crew.
    {
      id: "stunts.bow",
      what: "say how good that fall was",
      with: "rustle",
      needs: { all: ["stunts"], not: ["stunts.over", "stunts.oof"] },
      roll: { resists: true },
      miss: {
        risk: "They might take the compliment as a challenge.",
        says: "Rustle bows. Tumble holds the window open for you. The whole school starts counting down.",
      },
      says: "There is a silence. “You could see the shoulder?” says Tumble. Nobody has noticed the shoulder in two years. Rustle lowers his fists, which he had been holding slightly too high so that they would read from the back. Would they like some tea? It has honey in it. It is for the voice.",
      note: "The Understudies are not looking for a fight.",
    },
    {
      id: "stunts.oof",
      what: "do a fall of their own, through one of the sugar windows",
      at: "stunts",
      needs: { all: ["stunts"], not: ["stunts.over", "stunts.bow"] },
      roll: { dv: 15 },
      miss: {
        risk: "They’ll like you for trying. They might like the footage even more.",
        says: "You bounce off the frame, land on the mat and go through the window on the way back. They vote you in on the spot. Somebody asks if they can use the outtake.",
        gets: true,
        sets: ["stunts.reel"],
      },
      says: "It breaks beautifully. There is a moment, lying in the sugar, when nobody says anything. Then Pratt starts to clap, and all of them are clapping. “You closed your eyes,” says Rustle, and gives the player a hand up. “But the LEGS!”",
      note: "The Understudies have decided that they like you.",
    },
    {
      id: "rustle.tells",
      what: "ask Rustle who paid them to break the film",
      with: "rustle",
      needs: { any: ["stunts.over", "stunts.bow", "stunts.oof"] },
      says: "It was the producer. It was the sister! She came out here with a list and a calculator. She wanted accidents, big loud ones, with nobody hurt, and she wanted the picture closed down before the last scene. She cried on the vaulting horse. He did ask why. She said, “Because after the last scene it won’t be an accident.” He has not been sleeping very well.",
      note: "Teresa Senait paid the Understudies to wreck her own sister’s film, without hurting anybody, so that the last scene would never be shot. She is afraid of what happens in it.",
    },
    {
      id: "rustle.turns",
      what: "ask the Understudies to be in the last shot",
      with: "rustle",
      needs: { all: ["rustle.tells"], any: STAR, not: ["canned"] },
      says: "Three real gunmen, real bullets, sixty extras, one take and no rehearsal. Rustle has to go and stand behind a container for a minute. When he comes back, he has a chart. “Nobody,” he says, “has ever asked us to do it with the sound on.”",
      note: "The Understudies will be among the zombies in the last shot, on your side.",
    },

    // The box.
    {
      id: "snaps.pose",
      what: "give Malarkey a picture of themselves instead",
      with: "malarkey",
      needs: { all: ["snaps"], not: ["snaps.over", "snaps.past"] },
      says: "Chin down. Down, sweetheart. Look as if you have done something. Oh, that is lovely, that is a wanted poster. He gets nine of them. He is so pleased that he forgets to ask about the box, and says that he owes them one. He sounds surprised to have said it.",
      note: "Malarkey got a picture of you, and says that he owes you one.",
    },
    {
      id: "snaps.past",
      what: "get past him without a rattle from the box",
      needs: { all: ["snaps"], not: ["snaps.over", "snaps.pose"] },
      roll: { dv: 15 },
      miss: {
        risk: "One rattle could stop you in your tracks.",
        says: "A tiny clink. Malarkey leans a little closer. The next one is his cuff link answering.",
      },
      says: "It is done sideways, with the box held out in front like a birthday cake, round a lamppost, under an elbow and through somebody’s washing. Forty flashes go off. In every single picture there is a sheet.",
      note: "You got the box past Malarkey in one piece.",
    },
    {
      id: "darrel.opens",
      what: "give Darrel the box",
      with: "darrel",
      needs: { all: ["etan.box"], any: ["snaps.over", "snaps.past", "snaps.pose"] },
      says: "It is a dinner plate with rosebuds on it, in about forty pieces, and every piece has been glued back, badly, by somebody who does not do this for a living. It must have taken months. If there is a new chip or two, nobody could tell. Darrel holds it up to the light. “He’s got the rim upside down,” he says, and has to go and look at the kiln for a while. Tell him Thursday. Tell him he will cook.",
      note: "Darrel opened the box. He says to tell Etan “Thursday”, and that he will cook.",
    },

    // The man with the lens.
    {
      id: "mal.trade",
      what: "collect what Malarkey owes them",
      with: "malarkey",
      at: "balcony",
      needs: { all: ["snaps.pose"], not: ["mal.sells"] },
      says: "Fair is fair. It is from Tuesday, late. Three people in very good coats are carrying a violin case into the wardrobe trailer. They come out as zombies. Holding the door for them is a little man with a ring that is too small. Everybody in the trade knows him. That is Softly Bose, he lends money, and he thinks that he is in the Mob. He eats at Soprano’s.",
      note: "Malarkey has a picture of Softly Bose, a moneylender, letting three armed people into the wardrobe trailer. They came out dressed as zombies. Bose holds court at Soprano’s.",
    },
    {
      id: "mal.sells",
      what: "buy whatever Malarkey has",
      with: "malarkey",
      at: "balcony",
      needs: { not: ["mal.trade"] },
      costs: 150,
      says: "He counts it twice. It is from Tuesday, late. Three people in very good coats are carrying a violin case into the wardrobe trailer. They come out as zombies. Holding the door for them is a little man with a ring that is too small. That is Softly Bose, sweetheart, he lends money, and he thinks that he is in the Mob. He eats at Soprano’s.",
      note: "Malarkey sold you a picture of Softly Bose, a moneylender, letting three armed people into the wardrobe trailer. They came out dressed as zombies. Bose holds court at Soprano’s.",
      hint: "Malarkey has had a lens on that mall for a week. He will have seen something, and he will want paying.",
    },

    // The money.
    {
      id: "finch.tells",
      what: "ask Perpetua Finch what the film is worth if it is never finished",
      with: "finch",
      roll: { resists: true },
      miss: {
        risk: "The bond office could log you as a claimant.",
        says: "Finch asks for your relationship to the deceased. Your hesitation goes into the claim under “other.”",
      },
      says: "If it falls apart, the bond gives Mr. Bose, who paid for it, his money back, and he sulks. That is chapter one. But on Monday the producer came in, gray as a dishcloth, and had one line added. If Mael Cartaret dies while the camera is running, it pays two million. She reads it out twice. “I thought,” says Perpetua Finch, “that it was a very well made sentence. I have been wondering since who dictated it.”",
      note: "The film’s insurance was changed on Monday. If Mael Cartaret dies on camera, it pays two million to Softly Bose, a moneylender, who put up the money. He holds court at Soprano’s.",
      hint: "Films are insured. Somebody at Halcyon Completion Bonds, in the Cortex Complex, will know what this one is worth dead.",
    },
    {
      id: "finch.voids",
      what: "show Perpetua Finch that it is meant to be a murder",
      with: "finch",
      needs: {
        all: ["finch.tells"],
        any: ["set.guns", "mal.trade", "mal.sells", "cookie.tells", "teresa.tells"],
      },
      says: "She reads all of it. She takes the page with the line on it out of the file, tears it down the middle, turns it, and tears it again. She has not enjoyed anything so much since the second act of something in 2031. If he dies now, it pays nothing. Somebody had better tell Mr. Bose. She would very much like to have seen his face.",
      note: "Perpetua Finch has torn up the clause. Mael’s death is worth nothing to anybody now. Softly Bose does not know that yet.",
    },
    {
      id: "teresa.tells",
      what: "ask Teresa what she has done",
      with: "teresa",
      needs: { any: ["rustle.tells", "finch.tells"] },
      says: "She adds it up for them. She borrowed from Softly Bose. He came on Monday with a sentence for the insurance, and told her what it was for, and what would happen to Fanta if she did not sign. So she signed. Then she went out and hired the gentlest vandals that she could find, to close the picture down before he could finish it. “It’s a good film,” says Teresa. “That’s the awful part. Tell her it was me who hated it.”",
      note: "Softly Bose made Teresa sign a policy that pays if Mael Cartaret is killed in the last shot. She had the film wrecked to stop the shot from ever being made. Fanta does not know. Bose holds court at Soprano’s.",
      hint: "Teresa Senait has not looked anybody in the eye since Monday.",
    },
    {
      id: "softly.offers",
      what: "ask Softly Bose what it would take",
      with: "softly",
      needs: { not: ["called", "canned"] },
      says: "He leans in. So does everybody else, because nobody can hear him. It is nothing personal. It is an old man, on a chalk mark, in a beautiful light. Is that so bad a way to go? He writes a figure on a napkin with a breadstick in sauce: 2,500. All that anybody has to do is to be getting a soda. “This,” whispers Softly Bose, “is what we call an offer.” The waiter, passing, says the end of it with him.",
      note: "Softly Bose has offered you 2,500eb to be somewhere else during the last shot.",
    },
    {
      id: "softly.told",
      what: "tell Softly Bose that the clause is gone",
      with: "softly",
      needs: { all: ["finch.voids"], not: ["called", "canned"] },
      says: "“It pays WHAT?” says Softly Bose, in his real voice, which is from somewhere near Fresno. The violin stops. He looks at the napkin, and at the breadstick. So he would have a dead actor, no film and no money. He asks if they think that it is a good picture. He asks what his share would be, if it were good. He picks up the phone and tells somebody to go home, and yes, to give the boy back his trousers.",
      note: "Softly Bose has called his people off. He would like the film to be a hit now.",
    },
    {
      id: "softly.off",
      what: "persuade Softly Bose that Mael is worth more alive",
      with: "softly",
      needs: { any: STAR, not: ["called", "canned"] },
      roll: { resists: true },
      says: "He has never owned a thing that people liked. He turns that over for a bit. There would be a premiere. He would have a seat with his name on it, and people would come up to him, with their hats off, because they wanted to. Nobody would have to be on shift. He dabs at one eye with the tablecloth, and picks up the phone.",
      note: "Softly Bose has called his people off. He would like to go to the premiere.",
      miss: {
        risk: "If the pitch falls flat, the next booth might get involved.",
        says: "He laughs, softly, for too long. He has got something in his throat. The violin has stopped, and the two at the next booth have put down their forks.",
      },
    },

    // Golden hour.
    {
      id: "roll",
      what: "tell Fanta to roll, with those three still out there among the zombies",
      with: "fanta",
      at: "set",
      needs: { any: STAR, not: ["called", "swept", "canned", "roll"] },
      says: "“Places!” screams Fanta Senait, and sixty dead people put down their soup.",
      note: "Fanta is rolling. The three gunmen are in the crowd.",
    },
    {
      id: "swept",
      aim: "You clear all three impostors without stopping the shoot.",
      what: "take the three wrong zombies out of the crowd before anybody rolls",
      at: "set",
      needs: {
        any: ["cookie.tells", "lazar.costumes"],
        all: ["fanta.meet"],
        not: ["called", "roll", "canned"],
      },
      roll: { dv: 17 },
      another: [
        {
          via: "perform",
          plan: {
            label: "Give the crowd a rehearsal cue.",
            words: "I improvise a rehearsal and watch which extras miss their marks.",
          },
          risk: "The wrong cue could bring everyone running.",
          says: "Every zombie turns toward you at once. Even the ones on lunch. For a minute you can’t see the crew.",
        },
        {
          via: "distance",
          plan: {
            label: "Watch the whole crowd from high up.",
            words: "I take my {lens} up to the platform and watch the crowd between takes.",
          },
          risk: "A reflection could reveal your lookout.",
          says: "Three faces turn up to the flash. When the spots come back on, the three have melted into the line for makeup.",
        },
      ],
      says: "It is a matter of tapping people on the shoulder and saying that they are wanted in makeup. The first goes into a broom cupboard. The second goes into a photo booth, which takes four pictures of it. The third, in the good shoes, is halfway up a dead escalator when Duchess comes down out of the ceiling and takes an interest in him. He is still up a lamp when the police come.",
      note: "You got all three gunmen out of the crowd without stopping the film.",
      hint: "Three of those zombies are not what they are dressed as. They could be fetched out of the crowd before anybody rolls.",
      miss: {
        risk: "You might single out an extra in front of the whole set.",
        says: "It was the wrong zombie. It was a very nice woman called Beryl, and she has made a scene. The other three have moved.",
      },
    },
    {
      id: "roll.swept",
      what: "tell Fanta to roll, now that the crowd is only a crowd",
      with: "fanta",
      at: "set",
      needs: { all: ["swept"], not: ["canned", "called"] },
      says: "The sun comes in through three floors of broken glass, all at once, like something being forgiven. Mael Cartaret walks. Forty-one paces. The dead part in front of him. Etan fires, and there is a small pop, and the old man goes down as if somebody had let go of him, and Duchess lowers her great steel head to look. He puts up a hand and touches her face. “Popcorn,” he says, and it is the saddest word that anybody there has ever heard. Nobody says “cut” for nearly a minute.",
      note: "Fanta has her last shot. It is extraordinary.",
    },
    {
      id: "roll.easy",
      what: "tell Fanta to roll",
      with: "fanta",
      at: "set",
      needs: { all: ["called"], not: ["canned", "roll"] },
      says: "The sun comes in through three floors of broken glass, all at once. Mael Cartaret walks. Three of the dead are in their own coats, with their hands folded, because Softly Bose has told them to stay and learn something. Forty-one paces. Etan fires, there is a small pop, and the old man goes down as if somebody had let go of him. “Popcorn,” he says. At the back, in the big chair he brought with him, Softly Bose blows his nose at the top of his real voice, and they have to fix it later.",
      note: "Fanta has her last shot. It is extraordinary, apart from the nose.",
    },

    // What becomes of it.
    {
      id: "end.quiet",
      what: "give Fanta her film, and leave her sister out of it",
      with: "fanta",
      at: "set",
      needs: { all: ["canned", "teresa.tells"] },
      final: true,
      ends: "quiet",
      says: "“It was the curse,” the player tells her. “It’s over.” Fanta says that she knew it, she KNEW it. Over her shoulder Teresa shuts the calculator, and for the first time in a week she looks somebody in the eye.",
    },
    {
      id: "end.truth",
      what: "stand next to Teresa while she tells her sister",
      with: "teresa",
      at: "set",
      needs: { all: ["canned", "teresa.tells"] },
      final: true,
      ends: "truth",
      says: "It takes a while. Fanta does not frame it with her fingers. At the end she says, “You set fire to the COFFEE?” and then, “For ME?” and then neither of them says anything that anybody else could make out.",
    },
    {
      id: "end.wrap",
      what: "call it a wrap",
      with: "fanta",
      at: "set",
      needs: { all: ["canned"], not: ["teresa.tells"] },
      final: true,
      ends: "wrap",
      says: "“That’s a wrap,” says Fanta Senait, and then has to sit down on a zombie.",
    },
    {
      id: "end.shut",
      what: "help Teresa close the film down for good",
      with: "teresa",
      needs: { all: ["teresa.tells"], not: ["canned", "roll"] },
      final: true,
      ends: "shut",
      says: "It takes one call to the city about the ceiling. Fanta stands on the chalk mark while they put the shutters down. The light comes in behind her exactly as she said that it would.",
    },
    {
      id: "end.softly",
      what: "take Softly Bose’s money and go and get a soda",
      with: "softly",
      needs: { all: ["softly.offers"], not: ["called", "canned", "roll"] },
      final: true,
      ends: "softly",
      says: "“A pleasure,” whispers Softly Bose, and offers his ring. The soda machine at Minimallism is a long way from the set. It is not quite far enough.",
    },
    {
      id: "end.snaps",
      what: "sell Malarkey the footage of the real gunfight",
      with: "malarkey",
      needs: { all: ["take.won"] },
      final: true,
      ends: "snaps",
      says: "“Is that real?” whispers Malarkey. He watches it twice. “Is that real BLOOD? Oh, sweetheart.”",
    },
  ],

  events: [
    {
      id: "take",
      at: "set",
      when: { all: ["roll"] },
      is: "The sun comes in through three floors of broken glass, all at once. “Action,” breathes Fanta. Mael Cartaret starts to walk, and his lips are moving: one, two, three. The dead turn toward him. Three of them do not turn the way that they were shown. One, in beautiful shoes, brings something long out of its shirt. Nobody has told the camera to stop, and nobody is going to.",
      note: "The cameras are rolling, and so are they.",
      fight: "take",
    },
    {
      id: "stunts",
      at: "stunts",
      is: "A figure on top of a container throws off a cloak. “So!” it cries, and it carries beautifully. “You have found us!” Another one swings down on a rope, turns over once in the air for no reason, and lands on a mattress. A third, who is enormous, is standing in front of a window. “We don’t want any trouble,” says the first one, putting up his fists. “But we have REHEARSED for it.”",
      note: "The Understudies are the stunt crew who have been wrecking the film.",
      threat: { who: "rustle", over: "asking who hired them" },
      until: { any: ["stunts.over", "stunts.bow", "stunts.oof"] },
    },
    {
      id: "supper",
      at: "supper",
      is: "A small man in a white suit, in the big booth, beckons with two fingers. Then he does it again, because the waiter thought that he meant him. “You come to me,” whispers Softly Bose, “on this, the day of my—” and somebody drops a tray. On either side of him, two people in black have their hands folded. One has a breadstick. “You have been asking questions,” he tries again. “I would take it as a courtesy, if you were to stop.”",
      note: "Softly Bose knows that you are asking about the film.",
      threat: { who: "veal", over: "laughing at him, or laying a hand on him" },
      until: { any: ["supper.over", "called", "canned"] },
    },
    {
      id: "snaps",
      at: "kiln",
      when: { all: ["etan.box"], not: ["darrel.opens"] },
      is: "Everything goes white. When it comes back, there is a man in a raincoat full of lenses, walking backward in front of the player, and a boy with a flashgun in each hand. “Is that from HIM? What’s in the box, sweetheart? Is it a finger? Say it’s a finger.” He has got one hand on the ribbon. “Just a corner. Just a peek. What’s he sorry FOR?” The box says something to itself, in a small china voice.",
      note: "Malarkey, who takes pictures of famous people, wants to see what is in Etan’s box.",
      threat: { who: "malarkey", over: "keeping the box from him" },
      until: { any: ["snaps.over", "snaps.past", "snaps.pose", "darrel.opens"] },
    },
    {
      id: "coffee",
      at: "set",
      when: { all: ["fanta.meet"], from: 2, not: ["canned", "roll", "rustle.tells"] },
      is: "The coffee urn goes up like a volcano. There is a lot of noise, a lot of orange smoke, and a smell of burning sugar. When it clears, nobody has a mark on them, and everybody within five meters has been moved, quite gently, behind a table. On the balcony above, somebody whispers, “And… scene.”",
      note: "Another accident: the coffee urn blew up. Somebody had moved everybody out of the way first.",
    },
  ],

  fights: [
    {
      id: "stunts",
      who: [{ who: "rustle" }, { who: "tumble" }, { who: "pratt" }],
      wants: "beat",
      crowd: "empty",
      at: "stunts",
      plan: { as: { rustle: "brawler", tumble: "knifer", pratt: "tough" } },
    },
    {
      id: "snaps",
      who: [{ who: "malarkey" }, { who: "flash" }],
      wants: "rob",
      crowd: "few",
      plan: { as: { malarkey: "runner", flash: "knifer" } },
    },
    {
      id: "supper",
      who: [{ who: "softly" }, { who: "veal" }, { who: "parm" }],
      wants: "beat",
      crowd: "few",
      at: "supper",
      plan: {
        as: { softly: "runner", veal: "enforcer", parm: "gunner" },
        goal: [
          {
            kind: "catch",
            who: "softly",
            says: "Stop Softly Bose from getting to the kitchen",
            met: "He sat down in the breadsticks. In his real voice, which is from somewhere near Fresno, he said all right, all RIGHT, nobody is going to shoot the old guy. He made the call on the kitchen phone, with a waiter holding the cord out of the soup.",
            missed:
              "He went out through the kitchen with a tablecloth tucked into his collar. He had left his nerve behind. By the time he got to a phone he only wanted everybody to go home.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [{ role: "chromer", name: "The one called Cannoli" }],
          },
        ],
      },
    },
    {
      id: "take",
      who: [{ who: "shoes" }, { who: "brisk" }, { when: { not: ["set.guns"] }, who: "violin" }],
      wants: "kill",
      crowd: "packed",
      at: "set",
      beside: [{ who: "mael" }, { when: { all: ["rustle.turns"] }, who: "rustle" }],
      plan: {
        as: {
          shoes: "enforcer",
          brisk: "flanker",
          violin: "sniper",
          mael: "minded",
          rustle: "bruiser",
        },
        goal: [
          {
            when: { all: ["mael.eyes"] },
            kind: "out",
            guard: "mael",
            says: "Get Mael to his mark. He is counting",
            met: "“Forty,” said Mael Cartaret, “forty-one,” and stopped, with both feet on the chalk and glass coming down all round him like snow. Etan fired. There was a small pop. He went down as if somebody had let go of him. “Popcorn,” he said. He had not seen any of it. He asked, afterward, if there had been a noise.",
            hurt: "Mael took one in the arm. He said the line anyway. He said it better.",
          },
          {
            kind: "out",
            guard: "mael",
            says: "Get Mael to his mark, with the cameras rolling",
            met: "He stopped with both feet on the chalk and glass coming down all round him like snow. Etan fired. There was a small pop. The old man went down as if somebody had let go of him. “Popcorn,” he said, and it was the saddest word that anybody there had ever heard. Fanta did not say “cut”. She was crying too hard.",
            hurt: "Mael took one in the arm. He said the line anyway. He said it better.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [{ role: "gunner", name: "A zombie in a waistcoat" }],
          },
          {
            when: { not: ["set.guns"] },
            round: 5,
            warned: 4,
            foes: [{ role: "burner", name: "A zombie who brought petrol" }],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["set.delay"] },
      place: {
        spot: "set",
        sight:
          "The call sheet has a line for time lost to visitors. Somebody put your name against the first entry.",
      },
      person: {
        who: "fanta",
        call: "I’m doing the overtime sheets. I want to hear your version of what held us up.",
        cost: "Fanta had to account for the time you cost the crew.",
      },
    },
    {
      when: { any: ["mael.mic"] },
      place: {
        spot: "trailers",
        sight:
          "A coat hangs over the boom in the doorway. There’s a sign on it asking for a little privacy.",
      },
      person: {
        who: "mael",
        call: "That sound man kept the tape. I’d like to know what he’s got before anybody else does.",
        cost: "Mael heard his private business go out over the boom.",
      },
    },
    {
      when: { any: ["stunts.reel"] },
      place: {
        spot: "stunts",
        sight: "A monitor by the mats plays your second trip through the window in slow motion.",
      },
    },
    {
      endings: ["quiet", "truth", "wrap"],
      place: {
        spot: "set",
        sight:
          "The last mark on the pavement has a little brass frame around it. People are lining up to stand there.",
      },
      person: {
        who: "fanta",
        call: "We’re screening the rough cut for the crew. Could you tell me if I’ve left anyone out of the credits?",
      },
    },
    {
      endings: ["quiet"],
      person: {
        who: "teresa",
        call: "She’s telling that story again. Will you come sit with me until she gets to the end?",
      },
    },
    {
      endings: ["truth"],
      person: {
        who: "teresa",
        call: "My sister wants us to go through the books together. Could you bring a pencil?",
      },
    },
    {
      endings: ["shut"],
      place: {
        spot: "set",
        sight:
          "The bond company’s padlock is still on the gate. Someone has tied a strip of film round the shackle.",
      },
      person: {
        who: "teresa",
        call: "They’re selling off the sets. I’d like to get one thing for her before they do.",
      },
    },
    {
      endings: ["snaps"],
      person: {
        who: "fanta",
        call: "My last scene is on a screen in a pawnshop. Do you even know how many copies he made?",
      },
    },
    {
      endings: ["softly"],
      person: {
        who: "softly",
        call: "I’m having a little private showing. You’ll remember the lighting.",
      },
    },
  ],
  endings: [
    {
      id: "quiet",
      title: "The curse of Dead Mall",
      over: "The film is finished, and Fanta Senait will never know what it cost.",
      news: [
        {
          headline: "“Popcorn”, he said, and I wept",
          deck: "Mael Cartaret, 61, gives the performance of his life in a zombie picture made in a dead mall. The Senait sisters say that it was cursed. Audiences are staying in their seats until the lights come on, and then a bit longer.",
        },
      ],
      after: [
        {
          is: "Fanta tells the story of the curse at parties. It gets longer. Teresa stands next to her with a drink and says that yes, it was awful, and looks at the floor.",
        },
        {
          when: { all: ["mael.eyes"] },
          is: "Mael Cartaret did not go up for his award. He stood at his seat and waved in very nearly the right direction. Fanta has written him a part in the next one. It is a man who sits down.",
        },
        {
          when: { all: ["darrel.opens"] },
          is: "On Thursday Etan Sim ate dinner off a plate with the rim upside down. Nobody threw anything.",
        },
        {
          when: { all: ["lettice.part"] },
          is: "The third zombie from the left has had fan mail. She answers all of it. She encloses a leaf.",
        },
        {
          when: { all: ["called"], not: ["softly.dead"] },
          is: "Softly Bose has been to see it eleven times. Somebody in the queue took his hat off to him. He has kept the ticket.",
        },
        { is: "Duchess has an agent." },
      ],
      pay: [
        {
          share: 1,
          says: "Teresa paid it in full, to the eddie, and then put in a bit more, and did not say what for. There were also four crates of Popcorn-Flavored Kibble.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "teresa", by: 3, is: "You never told her sister." },
        { who: "fanta", by: 2, is: "You broke the curse. She has told everybody." },
        {
          when: { any: ["mael.eyes", "mael.told"] },
          who: "mael",
          by: 2,
          is: "You got him to his mark, and kept his secret.",
        },
        { when: { all: ["rustle.tells"] }, who: "rustle", by: 1, is: "You noticed the shoulder." },
      ],
    },
    {
      id: "truth",
      title: "Sisters",
      over: "The film is finished, and there is nothing left for either of them to find out.",
      news: [
        {
          headline: "Two sisters, sixty zombies, one take",
          deck: "“Dead Mall” is the surprise of the season. It opens with a new title card: FOR MY SISTER, WHO TRIED TO STOP ME.",
        },
      ],
      after: [
        {
          is: "They did not speak for nine days. On the tenth Fanta rang to ask what a completion bond was. She has read the whole contract now. She has questions about the kibble.",
        },
        {
          is: "Teresa has given Fanta the calculator. Fanta has framed it, both ways.",
        },
        {
          when: { all: ["rustle.tells"] },
          is: "The Understudies have been hired, properly, with a contract, to wreck the next one. Rustle has had the chart laminated.",
        },
        {
          when: { all: ["darrel.opens"] },
          is: "On Thursday Etan Sim ate dinner off a plate with the rim upside down. Nobody threw anything.",
        },
        {
          when: { all: ["called"], not: ["softly.dead"] },
          is: "Softly Bose was not invited to the premiere. He came. Teresa looked at him until he paid for the drinks.",
        },
        {
          when: { any: ["mael.eyes"] },
          is: "Mael told them about his eyes, since it seemed to be that sort of day. “We know, Mael,” said the whole crew.",
        },
        {
          is: "Cookie has had the lemon’s seeds in a cup on the windowsill since the wrap. One of them has come up.",
        },
      ],
      pay: [
        {
          share: 1.1,
          says: "The two of them paid it together, and both tried to add the tip. There were also four crates of Popcorn-Flavored Kibble.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "teresa", by: 2, is: "You stood next to her while she said it." },
        { who: "fanta", by: 3, is: "You let her have the truth, and the film as well." },
        {
          when: { any: ["mael.eyes", "mael.told"] },
          who: "mael",
          by: 2,
          is: "You got him to his mark.",
        },
        { when: { all: ["rustle.tells"] }, who: "rustle", by: 1, is: "You noticed the shoulder." },
      ],
    },
    {
      id: "wrap",
      title: "That’s a wrap",
      over: "The film is finished, and nobody is quite sure what happened.",
      news: [
        {
          headline: "Zombie epic has critics in tears",
          deck: "“Dead Mall” was shot in twelve days with a crew of eighty, one snake and what its producer calls “an unusual amount of help”. She would not say anything else.",
        },
      ],
      after: [
        {
          is: "You never did find out who dropped the light. Teresa Senait sent you a card at the end of the year. All that it said was “Thank you for not asking.”",
        },
        {
          when: { all: ["buck.tells"] },
          is: "Duchess has an agent. She will not work without Buck.",
        },
        {
          when: { all: ["darrel.opens"] },
          is: "On Thursday Etan Sim ate dinner off a plate with the rim upside down. Nobody threw anything.",
        },
        {
          is: "Mael Cartaret has watched the last scene once, from very near the screen, with his hand on it.",
        },
      ],
      pay: [
        {
          share: 1,
          says: "It was all there, in an envelope, with a call sheet that had your name on it. There were also four crates of Popcorn-Flavored Kibble.",
        },
      ],
      broker: 1,
      keeps: [
        { who: "fanta", by: 2, is: "You got her the last shot." },
        {
          when: { any: ["mael.eyes", "mael.told"] },
          who: "mael",
          by: 2,
          is: "You got him to his mark.",
        },
      ],
    },
    {
      id: "shut",
      title: "Closed until further notice",
      over: "The film will never be finished, and everybody in it is alive.",
      after: [
        {
          is: "The bond gave Softly Bose his money back. He was very gracious about it, and nobody could hear a word.",
        },
        {
          is: "Fanta goes back at golden hour sometimes and stands outside the shutters with her fingers up, making a frame. Teresa waits in the car. She has not told her. She works out, every time, how long it will be before she can.",
        },
        {
          when: { all: ["mael.told"] },
          is: "Mael Cartaret said that they had done quite right, dear heart, quite right. He still knows it. Forty-one paces. He does it in his kitchen.",
        },
        {
          when: { all: ["darrel.opens"] },
          is: "Etan Sim had Thursday free. He took flowers. He stayed until Sunday.",
        },
      ],
      pay: [
        {
          share: 0.5,
          says: "Teresa paid you half, out of her own account. She had already worked it out before you got there.",
        },
      ],
      broker: 0,
      keeps: [
        {
          who: "teresa",
          by: 2,
          is: "You helped her to do the worst thing that she has ever done, for the right reason.",
        },
        { who: "fanta", by: -2, is: "You were there to save her film. It closed on your watch." },
      ],
      news: [
        {
          headline: "Mall ceiling claims film",
          deck: "City inspectors have shut a zombie picture three seconds from the end. A petition to let them finish has one signature, four hundred times.",
        },
      ],
    },
    {
      id: "softly",
      title: "Getting a soda",
      over: "Mael Cartaret died on his mark, in a beautiful light.",
      after: [
        {
          is: "They say that he said the line. He was not supposed to be able to, by then. It is in the film. You can see that he is surprised.",
        },
        {
          is: "Etan Sim has been arrested. He has the face for it. He keeps apologizing to the officers.",
        },
        {
          when: { all: ["teresa.tells"] },
          is: "Teresa has two million in the company account and has not touched it. She rang you once. You could hear a calculator.",
        },
        { is: "The soda was flat." },
      ],
      pay: [
        {
          flat: 2500,
          says: "It came in a violin case, because he thought that it would be funny. It was twenty-five hundred, as he had said.",
        },
      ],
      broker: -2,
      keeps: [
        {
          who: "softly",
          by: 2,
          is: "You took his offer. He thinks that it went just like in a film.",
        },
      ],
      leaves: [
        {
          key: "popcorn-etan",
          title: "They have the wrong murderer",
          summary:
            "Etan Sim is in a cell for shooting Mael Cartaret. He did not do it, and you know who did, and so does his ex-husband by now.",
          who: "darrel",
          days: 14,
        },
      ],
      news: [
        {
          headline: "Star slain on set",
          deck: "Mael Cartaret, 61, was shot dead in the final scene of what would have been his comeback. His co-star has been charged. The film opens on Friday.",
        },
      ],
    },
    {
      id: "snaps",
      title: "Seen it with your own eyes",
      over: "The real thing went out before the film did.",
      after: [
        {
          is: "Four million people have watched it. It has been slowed down, set to music and turned into a dance. Nobody has any interest in how the film ends, because they have seen it.",
        },
        {
          is: "“Dead Mall” opened on a Tuesday, in one theater. Fanta counted the seats. Teresa counted the people.",
        },
        {
          when: { all: ["mael.eyes"] },
          is: "Somebody noticed that in the middle of a gunfight, Mael Cartaret never looks at anything. It took them a day to work out why. He has not been offered another part.",
        },
        {
          when: { not: ["mael.eyes"] },
          is: "Mael Cartaret has been asked back on every show in the city to be shot at. He says that he is resting.",
        },
      ],
      pay: [{ flat: 2000, says: "Malarkey paid you two thousand, and asked if you had any more." }],
      broker: -1,
      keeps: [
        { who: "malarkey", by: 2, is: "You sold him the best thing that he has ever had." },
        {
          who: "fanta",
          by: -3,
          is: "You sold her last scene before she had finished crying about it.",
        },
      ],
      news: [
        {
          headline: "REAL bullets! REAL blood! REAL snake!",
          deck: "This sheet has obtained the footage that the makers of “Dead Mall” did not want you to see. Pictures on every page. Pictures by Malarkey.",
        },
      ],
    },
    {
      id: "killed",
      when: { any: ["take.lost", "take.left"] },
      title: "One take",
      over: "They got him three paces from the mark.",
      after: [
        {
          is: "Fanta has not looked at the footage. It is in a tin, under her bed. She knows exactly how many seconds of it there are.",
        },
        {
          when: { all: ["mael.told"] },
          is: "He knew. He had asked you to try not to stop it until he had said the line. He got as far as the P.",
        },
        {
          when: { not: ["mael.told"] },
          is: "Mael Cartaret had not known that there was anything to be afraid of. He was counting. He got as far as thirty-eight.",
        },
        {
          is: "The bond is being looked at by a woman named Finch, who does not hurry. Softly Bose has stopped whispering. He has started to sweat.",
        },
      ],
      pay: [{ share: 0, says: "There was no film, and nobody asked you to send a bill." }],
      broker: -1,
      news: [
        {
          headline: "Curse of the dead mall",
          deck: "Mael Cartaret, 61, was gunned down on the last day of shooting, in front of eighty people. He had one good film in him, wrote this critic once. This would have been two.",
        },
      ],
    },
    {
      id: "late",
      title: "They rolled without you",
      over: "The light was right, and Fanta could not wait any longer.",
      after: [
        {
          when: { not: ["safe"] },
          is: "Mael Cartaret walked to his mark and was shot, twice, by somebody who was not in the scene. Eighty people thought that it was wonderful. It was a while before anybody went to help him up.",
        },
        {
          when: { not: ["safe"] },
          is: "Etan Sim has been arrested. He has the face for it.",
        },
        {
          when: { all: ["safe"] },
          is: "Mael Cartaret said the last line and got up again, because you had seen to it that he could. They looked for you at the party. Somebody had kept you a plate.",
        },
        {
          when: { all: ["safe"] },
          is: "Fanta says that the curse lifted on its own in the end, as curses do. Teresa has asked for your address, twice, and has not said why.",
        },
        {
          when: { not: ["safe"] },
          is: "Teresa Senait has put her name to a very large check and has not cashed it. She sits next to her sister in the dark. She has not told her why.",
        },
      ],
      pay: [
        {
          when: { all: ["safe"] },
          share: 0.6,
          says: "Teresa sent most of it on, with four crates of Popcorn-Flavored Kibble and no note.",
        },
        { share: 0, says: "You were not there. Nobody paid you for that." },
      ],
      broker: -1,
      news: [
        {
          when: { not: ["safe"] },
          headline: "Star slain on set",
          deck: "Mael Cartaret, 61, was shot dead in the final scene of what would have been his comeback. His co-star has been charged. The film opens on Friday.",
        },
      ],
    },
    {
      id: "quit",
      title: "Creative differences",
      over: "You let it go.",
      after: [
        {
          is: "Fanta Senait gave number 27 to somebody else. She said that you would have been a wonderful zombie. She meant it.",
        },
      ],
      pay: [{ share: 0, says: "Nobody pays for that. You were allowed to keep the kibble." }],
      broker: -1,
    },
  ],
};
