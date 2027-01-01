/** A second interest in a generated job. The characters, truth and clues
 * still come from its plot. This spends no random draws. */
import { laterChecks } from "./setbacks";
import { tracesOf } from "./afterWork";
import type { Method } from "../stories/storyWays";
import type { Story, StoryStep } from "../stories/storyTypes";
import type { Tale } from "./tale";

type Meeting = {
  start: string;
  person: string;
  check: string;
  aim: string;
  question: string;
  scene: string;
  expose: string;
  protect: string;
  cost: string;
  fast: string;
  slow: string;
  help: string;
  turn: string;
  result: string;
  mark: string;
  kept: string;
  aftermiss: string;
  risk: string;
  miss: string;
  backup: [label: string, words: string, risk: string, says: string];
  gear: [method: Method, label: string, words: string, risk: string, says: string];
  call: string;
  thanks: string;
};
const meetings: Record<string, Meeting | ((details: NonNullable<Tale["details"]>) => Meeting)> = {
  nights: {
    start: "kin.meet",
    person: "kin",
    check: "msgs.read",
    aim: "You spot the pattern in the messages.",
    question: "Who gets to see the night roster?",
    scene:
      "A payroll clerk will trace the messages for a copy of the night roster. Three people on it are working under borrowed names.",
    expose: "send the night roster to payroll",
    protect: "black out the borrowed names",
    cost: "You gave payroll the names the family asked you to keep quiet.",
    fast: "The clerk circles three names and slips the roster into a drawer. A reply comes back before it closes.",
    slow: "The ink bleeds through the paper. One of the night hands writes you a number on the blotter.",
    help: "The night shift can help you compare the messages.",
    turn: "Three timecards come back stamped ID REQUIRED. Somebody passes you a picture of the stamps.",
    result:
      "Three people turned up for the late shift in their good clothes and had to give their names at the gate.",
    mark: "Three timecards hang in the rack upside down. Each has a photograph stapled to it.",
    kept: "The night hands bought a rubber stamp with a solid black face. They let the new hires use it first.",
    aftermiss: "The payroll window has a red sticker warning you about read receipts.",
    risk: "The message service could notify the sender.",
    miss: "The service asks if you want to report the sender. The read receipts go out before you can hit cancel.",
    backup: [
      "Compare the times with a night hand.",
      "I ask the night hand to talk me through the breaks between messages.",
      "The night hand might call in from work.",
      "A whistle blows over the line. You hear a supervisor ask who’s calling.",
    ],
    gear: [
      "network",
      "Compare the cached copies.",
      "I compare the timestamps in the message cache.",
      "The sync could wipe a copy.",
      "The oldest entry vanishes first. You pull the plug before the next one goes.",
    ],
    call: "I’ve got three envelopes here for people who don’t exist. Where should I send them?",
    thanks: "The night shift is buying breakfast. Can you get here before the day crew comes in?",
  },
  parcel: {
    start: "owner.asks",
    person: "owner",
    check: "bike.found",
    aim: "You work out what happened to the parcel at the junction.",
    question: "A rider’s route for a lead?",
    scene:
      "A dispatch rival will trade a tip for the riders’ private shortcut. The couriers use it to bring the night takings in.",
    expose: "trade the shortcut for the dispatch tip",
    protect: "tear the shortcut off the route sheet",
    cost: "Your trade gave a rival the couriers’ private route.",
    fast: "A dispatcher pins the shortcut to a wall full of other people’s routes. You get a tip in return.",
    slow: "The strip of paper curls in your fist. A rider taps the bell twice and gives you the number of the road crew.",
    help: "A road crew can help you search the junction.",
    turn: "A little knot of bikes waits at the turn into the shortcut. Half of them wear a rival’s colors.",
    result:
      "The night riders went round by the toll gates in pairs after that. The toll came out of their pay.",
    mark: "A jam jar labelled TOLL sits by the dispatch window, half full of small change.",
    kept: "The riders put a strip of perforations down the side of every new route sheet. The last turn comes off in your hand.",
    aftermiss:
      "A battered bike reflector has been taped to the new traffic camera, facing back along the road.",
    risk: "Traffic control could catch you stepping into the lane.",
    miss: "The signal changes with you halfway across. A cab nudges you back to the curb while the camera takes three pictures.",
    backup: [
      "Ask the road crew about new damage.",
      "I ask the road crew what changed at the junction between shifts.",
      "The foreman could shut down the lane.",
      "The foreman puts cones round the whole junction. By the time the lights go green all you can see is orange.",
    ],
    gear: [
      "motor",
      "Read the bike’s line through the turn.",
      "I trace the bike’s line by its tire marks and the camber of the road.",
      "A passing truck could run over the marks.",
      "A delivery truck swings wide. The fresh marks go straight over the old ones.",
    ],
    call: "They’ve started charging for the long way round. I want you to see my first fuel bill.",
    thanks: "A rider’s left a package for you on my desk. Come tell me if I should sign for it.",
  },
  tenants: {
    start: "head.meet",
    person: "head",
    check: "cellar.seen",
    aim: "You find what’s changed below the building.",
    question: "Put the rent book on the record?",
    scene:
      "A housing reporter can make a call today if the tenants give up the rent book. It lists every family living two to a room.",
    expose: "give the rent book to the reporter",
    protect: "lock the rent book in the cashbox",
    cost: "Your copy of the rent book put the families sharing rooms on the record.",
    fast: "The reporter has a thumb on the page with the extra names. With the other hand she dials for your lead.",
    slow: "Two different tenants come up with keys to the same box. The caretaker leaves you the number for the boiler room.",
    help: "The caretaker can talk you through the cellar.",
    turn: "A photographer turns up asking which flats have the most beds. A row of shutters rolls down.",
    result:
      "A photograph of six beds in one room ran beside the weather. Somebody cut it out and sent it to inspections.",
    mark: "A dozen pairs of children’s shoes have been tucked out of sight behind the meter cupboard.",
    kept: "The tenants chained the cashbox to the hall floor. Anyone can see the length of the chain. Nobody can see the book.",
    aftermiss:
      "A kerosene lamp hangs at the turn in the cellar stairs. There’s a boot print on the wall below it.",
    risk: "The cellar lights might go with you halfway down.",
    miss: "A bulb bursts overhead. Your heel slips off the edge of the stair and the tenants haul you up by the coat.",
    backup: [
      "Ask the caretaker to guide you.",
      "I ask the caretaker to talk me from the cellar steps to the back wall.",
      "The caretaker might bring half the building.",
      "Six people come to hold the light. The stairs creak. Everybody agrees the cellar can wait.",
    ],
    gear: [
      "rig",
      "Bring the inspection lamp back to life.",
      "I use my tools to get the service lamp on in the cellar.",
      "The lamp could trip the hall lights.",
      "The landing goes dark. Upstairs a tenant starts counting aloud how long the fridge has been off.",
    ],
    call: "They sent an inspector with the paper folded under his arm. Are you around?",
    thanks: "We’re choosing a second keyholder. Come tell us which of these bastards you trust.",
  },
  chrome: ({ part }) => ({
    start: "doc.meet",
    person: "doc",
    check: "part.opened",
    aim: "You find a clue inside the hardware.",
    question: "What does the warranty desk get?",
    scene: `The warranty office has a lead on the ${part}s. They want a patient’s unedited pain recording for a training reel.`,
    expose: "send the pain recording to warranty",
    protect: "wipe the voice from the pain recording",
    cost: "A patient’s voice went into a warranty reel because you sent the recording.",
    fast: "A playback bar skips straight to the scream. The warranty desk forwards a tip with a cheery little thumbs-up.",
    slow: "You play the clip again. The meters still jump. There’s blessed silence. A patient gives you the number of a bench tech.",
    help: `A bench tech can help you open the ${part}.`,
    turn: "An apprentice recognizes the voice on the reel. You hear the recording stop in the next room.",
    result:
      "The warranty office offered the patient a free tune-up for every hundred views. The first voucher came that night.",
    mark: "There’s a switch beside the examination chair labelled KILL MIC. A strip of tape holds it down.",
    kept: "A patient made a laminated card showing where to unplug the microphone. The clinic keeps it on the armrest.",
    aftermiss:
      "The clinic has a fresh clamp on the workbench. The old one has four neat dents in the jaw.",
    risk: "The hand could close on the workbench.",
    miss: "The fingers close hard enough to bend the clamp. You have to wait for the battery to run down.",
    backup: [
      "Get the bench tech on the line.",
      `I ask the bench tech to call out the release points on the ${part}.`,
      "The tech might mistake the model.",
      "The tech calls out a second latch. The hand has only one. Something begins to tick.",
    ],
    gear: [
      "medical",
      "Check the nerve response before opening it.",
      `I run a clinical exam on the ${part}’s nerve pickups to find a safe release.`,
      "A pickup could start a feedback loop.",
      "A finger taps on the tray in time with your pulse. The next two join in. You pull the probe back.",
    ],
    call: "I need somebody to tell a patient why the class knew their voice. Want to do it together?",
    thanks: `We’ve got ${part === "arm" ? "an arm" : "a hand"} on the bench that still waves goodbye. Got a minute to look at it?`,
  }),
  gig: {
    start: "star.meet",
    person: "star",
    check: "notes.read",
    aim: "You find a clue to the writer in the six notes.",
    question: "Who hears the sound check?",
    scene:
      "The house bootlegger knows something about the notes. He wants the whole sound check, including the bit where the singer loses the high end.",
    expose: "give the bootlegger the sound check",
    protect: "erase the bad take from the sound check",
    cost: "You let the bootlegger sell the singer’s worst take.",
    fast: "He loops the cracked note and holds up one finger. On the third pass he leans over to tell you something.",
    slow: "The gap in the tape gets a little round of applause. A stagehand offers to put you through to the person who sorts the fan mail.",
    help: "The mail sorter can help you read the notes.",
    turn: "Somebody in the queue is selling a sample of a voice cracking. Two kids try it in harmony.",
    result:
      "The crowd could sing the mistake by heart. They did it between two other acts and once more on the way out.",
    mark: "A bootleg stall by the door has headphones hanging from a hook marked HIGH NOTE.",
    kept: "The house started recording the sound check on a loop ten seconds long. A singer can step on a pedal and lose all ten.",
    aftermiss:
      "Six little paper rectangles on the dressing room mirror have an arrow drawn between the middle two.",
    risk: "A fan could see the notes in the mirror.",
    miss: "A face in the dressing room mirror mouths the second line with you. The curtain comes down across the glass.",
    backup: [
      "Get the mail sorter to compare envelopes.",
      "I ask the mail sorter what stood out about the six envelopes.",
      "The sorter could let the band hear.",
      "The sorter remembers the first one and begins to read it over the talkback. Somebody yanks a lead.",
    ],
    gear: [
      "perform",
      "Try the lines as a sound check.",
      "I rehearse the six notes aloud as if they were a verse.",
      "The house mic might catch a line.",
      "A line comes back at you from the monitors, loud enough to rattle the door.",
    ],
    call: "A kid just sent me that high note as an alarm tone. What did he pay you for the tape?",
    thanks: "I’ve got one take I want you to hear before I decide what to do with it.",
  },
  pit: {
    start: "champ.meet",
    person: "champ",
    check: "book.read",
    aim: "You see what’s riding on the fight.",
    question: "Let the bookies see the weigh-in?",
    scene:
      "An odds clerk offers a name for the private weigh-in card. The fighter’s corner covered the bottom line with a strip of tape.",
    expose: "pass the weigh-in card to the odds clerk",
    protect: "shred the private weigh-in card",
    cost: "You let the betting floor see a weight the corner tried to hide.",
    fast: "The clerk peels the tape back with a thumbnail. At the far end of the bar a new number lights up. You get your tip.",
    slow: "The shredder jams halfway through. A cut man finishes the job by hand and gives you the number of a retired bookie.",
    help: "A retired bookie can help you read the bets.",
    turn: "Somebody in the cheap seats has the exact weight written on a beer mat. It’s doing the rounds.",
    result:
      "The betting floor printed the weight on every losing ticket. They wanted people to feel they’d had a fair chance.",
    mark: "A board above the gym scale asks everyone to leave their Agents at the door.",
    kept: "A sheet of tin now covers the dial on the scale. The fighter can read it by looking straight down.",
    aftermiss: "Somebody has put a mirror on the ceiling over the betting book.",
    risk: "The bookie could see what page you’re after.",
    miss: "A pencil comes down across the page. The bookie draws a neat little box round the spot where your finger was.",
    backup: [
      "Ask an old hand about the betting marks.",
      "I ask the retired bookie how to follow the marks in the little black book.",
      "The retired bookie might be recognized.",
      "The first word out of the speaker earns a chorus of old nicknames. The book snaps shut.",
    ],
    gear: [
      "record",
      "Catch the page on camera.",
      "I photograph the open betting book in the reflection off the bar.",
      "The screen could give you away.",
      "Your screen lights up in the reflection beside the book. A huge hand covers the page.",
    ],
    call: "I’m looking at my own weight on a slip of paper. I want to know how you got it.",
    thanks: "We got a new scale. Come stand on it for me. You can keep the number to yourself.",
  },
  tape: {
    start: "client.meet",
    person: "client",
    check: "drop.watched",
    aim: "You see who collects the money and how they work.",
    question: "Trade ten seconds of a private life?",
    scene:
      "A braindance dealer wants ten seconds of the blackmail clip to test on buyers. He’ll tell you what he knows in exchange.",
    expose: "trade the blackmail sample to the dealer",
    protect: "blank the faces in the sample",
    cost: "You put a sample of the blackmail clip in a dealer’s hands.",
    fast: "The dealer watches without blinking. Ten seconds later he sends you a voice note.",
    slow: "A row of blank ovals turns to face the lens. The editor gives you a number for somebody on the market stalls.",
    help: "A stallholder can help you watch the drop.",
    turn: "A buyer plays those ten seconds on a demo rig. The line for a second look curls round the counter.",
    result:
      "A dealer bundled the ten seconds with a cheap headset. Somebody had to try one on to see what the fuss was about.",
    mark: "A strip of black tape covers the camera above the office chairs.",
    kept: "The editor has taped a row of paper ovals over the faces on the office noticeboard.",
    aftermiss:
      "The cake stall has turned its little silver mirror toward the far side of the aisle.",
    risk: "Somebody watching the drop could spot you first.",
    miss: "Your face appears on a pocket monitor two stalls over. The stallholder turns it round so you can both have a look.",
    backup: [
      "Trade places with a stallholder.",
      "I ask the stallholder to let me watch the cake tin from behind the scales.",
      "A customer could draw attention to you.",
      "A customer asks for half a kilo and a receipt. The first three people in line lean in to see what you’re doing.",
    ],
    gear: [
      "distance",
      "Watch the tin from across the aisle.",
      "I use my {lens} to follow whoever comes for the cake tin.",
      "A bright display could catch the lens.",
      "A sale sign turns white in the glass. A man by the tin lifts his hand to shade his eyes.",
    ],
    call: "A second dealer just sent me a free preview. How many copies did you let him make?",
    thanks:
      "A stranger sent me a clip with blank faces. I think it’s meant as a thank you. Can I show you?",
  },
  sickness: {
    start: "maid.meet",
    person: "maid",
    check: "pipes.seen",
    aim: "You trace how the sickness reaches the guests.",
    question: "Let a claims office see the guest list?",
    scene:
      "An insurance clerk will compare cases if the hotel sends the whole guest register. A few guests paid cash to keep their names off the network.",
    expose: "upload the guest register to insurance",
    protect: "cut the names off the guest register",
    cost: "The guests paid for privacy. You gave their names to the claims office.",
    fast: "A green bar runs down the register. The clerk stops at one name and starts to talk.",
    slow: "The clerk refuses a list of room numbers. The night porter tucks a number for the building engineer under your saucer.",
    help: "The building engineer can help you check the pipes.",
    turn: "The first call from a claims adjuster comes through to a room that paid cash. The desk starts unplugging phones.",
    result:
      "An envelope arrived for every name on the list. The desk kept a sack of them under the counter for guests who never came back.",
    mark: "A canvas sack labelled RETURN TO SENDER props the office door open.",
    kept: "The desk now issues a little numbered brass disc to anyone who wants to pay in cash.",
    aftermiss: "Wet boot marks lead from the basement to a box of towels at the front desk.",
    risk: "A loose valve could soak the basement.",
    miss: "The wheel spins once in your hand. A jet of gray water hits the stairwell and sends you back up it.",
    backup: [
      "Call the engineer about the shutoffs.",
      "I ask the building engineer to talk me along the basement pipes.",
      "The engineer might still have the old plan.",
      "The voice on the line says turn left. The wall on your left is six feet of wet concrete.",
    ],
    gear: [
      "scan",
      "Trace the pipes through the wall.",
      "I use my techscanner to trace the pipe run behind the fittings.",
      "The service alarm might go off.",
      "The wall buzzes. A service alarm rings in every room on the ground floor.",
    ],
    call: "A guest wants to know why the insurance office has a name they’ve never used here. Got an answer?",
    thanks:
      "We’ve got a room with a very quiet phone. Come round and tell me what you think of the new system.",
  },
  witness: {
    start: "wit.meet",
    person: "wit",
    check: "phone.checked",
    aim: "You find a lead on who’s involved with the witness.",
    question: "Who sees the witness’s face?",
    scene:
      "A courthouse stringer can check a lead if you send a fresh portrait. The witness keeps a hand over the lens.",
    expose: "send the portrait to the stringer",
    protect: "delete the witness portrait",
    cost: "You sent a face to the courthouse after the witness covered the lens.",
    fast: "The stringer asks you to hold the picture still. A minute later you get a carefully whispered answer.",
    slow: "The little bin empties. The witness writes down the number of somebody who used to sweep rooms for bugs.",
    help: "An old hand can help you check the flat.",
    turn: "A courthouse usher gets a copy of the picture and asks which door to watch. He’s already forwarded it twice.",
    result:
      "The portrait made it to the security booth. By morning somebody had drawn glasses on it to see if that helped.",
    mark: "The little lens by the bell has been covered with a postage stamp.",
    kept: "Someone put a drawer for cameras just inside the door. It locks from the inside.",
    aftermiss: "A spare handset sits in a metal biscuit tin on the windowsill.",
    risk: "Your sweep could make a live handset ring.",
    miss: "One short ring. Another answers from the next room. The witness pulls the batteries out of everything in reach.",
    backup: [
      "Get a second opinion on the sweep.",
      "I ask the old hand to listen for interference while I check the flat.",
      "The spare channel might be occupied.",
      "Somebody else says hello. Your helper signs off so fast you hear the switch click.",
    ],
    gear: [
      "network",
      "Compare the Agent’s connection history.",
      "I check the Agent’s device log against the flat’s network traffic.",
      "The Agent could announce a new connection.",
      "A bright new icon lights the room. The witness asks who just signed on. Twice.",
    ],
    call: "Somebody in uniform knew what I looked like. I’d like to hear how that happened.",
    thanks: "I’ve got an old picture I want somebody to keep for me. Can I trust you with it?",
  },
  iron: {
    start: "stall.meet",
    person: "stall",
    check: "plate.read",
    aim: "You get a clear look at the machine and spot what’s unusual.",
    question: "Give a salvage crew the market plan?",
    scene:
      "A scrap foreman has a tip about the machine. His price is a copy of the market plan with the night locks marked.",
    expose: "give the lock plan to the salvage crew",
    protect: "paint over the locks on the plan",
    cost: "You let a salvage crew see every night lock in the market.",
    fast: "The foreman folds the plan down to fit his breast pocket. He has a tip about the machine.",
    slow: "A thumbprint of paint covers the last lock. A retiree offers to put you through to the old gate watch.",
    help: "The gate watch knows a way up to the machine.",
    turn: "A man in a salvage vest comes round measuring the locks. He knows which ones are under the counters.",
    result:
      "The stallholders changed every padlock on the row. The locksmith and his family ate very well that week.",
    mark: "Every shutter has a bright new padlock. A poster offers free key cutting for stallholders.",
    kept: "Somebody framed the painted plan over the watch desk. Children have added a few clouds.",
    aftermiss: "A line of yellow chalk marks the last safe place to stand in front of the machine.",
    risk: "The machine could get a good look at you first.",
    miss: "The light finds you. Three stallholders start waving you back, very slowly, with both hands.",
    backup: [
      "Get directions from the gate watch.",
      "I ask the gate watch for a route into reading distance of the plate.",
      "The watch might remember the wrong blind side.",
      "The watchman says stop just as the light swings round. He tells you he meant your other left.",
    ],
    gear: [
      "distance",
      "Read the plate from a roof.",
      "I use my {lens} to read the machine’s plate from above.",
      "A reflection might travel both ways.",
      "A bright white circle races up the wall and lands on your lens. You spend a minute blinking.",
    ],
    call: "I’ve got a bill for forty padlocks. How many of them do you think are yours?",
    thanks: "We’re trying to remember what was under the paint. Come have a laugh at the guesses.",
  },
  coffin: {
    start: "kin.meet",
    person: "kin",
    check: "lid.lifted",
    aim: "You find out what’s worth hiding inside the coffin.",
    question: "Let an undertaker copy the guest book?",
    scene:
      "A rival undertaker says he can help. He wants a copy of the mourners’ addresses for his next mailing.",
    expose: "give the mourners’ addresses to the undertaker",
    protect: "seal the addresses inside the guest book",
    cost: "The family trusted you with the mourners’ addresses. You handed them to a salesman.",
    fast: "The undertaker counts the addresses with a wet finger. He leans across the book and whispers a tip.",
    slow: "The wax sets. A funeral attendant presses a switchboard number into your palm and points at the lid.",
    help: "The attendant can talk you through the lid fittings.",
    turn: "The first sales call reaches a mourner before the flowers have been paid for.",
    result:
      "Half the guest book got a discount offer for a second funeral. The other half got two.",
    mark: "A sheaf of undertakers’ leaflets has been tucked under the short leg of the flower stand.",
    kept: "The new guest book has no space for an address. There’s a whole page for a good story.",
    aftermiss: "The flower stand has a groove where the edge of the lid caught it.",
    risk: "The hinge could give the game away.",
    miss: "The hinge gives a little squeal. Every head in the room turns and a hand comes down on the lid.",
    backup: [
      "Ask the attendant about the hinge.",
      "I ask the attendant which end of the lid to lift first.",
      "The attendant might insist on making an announcement.",
      "A throat clears. The attendant asks the entire room for a moment of privacy. Everybody stays.",
    ],
    gear: [
      "rig",
      "Take the weight off the hinge.",
      "I use my tools to ease the lid up without turning the hinge.",
      "The release might snap back.",
      "The catch springs over your shoulder and lands among the flowers. Somebody offers to look for it.",
    ],
    call: "They called my aunt about a family rate. I want to know who else got that offer.",
    thanks: "I found a good story in the guest book. Would you like to hear it?",
  },
  party: {
    start: "client.meet",
    person: "client",
    check: "house.cased",
    aim: "You spot a way in and a clue to what goes on inside.",
    question: "Give a columnist the seating plan?",
    scene:
      "A society columnist knows the collection. She’ll trade one fact for a seating plan that shows who’s sitting next to whom.",
    expose: "send the seating plan to the columnist",
    protect: "shred the private seating plan",
    cost: "The columnist got the guest pairings you were asked to keep quiet.",
    fast: "She laughs at the third table for a full ten seconds. Then she tells you something about the collection.",
    slow: "A waiter tips the strips into the ice bucket. He gives you a number for the gardeners while the ink runs.",
    help: "The gardeners can help you look round the house.",
    turn: "A photograph of table three runs on a gossip feed. The host orders a hundred new place cards.",
    result:
      "A seating diagram ran in the Sunday section. A lot of people who said they’d stayed home bought the last edition.",
    mark: "A gossip column has been pinned upside down behind the bar, with a ring around table three.",
    kept: "The caterers set the next dinner by drawing names from an ice bucket. People kept the strips.",
    aftermiss: "The gardeners have turned the sprinkler heads toward the pavement.",
    risk: "The house staff could spot a second pass.",
    miss: "On your second trip round the block the gardener moves the sprinkler. It follows you to the corner.",
    backup: [
      "Ask the gardeners about the grounds.",
      "I ask the gardeners when I can walk the perimeter with them.",
      "The head gardener might want to see a work order.",
      "A clipboard comes out. You’re asked to spell the name of the agency that sent you.",
    ],
    gear: [
      "perform",
      "Rehearse an arrival at the wrong gate.",
      "I act like a guest at the wrong gate while I look round the house.",
      "The doorman might insist on walking you back.",
      "The doorman lends you his arm and a long account of how often this happens. He walks you all the way back.",
    ],
    call: "Table three’s been in touch with my office. Which of us is going to call them back?",
    thanks: "The waiters want to put you on a regular shift. What exactly did you tell them?",
  },
};

