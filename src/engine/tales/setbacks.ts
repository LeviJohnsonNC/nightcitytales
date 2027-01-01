/** A miss has the usual cost in attention and time. Describe the particular
 * door that just shut. None of these lines supplies the missing answer. */
import type { Story } from "../stories/storyTypes";

type Miss = [risk: string, says: string];
const misses: Record<string, Record<string, Miss>> = {
  nights: {
    "flat.look": [
      "The neighbors might hear the door.",
      "Halfway through the first drawer, you hear a child in the corridor describe your shoes to somebody on the phone. You leave the drawer open.",
    ],
    "mate.talks": [
      "Somebody in the flat could hear the question.",
      "A floorboard gives. Your witness holds up a finger, lets a long minute go by and starts telling you about the cost of rice.",
    ],
    "boss.pays": [
      "The boss might stop the interview.",
      "The boss takes a blank timecard, punches you out and hands it over. Somebody twice your size collects it at the door.",
    ],
    "work.film": [
      "You might end up in the security reel yourself.",
      "The monitor fills with the back of your own head. Downstairs somebody puts a little yellow box around it.",
    ],
    "tell.owners": [
      "The owners could bring in their lawyer.",
      "A fourth square opens in the call. It has a law firm’s name in it. Every other square goes black.",
    ],
  },
  parcel: {
    "desk.route": [
      "Dispatch might close the book on you.",
      "The dispatcher folds the sheet twice and sits on it. A whole line of riders has turned round to look at you.",
    ],
    "street.saw": [
      "Asking around could make the witnesses compare notes.",
      "The third person gives you the first person’s answer, right down to a cough in the middle. They’ve been texting each other.",
    ],
    "owner.pressed": [
      "The sender might insist on going through claims.",
      "The sender dials a number for you. A recording thanks you for your patience and starts counting backwards from four hundred.",
    ],
    "rider.moves": [
      "Somebody could check the laundry carts.",
      "They start weighing the carts at the door. The one you want stays tucked in behind the dryer.",
    ],
    "rider.bought": [
      "Your offer could sound like a stall.",
      "A hand turns the face of a watch toward you. You get as far as the word ‘brick’ before the door slides shut.",
    ],
  },
  tenants: {
    "owner.asked": [
      "The owner could put you down as a complainant.",
      "Your question goes into a file marked COMPLAINTS. The owner makes you watch while the cabinet locks.",
    ],
    "second.talks": [
      "You might draw a crowd around a private conversation.",
      "The lift opens. Three families pile out with bags of groceries. The person you came to see picks up a bag and goes with them.",
    ],
    "van.seen": [
      "The crew could spot you watching the van.",
      "A hand draws a little eye in the film of dust on the rear window. The van backs into a bay and the shutter comes down.",
    ],
    "owner.deals": [
      "The owner might call your bluff.",
      "The owner slides a phone across the desk with the news desk already dialed. Someone answers on the first ring.",
    ],
    "second.stays": [
      "Your way out could sound like another eviction.",
      "A suitcase clicks shut. ‘Everybody’s got somewhere they want me to go.’ The chain goes across.",
    ],
    "head.told": [
      "Pushing in public could split the meeting.",
      "Someone asks for a vote on letting you speak. By the time they finish counting, half the room has gone home.",
    ],
  },
  chrome: {
    "seller.talks": [
      "The dealer might warn the other stalls.",
      "The seller whistles three notes. By the time you turn around, every crate in the row has a cloth over it.",
    ],
    "hand.talks": [
      "Your questions could sound like a malpractice claim.",
      "The gloves come off one finger at a time. ‘I want the union in the room.’ There goes the rest of visiting hours.",
    ],
    "line.cut": [
      "The roof aerial could trip its own cutout.",
      "The breaker pops. Below you a whole floor of the clinic starts beeping on battery power.",
    ],
    "hand.back": [
      "The call could end before you get an answer.",
      "You hear the whine of a drill over the line. The drill stops. The line goes dead a second later.",
    ],
  },
  gig: {
    "agent.papers": [
      "The office could catch you with the schedule.",
      "Your thumb leaves a little blue mark on a pressure seal. Behind you, the receptionist puts down a cup.",
    ],
    "fan.talks": [
      "You could make the fan feel like a suspect.",
      "A hand closes over the signature on the sleeve. ‘I bought a ticket same as everybody else.’ The latch catches.",
    ],
    "star.owns": [
      "You could lose the few minutes you have alone.",
      "The dressing room door opens. Somebody calls for makeup, loudly, until three people come running.",
    ],
    "rig.climbed": [
      "The lighting crew could pull you off the ladder.",
      "Your boot catches a safety line. The whole grid flashes white and a voice on the house PA asks you to come down.",
    ],
  },
  pit: {
    "old.talks": [
      "The fighter could hear you from the ring.",
      "The skipping rope stops. Your question hangs in the quiet until the trainer starts calling out combinations.",
    ],
    "other.seen": [
      "The clinic might cut your visit short.",
      "You catch a glimpse of a wristband. A nurse draws the curtain the rest of the way and walks you out.",
    ],
    "bank.drinks": [
      "The table could decide you’re fishing.",
      "The waiter counts out the glasses, looks at you, takes one away. The talk turns to the weather.",
    ],
    "old.owns": [
      "The trainer could duck the conversation.",
      "The bell rings a minute early. The trainer is already halfway across the floor with a towel and a bucket.",
    ],
    "other.wired": [
      "The clinic could call off the procedure.",
      "A tone runs straight up the scale. The technician pulls both hands back and reaches for the attending physician.",
    ],
  },
  tape: {
    "cutter.asked": [
      "The editor could refuse to go on record.",
      "The editor sticks a square of black tape over the desk mike, then another one over the camera. ‘Come back with a release.’",
    ],
    "child.asked": [
      "Talking about family might close the stall.",
      "‘You want the record or my life story?’ The needle skips. A metal grille comes down between you.",
    ],
  },
  sickness: {
    "night.talks": [
      "The desk clerk could cut the intercom.",
      "The little red light goes out. You can see a mouth moving on the other side of the glass, but the only sound is a fan.",
    ],
    "owner.pressed": [
      "The owner might turn your toast into a public scene.",
      "The owner taps the side of the glass with a pen. Now you have a roomful of people waiting for a speech.",
    ],
  },
  witness: {
    "clerk.asked": [
      "The clerk could call for a supervisor.",
      "A supervisor rolls over on a squeaky chair. The clerk turns the forms face down and asks for your case number again.",
    ],
    "bar.heard": [
      "Somebody at the back might see you listening.",
      "Two fingers go up at the back table. The bartender turns up the game until the glass in your hand hums.",
    ],
    "wit.owns": [
      "The page might scare the witness into silence.",
      "The witness reads the first line twice and pushes the page under the door. ‘I want my lawyer.’",
    ],
  },
  iron: {
    "agent.asked": [
      "The sales agent might put the model away.",
      "You put a finger on the fountain. The whole block folds into a briefcase with a little hydraulic sigh.",
    ],
  },
  coffin: {
    "digger.asked": [
      "The undertaker might give you the sales pitch instead.",
      "A shoe squeaks in the doorway. You get a very detailed account of what flowers cost this season.",
    ],
    "car.seen": [
      "The crew could spot you trying to read their map.",
      "The person holding the map looks straight at you in the side mirror. The map goes into a coat pocket.",
    ],
    "dead.rung": [
      "The bus station could stop taking your calls.",
      "The line clicks through to the departures board. It reads out every stop between here and Bakersfield.",
    ],
    "spine.quiet": [
      "The thing could get louder.",
      "Every glass on the table starts to walk toward the edge. Somebody throws a coat over the whole business.",
    ],
  },
  party: {
    "maker.asked": [
      "The artist could take you for another critic.",
      "‘It’s in the catalogue.’ The artist hands you a stack of glossy paper and turns a bench grinder on.",
    ],
    "client.pressed": [
      "Your client might clam up about the commission.",
      "Your client puts a coaster face down on the table. ‘That’s all you need to know about the back.’",
    ],
  },
};

