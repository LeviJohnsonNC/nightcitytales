/** Eleven suits in a box, in a ship full of boxes. An old set of bones with a new heart in it.
 * House rule from end to end, and none of it playtested. Whoever plays this game should not
 * read on. */
import type { Story } from "./storyTypes";
import { LINED, PAST, STITCH_PEOPLE, STITCH_SPOTS } from "./stitchPeople";

export const STITCH_TO_WEAR: Story = {
  id: "story-stitch-to-wear",
  title: "Haven’t Got a Stitch to Wear",
  offer: {
    line: "a parcel that has not been delivered",
    client: "Shears",
    clientOrg: "Torrell and Chiang",
    pitch:
      "“This one’s so nice you’ll think that I’m lying. There’s a tailor in Little Europe, Shears, does the best coats in the city. Sent eleven suits out to be mended, and they never came home. Stuck with the couriers, and the couriers are stuck with some idiot. There’s three days in it, it’s twelve hundred, and it’s a box of clothes. Shears asked me if you had any allergies. They’re making you LUNCH.”",
    ask: "Get a box of eleven suits back to Shears by Saturday",
    risk: "It is a box of clothes. Somebody has taken the couriers’ ship at gunpoint, though.",
    spot: "shop",
  },
  pays: 1200,
  from: { jobs: 5, reputation: 0 },
  days: { most: 5, ends: "late" },
  quit: "quit",
  goal: [
    {
      when: { all: ["safe"] },
      short: "Decide what happens to the shipment",
      is: "Nobody is going to wear it. The ship, the parcels and Harry Depuy are all still there, and somebody has to say what happens to them.",
    },
    {
      when: { all: ["trap"] },
      short: "Stop the attack at the market",
      is: "Go to the market at Minimallism, and stop whoever has come to set it off.",
    },
    {
      when: { any: LINED, all: ["harry.told"] },
      short: "Find out who ordered the suit",
      is: "Harry is safe, but whoever had that suit made is still out there. Ms. Mynah has a market, a stage, and an idea.",
    },
    {
      when: { any: LINED },
      short: "Warn Harry before Saturday",
      is: "The twelfth suit is lined with explosive and cut to fit Harry Depuy. He is to wear it at the market on Saturday, and does not know. Somebody should tell him.",
    },
    {
      when: { all: ["box.open"] },
      short: "Account for the extra suit",
      is: "Shears asked for eleven suits, and there are twelve in the box. Find out about the other one, or just take them home.",
    },
    {
      when: { all: ["box"] },
      short: "Return the box by Saturday",
      is: "You have the box. Shears would like it back by Saturday.",
    },
    {
      when: { any: PAST },
      short: "Find the box on the Rambling Rose",
      is: "The box is somewhere aboard the Rambling Rose, with nine thousand others.",
    },
    {
      when: { all: ["fixie.meet"] },
      short: "Board the Rambling Rose",
      is: "Get through the box flats at the old Ironworks, and aboard the Rambling Rose.",
    },
    {
      when: { any: ["mynah.tells", "shears.docket"] },
      short: "Find Fixie at the Shift Change",
      is: "The couriers have been put out of their ship, and are camping at the Shift Change. Talk to Fixie.",
    },
    {
      when: { all: ["shears.meet"] },
      short: "Track down the couriers",
      is: "The box was with Fixie’s couriers. The market at Minimallism lives by them, and Ms. Mynah will know what has gone wrong.",
    },
    {
      short: "Meet Shears in Little Europe",
      is: "Shears is at Torrell and Chiang’s in Little Europe, with a packed lunch.",
    },
  ],

  turns: [
    { id: "box", when: { any: ["box.marks", "box.search", "box.given"] } },
    { id: "safe", when: { any: ["noon.won", "noon.calm", "noon.missed", "five.turned"] } },
  ],

  people: STITCH_PEOPLE,
  spots: STITCH_SPOTS,

  steps: [
    // The shop.
    {
      id: "shears.meet",
      what: "hear what Shears has lost",
      with: "shears",
      says: "Eleven suits, sent out on Monday to be mended. Each has a card. This one is for a funeral. This one has an interview. This gentleman has only the one. They went by courier, as always, and on Tuesday the couriers stopped, all over the city, like a clock. The people at the market in Rancho Coronado will know. Shears would go themselves, they say, but they have been told that they would be killed. They are both cheese.",
      note: "Eleven suits belonging to Torrell and Chiang’s customers were on their way back by courier when all the couriers stopped. Shears needs them by Saturday.",
    },
    {
      id: "shears.count",
      what: "ask Shears exactly what is in the box",
      with: "shears",
      needs: { all: ["shears.meet"] },
      says: "Shears knows them by heart. A charcoal, two navies, the funeral. A chocolate-brown flannel with a violet lining, and there they lose their place, and start again. Eleven. Mrs. Oduya mends them, in the cubes round the corner, and packs them herself, and she has never once been wrong. It would be about thirty kilos.",
      note: "There should be eleven suits, weighing about thirty kilos. Mrs. Oduya, at Cube-A-Rama, mended them and packed the box.",
      hint: "Shears knows every one of those suits by heart. So does the woman who mended them.",
    },
    {
      id: "shears.docket",
      what: "look over the courier’s docket with Shears",
      with: "shears",
      needs: { all: ["shears.count"] },
      says: "It is a torn-off slip with a bit of red thread through it. ONE BOX. T&C. TWELVE GARMENTS. 41 KG. Shears reads it, and puts on their other glasses, and reads it again. “Fixie’s people don’t make mistakes,” says Shears. “They really don’t. Isn’t that funny.”",
      note: "The couriers’ docket says that there were twelve garments in the box, and that it weighed 41 kilos. Shears sent eleven.",
    },
    {
      id: "shears.told",
      what: "tell Shears why that brown sleeve is always torn",
      with: "shears",
      needs: { all: ["doe.tells"] },
      says: "Shears sits down on the good chair, which they never do. They had thought that it was a very dangerous line of work. “Fourteen times?” says Shears. They had been putting little notes in the pocket. “Take care of this one.” They thought that he had never found them.",
      note: "You told Shears about John Doe. They had been leaving him notes.",
      hint: "John Doe has something to say to Shears, and he is never going to say it.",
    },

    // The market.
    {
      id: "red.calms",
      what: "get Red to stop shouting for a minute",
      with: "red",
      needs: { all: ["stalls"], not: ["mynah.tells"] },
      roll: { resists: true },
      says: "Red looks them up and down, ladle first. “This one’s going to DO something,” she tells the market, and it goes quiet, more or less. An egg that was already in the air lands on nobody in particular. Ms. Mynah gets down off the crate as if it had been her idea.",
      note: "You calmed the market down.",
      miss: {
        risk: "The crowd might take up the shouting.",
        says: "“Another one with a plan!” shouts Red. It is a popular line. Somebody is handing out more eggs.",
      },
    },
    {
      id: "mynah.tells",
      what: "ask Ms. Mynah what has happened to the couriers",
      with: "mynah",
      says: "Lightning Logistics, says Ms. Mynah. “Logistics!” Nobody had heard of them on Monday. On Tuesday they walked onto the Rambling Rose with rifles, and they have been sitting on every parcel in the city since. They have not asked for money. They have not moved one box. They have hired HER market for Saturday noon, for an “announcement”, and paid her in advance, and she took it, because she is a fool. Fixie is at the Shift Change, drinking tea.",
      note: "Lightning Logistics took the couriers’ ship at gunpoint, and has not delivered a thing. They have hired the market for an announcement on Saturday at noon. Fixie and her couriers are at the Shift Change.",
      hint: "Ms. Mynah’s market runs on those couriers. She will know who has stopped them.",
    },
    {
      id: "market.asked",
      what: "ask the stalls what they are short of",
      with: "red",
      needs: { all: ["mynah.tells"] },
      says: "It takes some time. Bottles for Red. Eggs that were going to be chickens and by now are. A left leg, for a man who is being very good about it. Insulin. One hundred red paper lanterns. A letter, says a girl on the end, only a letter, it does not matter. Red goes down the line after them, nodding, and says that if it all turns up then nobody on this row will ever take their money again.",
      note: "Everybody at the market is waiting for something: insulin, a leg, a letter. Red says that they will not forget whoever gets it moving.",
      hint: "The stalls at Minimallism have a good deal riding on that ship, and long memories.",
    },

    // The couriers.
    {
      id: "fixie.meet",
      what: "sit down and have tea with Fixie",
      with: "fixie",
      says: "Fixie pours. If somebody can run it better than she can, she says, they are welcome to it, and she would like to watch. But nobody is running it. They have shut themselves in the bathroom, and they are not even using it. His name is Harry Depuy. She says it with great care, like somebody putting down a glass. Her people will not kill anybody over a ship, and nor would she ask them to. She draws the way in through the box flats on a napkin.",
      note: "Fixie will not fight for the ship. Harry Depuy has it, and the two of them have a history. The way in is through the box flats at the old Ironworks.",
      hint: "The couriers know that ship better than anybody, and they are all at the Shift Change.",
    },
    {
      id: "fixie.harry",
      what: "ask Fixie about Harry Depuy",
      with: "fixie",
      needs: { all: ["fixie.meet"] },
      roll: { resists: true },
      miss: {
        risk: "Fixie could think you’re selling a story about the two of them.",
        says: "“You’ll want the good picture, then.” She turns her Agent around. The glass shows you your own face.",
      },
      says: "Four years, says Fixie. He had a binder. He wanted there to be uniforms. She told him that it was not a business, and he said what is it, then, and she could not find the word, and he took that for a no. He is not wicked. He is a man who hears “I love you” as “I have notes”. He could never have paid for all of those rifles, though. She has wondered about that.",
      note: "Fixie and Harry were together for four years. She does not know who is paying for his guns. He could not afford them.",
      hint: "Fixie knows Harry Depuy a good deal better than she first says.",
    },
    {
      id: "fixie.marks",
      what: "ask Fixie to teach them the threads",
      with: "fixie",
      needs: { all: ["fixie.meet"] },
      roll: { resists: true },
      miss: {
        risk: "The lesson could put Fixie’s name on the wrong list.",
        says: "She shows you the last knot under the table. Above it a dispatcher is taking a long, hard look at her badge.",
        gets: true,
        sets: ["fixie.seen"],
      },
      says: "Her grandfather carried lunches in Mumbai, and he could not read. So: the color is not where it is going. It is how badly it is needed. Red is that somebody is waiting at the door. The knots are how many hands it goes through. You do not look for a parcel, she says. You ask yourself who is waiting, and you go and stand where they would stand.",
      note: "Fixie taught you to read the threads on the parcels. Red means that somebody is waiting for it at the door.",
      hint: "There are nine thousand parcels on that ship. Fixie is the one person who could tell somebody how to find one.",
    },

    // Mrs. Oduya.
    {
      id: "seam.tells",
      what: "ask Mrs. Oduya about the twelfth suit",
      with: "seam",
      needs: { any: ["shears.docket", "box.open"] },
      roll: { resists: true },
      miss: {
        risk: "Mrs. Oduya might decide it’s time for you to go.",
        says: "She puts the good scissors in the drawer, the biscuits back in the tin and your coat in your arms. The kettle’s still singing.",
      },
      says: "A gentleman brought it, says Mrs. Oduya, very gray and polite. He had no name, only a number. The jacket was cut already, beautiful work, and she was only to put in the lining. The lining came made up, in a tin, and it was as heavy as a child. She was not to iron it. He said so three times, do not iron it. He paid her two thousand to slip it in with the others, and he asked how old they were, all of her grandchildren, one after another, by name.",
      note: "A man with a number for a name had Mrs. Oduya sew a ready-made lining into a twelfth suit. It is very heavy, and he told her never to iron it. It is a bomb.",
      hint: "Somebody packed that box. Mrs. Oduya, at Cube-A-Rama, did the mending.",
    },

    // The lanes.
    {
      id: "lanes.sneak",
      aim: "You slip past the lookouts without a shot fired.",
      what: "go over the top of the box flats without being seen",
      at: "roofs",
      needs: { not: PAST },
      roll: { dv: 15 },
      another: [
        {
          via: "pair",
          plan: {
            label: "Watch the stairwells in turns.",
            words: "My partner watches the stairs while I time the crossing. Then we switch.",
          },
          risk: "One of you could get stranded in the open.",
          says: "A laundry line snaps taut between you. Somebody below tugs the other end. Hard.",
        },
        {
          via: "tactical",
          plan: {
            label: "Check the gaps in their sightlines.",
            words: "I mark the lines of fire and slip along the blind side of the box flats.",
          },
          risk: "The route could put you right over a sentry.",
          says: "You clear the last roof before the man below looks up. He gets a fine look at your soles. He’s yelling as you reach the Rose.",
          gets: true,
        },
      ],
      says: "They go up one iron stair and down another, and along a washing line’s worth of somebody’s roof. Below, two men in shorts are arguing over a sandwich. A window slides open on the fourth floor. A hand comes out of it, points left, and goes in again. Left is the right way.",
      note: "You got over the box flats and down to the Rose without a shot fired.",
      miss: {
        risk: "A noise could bring every face to the windows.",
        says: "A flowerpot goes. It goes four floors. “HEY,” says somebody, and a shutter comes down very fast.",
      },
      hint: "It is a warren over there, and those people have not looked up once.",
    },
    {
      id: "tully.leaves",
      what: "ask Tully when he was last paid",
      with: "tully",
      needs: { all: ["lanes"], not: ["lanes.over", "lanes.sneak"] },
      roll: { resists: true },
      miss: {
        risk: "He could turn the question back on you.",
        says: "“What are you getting?” Everybody on the stairs wants to hear this. Tully plants his feet.",
      },
      says: "Tully opens his mouth, and shuts it, and looks at Bungee. Bungee counts on his fingers. It was Tuesday. It was HALF, on Tuesday. “He said Friday,” says Tully, “but he said it like you’d say it to a dog.” There is a discussion. Inside ten minutes there is a van. One of them comes back, very red, and returns somebody’s bicycle.",
      note: "Harry’s hired help had not been paid since Tuesday. They have gone back to Long Beach.",
    },
    {
      id: "doe.meet",
      what: "hear what the man with the rifle wants",
      with: "doe",
      needs: { any: PAST },
      says: "“John Doe,” says John Doe. He is after a suit. It is in a box with some others, and he will be glad to help with the others, but the brown one comes first. It is his favorite suit. He says this as though it were an explanation. He has been up in that flat since Wednesday. He watered the plants.",
      note: "John Doe is after his own suit, which is in the same box. He would rather help than get in the way.",
      hint: "Somebody was watching over the player in the box flats, and he has not gone away.",
    },
    {
      id: "doe.joins",
      what: "ask John Doe to come along",
      with: "doe",
      needs: { all: ["doe.meet"] },
      says: "“All right,” says John Doe. He folds his sandwich paper into four and puts it in his pocket. “I should say that I know one of them. Don’t play cards with him.”",
      note: "John Doe is coming with you. He knows Harry’s hired gun, 512, from before.",
    },
    {
      id: "doe.tells",
      what: "ask John Doe who the suit is for",
      with: "doe",
      needs: { all: ["doe.meet"] },
      roll: { resists: true },
      miss: {
        risk: "Doe could decide it’s safer to leave you guessing.",
        says: "He asks for a pen. He thinks better of it and gives it back. There’s a small dent in the cap.",
      },
      says: "It has been to the menders fourteen times, that suit. He was shot in it once. The other thirteen he did with a fork. There is a person at the shop who puts their glasses up on their head when they look at a sleeve, and says “oh dear, sir,” to the sleeve. On Saturday at seven he is going to ask that person to dinner. He has got the place, he has got the table, and he has not actually told them.",
      note: "John Doe tears that sleeve himself, so as to go back to the shop. He means to ask Shears to dinner on Saturday, and has not mentioned it to anybody.",
      hint: "John Doe turns pink when anybody asks him what is happening on Saturday.",
    },

    // The Rose.
    {
      id: "harry.meet",
      what: "sit down with Harry Depuy, and hear him out",
      with: "harry",
      says: "He waves the guns down. He offers them a fizzy coffee. It is a TRANSITION, says Harry. He has got backers, serious people, and on Saturday at noon he is going to stand up in that market and announce it: real vans, real tracking. Fixie will be there. She will see. They are even having a suit made for him, to his own measurements. It is in here somewhere. That is the funny thing, he says, and laughs, and it goes on too long. He cannot FIND it.",
      note: "Harry Depuy has backers, who are paying for all of this. On Saturday at noon he will announce it at the market, in a suit that they are having made for him. It is somewhere in the hold, and he cannot find it either.",
      hint: "Harry Depuy looks like a man who would talk to anybody who sat down.",
    },
    {
      id: "box.marks",
      what: "find Shears’s box by the threads",
      at: "rose",
      needs: { all: ["fixie.marks"], not: ["box"] },
      says: "Eleven people waiting, and one of them for a funeral. So it is red. So it is by the ramp, at shoulder height, where a rider would grab it without getting off. It is the third one along. It has been ten meters from Harry’s desk for the whole week. It takes two hands. All round it the crickets, in their crate, have gone quiet.",
      note: "You found Shears’s box by reading the threads.",
    },
    {
      id: "box.search",
      aim: "You pick out Shears’s box in the hold.",
      what: "hunt through the hold for Shears’s box",
      at: "rose",
      needs: { not: ["box"] },
      roll: { dv: 17 },
      another: [
        {
          via: "company",
          plan: {
            label: "Follow the insurance paperwork.",
            words: "I compare the freight invoices with the insured weights on the manifest.",
          },
          risk: "The insurer could get the box number too.",
          says: "The weight matches. The confirmation goes to the shipper as well as to you. You’ve got the box and they know who signed for it.",
          gets: true,
          sets: ["box.signed"],
        },
        {
          via: "reconstruct",
          plan: {
            label: "Start at the ramp and work back.",
            words: "I reconstruct the loading order from the way the stacks lean.",
          },
          risk: "You could bring down a stack of parcels.",
          says: "A tower of birthday presents settles in slow motion across the ramp. Something inside one starts singing.",
        },
        {
          via: "market",
          plan: {
            label: "Find out who handles rush freight.",
            words: "I ask my suppliers how the local couriers sort rush orders.",
          },
          risk: "Someone might sell the tip twice.",
          says: "The first reply asks what you’ll pay. The second asks what you’ll pay to keep it quiet.",
        },
      ],
      says: "Socks. Socks. A wedding dress. Something that is warm, and that they put back. Then, by the ramp, there is a flat white box with a good label and red thread. It is a great deal heavier than a box of clothes has any right to be.",
      note: "You found Shears’s box. It is too heavy.",
      miss: {
        risk: "Working blind could bring the sorting line to a halt.",
        says: "An hour goes by, and four hundred parcels, and every one is somebody’s birthday. “You see?” says Harry, almost happy. “You SEE?”",
      },
      hint: "The box is in that hold. There are nine thousand parcels, and somebody at the Shift Change knows how to read them.",
    },
    {
      id: "harry.offers",
      what: "ask what Harry would pay to be left alone",
      with: "harry",
      needs: { all: ["harry.meet"], not: ["harry.told"] },
      says: "Harry brightens. This is a language that he knows. Fifteen hundred, now, and they may take their tailor’s box and go. If his own suit turns up in it they are to leave that on the desk. He needs one week of nobody coming through the door. He looks at the door, as he says it, for slightly too long.",
      note: "Harry will pay 1,500eb, and let you have the box, if you go away and leave him the ship.",
    },
    {
      id: "rose.evict",
      what: "tell Harry and his people to get off the ship",
      at: "rose",
      with: "harry",
      needs: { not: ["harry.told", "rose.over"] },
      says: "Harry stands up. He does not know what to do next, so he sits down. “No,” says 512, who does. He has not raised his voice. “There is a contract. It is until Saturday.”",
    },
    {
      id: "box.open",
      what: "open the box and count them",
      needs: { all: ["box"] },
      says: "Eleven suits in tissue, and each one has a card. There is a chocolate brown, with a violet lining and a very small folded note in the pocket. Under them all is a twelfth. It has no card. It is pale gray, and it is the most beautiful thing in the box. It weighs as much as all the rest. The label in the collar says MADE FOR H. DEPUY. It smells a little of almonds.",
      note: "There was a twelfth suit in the box, made for Harry Depuy. It weighs far too much, and it smells of almonds.",
      hint: "That box is very heavy for eleven suits. Nobody has opened it.",
    },
    {
      id: "lining.reads",
      aim: "You find out what makes the lining so heavy.",
      gain: "evidence",
      what: "unpick the lining of the gray suit",
      needs: { all: ["box.open"], not: ["safe"] },
      roll: { dv: 15 },
      another: [
        {
          via: "scan",
          plan: {
            label: "Read the shoulder through the cloth.",
            words: "I run a Techscanner over the shoulder without touching the seam.",
          },
          risk: "The lining might answer the scan.",
          says: "The shape under the silk is unmistakable. A second signal answers from somewhere outside. You get one reading before the screen goes black.",
          gets: true,
        },
        {
          via: "record",
          plan: {
            label: "Look through the weave against a strong light.",
            words: "I photograph the lining against the light and enlarge the shadows.",
          },
          risk: "An automatic flash could draw attention.",
          says: "The flash catches every silver thread. In the glare the photograph might as well be a white sheet. Someone wants to know what you’re shooting.",
        },
      ],
      says: "Four stitches, and then another four. Behind the silk there is something like gray putty, quilted, edge to edge, in neat little diamonds, and a wire as fine as a hair that goes up into the shoulder pad. There is a receiver in there the size of a button. It would take out a room. It would take out a market. They do the four stitches up again, with their tongue between their teeth.",
      note: "The gray suit is lined with explosive, from collar to cuff, with a receiver in the shoulder. Somebody means Harry to be wearing it.",
      miss: {
        risk: "One wrong pull could wake whatever is in the shoulder.",
        says: "The silk will not give, and something in the shoulder goes tick, once. They put the suit down as you would put down a sleeping baby.",
      },
      hint: "Nobody could make a suit that heavy out of cloth. Somebody ought to look at the lining.",
    },
    {
      id: "plum.tells",
      what: "ask Sugarplum why she has packed",
      with: "plum",
      roll: { resists: true },
      miss: {
        risk: "Sugarplum might pack up before you get a name.",
        says: "The last thing into the case is the photograph on the shelf. You hear the locks click before you can ask about it.",
      },
      says: "She takes the gum out. All of the ship’s messages go through her. 512 gets paid by the same people as Harry, only he gets his separately. On Saturday at noon he has got to be forty meters from the stage, behind a pillar, and “confirm that the garment is worn”. And there’s a memo with a picture of a wreath, says Sugarplum. It says: “Following the tragedy, will anybody ever trust a courier again?” It’s got the DATE on it.",
      note: "Harry’s backers, a delivery company called Overnight, mean the suit they have made him to blow up at the market on Saturday, with him in it. The couriers will be blamed. 512 works for them.",
      hint: "One of Harry’s crew has her bag packed, and sits where she can see 512.",
    },
    {
      id: "harry.told",
      what: "tell Harry what they have made for him to wear",
      with: "harry",
      needs: { any: LINED },
      says: "He laughs. He says that it is a very good suit. Then he asks what the wire is for, in quite a normal voice. “She was going to be in the front row,” says Harry. “I sent her a ticket.” He takes off his lanyard and puts it down on top of the whiteboard. When they look round for 512, there is only the chair, still turning. Harry walks to the Shift Change by himself, with his hands where people can see them.",
      note: "Harry Depuy knows. He has given the ship up, and gone to tell Fixie. 512 has slipped away.",
    },
    {
      id: "trap",
      what: "plan with Ms. Mynah to let the announcement go ahead",
      with: "mynah",
      needs: { any: LINED, all: ["harry.told"], not: ["safe"] },
      says: "“Behind a PILLAR,” says Ms. Mynah. There are only two that it could be. So let them have their stage. Let them have a gray suit on a hanger, there are plenty of gray suits. Every stall on that row will be a stall, and behind every one of them will be somebody that Red has spoken to. All that anybody has to do is be at the right pillar when he comes to see it worn. Her feathers have gone right up.",
      note: "The announcement will go ahead at the market, with an ordinary gray suit on the hanger. Whoever is meant to set the real one off will be there.",
      hint: "Whoever had that suit made will be at the market to see it worn. Ms. Mynah owns the stage.",
    },
    {
      id: "five.turned",
      what: "have John Doe put it to 512",
      with: "doe",
      at: "market",
      needs: { all: ["doe.joins", "noon"], not: ["noon.over", "five.dead", "doe.dead"] },
      roll: { dv: 17 },
      miss: {
        risk: "512 might make John Doe a very public target.",
        says: "John Doe gets halfway across the aisle. A voice calls his name through the public address system and every head turns. He has to back up.",
      },
      says: "John Doe walks across the front of the whole market with his hands empty, and stops at a pillar. Nobody hears what is said. It takes about as long as a cigarette. 512 looks at the girl who is waiting for a letter, at the end of the row, for some time. Then he puts something the size of a lighter into John Doe’s top pocket, and pats it. “He still owes me for Lisbon,” says John Doe, coming back. “Or I owe him. It’s been a while.”",
      note: "John Doe talked 512 into handing over the trigger and walking away.",
    },
    {
      id: "box.given",
      what: "ask Fixie’s riders to bring Shears’s box out",
      with: "fixie",
      needs: { any: ["rose.won", "rose.calm", "harry.told"], not: ["box"] },
      says: "Fixie says a color and a number to a boy of about fifteen. He is gone for eleven minutes. He comes back with it on his handlebars, puffing, and says that it nearly had him over at the bridge, what have they got in there, a safe?",
      note: "One of Fixie’s riders fetched Shears’s box off the ship. It is much too heavy.",
    },

    // What becomes of it.
    {
      id: "end.back",
      what: "give Fixie her ship back, and send Harry Depuy home",
      with: "fixie",
      needs: { all: ["safe"] },
      final: true,
      ends: "back",
      says: "Fixie looks at the ship, and at Harry, who has got his coat on. “Goodbye, Harry,” she says. It is not unkind. Then she puts two fingers in her mouth and whistles, and sixty bicycles go over the gangplank like one long animal.",
    },
    {
      id: "end.mend",
      what: "ask Fixie to give Harry a bicycle",
      with: "fixie",
      needs: { all: ["safe"] },
      final: true,
      ends: "mend",
      says: "“He can’t ride,” says Fixie. “I can,” says Harry. “I can a BIT.” It goes on for so long that the tea gets cold. Then she goes away, and comes back pushing an old green thing with a basket on the front, and holds it out to him without looking at him.",
    },
    {
      id: "end.plain",
      what: "take Shears their eleven suits, and leave the rest of it alone",
      with: "shears",
      needs: { all: ["box"], any: LINED, not: ["safe"] },
      final: true,
      ends: "plain",
      says: "Shears counts them onto the hangers, one to eleven, and touches each on the shoulder. “And the other one?” says Shears. The player tells them where it is. There is a lake.",
    },
    {
      id: "end.fitted",
      what: "take the box back to Shears, as it is",
      with: "shears",
      needs: { all: ["box"], not: LINED },
      final: true,
      ends: "fitted",
      says: "Shears cries a bit, over the brown one. They count the hangers, and there is one suit too many. “Oh, it’s got a name in it,” says Shears, turning back the collar. “How lovely. Somebody will be missing this. I’ll send it on.”",
    },
    {
      id: "end.flogged",
      what: "sell the suits at the market",
      with: "red",
      needs: { all: ["box"], not: ["safe"] },
      final: true,
      ends: "flogged",
      says: "“Those aren’t yours,” says Red. She says it quietly. But there is a man two rows down who does not ask, and he has them on a rail inside five minutes, with a sign. The gray one goes first.",
    },
    {
      id: "end.bought",
      what: "take Harry’s money and go",
      with: "harry",
      needs: { all: ["harry.offers"], not: ["harry.told", "rose.over"] },
      final: true,
      ends: "bought",
      says: "Harry counts it out twice, and gives them the box himself. The gray one he keeps. He has already got the jacket on, over his shirt, and is looking at himself in the side of the refrigerator. “Be honest,” says Harry.",
    },
  ],

  events: [
    {
      id: "stalls",
      at: "market",
      is: "An egg goes by at head height. “EIGHT HUNDRED BOTTLES!” a woman in a red apron is shouting, up at another woman, who has feathers, and is standing on a crate. “And what do I put it in, your HAT?” The whole market is behind her. Those who have nothing to sell have brought it along to throw.",
      note: "The market at Minimallism has had no deliveries all week, and is blaming Ms. Mynah.",
    },
    {
      id: "lanes",
      at: "roofs",
      when: { not: PAST },
      is: "“Whoa, whoa, whoa!” A sunburnt man with a green mohawk has come round the corner of a container, and has pointed a gun at the player and then at a cat. “This is a, a restricted area!” Behind him is a very big one with a pipe, eating something. “What Tully said,” says the big one. There are more of them on the stairs.",
      note: "Harry Depuy’s hired help are holding the box flats.",
      threat: { who: "tully", over: "going any nearer the ship" },
      until: { any: PAST },
    },
    {
      id: "rope",
      at: "roofs",
      when: { any: PAST },
      is: "A rope drops out of a fourth-floor window. A man comes down it in a three-piece suit without creasing anything, lands, and holds up two empty hands. He has a very long rifle on his back. “Friendly,” he says. “I didn’t want to startle you. You’re not with them, are you? You looked where you were going.”",
      note: "Somebody very well dressed has been watching the box flats with a rifle.",
    },
    {
      id: "rose",
      at: "rose",
      when: { all: ["rose.evict"], not: ["harry.told"] },
      is: "512 has moved, and nobody saw him do it. He is between them and the ramp. “GOOD,” shouts Boom-Boom, who has heard none of it, and picks up something with a handle. In the rafters there is a scrabble, and a pink pair of boots goes out through a hatch.",
      note: "You told Harry’s people to leave, and they said no.",
      threat: { who: "five", over: "breaking the contract" },
      until: { any: ["rose.over", "harry.told"] },
    },
    {
      id: "noon",
      at: "market",
      when: { any: ["trap"], not: ["safe"] },
      is: "“Good AFTERNOON, Rancho Coronado!” says a woman in a green tabard. OVERNIGHT, it says on it. YOUR FRIENDS IN DELIVERY. She has a lovely smile, and she has backed up until there is a pillar in front of her. Behind the dressing screen somebody in a gray suit puts out one arm and waves, and it is Red. At the far pillar a hand comes up with a thing like a lighter in it, and stops. It is the wrong arm, and somebody has noticed. The hand goes back into a gray sleeve.",
      note: "Overnight have come to the market to see it done. Whoever has the trigger has seen that something is wrong.",
      threat: { who: "bright", over: "spoiling the announcement" },
      until: { any: ["noon.over", "five.turned"] },
    },
  ],

  fights: [
    {
      id: "lanes",
      who: [{ who: "tully" }, { who: "scrap" }],
      wants: "beat",
      crowd: "few",
      at: "roofs",
      plan: {
        as: { tully: "ganger", scrap: "brawler" },
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "tough", name: "One from the stairs" },
              { role: "ganger", name: "One who was asleep" },
            ],
          },
        ],
      },
    },
    {
      id: "rose",
      who: [{ who: "five" }, { who: "boom" }],
      wants: "beat",
      crowd: "empty",
      at: "rose",
      beside: [{ when: { all: ["doe.joins"], not: ["doe.dead"] }, who: "doe" }],
      plan: {
        as: { five: "enforcer", boom: "handler", doe: "trigger" },
        waves: [
          {
            when: { not: ["tully.leaves"] },
            round: 3,
            warned: 2,
            foes: [
              { role: "ganger", name: "A sunburnt man from the gangplank" },
              { role: "tough", name: "His friend" },
            ],
          },
        ],
      },
    },
    {
      id: "noon",
      who: [{ when: { not: ["five.dead"] }, who: "five" }, { who: "bright" }],
      wants: "kill",
      crowd: "packed",
      at: "market",
      beside: [{ when: { all: ["doe.joins"], not: ["doe.dead"] }, who: "doe" }],
      plan: {
        as: { five: "runner", bright: "shield", doe: "trigger" },
        goal: [
          {
            when: { not: ["five.dead"] },
            kind: "catch",
            who: "five",
            says: "Stop 512 before he gets clear with the trigger",
            met: "He went down among the tomatoes. The thing like a lighter skidded across the floor of what used to be the shoe department, and stopped against somebody’s foot. It was the girl with the letter. She looked at it, and she put her basket over it, and sat on the basket.",
            missed:
              "He got to the doors, turned round, and pressed it. Nothing whatever happened. Ms. Mynah had had every radio in the building switched off at the wall. 512 looked at the thing in his hand as if it had said something rude. Then he looked at the player, for as long as it takes to learn a face, and went out into the rain.",
          },
          {
            kind: "hold",
            rounds: 5,
            says: "Keep Overnight off the stage until the market is clear",
            met: "The last of the stalls went out through the garden center. Constance Bright had the trigger in her own hand by then. She was looking at how close she was standing. “We’re all about people,” she said, and gave it to Ms. Mynah.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [{ role: "drone", name: "An Overnight parcel drone" }],
          },
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "enforcer", name: "A loss adjuster in a green tabard" },
              { role: "gunner", name: "Another loss adjuster" },
            ],
          },
        ],
      },
    },
  ],

  returns: [
    {
      when: { any: ["fixie.seen"] },
      place: {
        spot: "canteen",
        sight:
          "The dispatcher has a sample of Fixie’s knot pinned to the shift board with her badge number under it.",
      },
      person: {
        who: "fixie",
        call: "They’ve asked who taught you to read a parcel. Can we get our stories straight?",
        cost: "The dispatcher took down Fixie’s badge while she was helping you.",
      },
    },
    {
      when: { any: ["box.signed"] },
      place: {
        spot: "rose",
        sight:
          "The insurance desk has your signature under glass beside the scale. The carbon copy is gone.",
      },
    },
    {
      endings: ["back", "mend"],
      place: {
        spot: "shop",
        sight:
          "A bicycle bell hangs inside the fitting room door. A new line of red thread runs straight to the street.",
      },
      person: {
        who: "shears",
        call: "Your lunch is going cold. Come and see what we made with the offcuts.",
      },
    },
    {
      endings: ["mend"],
      person: {
        who: "harry",
        call: "I’ve got the hill again. Could you show me how to tighten a brake?",
      },
    },
    {
      endings: ["plain"],
      person: { who: "mynah", call: "I’ve got eleven delivery slips here. Where’s the other one?" },
    },
    {
      endings: ["fitted", "late"],
      place: {
        spot: "market",
        sight:
          "A row of market stalls stands empty. There are scraps of good cloth tied to the shutter handles.",
      },
      person: {
        who: "mynah",
        call: "I’m trying to put the row back together. I want you to see what it looks like first.",
      },
    },
    {
      endings: ["flogged"],
      place: {
        spot: "shop",
        sight: "The rail in the window is bare. Eleven price tags hang from the bar.",
      },
      person: {
        who: "shears",
        call: "A man came in to get his own suit taken up. He brought a receipt from you.",
      },
    },
    {
      endings: ["bought"],
      person: {
        who: "fixie",
        call: "What did Harry pay you? I want to tell the others the right amount.",
      },
    },
  ],
  endings: [
    {
      id: "back",
      title: "By hand",
      over: "The couriers are riding again. Everything arrived on Saturday.",
      news: [
        {
          headline: "Post turns up",
          deck: "Nine thousand parcels were delivered across the city between one o’clock and midnight, all of them to the right door. A man in Rancho Coronado has been photographed dancing on a left leg.",
        },
      ],
      after: [
        {
          is: "Eleven suits hung on eleven hangers by four o’clock. The one for the funeral went by bicycle, and was in time.",
        },
        {
          when: { all: ["shears.told"], not: ["doe.dead"] },
          is: "At seven John Doe came in for the brown one, with nothing whatever wrong with it. Shears had already put on their coat. Neither of them said a word until the soup.",
        },
        {
          when: { all: ["doe.tells"], not: ["shears.told", "doe.dead"] },
          is: "At seven John Doe came in for the brown one, said thank you, and left. At ten past he came back. He had torn the sleeve.",
        },
        {
          when: { any: ["market.asked"] },
          is: "The girl at the end of the row has had her letter. She read it standing up. She has not told anybody what was in it, but she has bought everyone on the row a bun.",
        },
        {
          is: "Harry sent the binder back, by courier. It got there in nineteen minutes. He is said to have timed it.",
        },
      ],
      pay: [
        {
          share: 1.25,
          says: "Shears paid it all, and Ms. Mynah put in what Overnight had given her for the hall. Your measurements are in the book now. Nobody gets into the book.",
        },
      ],
      leaves: [
        {
          when: { all: ["noon.missed"], not: ["five.dead"] },
          key: "stitch-five",
          title: "Until the contract is finished",
          summary:
            "512 got away from the market. He has never left a contract open. He has asked somebody where you drink.",
          who: "five",
          days: 12,
        },
      ],
      broker: 2,
      keeps: [
        { who: "shears", by: 3, is: "You counted. They know your inside leg." },
        { who: "fixie", by: 3, is: "You gave it back and asked for nothing." },
        { who: "mynah", by: 2, is: "You stopped it on her own stage, in front of everybody." },
        {
          when: { all: ["doe.meet"], not: ["doe.dead"] },
          who: "doe",
          by: 2,
          is: "There is a number on a card. It goes to a machine. He does ring back.",
        },
        {
          when: { all: ["market.asked"] },
          who: "red",
          by: 2,
          is: "Your money is no good on her row.",
        },
      ],
    },
    {
      id: "mend",
      title: "Last mile",
      over: "The couriers are riding again. The one at the back is wobbling.",
      news: [
        {
          headline: "Post turns up, mostly",
          deck: "Nine thousand parcels were delivered across the city on Saturday, eight thousand nine hundred and ninety-eight of them to the right door. The other two were brought round on Sunday by a man in smart glasses, who apologized for some time.",
        },
      ],
      after: [
        {
          is: "He gets everything that nobody else wants: the hill, the dogs, the fourth floor. He has stopped saying “streamline”. Last week he worked out a better way round the bridge, and wrote it on a napkin, and left it where Fixie would find it.",
        },
        {
          is: "She has pinned it up. She has not said anything. She has got the binder under her bed.",
        },
        {
          when: { all: ["shears.told"], not: ["doe.dead"] },
          is: "At seven John Doe came in for the brown one, with nothing whatever wrong with it. Shears had already put on their coat. Neither of them said a word until the soup.",
        },
        {
          when: { all: ["doe.tells"], not: ["shears.told", "doe.dead"] },
          is: "At seven John Doe came in for the brown one, said thank you, and left. At ten past he came back. He had torn the sleeve.",
        },
        {
          when: { any: ["market.asked"] },
          is: "It was Harry who took the letter to the girl at the end of the row. He waited while she read it. He says that nobody had ever told him about that part.",
        },
      ],
      pay: [
        {
          share: 1.1,
          says: "Shears paid it all. Harry sent what he had left, which was a hundred and twenty eurobucks and a voucher.",
        },
      ],
      leaves: [
        {
          when: { all: ["noon.missed"], not: ["five.dead"] },
          key: "stitch-five",
          title: "Until the contract is finished",
          summary:
            "512 got away from the market. He has never left a contract open. He has asked somebody where you drink.",
          who: "five",
          days: 12,
        },
      ],
      broker: 2,
      keeps: [
        { who: "harry", by: 3, is: "You asked for the bicycle." },
        { who: "fixie", by: 2, is: "She has not decided whether to thank you." },
        { who: "shears", by: 3, is: "You counted. They know your inside leg." },
        { who: "mynah", by: 1, is: "You stopped it on her own stage, in front of everybody." },
        {
          when: { all: ["doe.meet"], not: ["doe.dead"] },
          who: "doe",
          by: 2,
          is: "There is a number on a card. It goes to a machine. He does ring back.",
        },
      ],
    },
    {
      id: "plain",
      title: "A box of clothes",
      over: "You were asked for eleven suits, and you brought back eleven suits.",
      after: [
        {
          is: "There was no bang on Saturday. There was no announcement either. Overnight sent flowers to the market, by van, and a leaflet.",
        },
        {
          when: { not: ["harry.told"] },
          is: "Harry Depuy waited on the stage for forty minutes in his old jacket. When he got back to the ship 512 was waiting, and there was a different sort of contract. They have not found him. Fixie still has the ticket.",
        },
        {
          when: { all: ["harry.told"] },
          is: "Harry Depuy has left town. The couriers have the ship back, but every week now there is another van with a green stripe on it, and another street where nobody waves.",
        },
        {
          when: { all: ["shears.told"], not: ["doe.dead"] },
          is: "At seven John Doe came in for the brown one, with nothing whatever wrong with it. Shears had already put on their coat.",
        },
      ],
      pay: [{ share: 1, says: "Shears paid it all, and packed you another lunch." }],
      broker: 1,
      keeps: [
        { who: "shears", by: 2, is: "You brought back all eleven." },
        { who: "mynah", by: -1, is: "You knew about Saturday. You might have said." },
      ],
      leaves: [
        {
          when: { not: ["five.dead"] },
          key: "stitch-overnight",
          title: "Overnight would like a word",
          summary:
            "Overnight have written off a very expensive suit. Somebody there is going through who could have touched it, one name at a time.",
          days: 14,
        },
      ],
    },
    {
      id: "fitted",
      title: "Made to measure",
      over: "Shears sent the twelfth suit on to the name in the collar.",
      news: [
        {
          headline: "Tragedy at market",
          deck: "At least nineteen are dead at Minimallism after a parcel “carried by an unlicensed courier” blew up on a stage. Overnight, who were sponsoring the event, have asked for calm, and are offering free delivery until Friday.",
        },
      ],
      after: [
        {
          is: "It fitted him perfectly. Everybody who lived said so. He had got as far as “Good afternoon”, and he was looking for somebody in the front row.",
        },
        {
          is: "She was late. She had stopped to fix a child’s chain. Fixie has not ridden since.",
        },
        {
          is: "Shears has closed the shop. They keep asking people how many there were in the box. There were eleven, says Shears. I only sent eleven.",
        },
      ],
      pay: [{ share: 1, says: "Shears had paid you already. It was in the bag, with an apple." }],
      broker: -1,
      keeps: [
        { who: "shears", by: -1, is: "It was not your fault. They cannot look at you." },
        { who: "mynah", by: -2, is: "It was in your hands. You did not open it." },
      ],
    },
    {
      id: "flogged",
      title: "One careful owner",
      over: "You sold them off a rail, for cash.",
      after: [
        {
          when: { any: LINED },
          is: "You had taken the gray one out first. A man bought the empty hanger. The one for the funeral went to somebody who wanted it for a party.",
        },
        {
          when: { not: LINED },
          is: "The gray one went to a man of about Harry’s build, for his daughter’s wedding. He was walking up and down between the stalls in it, so that his wife could see. It was one minute to twelve.",
        },
        {
          when: { all: ["doe.meet"], not: ["doe.dead"] },
          is: "On Saturday at seven somebody let himself in at your place while you were out. Nothing was touched. There was one violet thread in the middle of your pillow.",
        },
        { is: "Shears has written to eleven people, by hand. They took the blame in every one." },
      ],
      pay: [
        {
          flat: 2600,
          says: "It came to twenty-six hundred, in small notes that smelled of onions.",
        },
      ],
      broker: -3,
      keeps: [
        { who: "shears", by: -4, is: "They packed you a lunch." },
        { who: "red", by: -3, is: "She saw you do it." },
        {
          when: { all: ["doe.meet"], not: ["doe.dead"] },
          who: "doe",
          by: -4,
          is: "It was his favorite suit.",
        },
      ],
      leaves: [
        {
          when: { all: ["doe.meet"], not: ["doe.dead"] },
          key: "stitch-doe",
          title: "His favorite suit",
          summary:
            "John Doe knows who sold it, and to whom. He is perfectly calm about it. He is getting it back one thread at a time, and you are the last thread.",
          who: "doe",
          days: 10,
        },
      ],
      news: [
        {
          when: { not: LINED },
          headline: "Tragedy at market",
          deck: "At least eleven are dead at Minimallism after an explosion by the secondhand rails. Overnight, a delivery company, have asked for calm, and are offering free delivery until Friday.",
        },
      ],
    },
    {
      id: "bought",
      title: "Be honest",
      over: "You took Harry’s money and left him to it.",
      after: [
        {
          when: { any: LINED },
          is: "You knew what it was. You told him that it looked good on him.",
        },
        {
          is: "At noon on Saturday he stood up in front of the whole market in a pale gray suit. He had got as far as “Good afternoon”.",
        },
        {
          when: { any: ["fixie.meet"] },
          is: "Fixie was in the front row. She had come because he had sent her a ticket. She is alive. She was standing behind a woman with a tray.",
        },
        {
          is: "Nobody will take a parcel from a stranger any more. There are green vans on every street. They come by ten.",
        },
      ],
      pay: [
        {
          flat: 2700,
          says: "It was fifteen hundred from Harry and twelve hundred from Shears, who had not heard yet.",
        },
      ],
      broker: -2,
      keeps: [
        { who: "fixie", by: -4, is: "You were in the room with him, and you took the money." },
        { who: "mynah", by: -3, is: "It was her market." },
      ],
      news: [
        {
          headline: "Tragedy at market",
          deck: "At least nineteen are dead at Minimallism, among them the head of the couriers’ own new company. “This is what happens,” says a leaflet, which was printed on Wednesday.",
        },
      ],
    },
    {
      id: "late",
      when: { any: ["noon.lost", "noon.left"] },
      title: "Saturday, noon",
      over: "It went off in the middle of the market.",
      after: [
        {
          when: { any: ["noon.lost", "noon.left"] },
          is: "They had moved the real one in under the stage, in case. You were on the floor when it went, and that is why you are here. Red was on her feet.",
        },
        {
          when: { not: ["noon.lost", "noon.left"] },
          is: "Somebody found Harry his suit in the end. He put it on, and it fitted. He had got as far as “Good afternoon”.",
        },
        {
          is: "They blamed the couriers. There was a leaflet about it before the smoke had cleared.",
        },
        {
          when: { any: ["shears.meet"] },
          is: "Eleven people had nothing to wear on Saturday. Most of them went to a funeral that week all the same.",
        },
      ],
      pay: [
        { share: 0, says: "Nobody has asked for the money back. Nobody has asked for anything." },
      ],
      broker: -2,
      keeps: [
        {
          when: { any: ["mynah.met"], not: ["mynah.dead"] },
          who: "mynah",
          by: -1,
          is: "You were there. So was she.",
        },
      ],
      news: [
        {
          headline: "Tragedy at market",
          deck: "At least nineteen are dead at Minimallism after an explosion on a stage. Overnight, who were sponsoring the event, have asked for calm, and are offering free delivery until Friday.",
        },
      ],
    },
    {
      id: "quit",
      title: "Return to sender",
      over: "You let it go.",
      after: [
        {
          is: "Shears said that they quite understood, and that you must keep the lunch. On Saturday you heard something go off, a long way to the south. You had your mouth full.",
        },
      ],
      pay: [{ share: 0, says: "There was an apple in the bag." }],
      broker: -1,
    },
  ],
};
