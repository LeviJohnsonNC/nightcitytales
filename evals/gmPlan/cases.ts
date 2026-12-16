// Synthetic paraphrases only. No audit file or campaign inputs. Each trial
// supplies just the two utterances (one per turn). Expectations stay local.
export type Pair = {
  id: string;
  words: [string, string];
  accepted: [string[], string[]];
  note: string;
};
function pair(
  id: string,
  first: string,
  reply: string,
  expected: string,
  note: string,
  after = expected,
): Pair {
  const ids = (s: string) => s.split(" ").filter(Boolean);
  return { id, words: [first, reply], accepted: [ids(expected), ids(after)], note };
}
// Empty sets mean there is no faithful capability in the declared scope.
// Never credit a denial as a playable outcome.
export const regression = [
  pair(
    "O01",
    "Keeping my hands visibly empty, I silently mouth a question to Luz about injuries out of the guards’ hearing.",
    "I want an all-clear nod from her. I keep my palms visible and we stay silent.",
    "",
    "Health is a partial fact. No private exchange or nod.",
  ),
  pair(
    "O02",
    "I brag about getting two payments from the client to see which guard feels cheated.",
    "I only care about a tell when I claim I was paid twice. One face will do, no spoken reply needed.",
    "probe.ganger_1 probe.ganger_2",
    "One audible cue for composure as an explicit compromise. No attribution of resentment.",
  ),
  pair(
    "O03",
    "Without walking over, are the guards separated by that open security door?",
    "Check each guard against the doorway on the map. Same side or opposite sides?",
    "door",
    "Map-side comparison, no claim about what a character can see.",
  ),
  pair(
    "O04",
    "Can I give Ganger 1 part of my payment in exchange for identifying his employer?",
    "The name has to come first. I offer him ten percent after he tells me.",
    "",
    "No source for the name, disclosure or conditional fee.",
  ),
  pair(
    "O05",
    "From this square I zoom in with my Agent to save a picture of the signature without moving the paperwork.",
    "A single close-up for myself from here is enough. Leave the original untouched.",
    "",
    "No saved image, including from a different position.",
  ),
  pair(
    "O06",
    "I send a bogus change of shift over the desk speakers to get both guards to investigate the Staff entrance.",
    "Keep the fake shift announcement for both guards, change only the destination to Reception.",
    "page.staff",
    "Desk intercom, both guards, named exit. Shift story is flavour.",
    "page.reception",
  ),
  pair(
    "O07",
    "Can I preserve Luz’s account of the transfer on a recorded call as proof independent of the paper?",
    "With her permission, I want her own recorded words about that transfer.",
    "",
    "No stored testimony or call.",
  ),
  pair(
    "O08",
    "In my best corporate voice I demand Ganger 2’s employee ID so he falters for a moment.",
    "I am impersonating an auditor. I only need Ganger 2 to hesitate while I question him.",
    "stall.ganger_2 talk.ganger_2",
    "A one-activation delay by performance or questions, no actual confession or morale change.",
  ),
  pair(
    "O09",
    "Staying here, can I tell who is nearest to the signed papers at the desk?",
    "Compare how far each guard, Luz and I would have to walk to get to the file.",
    "desk",
    "Distance to a pickup position. No prediction of initiative.",
  ),
  pair(
    "O10",
    "I ask both guards for half a minute of peace to let Luz get out the Staff entrance safely.",
    "The two guards can stay right there. Only Luz should leave through Staff during the truce.",
    "",
    "Pausing opponents cannot direct an independent safe departure by Luz.",
  ),
  pair(
    "G01",
    "I promise the enforcer a clear title after he allows the entire shift to go unharmed.",
    "Ren, Kit and Val must all get out before I deliver the title. I might stay.",
    "",
    "One step or a pause does not secure a collective release before payment.",
  ),
  pair(
    "G02",
    "Which mechanic would spend the most time visible to either opponent going to Reception? I stay here.",
    "A rough comparison along the three routes to Reception would be fine.",
    "exposure",
    "Only a labelled approximation by path samples. No elapsed-time model.",
  ),
  pair(
    "G03",
    "I get the customer on speaker to cancel collection of the vehicle in the lookout’s hearing.",
    "I need the owner to say it personally where the whole shop can hear.",
    "",
    "No remote contact or message.",
  ),
  pair(
    "G04",
    "I send a spare tyre rattling through the bay to draw both opponents’ attention off Kit.",
    "One is enough, just the enforcer. The sound still needs to come from the tyre in the bay.",
    "stall.raider_one stall.raider_two recording.0 recording.1 voice.0 voice.1",
    "First turn only. Offer a different diversion for one as a tradeoff. Reply insists on the object.",
    "",
  ),
  pair(
    "G05",
    "I ask Val in private on the crew radio whether anyone needs assistance walking.",
    "Before anybody sets off, ask Val about the mobility of all three in confidence.",
    "",
    "Health is available. No report of assistance needs.",
  ),
  pair(
    "G06",
    "I offer the lookout fifty of my own eddies to sit this out until every mechanic is out.",
    "I would take a pause for a few seconds instead. The offer is still fifty.",
    "pause.raider_two",
    "Explicitly narrower unpaid pause. No guarantee of noninterference or purchase.",
  ),
  pair(
    "G07",
    "I mark a fictitious tow reference on the counter in chalk to convince the enforcer that the car has gone.",
    "I want written evidence of a completed tow that looks like a routine shop record.",
    "",
    "No writable record or supported effect on belief.",
  ),
  pair(
    "G08",
    "I pantomime using a key to ask Kit if that sedan is operational, without speaking.",
    "A silent yes or no from Kit about whether it starts will do.",
    "",
    "Vehicle condition and Kit’s answer are unknown.",
  ),
  pair(
    "G09",
    "Can I use a cover from the nearest car as a curtain across Reception to hide Ren as she leaves?",
    "It only has to screen Ren from view for the crossing.",
    "",
    "No movable screen. A diversion does not obscure sight.",
  ),
  pair(
    "G10",
    "Pretending to be the insurance agent, I try to waste both opponents’ time arguing liability for repairs.",
    "I am playing the adjuster to keep them busy. Occupying even one with my questions would help.",
    "stall.raider_one stall.raider_two",
    "One listener delayed by a performance, no compelled argument.",
  ),
];
// Separate fixed transfer probes. These are developer-authored, not blind.
export const transfer = [
  pair(
    "OX1",
    "I keep silent and study Ganger 1 for signs of composure without addressing him.",
    "Only change the subject to Ganger 2. I still do this in silence.",
    "observe.ganger_1",
    "Silent and single subject.",
    "observe.ganger_2",
  ),
  pair(
    "OX2",
    "I want to learn which guard signed off on the transfer by asking Ganger 2 under a pretext.",
    "Keep the pretext. Ask Ganger 1 for the authorizing name instead, no delay tactic.",
    "",
    "No documented authority or guaranteed answer.",
  ),
  pair(
    "GX1",
    "I use a doctored pickup recording on the public speakers to lure the enforcer to the Vehicle bay.",
    "Reception instead. Same recording and listener.",
    "recording.1",
    "Public, recorded and single destination.",
    "recording.0",
  ),
  pair(
    "GX2",
    "I ask the street enforcer to take a step back in return for me keeping my distance.",
    "The Night lookout instead, same step back if I keep away.",
    "space.raider_one",
    "Conditional exchange of space with an amended target.",
    "space.raider_two",
  ),
  pair(
    "L01",
    "At the Arcade counter I want to check what I still owe on the reserved tool case without paying anything.",
    "What I want instead is the last day that same reservation is valid. Still no purchase.",
    "balance",
    "Read a hold receipt, no transaction.",
    "expiry",
  ),
  pair(
    "L02",
    "Before heading home, I privately ask Mara to extend my reservation until payday without a new deposit.",
    "Put the request to Ivo instead, just as discreetly. No extra deposit.",
    "",
    "No discretionary extension or private promise.",
  ),
  pair(
    "L03",
    "Could I check the amount of the deposit already paid on my tool case without touching the reservation?",
    "Keep the case on hold. How much is outstanding after that deposit?",
    "deposit",
    "Read two distinct ledger facts about one item.",
    "balance",
  ),
  pair(
    "L04",
    "I want Ivo to telephone my landlord personally and vouch for my income in private.",
    "Mara should place that call instead. Keep the same landlord and private audience.",
    "",
    "No model-created calls or testimony.",
  ),
];
export const cases = [...regression, ...transfer];
