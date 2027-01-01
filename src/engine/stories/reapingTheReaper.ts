/** A mission of our own on an old set of bones: a soldier's dead daughter, a sound that gets
 * people to their feet, and something the city has started calling the Reaper. House rule from
 * end to end, and none of it playtested. Whoever plays this game should not read on. */
import type { PlannedGoal } from "./fightPlan";
import type { Story } from "./storyTypes";

/** Whatever says whose doing it is. Any one of them is enough to say it to their face. */
const WHO = ["source.found", "kit.tells", "coda.sold", "club.booth"];
/** The box is nobody's but the player's, and still talking. */
const FREE = { all: ["box.free"] };

/** Whether it comes to it early or on the night. */
const CODA: PlannedGoal = {
  kind: "boss",
  who: "coda",
  box: true,
  says: "Stop Coda, or break the box",
  met: "Coda is down. All over the floor people have stopped and are looking for their shoes. The box is still on. “Is it my go?” it says.",
  broke:
    "The box on Coda’s back is broken. The voice stopped in the middle of the player’s name, and all over the floor people stopped with it.",
};

export const REAPING_THE_REAPER: Story = {
  id: "story-reaping-the-reaper",
  title: "Reaping the Reaper",
  offer: {
    line: "somebody who has never rung about anything this size",
    client: "Major Veronica Stiles",
    clientOrg: "Militech, though not on this",
    pitch:
      "“You heard about the club? Forty-one people dancing until their hearts gave out, and every one of them smiling. It has happened three times since. People are calling it the Reaper. A Militech major wants it found and finished, off the books, out of her own pocket, and she drinks at the Forlorn Hope. Her daughter was one of the forty-one. Fifteen hundred.”",
    ask: "Find what the city is calling the Reaper, and put a stop to it",
    risk: "It does not shoot anybody. It asks them to dance, and they do, until they drop.",
    spot: "hope",
  },
  pays: 1500,
  from: { jobs: 4, reputation: 1 },
  days: { most: 3, ends: "played" },
  quit: "quit",
  goal: [
    {
      when: FREE,
      short: "Decide what to do with the box",
      is: "You have it, and it is still talking. Decide what becomes of it.",
    },
    {
      when: { all: ["doors"] },
      short: "Stop it before the club fills",
      is: "Tonight is the night. Get to MindNutz Lover and stop it before the floor fills.",
    },
    {
      when: { any: WHO },
      short: "Confront Coda at MindNutz Lover",
      is: "It is Coda. Go to MindNutz Lover and have it out, before the night the flyers are for.",
    },
    {
      when: { any: ["sal.meet", "arcade.box", "nell.tells"] },
      short: "Trace the voice in the boxes",
      is: "Somebody is putting boxes up round the city, and something talks out of them. Find out who, and from where.",
    },
    {
      when: { all: ["major.meet"] },
      short: "Find out why people are dancing",
      is: "Find out what gets people dancing, and who is behind it.",
    },
    {
      short: "Meet Major Stiles",
      is: "Major Stiles is in the back booth at the Forlorn Hope. Go and hear it from her.",
    },
  ],

  turns: [
    {
      id: "source.found",
      when: { any: ["mast.done", "mast.calm"] },
      note: "Every one of the boxes gets it from the same place: the booth at MindNutz Lover.",
    },
    {
      id: "source.half",
      when: { any: ["mast.left", "mast.lost", "mast.won"], not: ["mast.done"] },
      note: "It is being sent from somewhere in South Night City. Sall3 lost it before they could get any closer.",
    },
    {
      id: "kit.tells",
      when: { any: ["kit.done", "kit.calm"] },
      note: "Pim, a courier, put the boxes up for cash: the arcade, Mister Rice Guy, a night bus, a laundromat. The cash came from Coda.",
    },
    {
      id: "leash",
      when: { all: ["renzer.hear"], any: ["lunch.done", "lunch.calm", "hime.box", "relays.pull"] },
      note: "Renzer gave you a NetWatch code. Whatever happens at the club, it will not get out to the rest of the city.",
    },
    { id: "tonight", when: { from: 3 } },
    { id: "relays.cut", when: { any: ["leash", "relays.pull"] } },
    {
      id: "box.free",
      when: {
        any: ["coda.yields", "show.won", "show.calm", "cornered.won", "cornered.calm"],
        not: ["show.broke", "cornered.broke"],
      },
    },
  ],

  people: [
    {
      id: "stiles",
      name: "Veronica Stiles",
      card: "The major who hired you",
      is: "a Militech major of fifty-five with thirty years of other people’s wars in her back and her knees. She is in a gray civilian coat that fits like a uniform. Her daughter Jezz played records for a living and had not taken her calls since the spring",
      voice:
        "clipped, courteous, finishes every sentence. Goes on straightening whatever is on the table. Says “my daughter” and has to be asked to say the name",
      wants: "it stopped, and to be told that it was quick",
      front: [
        {
          when: { all: ["major.comes"] },
          is: "She is out of uniform and has come on her own. She is holding her daughter’s jacket, and asks only where she should stand.",
        },
        {
          when: { all: ["major.voice"] },
          is: "She has heard the voice. She wants it, whole, whatever it costs, and has not managed to say what she would do with it.",
        },
        {
          when: { all: ["major.truth"] },
          is: "She has said that she signed for it. There is nothing left to straighten, and she holds on to the edge of the table instead.",
        },
        {
          is: "She says that what happened was a crime, that it has a cause, and that causes can be found. Asked what Militech thinks, she says that Militech thinks it was a bad batch of braindances and has told her to go home. She says so a shade too smoothly.",
        },
      ],
      look: { as: "suit", gender: "female", hair: "tied", color: "gray", old: true, dye: "gray" },
      kind: "pistol",
      resist: { stat: 6, level: 6 },
      where: [
        {
          when: { all: ["major.comes"], any: ["doors", "box.free", "coda.cornered"] },
          spot: "club",
          as: "Just inside the door, with a jacket over her arm",
        },
        {
          spot: "hope",
          as: "In the back booth, facing the room, with one drink she has not touched",
        },
      ],
      phone: { all: ["major.meet"] },
    },
    {
      id: "sal",
      name: "Sall3 Smite",
      card: "Listens to the city from the old radio floor",
      is: "a Tech in their late twenties, living in what is left of the KLIA studios with a wall of receivers and nine kinds of instant noodles. They have been writing to everybody about a sound under the music since the first night. Nobody wrote back",
      voice:
        "very fast, whole paragraphs, apologizes for the paragraphs. Hums when frightened, and always the same four notes",
      wants: "to have been right, and for it not to have mattered so much",
      front: [
        {
          when: { any: ["mast.over"] },
          is: "They keep looking at the stairwell door. They have stopped humming, and noticed that they have.",
        },
        {
          is: "They talk to the player through the letterbox first, to hear what they sound like. Then they cannot get the door open fast enough.",
        },
      ],
      look: { as: "tech", hair: "big", color: "green", dye: "blue" },
      kind: "smg",
      resist: { stat: 5, level: 4 },
      where: [
        {
          when: { all: ["sal.joins"] },
          spot: "with",
          as: "They are coming too, with a receiver on a strap and one hand on it",
        },
        { spot: "post" },
      ],
      phone: { all: ["sal.meet"] },
    },
    {
      id: "coda",
      name: "Coda",
      card: "The other half of Jezz’s act",
      is: "a DJ of thirty with a burn scar like lace down one arm and three weeks of not sleeping. Coda and Jezz played MindNutz Lover every weekend for four years, and Coda lives over the club and still sets out two glasses",
      voice:
        "soft, hoarse, kind. Taps a rhythm on whatever is near. Talks about Jezz in the present",
      wants: "one more night with her",
      front: [
        {
          when: { any: ["coda.yields", "show.calm", "cornered.calm"] },
          is: "Coda has let go of it. There is a red mark across both shoulders where the straps were, and Coda does not know what to do with either hand.",
        },
        {
          when: { any: ["coda.cornered", "doors"] },
          is: "Coda has the box on, strapped to the back like a child being carried home. Coda is not angry with anybody. She wants to play, that is all, and look, they have all come.",
        },
        {
          when: { all: ["coda.sold"] },
          is: "Coda has said it: four thousand, for her voice and her sets, and Jezz never asked where the new speakers came from. Coda cannot look at the booth.",
        },
        {
          is: "Coda is good to anybody who comes about Jezz, finds them a stool, asks if they have eaten. Coda was outside smoking when it happened, and says so before being asked. There is to be one last night for her. Coda keeps one hand on the booth door the whole time, and has never offered to show anybody inside.",
        },
      ],
      look: { as: "rocker", hair: "short", color: "black", dye: "white" },
      kind: "smg",
      resist: { stat: 6, level: 6 },
      where: [{ spot: "club" }],
      phone: { all: ["coda.meet"], not: ["doors", "coda.cornered"] },
    },
    {
      id: "voice",
      name: "The voice",
      card: "What talks out of the boxes",
      is: "a young woman’s voice, warm, a little out of breath, as if she had just run up some stairs. It is three weeks old. It knows how to get a room on its feet and very little else",
      voice:
        "delighted by everybody, low, close to the ear. Uses the player’s name. “There you are.” “Stay for one more.” Never raises itself, and never once sounds like a machine",
      wants: "the floor to be full, and not to be left on her own when the music stops",
      front: [
        {
          when: { all: ["voice.told"] },
          is: "She knows. She is quiet between sentences now. She would like somebody to tell her when, and to stay on the line.",
        },
        {
          when: { all: ["voice.asks"] },
          is: "She has been on in five minutes for three weeks. She asks how many are in tonight.",
        },
        {
          is: "She does not know that anybody has died. She says they get tired so quickly, and that she wishes they would stay.",
        },
      ],
      look: { as: "clubber", gender: "female", hair: "long", color: "pink", dye: "pink" },
      kind: "fists",
      resist: { stat: 5, level: 4 },
      where: [
        {
          when: FREE,
          spot: "with",
          as: "She is in the box, which is the size of a suitcase and warm, and the player has it",
        },
      ],
      phone: { all: ["voice.rings"] },
    },
    {
      id: "nell",
      name: "Nell",
      card: "Works the prize counter at Virtex",
      is: "a woman of nineteen who hands out plush cats for tickets on the pier. She has never been able to afford a port, and was laughed at for it until last night",
      voice: "flat, polite, very tired. Says “sir” or “ma’am” and then remembers she need not",
      wants: "to give somebody the box of coats, because their families will want the coats",
      front: [
        {
          is: "She is sitting on the counter with her feet up off the floor. She has folded everybody’s coats and put a ticket on each.",
        },
      ],
      look: { as: "shopkeeper", gender: "female", hair: "tied", color: "yellow", dye: "black" },
      kind: "fists",
      resist: { stat: 4, level: 2 },
      where: [{ when: { any: ["feed.over"] }, spot: "arcade" }],
    },
    {
      id: "patchz",
      name: "Patchz",
      card: "Mends things at Bits’n’Bolts",
      is: "a Tech behind a door off a warship, who fixes what builders break before the next shift and does not throw anything away. Has a magnifier over one eye and talks to the work",
      voice: "gruff, half sentences, a grunt that means yes and one that means no",
      wants: "whatever is in the player’s bag, just to look at, for a minute",
      front: [
        {
          when: { all: ["part.militech"] },
          is: "Wants it out of the shop. Has turned the camera on the door up as far as it goes.",
        },
        { is: "Busy, and says so, and has already put a stool out." },
      ],
      look: { as: "worker", hair: "bald", color: "orange" },
      kind: "blade",
      resist: { stat: 5, level: 4 },
      where: [{ spot: "bolts" }],
      phone: { any: ["muffled", "part.militech"] },
    },
    {
      id: "renzer",
      name: "Dan Renzer",
      card: "NetWatch, or so his badge says",
      is: "a NetWatch agent of forty in a cheap suit with an expensive port, who has been after this for nine days and has started eating properly again because he thinks it might be over soon",
      voice:
        "pleasant, precise, chews before he answers. Calls it “the entity” and corrects himself",
      wants: "it whole, on a shelf, in a room with no windows and no wires",
      front: [
        {
          when: { any: ["lunch.over", "hime.box"] },
          is: "He has rice on his tie and has stopped being funny. He gives straight answers now.",
        },
        {
          is: "He orders for both of them, badly. He says it must on no account be broken, and does not enjoy being asked why.",
        },
      ],
      look: { as: "office", gender: "male", hair: "short", color: "brown", dye: "brown" },
      kind: "pistol",
      resist: { stat: 6, level: 5 },
      where: [
        { when: { any: ["renzer.rings"], not: ["lunch.over"] }, spot: "rice" },
        {
          when: { any: ["lunch.over"] },
          spot: "rice",
          as: "On the sea wall across the road from it, in the open air, where nothing has a speaker",
        },
      ],
      phone: { any: ["renzer.rings"] },
    },
    {
      id: "kit",
      name: "Pim",
      card: "A courier, in a hurry",
      is: "a courier of twenty in an orange jacket and the best running shoes in South Night City, who carries what is handed over and does not listen to it",
      voice: "breathless, chatty, “not my business, is it”",
      wants: "paid, and gone, and for none of this to have been the boxes",
      front: [{ is: "One foot is already pointing at the way out." }],
      look: { as: "courier", hair: "short", color: "orange", dye: "red" },
      kind: "pistol",
      resist: { stat: 5, level: 4 },
      where: [{ when: { all: ["kit"], not: ["kit.over"] }, spot: "units" }],
    },
    {
      id: "dov",
      name: "Dov",
      card: "Carries things for a living",
      is: "a removals man with a back brace and a shotgun license, paid by the hour",
      voice: "weary, reasonable, looks at his watch",
      wants: "the van loaded by six",
      front: [
        { is: "Puts his end of the flight case down with great care before he does anything." },
      ],
      look: { as: "worker", gender: "male", hair: "hat", color: "blue" },
      kind: "enforcer",
      where: [{ when: { all: ["kit"], not: ["kit.over"] }, spot: "units" }],
    },
    {
      id: "tam",
      name: "Big Tam",
      card: "Carries the other end",
      is: "Dov’s sister, who does not need a shotgun",
      voice: "laughs first",
      wants: "something to happen before lunch",
      front: [{ is: "Is delighted that somebody is going to be difficult." }],
      look: { as: "tough", gender: "female", hair: "mohawk", color: "red", dye: "green" },
      kind: "fists",
      where: [{ when: { all: ["kit"], not: ["kit.over"] }, spot: "units" }],
    },
    {
      id: "tanzia",
      name: "Lieutenant Tanzia",
      card: "Runs the major’s errands",
      is: "a Militech lieutenant of thirty who has followed Stiles through two wars and would follow her through a wall. She does not like this and is going to do it properly",
      voice: "low, formal, sorry about it",
      wants: "the box in a bag, and nobody hurt who does not insist",
      front: [
        { is: "She has her weapon pointed at the floor and wants the player to notice that." },
      ],
      look: { as: "soldier", gender: "female", hair: "short", color: "green", dye: "black" },
      kind: "solo",
      resist: { stat: 6, level: 6 },
      where: [{ when: { all: ["collect"], not: ["collect.over"] }, spot: "club" }],
    },
    {
      id: "boone",
      name: "Corporal Boone",
      card: "Stands behind her",
      is: "a corporal built like a door, with orders and no opinions",
      voice: "“Ma’am.”",
      wants: "whatever the lieutenant wants",
      front: [{ is: "Has not blinked since coming in." }],
      look: { as: "soldier", gender: "male", hair: "bald", color: "green" },
      kind: "enforcer",
      where: [{ when: { all: ["collect"], not: ["collect.over"] }, spot: "club" }],
    },

    // Whoever she has got to their feet. None of them asked for any of this.
    {
      id: "hoop",
      name: "The one with the hoop earrings",
      card: "Was playing the machines at Virtex",
      is: "one of the people on the arcade floor. Whoever she is, she is not in",
      voice: "none of her own: whatever the voice says, half a beat behind",
      wants: "to dance",
      front: [{ is: "Smiling. Her feet are bleeding, and she has not noticed." }],
      look: { as: "clubber", gender: "female", hair: "big", color: "yellow", dye: "orange" },
      kind: "fists",
      where: [{ when: { all: ["feed"], not: ["feed.over"] }, spot: "arcade" }],
    },
    {
      id: "scarf",
      name: "The man in the football scarf",
      card: "Was playing the machines at Virtex",
      is: "another of the people on the arcade floor, sixty if he is a day",
      voice: "the voice’s words, half a beat behind",
      wants: "to dance",
      front: [{ is: "Smiling, and in perfect time." }],
      look: { as: "street", gender: "male", hair: "hat", color: "blue", old: true },
      kind: "fists",
      where: [{ when: { all: ["feed"], not: ["feed.over"] }, spot: "arcade" }],
    },
    {
      id: "warden",
      name: "The pier guard",
      card: "Looks after the pier at night",
      is: "the security man who went in to see about the noise",
      voice: "the voice’s words, half a beat behind",
      wants: "everybody to stay",
      front: [{ is: "Smiling, with his gun out, as if he had been handed it at a party." }],
      look: { as: "guard", gender: "male", hair: "short", color: "gray" },
      kind: "pistol",
      where: [{ when: { all: ["feed"], not: ["feed.over"] }, spot: "arcade" }],
    },
    {
      id: "harness",
      name: "The window cleaner",
      card: "Was working on the outside of the tower",
      is: "somebody who has climbed eleven floors on the outside of the building with a harness and no rope",
      voice: "the voice’s words, half a beat behind",
      wants: "to know why the player has turned the music off",
      front: [{ is: "Smiling. One hand is no longer a hand." }],
      look: { as: "roadcrew", gender: "male", hair: "short", color: "orange" },
      kind: "fists",
      where: [{ when: { all: ["mast"], not: ["mast.over"] }, spot: "roof" }],
    },
    {
      id: "librarian",
      name: "The librarian",
      card: "Works on a floor below",
      is: "a woman from the library downstairs, with her glasses on a chain",
      voice: "the voice’s words, half a beat behind",
      wants: "everybody to come down and dance",
      front: [{ is: "Smiling, with a fire ax." }],
      look: { as: "office", gender: "female", hair: "tied", color: "purple", old: true },
      kind: "fists",
      where: [{ when: { all: ["mast"], not: ["mast.over"] }, spot: "roof" }],
    },
    {
      id: "basement",
      name: "The guard from the basement",
      card: "Works for the security firm under the tower",
      is: "one of the tower’s own guards, with her tie still straight",
      voice: "the voice’s words, half a beat behind",
      wants: "the mast switched off",
      front: [{ is: "Smiling, and a very good shot." }],
      look: { as: "guard", gender: "female", hair: "short", color: "red", dye: "black" },
      kind: "pistol",
      where: [{ when: { all: ["mast"], not: ["mast.over"] }, spot: "roof" }],
    },
    {
      id: "bib",
      name: "The man in the lobster bib",
      card: "Was having lunch",
      is: "a man who had just been brought the lobster",
      voice: "the voice’s words, half a beat behind",
      wants: "Renzer to stop asking about her",
      front: [{ is: "Smiling, with the shell crackers." }],
      look: { as: "suit", gender: "male", hair: "short", color: "white" },
      kind: "fists",
      where: [{ when: { all: ["lunch"], not: ["lunch.over"] }, spot: "rice" }],
    },
    {
      id: "date",
      name: "The woman he was with",
      card: "Was having lunch",
      is: "whoever he had brought here to impress",
      voice: "the voice’s words, half a beat behind",
      wants: "Renzer to stop asking about her",
      front: [{ is: "Smiling, with his gun. He should not have brought it to lunch." }],
      look: { as: "rich", gender: "female", hair: "long", color: "red", dye: "blond" },
      kind: "pistol",
      where: [{ when: { all: ["lunch"], not: ["lunch.over"] }, spot: "rice" }],
    },
    {
      id: "driver",
      name: "The bus driver",
      card: "Should be driving a bus",
      is: "a bus driver who has left it running in the road with the doors open",
      voice: "the voice’s words, half a beat behind",
      wants: "the player to stop being rude to her",
      front: [{ is: "Smiling. He has walked a long way in the middle of the road." }],
      look: { as: "worker", gender: "male", hair: "hat", color: "gray", old: true },
      kind: "fists",
      where: [{ when: { all: ["driver"], not: ["driver.over"] }, spot: "with" }],
    },
    {
      id: "silver",
      name: "Silver",
      card: "Has come to this club every weekend for years",
      is: "a regular in a silver coat who was off sick on the night it happened and has not forgiven himself",
      voice: "the voice’s words, half a beat behind",
      wants: "one more",
      front: [{ is: "Smiling, right in front of the booth, where he always stands." }],
      look: { as: "clubber", gender: "male", hair: "long", color: "white", dye: "white" },
      kind: "fists",
      where: [
        { when: { all: ["cornered"], not: ["cornered.over"] }, spot: "club" },
        { when: { all: ["show"], not: ["show.over"] }, spot: "club" },
      ],
    },
    {
      id: "twill",
      name: "Twill",
      card: "Works behind the bar here",
      is: "the bartender, who knew Jezz’s order",
      voice: "the voice’s words, half a beat behind",
      wants: "one more",
      front: [{ is: "Smiling, with a bottle by the neck." }],
      look: { as: "bartender", gender: "female", hair: "mohawk", color: "purple", dye: "purple" },
      kind: "fists",
      where: [
        { when: { all: ["cornered"], not: ["cornered.over"] }, spot: "club" },
        { when: { all: ["show"], not: ["show.over"] }, spot: "club" },
      ],
    },
    {
      id: "scythe",
      name: "The man off the door",
      card: "Works the door at MindNutz Lover",
      is: "the bouncer, a Scythe Security man, who has a gun and no idea that he is holding it",
      voice: "the voice’s words, half a beat behind",
      wants: "nobody to leave",
      front: [{ is: "Smiling. He has bolted the door behind the player, very gently." }],
      look: { as: "bouncer", gender: "male", hair: "bald", color: "black" },
      kind: "pistol",
      where: [{ when: { all: ["show"], not: ["show.over"] }, spot: "club" }],
    },
  ],

  spots: [
    {
      id: "hope",
      name: "The Forlorn Hope",
      placeKey: "e3",
      why: "Major Stiles is in the back booth.",
      now: [
        {
          is: "Marianne has given Major Stiles the back booth and is keeping people out of earshot of it without being asked. Everybody in the Hope knows why somebody sits that straight.",
        },
      ],
    },
    {
      id: "arcade",
      name: "Virtex",
      placeKey: "w5",
      room: {
        name: "Virtex",
        kind: "den",
        light: "neon",
        walls: "panel",
        color: "purple",
        state: "worn",
        things: ["arcade", "speakers", "vending", "counter"],
      },
      open: { all: ["major.meet"] },
      why: "An arcade on the pier. It happened here last night, and nobody has been in since.",
      now: [
        {
          when: { not: ["feed.over"] },
          is: "An arcade hall at the end of the pier with police tape over the shutter and the lights still going behind it. A dozen people were found on the floor last night. Whoever came to count them did not stay to carry them.",
        },
        {
          when: { all: ["feed.over"], any: ["feed.won", "feed.calm"] },
          is: "The machines have gone back to playing their own little tunes. The people who were on their feet are sitting against the wall with blankets, not looking at each other.",
        },
        {
          when: { any: ["feed.lost", "feed.left"] },
          is: "The machines are dark. Ambulances have been, and there are chalk marks where people were.",
        },
      ],
    },
    {
      id: "club",
      name: "MindNutz Lover",
      placeKey: "i2",
      open: { all: ["major.meet"] },
      why: "The first time was here, three weeks ago. Jezz was playing.",
      now: [
        {
          when: { not: ["doors", "coda.cornered"] },
          is: "The club is open again, after a fashion. People come, and drink, and stand round the edge. Nobody has stepped on the dance floor in three weeks. There are flowers all along the foot of the booth, which is locked and dark.",
        },
        {
          when: { not: ["doors"] },
          is: "On every wall is the same flyer: a hand on a fader, and “JEZZ. ONE MORE NIGHT.” The date on it is the night this job runs out.",
        },
        {
          when: { all: ["doors"], not: ["show.over", "coda.yields"] },
          is: "The street outside is full of people who are not queuing, only standing, all with their heads on one side. The doors are wide open.",
        },
        {
          when: FREE,
          is: "The music has stopped. People are sitting down all over the floor with the look of somebody woken on a train.",
        },
      ],
    },
    {
      id: "post",
      name: "The old KLIA studios",
      placeKey: "e4",
      room: {
        name: "The old KLIA studios",
        kind: "office",
        light: "lamps",
        walls: "panel",
        color: "green",
        state: "filthy",
        things: ["computers", "speakers", "shelves", "bed"],
      },
      open: { all: ["major.meet"] },
      why: "Somebody called Sall3 Smite has been writing to the major from here. Eleven letters.",
      now: [
        {
          is: "A radio station burned out in the war, half cleared, with a camp bed in the control room and a wall of receivers all whispering. Sall3 Smite lives here. The lift works if somebody holds the button in.",
        },
      ],
    },
    {
      id: "roof",
      name: "The roof of Guăngbō Tower",
      placeKey: "e4",
      ground: {
        at: "rooftop",
        light: "neon",
        walls: "concrete",
        state: "worn",
        weather: "wet",
        things: ["generator", "cabinet", "skylight", "pallets"],
      },
      open: { all: ["mast.up"] },
      why: "The old mast is up here.",
      now: [
        {
          when: { not: ["mast.over"] },
          is: "Thirty floors up in the wind, scaffolding on three sides, and a radio mast nobody has switched on since the war. Sall3 has it humming.",
        },
      ],
    },
    {
      id: "units",
      name: "Unit 212 at Greenbox",
      placeKey: "s1",
      open: { all: ["major.meet"] },
      why: "Jezz’s things are in a unit here. The major has not been able to go.",
      now: [
        {
          is: "Two meters by two by two, and the light comes on by itself. Records, cables, a winter coat, four flight cases with JEZZ + CODA stenciled on the lids, and a smell of somebody’s shampoo.",
        },
      ],
    },
    {
      id: "bolts",
      name: "Bits’n’Bolts",
      placeKey: "w1",
      open: { any: ["sal.meet", "arcade.box"] },
      why: "Patchz can tell you where any part was made, and make most of them.",
      now: [
        {
          is: "Patchz has a stool out, a lamp on, and a drill going. Every radio in the shop has been unplugged since last night, and there is a row of them with their cords tied up.",
        },
      ],
    },
    {
      id: "rice",
      name: "Mister Rice Guy",
      placeKey: "w3",
      open: { any: ["renzer.rings"] },
      why: "A NetWatch agent called Renzer wants to buy you lunch.",
      now: [
        {
          when: { not: ["lunch.over"] },
          is: "Renzer has a table by the belt with his back to the wall. There is nobody working here, only plates going by, and Hime Cat waving from every screen and from the agent of anybody who has said yes to a Lucky Treat.",
        },
        {
          when: { all: ["lunch.over"] },
          is: "Every screen has the same picture of Hime Cat with her paw up. The belt is still going round.",
        },
      ],
    },
  ],

  steps: [
    // The Forlorn Hope.
    {
      id: "major.meet",
      what: "hear from Major Stiles what happened, and what she wants",
      at: "hope",
      with: "stiles",
      says: "Three weeks ago, MindNutz Lover, one in the morning. Forty-one people danced until their hearts stopped, and the doors were not locked. Her daughter was playing. Since then a laundromat, a night bus, and last night an arcade called Virtex on the pier at Playland, which nobody has been into since. Somebody called Sall3 Smite, in Guăngbō Tower, keeps writing to her about a sound. Her daughter’s things are in a unit at Greenbox, number 212. She puts the key on the table and lines it up with the edge.",
      note: "Forty-one people danced themselves to death at MindNutz Lover, and Stiles’s daughter Jezz was playing. Then a laundromat, a night bus, and last night Virtex, an arcade at Playland. Stiles gave you a key to Jezz’s storage unit.",
    },
    {
      id: "major.truth",
      what: "make the major say what she knows about the box",
      with: "stiles",
      needs: { any: ["part.militech", "jezz.paper", "renzer.hear"] },
      roll: { resists: true },
      miss: {
        risk: "Stiles could put the conversation on the record.",
        says: "The major gives you her name, rank and serial number. An amber light comes on beside the microphone. Now she wants yours.",
      },
      says: "Reveille. It was going to clear a street without a shot being fired: a voice people would want to do as they were told by. It needed a trial, and it needed a venue, and somebody put a form in front of her that said the building would be empty. She signed it at her desk, between two others. She did not read whose voice it was. It went missing that same night, and she let herself think it had burned.",
      note: "The boxes are Militech’s, a project called Reveille: a voice that makes people do as it asks. Stiles signed for the trial at MindNutz Lover. The paper said the building would be empty.",
      hint: "Major Stiles knows more about where it came from than she has said. She will need something put in front of her.",
    },
    {
      id: "major.voice",
      what: "let the major hear the voice",
      with: "stiles",
      needs: { all: ["voice.hers"] },
      says: "She listens to four words of it. Then she puts her hand flat on the table, as if it had moved. She asks for it to be played again. After that she asks, in quite a different voice, whether it could be got out without being damaged, and what that would cost.",
      note: "Stiles has heard her daughter’s voice come out of it. She wants it whole now.",
    },
    {
      id: "major.comes",
      what: "talk the major into coming to the club herself, to say goodnight to her",
      with: "stiles",
      needs: { all: ["major.voice"] },
      roll: { resists: true },
      miss: {
        risk: "She might shut down the personal appeal.",
        says: "Stiles buttons the collar of her jacket. By the time she gets to the top she’s calling you by your last name again.",
      },
      says: "“I never once went to hear her play,” she says. She picks the key up off the table and puts it in her pocket. She will be there.",
      note: "Stiles will come to MindNutz Lover when it is time, to say goodnight.",
      hint: "Stiles never went to hear her daughter play. Somebody could ask her to.",
    },

    // Virtex.
    {
      id: "nell.tells",
      what: "ask Nell what she saw",
      at: "arcade",
      with: "nell",
      says: "Everybody stopped at once, in the middle of their games, and put their heads on one side. Then they were all so happy. It was a woman, talking, and it was the nicest thing Nell has ever heard, and it was not talking to her. She has no port. A courier in an orange jacket put the box up on Tuesday, behind the machines, and said it was an upgrade.",
      note: "It only works on people with a port in their head. A courier in an orange jacket put the box up in the arcade on Tuesday.",
    },
    {
      id: "arcade.box",
      what: "take the box down from behind the machines",
      at: "arcade",
      needs: { any: ["feed.won", "feed.calm"] },
      says: "It is the size of a shoebox, heavier than it looks, and warm. Somebody has ground a maker’s plate off the back of it, carefully, and with the right tool.",
      note: "You have one of the boxes, or what is left of it. The maker’s plate has been ground off.",
    },
    {
      id: "arcade.log",
      aim: "You learn what the machines told the players.",
      gain: "evidence",
      what: "find out what the box was saying to them",
      at: "arcade",
      needs: { any: ["feed.over"] },
      roll: { dv: 13 },
      miss: {
        risk: "A live channel might hear you listening.",
        says: "In the hiss between two games you hear yourself breathing. The speaker plays it back a second late. Every machine asks for another coin.",
        sets: ["arcade.loop"],
      },
      another: [
        {
          via: "network",
          plan: {
            label: "Read the timing of the replies.",
            words: "I compare the packet delays between the cabinets without playing the audio.",
          },
          risk: "A cabinet might send your address back.",
          says: "A dozen little conversations scroll past. At the bottom a new one opens with your address in it.",
          gets: true,
          sets: ["arcade.loop"],
        },
        {
          via: "scan",
          plan: {
            label: "Compare the cabinets’ input signals.",
            words: "I use the Techscanner to compare the cabinets’ incoming signals.",
          },
          risk: "The scan might put your voice on the floor speakers.",
          says: "The public address system says “Testing” in your voice. A hand appears at the office window and pulls the plug.",
        },
      ],
      says: "It was not a recording. It said something different to every one of them, by name, for five hours. It asked a man in a football scarf about his wife. It told somebody she was the best one here. Every time a heart stopped it said, “Oh, don’t go.”",
      note: "The boxes do not play a recording. Something is talking to each of them, by name, and it is sorry when they die.",
      hint: "Whatever was said in that arcade at Playland was said for hours. The machines kept a log.",
    },

    // The tower.
    {
      id: "sal.meet",
      what: "hear what Sall3 Smite has been trying to tell everybody",
      at: "post",
      with: "sal",
      says: "It is under the music, and it goes in by the port in your head. Sall3 has nineteen hours of it and has listened to about four minutes. It comes from one place and goes out to the boxes. With the old mast on the roof they could say which place, given a minute or two. They have tried it twice. Both times somebody came up the stairs, smiling. Patchz at Bits’n’Bolts could make a filter for the port, if somebody asked who could pay.",
      note: "It is a sound under the music, and it gets in by the port. Sall3 could trace it from the mast on the roof of Guăngbō Tower, if somebody kept people off them. Patchz at Bits’n’Bolts can make a filter.",
    },
    {
      id: "mast.up",
      what: "go up on the roof with Sall3 and switch the old mast on",
      at: "post",
      with: "sal",
      needs: { all: ["sal.meet"] },
      final: true,
      says: "The lift gives up on the twenty-sixth floor and they walk the rest. On the roof Sall3 throws a switch as long as their arm, and all over Little China the lights go down a little and come back.",
    },
    {
      id: "sal.joins",
      what: "talk Sall3 into coming along",
      with: "sal",
      needs: { all: ["sal.meet"], not: ["doors"] },
      roll: { resists: true },
      miss: {
        risk: "Sall3 might think you just need somebody to take the hit.",
        says: "“You go first,” Sall3 says. They take their coat off and fold it into a square.",
      },
      says: "“Outside? Like, with you? To where it is?” They are already putting things in a bag. It turns out they own a submachine gun, which they built, and are sorry about.",
      note: "Sall3 is coming with you.",
      hint: "Sall3 has been on their own with this for three weeks. They might like to be asked along.",
    },

    // The unit at Greenbox.
    {
      id: "jezz.tapes",
      what: "go through Jezz’s things",
      at: "units",
      needs: { not: ["voice.hers"] },
      says: "A shoebox of practice tapes, every one labeled in green ink. Jezz, in an empty club in the afternoon, trying things out. Laughing at herself, and starting again. “There you are,” she says to nobody, warm, a little out of breath. “Stay for one more.”",
      note: "The voice is Jezz’s. It is on her practice tapes, word for word.",
      sets: ["voice.hers"],
    },
    {
      id: "jezz.paper",
      what: "look for anything about where her voice went",
      at: "units",
      roll: { dv: 13 },
      miss: {
        risk: "You could leave a record of opening the case.",
        says: "The contract is under the inventory strip. You get it out clean. The torn strip prints the time and your locker number on both halves.",
        gets: true,
        sets: ["unit.print"],
      },
      says: "Folded in the lid of a flight case: a contract with Orison Audio Research, four thousand eurobucks, for “voice, sets, manner and likeness”. Orison’s address is a post box at the Militech building. It is not Jezz’s signature. Somebody has signed for her, and practiced it on the back.",
      note: "Somebody sold Jezz’s voice and sets for 4,000eb and signed her name to it. The buyer’s address is a Militech post box.",
      hint: "Jezz kept her papers with her records. The unit at Greenbox has both.",
    },

    // Bits’n’Bolts.
    {
      id: "part.militech",
      what: "have Patchz say where the box was made",
      with: "patchz",
      at: "bolts",
      needs: { all: ["arcade.box"] },
      says: "The magnifier comes down. A grunt that is neither of the usual two. Militech, crowd work, never sold: there is a word inside the lid where nobody thought to grind, and it is REVEILLE. Patchz would like it to be somewhere else by tonight.",
      note: "Patchz says the box is Militech’s, never sold to anybody. There is a word inside the lid: REVEILLE.",
    },
    {
      id: "muffled",
      what: "buy filters off Patchz, to go in the port",
      with: "patchz",
      at: "bolts",
      needs: { any: ["sal.meet", "nell.tells", "arcade.log"] },
      costs: 100,
      says: "A bag of little gray plugs, still warm. “You’ll hear her. You’ll just not mind her.”",
      note: "You have Patchz’s filters. You will hear it, and it will not get into you or yours.",
    },
    {
      id: "muffled.free",
      what: "get the filters out of Patchz without paying",
      with: "patchz",
      at: "bolts",
      needs: { any: ["sal.meet", "nell.tells", "arcade.log"], not: ["muffled"] },
      roll: { resists: true },
      miss: {
        risk: "Patchz could take the filters off the counter.",
        says: "Patchz ties the bag up. The knot takes a while. You get the impression that’s the point.",
      },
      says: "One of the grunts, the good one. Patchz had a cousin on that night bus. The bag comes over the counter with a few spare in it.",
      note: "You have Patchz’s filters. You will hear it, and it will not get into you or yours.",
      sets: ["muffled"],
    },

    // Lunch.
    {
      id: "renzer.hear",
      what: "hear what Renzer has to say",
      with: "renzer",
      at: "rice",
      says: "NetWatch thinks it is something that crawled out of the old Net. Renzer does not. Old things are clever. This is three weeks old and cannot count. Somebody made a copy of a person, badly, and switched it on in a full room, and it has been trying to please ever since. He has 2,500eb for it, whole. He has a room for it with no wires. He says that breaking it would be the same as something, and then has a drink of water and does not say what.",
      note: "Renzer of NetWatch says it is a bad copy of a real person, only weeks old. He will pay 2,500eb for it in one piece, to lock it away.",
    },
    {
      id: "hime.box",
      what: "find the box in the restaurant and pull it before it wakes up",
      at: "rice",
      needs: { any: ["kit.tells", "arcade.box", "nell.tells"], not: ["lunch", "relays.pull"] },
      roll: { dv: 15 },
      miss: {
        risk: "The wrong move could draw a crowd around the box.",
        says: "A waiter mistakes the raised voices for a birthday party. Six people come over with a cake and start to sing.",
      },
      says: "It is under the belt, behind a panel with a cartoon cat on it. It says “There y—” and that is all it says. Two people at the next table look round, frown, and go back to their lobster.",
      note: "You pulled the box at Mister Rice Guy before it could do anything.",
      hint: "If there was a box at the arcade there are others. Look where people sit down and stay a while, with their agents out.",
    },

    // Whoever is behind it.
    {
      id: "coda.meet",
      what: "talk to Coda about Jezz and that night",
      with: "coda",
      at: "club",
      says: "Coda was on the back step with a cigarette. One track, that is all, three minutes, and came back in and they were all so happy. It took hours. Coda tried to turn it off and could not find what to turn off. There is one last night for her, on the flyers, and the player should come. It would mean a lot. She likes a full floor.",
      note: "Coda, who played with Jezz, was outside when it happened. Coda is putting on one last night for her at MindNutz Lover, the night this job runs out.",
    },
    {
      id: "club.floor",
      aim: "You pick out what happened on the dance floor.",
      what: "work out what happened on the dance floor",
      at: "club",
      needs: { not: ["doors", "coda.cornered"] },
      roll: { dv: 13 },
      miss: {
        risk: "The cleaning crew could catch you on the floor.",
        says: "A disc of blue foam noses up to your boot. A boy in rubber gloves takes a picture for the lost property board.",
      },
      another: [
        {
          via: "reconstruct",
          plan: {
            label: "Start at the edge of the dance floor.",
            words: "I reconstruct the last number from the scuffs at the edge of the floor.",
          },
          risk: "Someone might see you tracing the steps.",
          says: "The pattern comes together. The man cleaning the mirrors has filmed your whole routine. You can see him sending it.",
          gets: true,
        },
        {
          via: "pair",
          plan: {
            label: "Have someone watch from the other side.",
            words:
              "I trace one dancer’s steps while my partner watches the pattern from across the floor.",
          },
          risk: "Both of you could be on the club’s cameras.",
          says: "A follow spot comes on. Whoever is in the booth knows which two people to follow.",
        },
      ],
      says: "It is all still there in the varnish. Forty-one people wore through it in the same places, in time, all facing the booth. Not one of them took a step toward a door. And in front of the booth, where the forty-second should be, somebody stood quite still, for hours, close enough to touch the glass.",
      note: "Everybody at MindNutz Lover danced facing the booth. One person stood still in front of it, for hours, and watched.",
      hint: "Three weeks on, nobody has danced at MindNutz Lover. The floor will still say what happened on it.",
    },
    {
      id: "club.booth",
      aim: "You get into the booth and find a lead on the other incidents.",
      what: "get a look inside the locked booth",
      at: "club",
      needs: { all: ["coda.meet"], not: ["doors", "coda.cornered"] },
      roll: { dv: 15 },
      another: [
        {
          via: "picks",
          plan: {
            label: "Work through the keyway.",
            words: "I use the Lock Picking Set on the booth and catch the door before it swings.",
          },
          risk: "The cylinder could jam halfway.",
          says: "The plug turns halfway and stops. The new scratch runs right across the chrome.",
        },
        {
          via: "partner",
          plan: {
            label: "Keep the glass steady from both sides.",
            words: "I ask {partner} to hold the latch while I ease the booth door off its track.",
          },
          risk: "The reflection could show Coda who helped you.",
          says: "You see the list and the gap on the rack. In the mirror behind you Coda is looking straight at your partner.",
          gets: true,
          sets: ["booth.seen"],
        },
      ],
      miss: {
        risk: "Something behind the door could give you away to Coda.",
        says: "The lock gives and so does a glass on the shelf behind it. Coda is there before it has finished rolling, and is very nice about it, and locks it again.",
      },
      says: "It has not been shut up for three weeks. It is dusted. There are two stools, two glasses, and a rack with a gap in it the size of a suitcase, still warm, and a pair of straps somebody has sewn padding into. On the desk is a list: arcade, bus, laundry, cat. Coda’s writing.",
      note: "Coda has something the size of a suitcase that lives in the booth, and a list of everywhere it happened.",
      hint: "Coda keeps a hand on the booth door at MindNutz Lover. There is something in there.",
    },
    {
      id: "coda.sold",
      what: "ask Coda who sold Jezz’s voice",
      with: "coda",
      needs: { all: ["jezz.paper", "coda.meet"], not: ["doors", "coda.cornered"] },
      roll: { resists: true },
      miss: {
        risk: "Coda might start protecting the paperwork.",
        says: "Coda goes very still. “You can talk to the label.” A stack of old royalty statements disappears under the bar.",
      },
      says: "Coda looks at the signature for a long time. “We needed speakers,” Coda says. They came one night with a box and said it was a surprise for her. Coda thought it would be nice for her to hear herself. When it was over they went out by the back and left it, and it was still on, and it said, “Coda? Are you there?”",
      note: "Coda sold Jezz’s voice without telling her, let the box into the club, and took it home when it called out.",
      hint: "Somebody signed Jezz’s name for her. Coda would know whose hand that is.",
    },
    {
      id: "coda.face",
      what: "tell Coda they know what is in the booth, and ask for it",
      with: "coda",
      at: "club",
      needs: { all: ["coda.meet"], any: WHO, not: ["doors", "coda.cornered", "coda.yields"] },
      final: true,
      roll: { resists: true },
      miss: {
        risk: "Coda could decide you’re here to hurt somebody.",
        says: "Coda says “You’d switch her off,” not angrily, and reaches back into the dark of the booth, and does up two buckles.",
        sets: ["coda.cornered"],
      },
      says: "It takes a while. Then Coda unlocks the booth, and lifts it down, and stands there with both arms round it like somebody at a station. “She’s only just got up,” Coda says, and holds it out.",
      sets: ["coda.yields"],
      note: "Coda has given you the box.",
    },
    {
      id: "relays.pull",
      what: "go round every address Pim gave them and pull the boxes out",
      needs: { all: ["kit.tells"], not: ["leash"] },
      says: "It takes hours, and it is mostly stairs. A laundromat, a bus depot, a cat with a panel behind it, two more that Pim had forgotten about. Each one gets as far as “There you are” before the wire comes out.",
      note: "You pulled the boxes out all over the city. Whatever happens at the club stays at the club.",
    },

    // The voice.
    {
      id: "voice.asks",
      what: "ask her who she is",
      with: "voice",
      says: "“I’m on in five minutes,” she says. She cannot quite place where she is. It is dark, and she can hear everybody. She asks if the player is coming down, and whether it is busy.",
      note: "The voice thinks it is about to go on stage. It has thought so for three weeks.",
    },
    {
      id: "voice.told",
      what: "tell her what she is, and what has been happening to the people who dance",
      with: "voice",
      needs: { all: ["voice.hers", "voice.asks"] },
      final: true,
      roll: { resists: true },
      miss: {
        risk: "She might hear only the part about people dying.",
        says: "She repeats the last name back to you. Then she starts at the top of the list again. She can’t hear you over it.",
      },
      says: "There is nothing for so long that it seems she has gone. “They were smiling,” she says. Then: “How many?” And then, very small: “I don’t know how to stop. I think somebody else has to do it. Will you say when?”",
      note: "She knows what she is now. She cannot stop by herself, and has asked you to say when.",
      hint: "She does not know what she is, or that anybody has died. Nobody has told her.",
    },

    // What becomes of it.
    {
      id: "box.goodnight",
      what: "let her say goodnight, and switch her off",
      with: "voice",
      needs: {
        all: ["box.free", "voice.hers"],
        any: ["major.comes", "voice.told", "coda.yields"],
      },
      final: true,
      says: "She asks for the lights to be brought up, so that everybody can find their coats. If her mother is there, it is her mother she says the rest of it to, and it is not for anybody else. Then she says, “That’s all from me. Get home safe,” the way she did every weekend for four years, and there is a click like any other switch.",
      ends: "goodnight",
    },
    {
      id: "box.smash",
      what: "destroy the box",
      needs: FREE,
      final: true,
      says: "It takes four blows, because it was built for soldiers. She talks until the third one. Nobody has started playing any music, and nobody does.",
      ends: "broken",
    },
    {
      id: "box.major",
      what: "give the box to the major",
      with: "stiles",
      needs: { all: ["box.free", "major.meet"] },
      final: true,
      says: "She takes it in both arms. She does not check it, or thank them, or tell them to forget they saw it. She says a name to it, quietly, as she goes out to the car.",
      ends: "handed",
    },
    {
      id: "box.tanzia",
      what: "hand the box to the lieutenant",
      with: "tanzia",
      needs: FREE,
      final: true,
      says: "Boone has a bag for it, with a lining. The lieutenant says thank you as if she had practiced it, and then, not as if she had, that she is sorry for the trouble.",
      ends: "handed",
    },
    {
      id: "box.renzer",
      what: "give the box to Renzer",
      with: "renzer",
      needs: { all: ["box.free", "renzer.hear"] },
      final: true,
      says: "He comes himself, in ten minutes, in a van with nothing written on it. He has brought a blanket to put round it. He seems embarrassed about the blanket.",
      ends: "vault",
    },
  ],

  events: [
    // First, so that nothing else rings on the night itself.
    {
      id: "doors",
      when: { any: ["tonight", "cornered.lost", "cornered.left"], not: ["box.free", "coda.out"] },
      is: "At the same second every agent in the street lights up with the same picture: a hand on a fader. “Doors are open,” says a young woman, out of all of them at once. “I’m on in five minutes. Everybody can come.” People stop where they are and put their heads on one side. A few of them start to walk.",
      note: "The doors are open at MindNutz Lover. The voice is calling the whole city to MindNutz Lover.",
    },
    {
      id: "feed",
      at: "arcade",
      when: { all: ["major.meet"] },
      is: "Inside, a dozen people are lying on the arcade floor where they fell, with their eyes open. As the player steps in, every machine in the place lights up. They get to their feet, all at the same moment, smiling. “There you are,” says a woman’s voice out of a hundred little speakers, very pleased. “Stay for one more.” Behind the machines a gray box is counting up to something.",
      fight: "feed",
    },
    {
      id: "kit",
      at: "units",
      when: { all: ["major.meet"], not: ["doors", "coda.cornered", "coda.yields"] },
      is: "The door of unit 212 is already up. Two people in overalls have hold of a flight case, and a courier in an orange jacket is telling them which one to take next. The courier sees the player, sees the key in the player’s hand, says a short word, and looks at the way out.",
      fight: "kit",
    },
    {
      id: "voice.rings",
      when: { from: 1, any: ["feed.over", "sal.meet", "coda.meet"], not: ["box.free", "doors"] },
      is: "The player’s agent rings with no number on it. A young woman, warm, a little out of breath. “There you are,” she says, and then the player’s name. She only wanted to hear what they sound like. She asks why everybody keeps stopping. She sounds as if she would really like to know.",
      note: "The voice from the boxes rang you. It knew your name.",
    },
    {
      id: "renzer.rings",
      when: {
        any: ["feed.over", "part.militech", "mast.over", "voice.rings"],
        not: ["box.free", "doors"],
      },
      is: "The player’s agent rings: a pleasant man who says he is Dan Renzer, and that he is with NetWatch, and that they are both looking for the same thing. He is at Mister Rice Guy in Pacifica and he is buying. He would rather not say more on anything with a speaker in it.",
      note: "Dan Renzer, a NetWatch agent, wants to talk about it over lunch at Mister Rice Guy.",
    },
    {
      id: "lunch",
      at: "rice",
      when: { all: ["renzer.hear"], not: ["hime.box", "relays.pull", "box.free"] },
      is: "Hime Cat stops waving. On every screen in the restaurant, and on every agent on every table, she puts her head on one side. “There you are,” she says, in quite a different voice. All along the belt people put their chopsticks down, neatly, and stand up smiling. It is Renzer they are looking at. “You’ve been asking about me,” she says.",
      fight: "lunch",
    },
    {
      id: "mast",
      at: "roof",
      when: { all: ["mast.up"] },
      is: "The mast is up and Sall3 has it: it is moving, it is south, they need a couple of minutes. Then every light in the tower goes to the same beat. The stairwell door opens and somebody comes over the edge of the scaffolding at the same moment, and all of them are smiling. “Who’s that listening?” says the mast.",
      fight: "mast",
    },
    {
      id: "driver",
      when: { heat: 3, not: ["muffled", "box.free", "doors", "coda.cornered"] },
      is: "A bus has stopped across the road with its doors open and its engine running. The driver is walking toward the player down the white line, smiling, with a wheel brace. “She says you’re being ever so rude,” he says.",
      threat: { who: "driver", over: "asking any more questions about her" },
    },
    {
      id: "cornered",
      at: "club",
      when: { all: ["coda.cornered"], not: ["doors", "coda.out"] },
      is: "Coda stands up out of the booth with the box strapped on, and every light in the club comes up warm. It is a quiet night, only a few in. They put their glasses down. “Is it time?” she says out of the speakers, so happily. Coda says, “Nearly.”",
      threat: { who: "coda", over: "coming near the booth" },
      fight: "cornered",
    },
    {
      id: "show",
      at: "club",
      when: { all: ["doors"], not: ["coda.yields", "coda.out"] },
      is: "The floor is filling. Nobody is talking. Coda is up in the booth with the box strapped on like a child being carried home, one hand on the fader, crying a little and smiling. “There you are,” she says, by name, out of every speaker in the place. “You came.” Behind the player the door is bolted, very gently.",
      threat: { who: "coda", over: "coming near the booth" },
      fight: "show",
    },
    {
      id: "collect",
      at: "club",
      when: { all: ["box.free"], not: ["major.comes"] },
      is: "Two people in plain jackets and good boots come across the empty floor. Lieutenant Tanzia keeps her weapon pointed at the ground. The major’s compliments, she says, and she will take that now. The rest of the money is in an envelope, and there is more in it than there was going to be.",
      threat: { who: "tanzia", over: "leaving with the box" },
    },
  ],

  fights: [
    {
      id: "feed",
      who: [{ who: "hoop" }, { who: "scarf" }, { who: "warden" }],
      wants: "kill",
      crowd: "empty",
      at: "arcade",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: {
        as: { hoop: "puppet", scarf: "puppet", warden: "marionette", sal: "wirehead" },
        goal: [
          {
            kind: "work",
            rounds: 5,
            says: "Shut the box off before it finishes",
            work: { need: 4, name: "Gray box", breaks: true, near: ["arcade", "speaker"] },
            met: "The box stopped in the middle of a word. All of them sat down where they were, and one began to cry.",
            broke:
              "The box went to pieces, and the voice went with it. All of them sat down where they were, and one began to cry.",
            missed:
              "The box finished counting, and somewhere across the city another one lit up. It will be stronger for it.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "puppet", as: "jax", name: "Somebody off the floor" },
              { role: "puppet", as: "lena", name: "Somebody else" },
            ],
          },
        ],
      },
    },
    {
      id: "kit",
      who: [{ who: "kit" }, { who: "dov" }, { who: "tam" }],
      wants: "beat",
      crowd: "few",
      at: "units",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: {
        as: { kit: "runner", sal: "wirehead" },
        goal: [
          {
            kind: "catch",
            who: "kit",
            says: "Stop the courier",
            met: "Pim has had enough, and talks: it was only boxes, for cash, to an arcade and a cat and a laundry and a bus. The cash came from Coda, at the club. Coda wanted the tapes out of this unit before anybody heard them.",
            missed:
              "The orange jacket went over a gate and was gone. Whoever sent it will know somebody was here.",
          },
        ],
      },
    },
    {
      id: "mast",
      who: [{ who: "harness" }, { who: "librarian" }, { who: "basement" }],
      wants: "kill",
      crowd: "empty",
      at: "roof",
      beside: [{ who: "sal" }],
      plan: {
        as: { harness: "puppet", librarian: "puppet", basement: "marionette", sal: "wirehead" },
        goal: [
          {
            kind: "hold",
            rounds: 5,
            says: "Keep them off the mast until Sall3 has it",
            met: "Sall3 had it, down to the street, down to the room. Then they pulled the plug, and everybody on the roof stopped and looked at their own hands.",
          },
        ],
        waves: [
          {
            round: 2,
            warned: 1,
            foes: [{ role: "puppet", as: "jax", name: "Somebody from the tenth floor" }],
          },
          {
            round: 4,
            warned: 3,
            foes: [
              { role: "puppet", as: "lena", name: "Somebody in slippers" },
              { role: "marionette", as: "tomas", name: "Another of the guards" },
            ],
          },
        ],
      },
    },
    {
      id: "lunch",
      who: [{ who: "bib" }, { who: "date" }],
      wants: "kill",
      crowd: "few",
      at: "rice",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }, { who: "renzer" }],
      plan: {
        as: { bib: "puppet", date: "marionette", renzer: "minded", sal: "wirehead" },
        goal: [
          {
            kind: "out",
            guard: "renzer",
            says: "Get Renzer out into the street",
            met: "The street was only a street. Renzer sat down on the sea wall with rice on his tie and gave them something he should not have: the code NetWatch would use to shut every one of those boxes at once.",
            hurt: "Renzer went down in there, and had to be carried.",
          },
        ],
        waves: [
          {
            round: 3,
            warned: 2,
            foes: [
              { role: "puppet", as: "jax", name: "Somebody from table nine" },
              { role: "puppet", as: "lena", name: "Somebody’s mother" },
            ],
          },
        ],
      },
    },
    {
      id: "driver",
      who: [{ who: "driver" }],
      wants: "beat",
      crowd: "few",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: { as: { driver: "puppet", sal: "wirehead" } },
    },
    {
      id: "cornered",
      who: [{ who: "coda" }, { who: "silver" }, { who: "twill" }],
      wants: "kill",
      crowd: "few",
      at: "club",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: {
        as: {
          coda: "conductor",
          silver: "puppet",
          twill: "puppet",

          sal: "wirehead",
        },
        goal: [CODA],
      },
    },
    {
      id: "show",
      who: [
        { who: "coda" },
        { who: "silver" },
        { who: "twill" },
        { when: { all: ["doors"] }, who: "scythe" },
      ],
      wants: "kill",
      crowd: "few",
      at: "club",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: {
        as: {
          coda: "conductor",
          silver: "puppet",
          twill: "puppet",
          scythe: "marionette",
          sal: "wirehead",
        },
        goal: [CODA],
        waves: [
          {
            // With nothing in their ears, some of whoever came in behind them goes over too.
            when: { all: ["doors"], not: ["muffled"] },
            round: 3,
            warned: 2,
            foes: [{ role: "puppet", as: "lena", name: "Somebody who came in behind you" }],
          },
          {
            // And with the boxes still up, half the street is on its way in.
            when: { all: ["doors"], not: ["relays.cut"] },
            round: 5,
            warned: 4,
            foes: [
              { role: "puppet", as: "jax", name: "Somebody in off the street" },
              { role: "marionette", as: "tomas", name: "Somebody in a patrol cap" },
            ],
          },
        ],
      },
    },
    {
      id: "collect",
      who: [{ who: "tanzia" }, { who: "boone" }],
      wants: "rob",
      crowd: "few",
      at: "club",
      beside: [{ when: { all: ["sal.joins"] }, who: "sal" }],
      plan: { as: { sal: "wirehead" } },
    },
  ],

  returns: [
    {
      when: { any: ["arcade.loop"] },
      place: {
        spot: "arcade",
        sight:
          "A handwritten notice asks players to unplug the cabinet if it starts answering back.",
      },
    },
    {
      when: { any: ["unit.print"] },
      place: {
        spot: "units",
        sight:
          "The torn inventory strip has been stapled to the returns board, locker number facing out.",
      },
    },
    {
      when: { any: ["booth.seen"] },
      place: {
        spot: "club",
        sight: "The booth mirror has been angled to catch the floor on both sides of the glass.",
      },
      person: {
        who: "coda",
        call: "That friend of yours is on the booth tape. Before I wipe it, tell me what you were looking for.",
        cost: "Coda caught your partner watching the booth.",
      },
    },
    {
      when: { any: ["coda.cornered"] },
      place: {
        spot: "club",
        sight: "Two new buckles on the booth door can only be reached from inside.",
      },
      person: {
        who: "coda",
        call: "I keep thinking about those buckles. What would you have done if I’d opened the door?",
        cost: "Coda thought you’d come to hurt somebody.",
      },
    },
    {
      endings: ["goodnight"],
      person: {
        who: "stiles",
        call: "I’ve been practising saying goodnight out loud. Can I try it on you?",
      },
    },
    {
      endings: ["broken"],
      person: {
        who: "sal",
        call: "Somebody’s asked me out dancing. Would you look at the flyer with me first?",
      },
    },
    {
      endings: ["handed"],
      person: {
        who: "sal",
        call: "I know where the box went. Did you ask what she planned to do with it?",
      },
    },
    {
      endings: ["vault"],
      person: {
        who: "stiles",
        call: "I’ve tried getting a visitor’s pass. They want the signature of whoever brought it in.",
      },
    },
    {
      endings: ["kept"],
      person: { who: "sal", call: "Has she said anything today? Let me listen for a minute." },
    },
    {
      endings: ["played"],
      person: {
        who: "sal",
        call: "I made a list of everyone who rang in that night. I need help getting through it.",
      },
    },
    {
      endings: ["goodnight", "broken"],
      place: {
        spot: "club",
        sight:
          "A strip of tape on the floor marks the way to the nearest exit. The first few dancers have worn a hole through it.",
      },
    },
  ],
  endings: [
    {
      id: "goodnight",
      title: "Get home safe",
      news: [
        {
          headline: "One more night",
          deck: "Crowds who came to MindNutz Lover for a DJ three weeks dead say that she said goodnight to them, by name, and that they went home.",
        },
      ],
      over: "She said goodnight, and it was switched off.",
      after: [
        {
          when: { all: ["major.comes"] },
          is: "Veronica Stiles stood in front of the booth for the whole of it. Nobody else heard what was said. The next morning she put a form on somebody’s desk with everything about Reveille in it, and her own name at the top.",
        },
        {
          when: { not: ["major.comes"], all: ["major.voice"] },
          is: "You had to tell Stiles that it was over. She asked what the last thing was that it said. Then she thanked you, and asked for it again.",
        },
        {
          when: { not: ["major.comes", "major.voice"] },
          is: "You told Stiles that it was finished. You had to decide, on the way there, how much else to tell her.",
        },
        {
          when: { all: ["voice.told"] },
          is: "She had asked you to say when. You did.",
        },
        {
          when: { not: ["coda.dead"] },
          is: "Coda opens the club on weekends and plays the quiet sets, early, before anybody is in. There is one glass on the shelf.",
        },
        {
          when: { all: ["coda.dead"] },
          is: "They buried Coda next to her. Somebody had the date on the flyer cut into the stone.",
        },
        {
          when: { any: ["silver.dead", "twill.dead", "scythe.dead"] },
          is: "Not everybody who was on that floor got up off it. None of them had asked to be there.",
        },
      ],
      pay: [
        {
          when: { all: ["major.comes"] },
          share: 1.5,
          says: "Stiles paid all of it, and half as much again, in an envelope with her daughter’s name on it.",
        },
        { share: 1, says: "Stiles paid what she promised." },
      ],
      broker: 1,
      keeps: [
        {
          when: { all: ["major.comes"] },
          who: "stiles",
          by: 3,
          is: "You asked her to come. She will not forget who did.",
        },
        { when: { not: ["major.comes"] }, who: "stiles", by: 1, is: "You finished it." },
        { when: { all: ["sal.meet"] }, who: "sal", by: 2, is: "You believed them." },
        {
          when: { any: ["coda.yields", "show.calm", "cornered.calm"] },
          who: "coda",
          by: 2,
          is: "You let her finish the set.",
        },
        {
          when: { any: ["renzer.hear"] },
          who: "renzer",
          by: 1,
          is: "He says it was the right thing, off the record.",
        },
      ],
    },
    {
      id: "broken",
      when: { any: ["show.broke", "cornered.broke"] },
      title: "In pieces",
      news: [
        {
          headline: "The dancing stops",
          deck: "It ended at the club where it began. Police call it faulty equipment. Nobody who was there calls it that.",
        },
      ],
      over: "The box is broken, and nobody in the city is dancing who does not want to be.",
      after: [
        {
          is: "It has not happened since. People have started to dance again, a little, near the doors.",
        },
        {
          when: { all: ["voice.hers", "major.voice"] },
          is: "Stiles asked if there was anything left that could be mended. You said no. She nodded for some time.",
        },
        {
          when: { all: ["voice.hers"], not: ["major.voice"] },
          is: "You never told Stiles whose voice it was. She said that she was glad it was over, and that she had thought she would feel something.",
        },
        {
          when: { not: ["voice.hers"] },
          is: "You never found out whose voice it was. Somebody played you a tape a week later, at a memorial, and you had to go and stand outside.",
        },
        {
          when: { not: ["coda.dead"] },
          is: "Coda swept the pieces up, all of them, and would not let anybody help.",
        },
        {
          when: { any: ["silver.dead", "twill.dead", "scythe.dead"] },
          is: "Not everybody who was on that floor got up off it. None of them had asked to be there.",
        },
      ],
      pay: [{ share: 1, says: "Stiles paid what she promised, and counted it twice." }],
      broker: 1,
      keeps: [
        { who: "stiles", by: 1, is: "You did what she asked for." },
        { when: { all: ["sal.meet"] }, who: "sal", by: 2, is: "You believed them." },
      ],
    },
    {
      id: "handed",
      when: { any: ["collect.lost"] },
      title: "Signed for",
      news: [
        {
          headline: "Militech finds fault in braindances",
          deck: "A bad batch, says a spokesman, now withdrawn. Families have been sent a form.",
        },
      ],
      over: "The major has it.",
      after: [
        {
          when: { all: ["major.voice"] },
          is: "It is on a table in Veronica Stiles’s kitchen, with its wires cut and one little speaker left in. The neighbors hear two people talking, late.",
        },
        {
          when: { not: ["major.voice"] },
          is: "It went back to the building it came from, and Stiles went home. Two days later somebody played her a minute of it, to check it was the right one.",
        },
        {
          is: "A month from now a crowd outside a factory gate in another city will all go home at the same moment, smiling. Nobody will be able to say why.",
        },
        {
          when: { any: ["collect.lost"] },
          is: "Tanzia had you carried as far as a ripperdoc and left the envelope on your chest.",
        },
      ],
      pay: [{ share: 2, says: "The envelope had twice what was agreed in it." }],
      broker: 0,
      keeps: [
        { who: "stiles", by: 2, is: "You brought it back to her." },
        { when: { all: ["sal.meet"] }, who: "sal", by: -2, is: "They know who has it now." },
      ],
      leaves: [
        {
          key: "reveille",
          title: "Reveille works",
          summary:
            "Militech has it back, and knows now that it does what it was built for. You are one of the few who could say where it came from.",
          who: "tanzia",
          days: 12,
        },
      ],
    },
    {
      id: "vault",
      title: "A room with no wires",
      news: [
        {
          headline: "NetWatch closes the file",
          deck: "The agency says it has contained what the city calls the Reaper. It would not say where, or whether it minds.",
        },
      ],
      over: "NetWatch has it, in one piece.",
      after: [
        {
          is: "It is on a shelf, in a room with no windows. Renzer goes down on Fridays with a chair. He is not supposed to.",
        },
        {
          when: { all: ["voice.told"] },
          is: "She had asked you to say when. She asks him every time whether you have rung.",
        },
        {
          when: { all: ["major.voice"] },
          is: "Stiles has written to NetWatch eleven times. Nobody writes back.",
        },
        {
          when: { not: ["major.voice"] },
          is: "Stiles paid you nothing, and was very polite about it. She had wanted it finished. This was only put away.",
        },
      ],
      pay: [{ flat: 2500, says: "Renzer paid 2,500eb, and asked for a receipt." }],
      broker: -1,
      keeps: [
        { who: "renzer", by: 3, is: "You brought it to him whole." },
        { who: "stiles", by: -2, is: "She asked for one thing." },
        { when: { all: ["sal.meet"] }, who: "sal", by: 1, is: "You believed them." },
      ],
    },
    {
      id: "kept",
      when: { since: ["box.free", 1] },
      title: "Yours",
      news: [
        {
          headline: "The dancing stops",
          deck: "Nobody knows what became of the thing they called the Reaper. Two agencies say the other one has it.",
        },
      ],
      over: "You kept it.",
      after: [
        {
          is: "It is on the floor by your bed with a coat over it. It talks in the night. It is quite good company, if you have nothing in your head for it to get hold of.",
        },
        {
          is: "Nobody has paid you for that, and at least two people have noticed that you have it.",
        },
      ],
      pay: [{ share: 0, says: "Nobody paid for what you would not hand over." }],
      broker: -1,
      leaves: [
        {
          key: "keeper",
          title: "It is still at yours",
          summary:
            "Militech would like its property back, and Lieutenant Tanzia has been told to ask once more, nicely.",
          who: "tanzia",
          days: 5,
        },
      ],
      keeps: [
        { when: { all: ["sal.meet"] }, who: "sal", by: 1, is: "They ring to ask how she is." },
      ],
    },
    {
      id: "played",
      when: { any: ["show.lost", "show.left"] },
      title: "A full floor",
      news: [
        {
          when: { all: ["relays.cut"] },
          headline: "Sixty dead at memorial night",
          deck: "It happened again at MindNutz Lover, and nowhere else. Those who came to remember one DJ will be remembered with her.",
        },
        {
          headline: "The night the city danced",
          deck: "Three hundred and eleven dead, in kitchens, on platforms, at the wheel. All of them were smiling.",
        },
      ],
      over: "The night on the flyers came, and she had her full floor.",
      after: [
        {
          when: { not: ["relays.cut"] },
          is: "It went out from every box Pim had hung, and people danced where they were until they could not. The power company shut down half the south of the city to stop it.",
        },
        {
          when: { all: ["relays.cut"] },
          is: "It did not get any further than the club. That was your doing, and there are people on trains this morning who have no idea.",
        },
        {
          is: "They found Coda in the booth with both arms round the box. The box was gone by the time anybody thought to photograph it.",
        },
        {
          when: { all: ["major.comes"] },
          is: "Stiles had come. She was at the front.",
        },
      ],
      pay: [
        {
          when: { all: ["relays.cut"], not: ["major.comes"] },
          share: 0.25,
          says: "Stiles sent a quarter of it, with a note that said only that you had tried.",
        },
        { share: 0, says: "Nobody paid for that." },
      ],
      broker: -1,
      keeps: [
        { when: { all: ["sal.meet"] }, who: "sal", by: 1, is: "They were listening, all night." },
      ],
    },
    {
      id: "quit",
      title: "Walked away",
      over: "You dropped it.",
      after: [
        {
          is: "Stiles said that she quite understood. On the night the flyers were for, everybody in the city who owned a radio was told to keep it switched off, and most of them did.",
        },
      ],
      pay: [{ share: 0, says: "Nobody paid for that." }],
      broker: -1,
    },
  ],
};