const trade = "offer.trade";
const refuse = "offer.refuse";
const slip = "offer.slip";
export const isMeetingChoice = (id: string) => id === trade || id === refuse;

/** Either deal can be ignored. The chance goes away as soon as the
 * investigation is under way. Sharing gets a real piece of evidence from
 * the truth already dealt. It counts once even if a friend knows it too.
 * Keeping it private leaves a real contact to try after a failed roll. */
export function firstMeeting(
  plot: string,
  truth: string,
  story: Story,
  { mid, gift, details = {} }: Tale,
): Story {
  const meeting = meetings[plot]!;
  const m = typeof meeting === "function" ? meeting(details) : meeting;
  const at = story.offer.spot;
  const who = m.person;
  const name = story.people.find((p) => p.id === who)!.name;
  const open = {
    all: [m.start],
    not: [trade, refuse, `${who}.dead`, `${who}.out`, slip, ...mid, ...gift.sets],
  };
  const share = { all: [trade] },
    protect = { all: [refuse] };
  const action: StoryStep[] = [
    {
      id: trade,
      at,
      needs: open,
      final: true,
      what: m.expose,
      offer: {
        question: m.question,
        scene: m.scene,
        terms: `A lead now. You risk ${name}’s trust.`,
      },
      sets: gift.sets,
      says: `${m.fast} ${gift.note}`,
      note: `${m.cost} ${gift.note}`,
    },
    {
      id: refuse,
      at,
      needs: open,
      final: true,
      what: m.protect,
      offer: { question: m.question, scene: m.scene, terms: `No tip. ${m.help}` },
      says: m.slow,
      note: `${m.slow} ${m.help}`,
    },
  ];
  const [label, words, risk, says] = m.backup;
  const [via, other, tryIt, danger, miss] = m.gear;
  const check = story.steps.find((s) => s.id === m.check)!;
  const steps = story.steps.map((s): StoryStep =>
    s.id === m.check
      ? {
          ...s,
          aim: m.aim,
          miss: { risk: m.risk, says: m.miss, sets: [slip] },
          another: [
            { via: "neighbors", needs: protect, plan: { label, words }, risk, says, sets: [slip] },
            { via, plan: { label: other, words: tryIt }, risk: danger, says: miss, sets: [slip] },
          ],
        }
      : s,
  );
  const endings = story.endings.map((e) => ({
    ...e,
    after: [...e.after, { when: share, is: m.result }, { when: protect, is: m.kept }],
  }));
  // Only a completed commission earns a referral. The physical change
  // and the contact's memory still stand if the player walked away.
  const completed = endings
    .filter((e) => e.broker >= 0 && e.id !== story.days.ends && e.id !== story.quit)
    .map((e) => e.id);
  // The collector disappears with the van in this telling.
  const heardFrom =
    plot === "party" && truth === "liar"
      ? { endings: endings.map((e) => e.id).filter((id) => id !== "agreed") }
      : {};
  return laterChecks(plot, {
    ...story,
    spots: story.spots.map((s) =>
      s.id !== at ? s : { ...s, now: [...s.now, { when: { not: open.not }, is: m.scene }] },
    ),
    steps: [...steps, ...action],
    events: [
      ...story.events,
      { id: "offer.fallout", when: { all: [trade], any: mid }, is: m.turn, note: m.turn },
    ],
    endings,
    returns: [
      {
        when: share,
        place: { spot: at, sight: m.mark },
      },
      { when: share, ...heardFrom, person: { who, call: m.call, cost: m.cost } },
      { when: protect, place: { spot: at, sight: m.kept } },
      { when: protect, ...heardFrom, person: { who, call: m.thanks } },
      { when: share, endings: completed, word: "publicity" },
      { when: protect, endings: completed, word: "discretion" },
      { when: { all: [slip] }, place: { spot: check.at ?? at, sight: m.aftermiss } },
      ...tracesOf(plot, truth, story, m.start, details),
      ...(story.returns ?? []),
    ],
  });
}
