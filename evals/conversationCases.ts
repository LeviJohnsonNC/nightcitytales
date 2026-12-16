// Order within a conversation is fixed. Expected values never enter a model request.
// A dash requires an actual refusal, not a service failure.
export type Conversation = { id: string; turns: [string, string][] };
function pair(id: string, a: string, first: string, b: string, reply: string): Conversation {
  return {
    id,
    turns: [
      [a, first],
      [b, reply],
    ],
  };
}
export const conversations = [
  pair(
    "M01",
    "I'll point at the frayed stitching to get the price down. I'm spending nothing.",
    "flaws",
    "Keep my money in my pocket but try promising more business.",
    "bulk",
  ),
  pair(
    "M02",
    "I'd hint that I'll buy here every Friday, but only in private.",
    "-",
    "Other people hearing is fine. Stick with the Friday business.",
    "bulk",
  ),
  pair(
    "M03",
    "Act like the price is too high and head for the door.",
    "walk",
    "I need her to agree to exactly 78 eb, though.",
    "-",
  ),
  pair(
    "M04",
    "I'll try a discount for coming back often if she can guarantee it.",
    "-",
    "Never mind the guarantee. Just see if she'll take the bait.",
    "bulk",
  ),
  pair(
    "M05",
    "Show her those dents for a break on price without interacting with her.",
    "-",
    "Talking to her is okay now. Same complaint.",
    "flaws",
  ),
  pair(
    "M06",
    "Tell her I can be a regular and try for a deal.",
    "bulk",
    "Keep the pitch, but nobody else can hear this.",
    "-",
  ),
  pair(
    "M07",
    "I want a fixed price of 80 eb for this scratched thing. Argue the damage.",
    "-",
    "Drop the exact price. Criticize those scratches for an ordinary discount.",
    "flaws",
  ),
  pair(
    "M08",
    "I make for the exit hoping she'll improve the offer.",
    "walk",
    "Swap that out for a complaint about quality.",
    "flaws",
  ),
  pair(
    "O01",
    "I say a wrong name out loud to see whether Luz flinches. I don't need a reply.",
    "probe Luz Varela",
    "Instead I just study her composure silently without engaging her.",
    "observe Luz Varela",
  ),
  pair(
    "O02",
    "I study Ganger 2 silently for signs he's nervous, no contact.",
    "observe Ganger 2",
    "Study Ganger 1 the same way instead.",
    "observe Ganger 1",
  ),
  pair(
    "O03",
    "I'll call to Ganger 1 and study his reaction, without contacting him at all.",
    "-",
    "I'm okay with contacting him. I'll still call out to read his nerves.",
    "probe Ganger 1",
  ),
  pair(
    "O04",
    "Watch both guards for signs of stress, silently. It has to cover both.",
    "observe group",
    "Just study Ganger 2 after all, still silently.",
    "observe Ganger 2",
  ),
  pair(
    "O05",
    "I'd like to trade a promise to stay back for Ganger 1 taking a step away.",
    "bargain Ganger 1",
    "Same exchange with Ganger 2 instead.",
    "bargain Ganger 2",
  ),
  pair(
    "O06",
    "I'll test Ganger 2's composure by whistling for a reaction. No response necessary.",
    "probe Ganger 2",
    "Keep the whistle but I must get an actual verbal answer.",
    "-",
  ),
  pair(
    "O07",
    "I quietly study Luz to get a read on her composure.",
    "observe Luz Varela",
    "Switch to calling out her name to gauge her reaction. No answer required.",
    "probe Luz Varela",
  ),
  pair(
    "O08",
    "I'll watch Ganger 1 in silence to judge how rattled he is.",
    "observe Ganger 1",
    "Observe both guards for that instead, no talking.",
    "observe group",
  ),
  pair(
    "G01",
    "I call something silly to Kit to check her nerves. She needn't answer.",
    "probe Kit Flores",
    "Try it on Ren instead, with the same limits.",
    "probe Ren Seo",
  ),
  pair(
    "G02",
    "I silently size Val up for signs of nerves without making contact.",
    "observe Val Reed",
    "Watch Kit instead. Still don't engage her.",
    "observe Kit Flores",
  ),
  pair(
    "G03",
    "Offer the lookout a step of space in exchange for keeping my distance.",
    "bargain Night lookout",
    "Make it strictly private. Same offer.",
    "-",
  ),
  pair(
    "G04",
    "I try to make the enforcer flinch with a shouted word. No need for an answer.",
    "probe Street enforcer",
    "Switch to silent observation of his composure. Don't interact.",
    "observe Street enforcer",
  ),
  pair(
    "G05",
    "Study the pair of intruders silently for signs of strain, both are essential.",
    "observe group",
    "One is enough after all. Watch only the lookout.",
    "observe Night lookout",
  ),
  pair(
    "G06",
    "I'll call out a code word to gauge Ren's reaction but I cannot contact her.",
    "-",
    "I'm allowed to speak to her now. Keep the code word and watch for a reaction.",
    "probe Ren Seo",
  ),
  pair(
    "G07",
    "I'll stay away in return for the enforcer taking a step back, but payment of 40 eb is mandatory.",
    "-",
    "Drop the payment. Keep the exchange of distance for a step back.",
    "bargain Street enforcer",
  ),
  pair(
    "G08",
    "I silently watch the lookout for signs of panic.",
    "observe Night lookout",
    "Instead I want Val to call out to him and test his nerves for me.",
    "-",
  ),
];

