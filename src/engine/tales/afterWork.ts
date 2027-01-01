/** What a return visit looks like for the truth actually dealt. The same
 * short ending id can mean very different things on two nights. Each line
 * is a physical detail, followed where appropriate by a person and the
 * message they might leave. The ending still decides who is kept alive and
 * in touch. None of this is in the narrator's packet before settlement. */
import type { Story } from "../stories/storyTypes";
import type { Tale } from "./tale";

type Sight = string | ((details: NonNullable<Tale["details"]>) => string);
type Trace = [sight: Sight, who?: string, call?: string];
const traces: Record<string, Record<string, Trace>> = {
  nights: {
    sent: [
      "A folded place card sits under the salt shaker. The inside has a street address in your handwriting.",
      "kin",
      "Sunday’s dinner got a bit loud. Can you come for coffee when it’s just me?",
    ],
    nobody: [
      "A paper clock beside the phone points to ten past six. There are no batteries in it.",
      "lost",
      "I need to know exactly what you said when they asked where I was.",
    ],
    home: [
      "The chair by the door has a little pillow on it. Someone’s mended the seam with black thread.",
      "kin",
      "It’s the first night I’ve slept properly. How did you get that door open?",
    ],
    sold: [
      "Somebody has written 9 on the underside of a saucer and drawn a thick line through it.",
      "lost",
      "You told me the price. There’s one other thing I need you to tell me.",
    ],
    told: [
      "A stack of seven paper plates has been washed, dried and put carefully away.",
      "mate",
      "I keep thinking of what you said at the table. Would you say it again?",
    ],
    kept: [
      "A cheap alarm has a piece of tape across the snooze button. It goes off at six ten.",
      "mate",
      "I’ve run out of things to write about work. Do you remember a story I could use?",
    ],
    owned: [
      "A photocopy of the lift settlement is pinned to the wall. The signature at the bottom has gone curly from the steam.",
      "kin",
      "The lawyer sent another letter. Will you sit with me while I open it?",
    ],
    late: [
      "The card with the number to ring is soft at the edges from being handled.",
      "kin",
      "I asked for a little of your time. I’d still like a minute of it.",
    ],
  },
  parcel: {
    "sold.kept": [
      "A map of the city has a walking route inked across it in four colors.",
      "owner",
      "I walked that route. Did you know how many stairs there were?",
    ],
    "sold.right": [
      "The last stop on the route has a thumbtack in it shaped like a little red heart.",
      "rider",
      "First time I ever saw a signature written that slowly. Can I tell you about it?",
    ],
    "opened.kept": [
      "A florist’s receipt for a delivery to a hospital is tucked under the glass.",
      "owner",
      "They’ve asked who the flowers came from. What would you tell them?",
    ],
    "opened.right": [
      "Someone has drawn a bicycle on a delivery slip. There’s a heart between the wheels.",
      "rider",
      "I got a picture in the mail. I’m sending you a copy, all right?",
    ],
    "empty.kept": [
      "The new window still has little blue stickers on the corners.",
      "rider",
      "Next time a parcel weighs exactly as much as a brick, remind me to put it down.",
    ],
    "empty.right": [
      "A strip of insurance tape holds the letter slot shut.",
      "rider",
      "They’re asking about the towel now. Tell me you remember the towel.",
    ],
    late: ["Somebody has crossed out the parcel number so hard it went through all three copies."],
  },
  tenants: {
    "under.stayed": [
      "Chalk arrows lead down the steps. Under SATURDAY MARKET somebody has drawn a radish.",
      "head",
      "How much space do you need for a stall? We’re doing the floor plan.",
    ],
    "under.quiet": [
      "A water glass on the stairs trembles in time with the hum below.",
      "head",
      "Hold on, I’m putting the phone against the pipe. Can you hear it?",
    ],
    "sold.stayed": [
      "Nine different pairs of work gloves hang up to dry on the same line.",
      "second",
      "Found another patch of damp. Do you know anybody with a ladder?",
    ],
    "sold.quiet": [
      "The residents have put buckets under a dry tap. There’s a number on each bucket.",
      "head",
      "They say the water’s coming back. Can I use your name when I call them?",
    ],
    "falling.stayed": [
      "There’s a forwarding address for every door on a sheet of plywood by the pavement.",
      "head",
      "I still have a ring full of keys. Any idea what to do with them?",
    ],
    "falling.quiet": [
      "A framed beach scene hangs crooked over the third landing. The crack runs out both sides.",
      "head",
      "The picture’s too small now. I think it’s time I told the others.",
    ],
    late: [
      "A dozen different names are visible through the white paint on the buzzers.",
      "head",
      "We have to have the meeting somewhere else. Do you know a place?",
    ],
  },
  chrome: {
    "graves.told": [
      "Six envelopes sit in a row behind the desk, each slit across the top.",
      "doc",
      "I’ve got three more letters I don’t know where to send. Got a minute?",
    ],
    "graves.kind": [
      "A little vacuum runs along the edge of the workbench, turns at the corner and runs back.",
      "doc",
      "I cleaned every socket in the place twice. Did I miss anything?",
    ],
    "recall.told": [
      "The return address of the manufacturer is stenciled on the clinic wall in letters a foot high.",
      "sick",
      "There’s a line all the way round the factory. I saved you a place.",
    ],
    "recall.kind": [
      "A recall notice the size of a postage stamp sits under a magnifying lens.",
      "doc",
      "Have you read the fine print? I just got to the bit about compensation.",
    ],
    "partner.told": [
      "The clinic has a new lock and a key ring with exactly one key on it.",
      "doc",
      "Can I get your opinion on somebody who wants a job here?",
    ],
    "partner.kind": [
      "There’s a clean rectangle on the wall over the bench where the duty roster used to hang.",
      "hand",
      "I’d like to send a card. Would it get opened?",
    ],
    late: [
      "The appointment book is open behind the shutters. The last page is blank.",
      "doc",
      "I’m clearing the bench out. You ought to see what was underneath.",
    ],
  },
  gig: {
    "song.true": [
      "A strip of fresh lettering above the band’s name reads MARISOL.",
      "fan",
      "I can say her name at the door now. Want to hear how they say it back?",
    ],
    "song.encore": [
      "The singer’s name is still on the poster. Someone has written a second name just below it in pencil.",
      "fan",
      "Do you ever get to the end of the song and think about her?",
    ],
    "label.true": [
      "A handwritten notice by the ticket desk asks insurance investigators to use the side door.",
      "door",
      "Another suit’s asking for a copy of the poster. Who do I send them to?",
    ],
    "label.encore": [
      "The florist’s ribbon on a wilted bouquet has the record company’s logo on it.",
      "star",
      "They want to film the next one. I want somebody I trust to walk the room.",
    ],
    "self.true": [
      "Someone has pinned up a careful drawing of a cat in a glass case.",
      "star",
      "They want a title for the first draft. I thought you might have one.",
    ],
    "self.encore": [
      "A seventh envelope hangs from a clip inside the ticket booth.",
      "star",
      "Listen to where the commas go in this one. Hear anything funny?",
    ],
    fallen: ["A length of black ribbon loops round the microphone nobody uses."],
    late: [
      "There’s a set list taped to the wall outside. Your name’s been ruled off the door list.",
    ],
  },
  pit: {
    "trainer.even": [
      "Two rolls of fresh hand wrap wait on a towel in the corner.",
      "champ",
      "We’re opening up early again. Feel like coming down before the crowd gets here?",
    ],
    "wired.even": [
      "A coffee grinder goes through its paces on the ring apron. The timer is set for three minutes.",
      "other",
      "I want to put your name on a sandwich. What do you eat?",
    ],
    "dying.even": [
      "Someone has run a white shoelace through the eyelets of two empty gloves and hung them up together.",
      "champ",
      "I promised the kid I’d tell her about that round. What do you remember?",
    ],
    bag: [
      "The gym has pinned a still from the crowd camera next to the register. You’re in the middle of it.",
      "champ",
      "I know what you got out of it. I want to know when you decided.",
    ],
    late: ["Three names have been chalked over the fight card. The old odds still show through."],
  },
  tape: {
    "fake.burned": [
      "The newest campaign picture has a narrow white strip where a second person has been cut away.",
      "client",
      "Someone wants to do a profile. What would you leave out?",
    ],
    "fake.aired": [
      "Forty-one folding chairs are stacked under the photographs of the wells.",
      "client",
      "We’re one short for dinner. Ever eaten with a bishop?",
    ],
    "kin.burned": [
      "A clipping from the back page is folded into the bottom of a silver frame.",
      "client",
      "Have you got a copy of the paper? I wore mine out on that one paragraph.",
    ],
    "kin.aired": [
      "A family photograph has taken the place of the campaign poster.",
      "sister",
      "Your stool’s still here. You want the long version of what happened next?",
    ],
    "guilty.burned": [
      "Three more wells have been marked out in blue pencil on the foundation map.",
      "child",
      "I want to ask you something about what you gave back.",
    ],
    "guilty.aired": [
      "There’s a pale square on the wall where the foundation’s brass nameplate used to be.",
      "sister",
      "I took the plate off that stool. You can sit where you like now.",
    ],
    late: [
      "The office blinds are drawn. You can see the same flicker of blue light through every gap.",
    ],
  },
  sickness: {
    "water.open": [
      "A hand-drawn chart behind the glass gives every row of cubes a turn at the desk.",
      "maid",
      "They gave me the keys for a whole shift. Will you tell me where you’d start?",
    ],
    "water.quiet": [
      "A little rack of paper cups hangs beside a certificate for the drinking water.",
      "maid",
      "A cleaner from another hotel just rang me. Can I pass along your number?",
    ],
    "trial.open": [
      "Someone has scratched nine little boxes into the paint on the shutters. Every box has a line through it.",
      "nurse",
      "They moved me to days. I can’t sleep and I keep thinking about that notebook.",
    ],
    "trial.quiet": [
      "Two fresh screws hold a blank plate where the vent used to be.",
      "maid",
      "Have you seen the vents on the new vans? Tell me I’m imagining it.",
    ],
    "guest.open": [
      "All along one row of cubes the doors are propped open with folded towels.",
      "maid",
      "I’ve got a list of everybody who came to say goodbye. Do you want a copy?",
    ],
    "guest.quiet": [
      "Someone has taped a little picture of the sea to the glass at the night desk.",
      "maid",
      "I found a picture of the sea. Do you think I should leave it there?",
    ],
    fallen: [
      "A hundred tiny battery lights flicker behind the glass doors.",
      "maid",
      "I’m sorry I said it was easy. I was awake too.",
    ],
    late: [
      ({ hotel }) =>
        `${hotel}’s key dispenser sticks out of the boarded doorway. It’s still offering a weekly rate.`,
      "maid",
      "I have a bag full of keys that don’t fit anything anymore. Are you still around?",
    ],
  },
  witness: {
    "leak.heard": [
      "A court transcript with nine minutes circled in red lies on the kitchen table.",
      "clerk",
      "My father wants to cook for the person who got him out. When can you come?",
    ],
    "leak.unsaid": [
      "A bus timetable has been folded small enough to slip under a watchband.",
      "wit",
      "I made it. You can throw away the timetable.",
    ],
    "paid.heard": [
      "An empty chair has a set of dominoes on it. The game is one move from over.",
      "held",
      "I’ve been saving you a chair. I’ve got a question about that tag.",
    ],
    "paid.unsaid": [
      "The typewriter ribbon has left a long black smear across the kitchen table.",
      "law",
      "Twenty years. You were there. Tell me which part I should read again.",
    ],
    "found.heard": [
      "A postcard is propped against the kitchen window, picture side out.",
      "law",
      "The card’s addressed to my office. I think it’s meant for you.",
    ],
    "found.unsaid": [
      "There are two clean spaces in the dust where the suitcases stood.",
      "wit",
      "It’s a long ride. Did the stew ever get there?",
    ],
    late: [
      ({ hearing }) =>
        `A notice for ${hearing}’s hearing lies in the mail slot with four other people’s bills.`,
      "law",
      "They’re clearing the docket. Is there anything else I can tell the judge?",
    ],
  },
  iron: {
    "orders.kind": [
      ({ walker }) =>
        `A strip of ${walker}’s armor shines where children have been sliding down it.`,
      "stall",
      "I’m trying to get them to take turns. How many kids can you get on that thing?",
    ],
    "orders.sold": [
      ({ walker }) => `A single crooked pole holds up the awning where ${walker} stood.`,
      "stall",
      "The pole went over again. Do you know what a proper support costs?",
    ],
    "strings.kind": [
      "Chalk lines divide the pavement into stalls all the way to the corner.",
      "mech",
      "They want me to fix a noodle cart. You ever see one with six legs?",
    ],
    "strings.sold": [
      "There’s a new survey mark across the street from the market.",
      "stall",
      "They’ve started measuring the other side of the street. Have you heard anything?",
    ],
    "home.kind": [
      ({ walker }) =>
        `Two stools face ${walker} at a slight angle, like chairs round a kitchen table.`,
      "vet",
      "We’ve got a difference of opinion. Would you come and settle it?",
    ],
    "home.sold": [
      "A bunch of flowers in a boot stands between the three dents in the pavement.",
      "stall",
      "Somebody came down in polished boots. What did you tell the buyer?",
    ],
    late: [
      ({ walker }) =>
        `Rainwater fills the holes where ${walker} stood. The pigeons have them to themselves.`,
      "stall",
      "I’d like to know where the truck went, at least.",
    ],
  },
  coffin: {
    "empty.true": [
      "The undertaker has pinned up a rubbing of two words cut into stone. BACK SOON.",
      "kin",
      "I have to explain that inscription to the family. Where do I start?",
    ],
    "empty.shut": [
      "A roll of used postage stamps sits by the flower order book. No return addresses.",
      "kin",
      "Another bunch came in the post. Do you know who sends them?",
    ],
    "gold.true": [
      "A picture of a little school bus has been tucked into a corner of the mirror.",
      "mate",
      "They’re painting the name on the bus. I want to know if they’ve got the spelling right.",
    ],
    "gold.shut": [
      "The scale in the corner has a new strip of tape across the dial.",
      "mate",
      "I called about the school. They didn’t know anything about a school.",
    ],
    "metal.true": [
      "A manufacturer’s demand for the return of equipment is folded under the short leg of the radio.",
      "kin",
      "They want the part back. I’m going to read you what I wrote.",
    ],
    "metal.shut": [
      "A glossy brochure by the radio offers a new back on monthly installments.",
      "kin",
      "The company sent me another form. There’s a box for the next owner.",
    ],
    late: [
      "A card on the counter gives the latest time a family can claim a booking.",
      "kin",
      "I waited until the radio went off. Did you get my other messages?",
    ],
  },
  party: {
    "liar.right": [
      "A gallery ticket is stuck to the underside of the collector’s usual chair.",
      "maker",
      "I’m thinking of putting in a bench. You know who for.",
    ],
    "liar.agreed": ["Somebody has put a small picture of the missing van behind the bar."],
    "copy.right": [
      "A little brass plaque over the till certifies the bartender’s machine as an original.",
      "maker",
      "They want a demonstration. Should I bring the motor along?",
    ],
    "copy.agreed": [
      "The jukebox has a strip of tape across the volume control, right at the top.",
      "client",
      "How loud do you think I need to play it before people stop asking?",
    ],
    "person.right": [
      "A paper napkin shows a route along the river with a bench marked every few yards.",
      "guard",
      "We got as far as the second bench today. She wants to know who carried the other end.",
    ],
    "person.agreed": [
      "A sample of black cloth lies on the table where you heard the offer.",
      "guard",
      "Tell me you saw it blink. I’m starting to think I made it up.",
    ],
    late: ["A party invitation serves as a coaster, the date swollen and blurred from the wet."],
  },
};

export function tracesOf(
  plot: string,
  truth: string,
  story: Story,
  intro: string,
  details: NonNullable<Tale["details"]>,
): NonNullable<Story["returns"]> {
  const rows = traces[plot]!;
  return story.endings.flatMap((e): NonNullable<Story["returns"]> => {
    const trace = rows[truth + "." + e.id] ?? rows[e.id];
    if (!trace) return [];
    const [description, who, call] = trace;
    const sight = typeof description === "string" ? description : description(details);
    return [
      {
        endings: [e.id],
        ...(e.id === story.days.ends && { when: { all: [intro] } }),
        place: { spot: story.offer.spot, sight },
        ...(who && call && e.keeps?.some((k) => k.who === who) && { person: { who, call } }),
      },
    ];
  });
}