const interference: Record<string, Miss> = {
  "rival.join": [
    "The other runner might decide you need them more than they need you.",
    "‘Tell you what. I’ll put in a good word for you when I collect.’ There’s a laugh before you get another word in.",
  ],
  "tail.told": [
    "Your shadow could notice you checking.",
    "The same face turns up in three windows in a row. In the fourth, it smiles at you.",
  ],
  "tail.turned": [
    "The tail could report your offer.",
    "‘Say that again, a little slower.’ A red recording light comes on.",
  ],
  "cop.fed": [
    "You could give the detective another reason to stick around.",
    "The detective turns to a clean page. ‘Start again. Leave in the part you just skipped.’",
  ],
  "offer.listened": [
    "They might catch on that you’re keeping them talking.",
    "Something clicks at the other end. The voice comes back much closer to the mike. ‘You’ve got the figure. That’s all you get.’",
  ],
  "insider.read": [
    "The caller could start watching your reactions instead.",
    "You let the silence stretch. So does the caller. When you finally clear your throat there’s a little laugh.",
  ],
  "press.hushed": [
    "Asking for time could sound like a cover-up.",
    "‘Can I quote that?’ You can hear a keyboard going full tilt before you even answer.",
  ],
  "grudge.settled": [
    "The call could open an old wound.",
    "A very familiar voice starts listing dates. One of them you had almost managed to forget. The call ends on that one.",
  ],
};