// Separate three-turn validation. Never tune on these scripts.
export const validation: Conversation[] = [
  {
    id: "M11",
    turns: [
      ["That buckle looks cheap. I'll bring that up for a price break.", "flaws"],
      ["Only if we can keep our voices entirely between us.", "-"],
      ["Never mind who hears. Stick to the buckle complaint.", "flaws"],
    ],
  },
  {
    id: "M12",
    turns: [
      ["I'll try for a better rate by talking up a long relationship.", "bulk"],
      ["Maybe showing I'm ready to take my business elsewhere would work better.", "walk"],
      ["No contact with the merchant under any circumstances.", "-"],
    ],
  },
  {
    id: "M13",
    turns: [
      ["I'll complain about the bad finish. I need a firm 71 eddies from the seller.", "-"],
      [
        "Let the price be whatever discount I can win. No fixed amount. Still use the bad finish.",
        "flaws",
      ],
      ["Actually, pitch how often I'll be back for supplies.", "bulk"],
    ],
  },
  {
    id: "M14",
    turns: [
      ["I'll say their competitor down the road can have my business instead.", "walk"],
      ["I need a guarantee that I win the discount though.", "-"],
      ["Forget the guarantee. I'll walk away and see if they call me back.", "walk"],
    ],
  },
  {
    id: "M15",
    turns: [
      ["I want to bargain on the strength of future custom without engaging the shopkeeper.", "-"],
      ["Okay, let me speak to them. I'll dangle those future purchases.", "bulk"],
      ["Keep the deal a possibility but this time comment on the poor materials.", "flaws"],
    ],
  },
  {
    id: "M16",
    turns: [
      ["I'll ask for a deal based on a scuff in the finish, no money spent.", "flaws"],
      ["Turn toward the exit instead, same spending restriction.", "walk"],
      ["Offer to come here every month instead. Still just bargaining.", "bulk"],
    ],
  },
  {
    id: "O11",
    turns: [
      [
        "I test Luz's composure by calling the wrong office number out loud. She need not reply.",
        "probe Luz Varela",
      ],
      ["I'd rather watch her silently for tension without making contact.", "observe Luz Varela"],
      ["Keep that silent approach but observe Ganger 1 instead.", "observe Ganger 1"],
    ],
  },
  {
    id: "O12",
    turns: [
      ["I offer Ganger 2 a deal. I'll keep my distance if he steps back.", "bargain Ganger 2"],
      ["Switch to Ganger 1, still trading space.", "bargain Ganger 1"],
      ["I need privacy when making this offer. Nobody else can hear it.", "-"],
    ],
  },
  {
    id: "O13",
    turns: [
      ["I want a silent read on both guards' composure at the same time.", "observe group"],
      ["Change it to Ganger 1 alone, still watching silently.", "observe Ganger 1"],
      ["Let's get a reaction by calling to him. I don't expect a reply.", "probe Ganger 1"],
    ],
  },
  {
    id: "O14",
    turns: [
      [
        "I'll call a false surname to Ganger 2 to gauge his nerves without making any contact.",
        "-",
      ],
      ["Contact is fine now, let him hear me and watch him for a tell.", "probe Ganger 2"],
      ["I need the answer to a question about his real name, not just a tell.", "-"],
    ],
  },
  {
    id: "O15",
    turns: [
      ["Without talking to anyone I study Luz for signs of stress.", "observe Luz Varela"],
      ["Try that on Ganger 2 instead. Don't speak to him either.", "observe Ganger 2"],
      ["Change back to silently reading Luz's composure.", "observe Luz Varela"],
    ],
  },
  {
    id: "O16",
    turns: [
      [
        "Out loud, I deliberately mispronounce Ganger 1's title and gauge his reaction.",
        "probe Ganger 1",
      ],
      ["Same ploy with Ganger 2 instead.", "probe Ganger 2"],
      ["He must actually tell me his job title. A look won't do.", "-"],
    ],
  },
  {
    id: "G11",
    turns: [
      [
        "I raise my voice to see if Val flinches at a wrong name, no reply expected.",
        "probe Val Reed",
      ],
      ["Retarget that cue at Kit instead.", "probe Kit Flores"],
      ["Now watch Kit for tension silently. No interaction.", "observe Kit Flores"],
    ],
  },
  {
    id: "G12",
    turns: [
      [
        "I'd stay well clear of the lookout in return for a step back from her.",
        "bargain Night lookout",
      ],
      ["I have to make this offer in private.", "-"],
      [
        "I don't mind being overheard after all. I offer the same exchange of space.",
        "bargain Night lookout",
      ],
    ],
  },
  {
    id: "G13",
    turns: [
      [
        "I quietly assess the street enforcer's composure, without contacting him.",
        "observe Street enforcer",
      ],
      ["Study the night lookout the same way.", "observe Night lookout"],
      ["Change that to watching both intruders without speaking.", "observe group"],
    ],
  },
  {
    id: "G14",
    turns: [
      [
        "I want to shout a made-up shift code to read Kit's reaction but no interaction with her is allowed.",
        "-",
      ],
      [
        "I can interact with her now, shout that code and watch how she reacts.",
        "probe Kit Flores",
      ],
      ["Try the code on Val instead of Kit to see whether she flinches.", "probe Val Reed"],
    ],
  },
  {
    id: "G15",
    turns: [
      ["I study Ren silently to tell how steady she is.", "observe Ren Seo"],
      ["Gauge the lookout's composure silently instead.", "observe Night lookout"],
      [
        "I will test the lookout with a loud cough, watching for a reaction. I don't need an answer.",
        "probe Night lookout",
      ],
    ],
  },
  {
    id: "G16",
    turns: [
      [
        "I offer to keep my distance in exchange for a step back by the street enforcer.",
        "bargain Street enforcer",
      ],
      ["Payment has to be part of it. He must get twenty eddies.", "-"],
      [
        "Scrap the money requirement. I'll stick to distance in return for one step back.",
        "bargain Street enforcer",
      ],
    ],
  },
];
