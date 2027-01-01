/** A cube hotel where everybody has the same bad night. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "water" | "trial" | "guest";

export const SICKNESS: Plot = {
  id: "sickness",
  truths: ["water", "trial", "guest"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const maid = d.who("maid", { as: "worker" });
    const night = d.who("night", { as: "office" });
    const owner = d.who("owner", { as: "suit" });
    const guest = d.who("guest", { as: "ragged", hair: "long" });
    const nurse = d.who("nurse", { as: "nurse" });
    const crew = d.crew(
      on({
        water: ["ostlers", "scavs", "sixth"],
        trial: ["militech", "saka", "kestrel"],
        guest: ["maelstrom", "glass", "kestrel"],
      } as const),
    );
    const hotel = d.place("cubes");
    const clinic = d.place("clinic");
    const office = d.place("office");
    const yard = d.place("stores");
    const cubes = d.pick([112, 140, 168]);
    const name = d.pick(["the Honeycomb", "the Sleepwell", "the Matchbox", "the Pigeon Loft"]);
    const door = d.pick([14, 27, 33, 61]);
    return {
      title: d.pick(["Everybody’s Bad Night", "Do Not Disturb", `Cube ${door}`]),
      crew,
      details: { hotel: capital(name) },
      mid: ["nurse.asked", "pipes.seen", "night.talks", "owner.pressed", "guest.sat"],
      main: ["end", "end.back"],
      left: `They shut ${name} on the Friday, with the doors taped from the outside. There were still lights on in some of the cubes.`,
      gift: {
        asks: "Those sick guests. Get somewhere private and call me back, will you?",
        says: on({
          water: `They used to drive a tanker. There is a yard that sells what comes out of a coolant tower as drinking water, by the lorry-load, if you do not ask, and somebody at ${name} does not ask.`,
          trial: `They signed up for one of those trials once. Good money. The people who run them like a place with a lot of beds and one way in.`,
          guest: `They stayed at ${name} for a night, and dreamed about a house by the sea with a yellow door. They have never been to the sea. Then somebody on the bus told them the same dream.`,
        }),
        note: on({
          water: `Somebody sells ${name} water that nobody ought to drink.`,
          trial: `Drug trials like a place with many beds and one way in, such as ${name}.`,
          guest: `Different people who have slept at ${name} dream of the same house by the sea.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a cleaner who has been counting",
        client: maid,
        org: `the guests of ${name}`,
        pitch: `“${maid.name} cleans at ${name}. Cube hotel, ${cubes} doors, eight eddies a night. For nine days ${maid.he}’s been finding people who can’t wake up right. Shaking, seeing things. Two of them in the hospital, one in a drawer. The owner says that it’s flu. ${maid.first} has passed a bucket round, and there’s ${d.pays} in it, God knows how. They want to know what it is, and they want it stopped, and they haven’t anywhere else to sleep.”`,
        ask: `Find out what is making the guests at ${name} sick, and stop it`,
        risk: `Whatever it is, you can catch it. ${capital(crew.name)} have been in and out of the basement.`,
        spot: "hotel",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `They are sleeping, all of them. Decide what is to be done about it.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            water: `It is in the water. Get to the tanks under ${name}, tonight.`,
            trial: `Somebody is doing it on purpose. Be in the basement of ${name} tonight, when they come for their results.`,
            guest: `It is whoever is in cube ${door}. Be there tonight, before anybody else is.`,
          }),
        },
        {
          when: { all: ["maid.meet"] },
          is: `Find out what the sick ones at ${name} have in common.`,
        },
        { is: `${maid.name} is waiting at ${name}, with a list.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              [
                "nurse.asked",
                "pipes.seen",
                "night.talks",
                "owner.pressed",
                "guest.sat",
                "knows.friend",
              ],
            ],
          },
          note: on({
            water: `Put together: ${owner.first} has stopped buying water and started buying whatever ${crew.name} pump out of a cooling tower. The next tanker is tonight.`,
            trial: `Put together: it goes in through the vents, from a bottle in the basement, and ${night.first} is paid to write down what happens. They are coming tonight to turn it up.`,
            guest: `Put together: whoever is in cube ${door} is dying, wired into the hotel’s own network, and dreaming so hard that everybody else is dreaming it too. Somebody is coming for what is in that head.`,
          }),
        },
      ],
      people: [
        maid.plays({
          card: `Cleans at ${name}`,
          is: `the cleaner at ${name}: bad back, good memory, talks to the doors by number, and has sat up with nine people this week who are nothing to ${maid.him}`,
          wants: "for somebody to have been told, and to have come",
          front: [
            {
              when: { all: ["got"] },
              is: `${maid.He} is asleep in a chair in the passage with the mop across ${maid.his} knees, and nobody will let anybody wake ${maid.him}.`,
            },
            {
              is: `${maid.He} has it all in a school notebook: which cube, which night, what they said. ${maid.He} sleeps on the bus and not here, and is ashamed of it.`,
            },
          ],
          where: [{ spot: "hotel", as: "In the passage, with a bucket and a notebook" }],
          phone: { all: ["maid.meet"] },
        }),
        night.plays({
          card: "On the night desk",
          is: `the night clerk at ${name}: behind thick glass from ten to six, and studying for an exam nobody has ever heard of`,
          wants: on({
            water: "to pass the exam, and go",
            trial: "to pass the exam, and go, and never think about it",
            guest: `for nobody to look too hard at cube ${door}`,
          }),
          nerve: "soft",
          front: [
            {
              is: on({
                water: `${night.He} has a crate of bottled water under the desk, and says that it is for a party.`,
                trial: `${night.He} has a mask in ${night.his} pocket, and two notebooks. ${night.He} closes one of them when anybody comes near.`,
                guest: `${night.He} says that ${door} is paid up to the end of the year, and is no trouble. ${night.He} says it before anybody has mentioned ${door}.`,
              }),
            },
          ],
          where: [{ spot: "hotel", as: "Behind the glass at the night desk" }],
          phone: { any: ["night.talks"] },
        }),
        owner.plays({
          card: `Owns ${name}`,
          is: `the owner of ${name} and of four others like it: a tight suit, a cough drop, and a spreadsheet for everything`,
          wants: "for it to be flu",
          front: [
            {
              is: on({
                water: `${owner.He} talks about costs. ${owner.He} will not take a glass of water, even from ${owner.his} own jug.`,
                trial: `${owner.He} says that there is an agreement with a partner, and that ${owner.he} cannot discuss partners, and has a new watch.`,
                guest: `${owner.He} would very much like it to stop. ${owner.He} has not slept either. ${owner.He} looks at a picture of the sea on ${owner.his} own wall as if somebody else had hung it.`,
              }),
            },
          ],
          where: [{ spot: "office" }],
          phone: { any: ["owner.pressed"] },
        }),
        guest.plays({
          card: `Cube ${door}`,
          is: `a long-stay guest who has not been outside for a year: gray, thin, polite, and wired to the wall by a lead as thick as a finger`,
          wants: on({
            water: `to be let alone with a puzzle, and a kettle that boils`,
            trial: `for somebody to come and open a window`,
            guest: `to get to the end of it, with the door open`,
          }),
          nerve: "hard",
          front: [
            {
              is: on({
                water: `${guest.He} is perfectly well, and rather pleased with it. ${guest.He} has drunk nothing but tea for a year, boiled twice.`,
                trial: `${guest.He} is perfectly well. ${guest.He} has had the vent in ${guest.his} cube stuffed with a sock since the winter, because of the draft.`,
                guest: `${guest.He} is asleep, more or less, and answers anyway, a second late. The air near ${guest.him} smells of salt.`,
              }),
            },
          ],
          where: [{ spot: "hotel", as: `In cube ${door}, with the shutter half down` }],
        }),
        nurse.plays({
          card: "Has three of them on the ward",
          is: `a nurse on nights, who has three guests from ${name} on the ward and a doctor who has written “flu” on all of them`,
          wants: "somebody from outside to say it is not flu, so that it can be true",
          front: [
            {
              is: `${nurse.He} talks fast, walking, over a shoulder. ${nurse.He} has kept the samples back in the sandwich fridge.`,
            },
          ],
          where: [{ spot: "clinic" }],
          phone: { any: ["nurse.asked"] },
        }),
        ...crew.people(
          [
            { when: { any: ["end"], not: ["got"] }, spot: "hotel" },
            { when: { all: ["maid.meet"], not: ["got"] }, spot: "yard", as: "About the yard" },
          ],
          on({
            water: "to make the delivery and go home",
            trial: "the notebook, the bottle, and no guests in the passage",
            guest: `what is in cube ${door}, warm if possible`,
          }),
          on({
            water: `${crew.boss.He} has a hose over one shoulder, and drinks out of a flask of ${crew.boss.his} own.`,
            trial: `${crew.boss.He} is wearing a mask, and offers the player one. ${crew.boss.He} says that it is better if everybody just goes to bed.`,
            guest: `${crew.boss.He} has a box with a handle, packed with ice, and it is about the size of a head.`,
          }),
        ),
      ],
      spots: [
        {
          id: "hotel",
          name: capital(name),
          placeKey: hotel,
          room: d.room(
            `the basement of ${name}`,
            "workshop",
            ["drums", "lockers", "crates", "bench"],
            { state: "filthy" },
          ),
          why: `${maid.name} cleans here. ${cubes} cubes, and the people in them are getting sick.`,
          now: [
            is(
              `${cubes} doors, each as big as an oven’s, four high. Somebody behind one of them is talking, and somebody three doors down is answering, and they are both asleep.`,
              { not: ["got"] },
            ),
            is(
              `${cubes} doors, and behind every one of them somebody is snoring. It is the best noise in the city.`,
              { all: ["got"] },
            ),
          ],
        },
        {
          id: "clinic",
          name: "The ward",
          placeKey: clinic,
          open: { all: ["maid.meet"] },
          why: `Three of the guests are in a ward here, and a nurse called ${nurse.name} has been asking about them.`,
          now: [
            is(
              `Three beds in a corner with the curtain round all of them. They turn over at the same time.`,
            ),
          ],
        },
        {
          id: "office",
          name: `${owner.first}’s office`,
          placeKey: office,
          open: { all: ["maid.meet"] },
          why: `${owner.name}, who owns ${name}, works here.`,
          now: [
            is(
              `A desk, a safe, and a chart of all five hotels with a line for each. Four of them go along. One goes up.`,
            ),
          ],
        },
        {
          id: "yard",
          name: `${crew.Name}’s yard`,
          placeKey: yard,
          open: { all: ["maid.meet"] },
          why: `${crew.Name}, who have been in and out of the basement of ${name}, work out of here.`,
          now: [
            is(
              on({
                water: `Two tankers, and a pipe as wide as a door coming over the wall from the works behind. The puddles have a skin on them, with colors in it.`,
                trial: `A white van, very clean, and a refrigerator with a lock. The bins are full of masks.`,
                guest: `Somebody has been taking old deck chairs to pieces, the sort that netrunners lie in. There is a list of addresses on the wall. Most of them are crossed out.`,
              }),
            ),
          ],
        },
      ],
      steps: [
        {
          id: "maid.meet",
          what: `go through ${maid.first}’s notebook`,
          at: "hotel",
          with: "maid",
          says: `Nine days, twenty-two people. It is worst between three and five. They shake, and say things, and when they wake up they are not all there until noon. It is all over the building, but not everywhere: not on the desk, not in cube ${door}, and never ${maid.first}. Three of them are on a ward, and there is a nurse who rang to ask. ${crew.Name} have been in the basement twice, at night, with something heavy. ${owner.name} says to change the sheets.`,
          note: `Twenty-two sick in nine days, worst between three and five in the morning. Not the clerk, not cube ${door}, not ${maid.first}. ${crew.Name} have been in the basement.`,
        },
        {
          id: "nurse.asked",
          what: `see what ${nurse.first} has in the sandwich fridge`,
          at: "clinic",
          with: "nurse",
          says: on({
            water: `There is something in all of them that has no business in a person. It comes out of cooling towers, it stops the pipes from rusting. “You’d have to drink it,” says ${nurse.first}. “You’d have to drink it for a week.” ${nurse.He} asks if they have a kettle there.`,
            trial: `It is beautiful, says ${nurse.first}, and does not mean it kindly. It has no name yet, only a number. It turns off whatever part of you says no. It has been breathed in. And the dose has gone up every single night, by exactly the same amount.`,
            guest: `There is nothing in their blood at all. ${nurse.He} did it three times. But look at the traces. That is three people’s heads, asleep, and it is one line. It is as if there were only one of them. They were all talking about a yellow door.`,
          }),
          note: on({
            water: `There is coolant in their blood. They have been drinking it for a week.`,
            trial: `They have been breathing something in, and the dose has gone up every night.`,
            guest: `There is nothing in their blood. But the three of them are having one dream.`,
          }),
          hint: `A nurse called ${nurse.name} has three of the guests, and does not think that it is flu.`,
        },
        {
          id: "pipes.seen",
          gain: "evidence",
          what: "go down to the basement and have a look round",
          at: "hotel",
          needs: { all: ["maid.meet"] },
          roll: { dv: 13 },
          says: on({
            water: `The old mains pipe has a cap on it, and the cap has a date on it, nine days ago. There are two big tanks with a hose fitting, new. The player puts a finger in, and it comes out rainbow-colored. A rat is lying on its back beside it with a look of great surprise.`,
            trial: `There is a neat gray bottle strapped to the air duct, with a dial, and a little clock. It is set for three. The dial goes up to ten, and somebody has made a pencil mark at each number, with a date. It is on seven. The mark for eight is tonight.`,
            guest: `Everything is as it should be, and very dusty, except for the network cabinet. It is hot. Every light on it is on. There are ${cubes} leads coming in, one for the screen in each cube, and all of them are quiet but one. It says ${door} on the tag.`,
          }),
          note: on({
            water: `The mains water was shut off nine days ago. They are drinking out of a tank.`,
            trial: `There is a bottle on the air duct, on a timer, and somebody turns it up a mark each night.`,
            guest: `Something in cube ${door} is pouring out through the hotel’s own network, into every other cube.`,
          }),
          hint: `${crew.Name} have been in the basement at ${name}. It is only locked with a bit of wire.`,
        },
        {
          id: "night.talks",
          what: `talk to ${night.first} through the glass`,
          at: "hotel",
          with: "night",
          needs: { all: ["maid.meet"] },
          roll: { resists: true },
          says: on({
            water: `${night.He} drags the crate out from under the desk and opens a bottle and drinks all of it, looking at the player. ${owner.first} told ${night.him} not to use the taps. ${night.He} did not ask why. ${night.He} is asking now. The tanker comes at two in the morning, and it is coming tonight.`,
            trial: `It was going to pay for the exam. ${night.He} writes down who shakes, and when, and for how long, and what they will do if somebody asks them to. That was on Tuesday. They had them all stand in the passage at four in the morning and hop. ${night.He} pushes the second notebook under the glass. ${night.He} has been hoping that somebody would take it.`,
            guest: `${guest.name} was somebody, once. ${guest.He} got people out of the old towers, when they fell, by wire. ${night.first}’s mother was one of them. ${guest.He} has a month, or a week. ${guest.He} asked for a cube near the stairs, and not to be moved. And now there are people ringing up, to ask if ${guest.he} is still breathing.`,
          }),
          note: on({
            water: `${owner.first} told ${night.first} not to drink from the taps. A tanker is coming tonight.`,
            trial: `${night.first} is paid to write down what the guests do. ${night.He} gave you the notebook.`,
            guest: `${guest.name}, in cube ${door}, was a great netrunner, and is dying. Somebody keeps ringing to ask when.`,
          }),
          hint: `${night.name} sits behind glass all night at ${name} and has never had so much as a sniffle.`,
        },
        {
          id: "owner.pressed",
          what: `ask ${owner.first} to drink to everybody’s health`,
          at: "office",
          with: "owner",
          roll: { resists: true },
          says: on({
            water: `${owner.He} looks at the glass for a long time. It was only going to be for a month. Water has gone up forty percent. ${crew.Name} do it for a fifth of that, and they said that it was filtered. ${owner.He} says that word again. There is no need for the player to hold the glass quite so near.`,
            trial: `${owner.He} signed something. It said “air quality”. They pay ${owner.him} by the cube, by the night, and more if nobody complains. ${owner.He} asked what it was for, once, and they said that it was for places with a lot of people in them who will not do as they are told.`,
            guest: `${owner.He} has not been near the place in a month, and still ${owner.he} wakes up at four with sand in ${owner.his} mouth. ${owner.He} looks after the network from here, through this screen. There has been an offer, ${owner.he} says. For one guest. They will empty the cube themselves. ${owner.He} has not said no, exactly.`,
          }),
          note: on({
            water: `${owner.first} buys cheap water from ${crew.name}, to save on the mains.`,
            trial: `Somebody pays ${owner.first} for every cube, every night. It is for making crowds do as they are told.`,
            guest: `Somebody has offered ${owner.first} money for one of the guests, and will empty the cube themselves.`,
          }),
          hint: `${owner.name} says that it is flu, and has not been to see.`,
        },
        {
          id: "guest.sat",
          what: `knock at cube ${door}, and ask why whoever is in there is not sick`,
          at: "hotel",
          with: "guest",
          needs: { all: ["maid.meet"], not: ["end"] },
          says: on({
            water: `${guest.first} is delighted to have a visitor. Tea? ${guest.He} boils it twice. The first time, it leaves a ring in the kettle, and the ring glows. ${guest.He} has kept a chart. It started on the ninth day before today, at ten past two in the morning, just after a lorry.`,
            trial: `${guest.first} is delighted to have a visitor. It is the sock, ${guest.he} thinks. There is a draft, and ${guest.he} put a sock in the vent. At three every morning something hisses on the other side of it, for exactly four minutes. ${guest.He} had taken it for the heating.`,
            guest: `“Oh dear,” says ${guest.first}, a second late. “Is it getting out?” ${guest.He} had only wanted to see the house again. It takes everything ${guest.he} has got left to hold it steady, the yellow door, the stairs down to the water. ${guest.He} had not known that there was anybody else in there. ${guest.He} had thought that they were memories.`,
          }),
          note: on({
            water: `It started nine nights ago, just after a lorry came. Whatever it is, boiling the water helps.`,
            trial: `Something hisses in the vents at three every morning, for four minutes.`,
            guest: `${guest.first} is dreaming of a house by the sea, and did not know that it was getting out.`,
          }),
          hint: `Whoever is in cube ${door} has been there for a year, and is not sick.`,
        },
        {
          id: "night.waited",
          what: `wait up in the basement of ${name}, tonight`,
          at: "hotel",
          needs: { all: ["trail"], not: ["end", "end.back"] },
          says: `${maid.first} brings a blanket, a flask and a kitchen chair, and goes back up to walk the passages. Somewhere above, a hundred people turn over in their sleep, all at once.`,
          note: `You are waiting in the basement at ${name}, and it is nearly the hour.`,
          hint: `Whoever comes will come at night. The place to be is the basement, whenever you are ready for it.`,
        },
        {
          id: "end.back",
          what: on({
            water: `go to the yard while they are out, and let the tankers run dry`,
            trial: `go to the yard while they sleep, and take every bottle they have`,
            guest: `follow the ice box to the yard, and bring ${guest.first} back`,
          }),
          at: "yard",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `A dog, a light, a good deal of running. But it is done, and it cannot be undone.`,
          },
          says: on({
            water: `It takes twenty minutes for two tankers to empty. It goes down the drain in all the colors there are. Then somebody turns the hotel’s own mains back on, with a wrench, and a hundred taps cough at once.`,
            trial: `They go into the river, one after another, tied to a van battery. For a week afterward the gulls down there will do anything that they are told.`,
            guest: `${guest.He} is on a trolley under a sheet, breathing. They had not opened the box yet. “Did I miss the ferry?” ${guest.he} asks.`,
          }),
          note: `You went to their yard, and put a stop to it there.`,
          hint: `Whatever ${crew.name} do at ${name}, they do it out of a yard.`,
        },
        ...on<StoryStep[]>({
          water: [
            {
              id: "tell.all",
              what: `wake the whole hotel, and march them to ${owner.first}’s office with a jug`,
              at: "office",
              with: "owner",
              needs: { all: ["got", "trail"] },
              final: true,
              says: `They come in their blankets, a hundred of them, very quietly, each with a paper cup. ${maid.first} pours. Nobody says anything. ${owner.first} looks along the line of cups, all held out to ${owner.him}, and signs whatever it is that ${maid.he} has brought.`,
              ends: "open",
            },
            {
              id: "tell.owner",
              what: `let ${owner.first} pay to have it forgotten`,
              at: "office",
              with: "owner",
              needs: { all: ["got"] },
              final: true,
              says: `“Flu,” says ${owner.first}, with real warmth, and gets out the checkbook. The mains will be back on by morning. It was only ever going to be a month.`,
              ends: "quiet",
            },
          ],
          trial: [
            {
              id: "tell.all",
              what: `give the notebook to ${nurse.first}, and to everybody who is in it`,
              at: "clinic",
              with: "nurse",
              needs: { all: ["got", "trail"] },
              final: true,
              says: `${nurse.first} reads it standing up. Then ${nurse.he} photographs every page and sends it to everybody ${nurse.he} trained with, all over the city. Within the hour somebody has written back, from the other side of the river, to say that they have a hotel like that.`,
              ends: "open",
            },
            {
              id: "tell.owner",
              what: `sell the notebook back to the people who paid for it`,
              at: "yard",
              needs: { all: ["got"] },
              final: true,
              says: `They have a form for it. Somebody in a mask checks that no pages are missing, and thanks the player for their part in the study.`,
              ends: "quiet",
            },
          ],
          guest: [
            {
              id: "tell.all",
              what: `tell them all what it was, and let them say goodbye`,
              at: "hotel",
              with: "guest",
              needs: { all: ["got", "trail"] },
              final: true,
              says: `They come down the passage in twos and threes. Nobody is angry. They want to ask about the third stair, and the name of the boat. In the end ${maid.first} puts a chair in the doorway of ${door}, and they leave all the other doors open that night, every one, and go to sleep on purpose.`,
              ends: "open",
            },
            {
              id: "tell.owner",
              what: `pull ${guest.first}’s lead out of the wall, and let everybody sleep`,
              at: "hotel",
              with: "guest",
              needs: { all: ["got"] },
              final: true,
              says: `“Yes,” says ${guest.first}, a second late. “I should think so. I am sorry.” It comes out with a click. All down the passage the breathing changes, and gets slower. ${guest.He} lies and looks at the ceiling of the cube, which is eighteen inches away.`,
              ends: "quiet",
            },
          ],
        }),
      ],
      events: [
        {
          id: "end",
          at: "hotel",
          when: { all: ["night.waited"], not: ["end.back"] },
          is: on({
            water: `At two in the morning there is a lorry. ${crew.how} They come down the steps with a hose between them, and ${crew.boss.name} stops, and looks at the kitchen chair. “It’s only water,” ${crew.boss.he} says.`,
            trial: `At ten to three the door opens with a key. ${crew.how} ${crew.boss.name} has a mask on, and a spare. “Tonight’s an eight,” ${crew.boss.he} says, and sounds pleased. “You won’t mind, in a minute. You won’t mind anything.”`,
            guest: `At four they come. ${crew.how} ${crew.boss.name} sets down a box of ice at the foot of the stairs. They have brought ${guest.first} down already, cot, lead and all, to be nearer the van. “The head is what we are buying,” ${crew.boss.he} says. “You can keep the rest.”`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              water: "keeping them from the tanks",
              trial: "keeping them from the bottle",
              guest: `keeping them from ${guest.first}`,
            }),
          },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: truth === "water" ? "beat" : "kill",
          crowd: "empty",
          at: "hotel",
          beside: those(truth === "guest" && { who: "guest" }),
          plan: {
            ...(truth === "guest" && { as: { guest: "minded" as const } }),
            goal: [
              on<PlannedGoal>({
                water: {
                  kind: "work",
                  rounds: 6,
                  work: {
                    need: 4,
                    name: "the mains valve",
                    near: ["junction-box", "cabinet", "console", "terminal"],
                  },
                  says: "Get the mains open, and flush the tanks",
                  met: `The old pipe groaned from one end of the building to the other. Then ${cubes} taps ran brown, and orange, and clear.`,
                  missed: `They got their load in. Then there was nobody left to stop somebody opening the drain, and it all went out again.`,
                },
                trial: {
                  kind: "catch",
                  who: "crew.1",
                  says: `Do not let ${crew.boss.first} get away with the results`,
                  met: `It was all in ${crew.boss.first}’s bag: seven nights, twenty-two people, and a price for each.`,
                  missed: `${crew.boss.first} got out with the bag. But the bottle is still here, and so is ${night.first}’s notebook.`,
                },
                guest: {
                  kind: "hold",
                  rounds: 5,
                  guard: "guest",
                  says: `Keep them away from ${guest.first}`,
                  met: `One by one, up the stairs, all the little doors came open. They stood there in their blankets, a hundred of them, sound asleep. They all said the same thing, in ${guest.first}’s voice: “Get out of my house.”`,
                  hurt: `${guest.first} was hurt, and did not seem to notice. Everybody else in the building cried out.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "open",
          title: on({ water: "Paper cups", trial: "Seven out of ten", guest: "The yellow door" }),
          over: on({
            water: `Everybody knows what was in it, ${owner.first} included.`,
            trial: `It is all out, pages and all.`,
            guest: `They all went together, as far as the water.`,
          }),
          after: on({
            water: [
              is(
                `The guests run ${name} themselves now, on paper. ${maid.first} has an office. ${maid.He} uses it for the mops.`,
              ),
              is(`${owner.first} drinks from the tap whenever there is anybody watching.`),
            ],
            trial: [
              is(
                `There were nine hotels. There are none now. ${nurse.first} has been moved to days, and has been told that it is a promotion.`,
              ),
              is(
                `${night.first} failed the exam. ${night.He} had written the whole of the notebook out, from memory, instead of the answers.`,
              ),
            ],
            guest: [
              is(
                `${guest.first} died on the Sunday, at about four in the morning, with every door in the place open. Nobody woke up. They all remember walking down some stairs.`,
              ),
              is(
                `Somebody has painted the door of cube ${door} yellow. Nobody has asked for the key.`,
              ),
            ],
          }),
          pay: share(1, `${maid.first}’s bucket, all of it, mostly in coins.`),
          broker: 2,
          keeps: [
            { who: "maid", by: 4, is: "Cleans, counts, and does not forget who came." },
            ...those(
              truth === "trial" && {
                who: "nurse",
                by: 3,
                is: "Works nights. You brought the notebook.",
              },
            ),
            {
              when: { all: ["night.talks"] },
              who: "night",
              by: 1,
              is: "Behind the glass. You asked nicely.",
            },
          ],
          news: on({
            water: [
              {
                headline: "Hotel drank coolant",
                deck: `Guests at ${name} have accepted the building by way of apology.`,
              },
            ],
            trial: [
              {
                headline: "They made them hop",
                deck: "A night clerk’s notebook closes nine hotels. The drug has no name, only a number.",
              },
            ],
            guest: [
              {
                headline: "One dream, a hundred sleepers",
                deck: `Guests at ${name} all describe the same house. None of them has been there.`,
              },
            ],
          }),
        },
        {
          id: "quiet",
          title: on({ water: "Flu", trial: "Your part in the study", guest: "Eighteen inches" }),
          over: on({
            water: `It was flu, officially.`,
            trial: `They got their notebook back.`,
            guest: `Everybody slept.`,
          }),
          after: on({
            water: [
              is(
                `The water at ${name} is fine. It is the other four hotels that people have started to talk about.`,
              ),
            ],
            trial: [
              is(
                `There is a new kind of riot van on the streets this month, with vents down the side and no windows. People walk away from it very calmly.`,
              ),
            ],
            guest: [
              is(
                `${guest.first} lasted two more days, awake. ${maid.first} sat with ${guest.him}, and described the sea as well as ${maid.he} could. ${maid.He} has only seen it from the bus.`,
              ),
            ],
          }),
          pay: on({
            water: share(
              1.5,
              `${maid.first}’s bucket, and a check from ${owner.first} that cleared.`,
            ),
            trial: share(
              2,
              `${maid.first}’s bucket, and rather a lot more, from people with a form for it.`,
            ),
            guest: share(1, `${maid.first}’s bucket, all of it, mostly in coins.`),
          }),
          broker: on({ water: 1, trial: -1, guest: 1 }),
          keeps: [
            {
              who: "maid",
              by: on({ water: 1, trial: -2, guest: 1 }),
              is: "Cleans, counts, and does not forget who came.",
            },
          ],
        },
        ...those(
          truth === "guest" && {
            id: "fallen",
            when: { all: ["guest.dead"] },
            title: "Somebody else’s house",
            over: `${guest.first} is dead, and everybody at ${name} woke up at once.`,
            after: [
              is(
                "A hundred people sat up in the dark, at the same second, and did not know why they were crying.",
              ),
              is(
                `They are all getting better. ${maid.first} has taken the sheets off the bed in cube ${door}, and has not put any others on.`,
              ),
            ],
            pay: share(0.5, `${maid.first} paid half, and would not look at it.`),
            broker: -1,
            keeps: [{ who: "maid", by: -1, is: "You tried. It is not much to say to somebody." }],
          },
        ),
        {
          id: "late",
          title: "Taped from the outside",
          over: `They shut ${name}.`,
          after: [
            is(
              `There is tape on every door at ${name}, and a notice about flu. ${maid.first} still goes by on the bus. ${maid.He} has kept the notebook.`,
            ),
          ],
          pay: nothing,
          broker: -2,
          keeps: [{ who: "maid", by: -2, is: "I told somebody, and nobody came." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