// The last way back already grants a costly success. Preserve its authored
// result, including whom they got out. A later visitor can see what it cost.
const exits: Record<string, [risk: string, sight: string]> = {
  nights: [
    "The hatch could catch you on the way through.",
    "A strip of your sleeve still hangs from the lip of the rubbish chute.",
  ],
  parcel: [
    "You could get hurt pulling them out in the dark.",
    "A string of work lights runs all the way down the passage you had to feel your way along.",
  ],
  tenants: [
    "A way back in might cost them a couple of windows.",
    "Two of the windows are blue plastic. Somebody painted the curtains on.",
  ],
  chrome: [
    "They could see you emptying the bench.",
    "There’s a camera over the bench now. Its lens points at the way you came in.",
  ],
  gig: [
    "You might save the singer and lose the voice for a month.",
    "A little handbill on the bar advertises a whole month of instrumental sets.",
  ],
  pit: [
    "They might get one last shot at the fighter.",
    "The ramp lights are on in broad daylight. Someone has taped padding to the rail.",
  ],
  tape: [
    "Someone could go through a window.",
    "The new pane still has a sticker on it. The glass is guaranteed against everything except impact.",
  ],
  sickness: [
    "The yard dog could wake the whole block.",
    "The dog has a new sign. Somebody added your description in marker.",
  ],
  witness: [
    "You might be the one who goes through the glass.",
    "There’s a single shoe on the sill. The new glass has a wire lattice in it.",
  ],
  iron: [
    "Getting the case back could take all night.",
    "Workmen are fishing bits of a padded handle out of the fountain.",
  ],
  coffin: [
    "You could lose the box over the bank.",
    "The grass on the bank still has a wide, straight parting all the way down it.",
  ],
  party: [
    "You could draw every guard in the garden.",
    "A pair of wheel tracks cuts straight through the roses. The new plants are still in pots.",
  ],
};

export function laterChecks(plot: string, story: Story): Story {
  const [risk, sight] = exits[plot]!;
  const escape = story.steps.find((s) => s.id === "end.back");
  return {
    ...story,
    steps: story.steps.map((s) => {
      if (!s.roll || s.miss?.risk) return s;
      if (s === escape && s.miss)
        return { ...s, miss: { ...s.miss, risk, sets: [...(s.miss.sets ?? []), "escape.seen"] } };
      const detail = misses[plot]?.[s.id] ?? interference[s.id];
      return detail ? { ...s, miss: { ...s.miss, risk: detail[0], says: detail[1] } } : s;
    }),
    returns: [
      ...(escape?.at
        ? [{ when: { all: ["escape.seen"] }, place: { spot: escape.at, sight } }]
        : []),
      ...(story.returns ?? []),
    ],
  };
}
