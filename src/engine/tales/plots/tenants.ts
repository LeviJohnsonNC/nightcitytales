/** A block of people who have been told to be out by morning. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, type Plot } from "../tale";

type Truth = "under" | "sold" | "falling";

export const TENANTS: Plot = {
  id: "tenants",
  truths: ["under", "sold", "falling"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const head = d.who("head", { as: d.pick(["cook", "worker", "robe"] as const), old: true });
    const second = d.who("second", { as: "tech" });
    const owner = d.who("owner", { as: "suit" });
    const clerk = d.who("clerk", { as: "office", old: true });
    const crew = d.crew(["kestrel", "militech", "ostlers", "sixth"]);
    const house = d.place("home");
    const office = d.place("office");
    const bar = d.place("meet");
    const works = d.place("stores");
    const rooms = d.pick([41, 56, 63, 72]);
    const block = d.pick(["the Marigold", "the Alameda", "the Saint Clair", "the Old Exchange"]);
    return {
      title: d.pick(["Out by Morning", "Vacant Possession", "The Top Floor"]),
      crew,
      mid: ["owner.asked", "clerk.found", "cellar.seen", "second.talks", "van.seen"],
      main: ["end", "end.back"],
      left: `By the end of the week ${block} was empty. There are mattresses down the whole length of the street, and somebody’s fish tank, still lit.`,
      gift: {
        asks: "You’re helping the tenants? Call me before you go knocking on doors.",
        says: on({
          under: `They once dug for a living, and somebody has been buying old maps of the ground under ${block}.`,
          sold: `Somebody from ${block} has been drinking with ${crew.name}, and it was not to be friendly. A person with a tool belt, they say.`,
          falling: `They delivered to ${block} for a year, and stopped, because of the noise the stairs make.`,
        }),
        note: on({
          under: `Somebody has been buying old maps of the ground under ${block}.`,
          sold: `Somebody from ${block}, with a tool belt, has been drinking with ${crew.name}.`,
          falling: `The stairs at ${block} make a noise that people have stopped delivering over.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "somebody with a petition and nobody to give it to",
        client: head,
        org: `the tenants of ${block}`,
        pitch: `“${rooms} families in ${block}, rents paid up, and they’ve all had the same letter: out by six in the morning, the day after tomorrow. ${crew.Name} are coming to help them with the furniture, if you follow. There’s a hearing at nine, three hours late. ${head.name} has gone round with a biscuit tin, and there’s ${d.pays} in it. They don’t want a war. They want to be there at nine.”`,
        ask: `Keep the tenants of ${block} in their homes until the hearing`,
        risk: `${crew.Name}, and a letter that somebody paid a lot of money for.`,
        spot: "house",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `They held until nine. Decide what to do with what you know.`,
        },
        {
          when: { all: ["why"] },
          is: on({
            under: `It was never about the rent. Be at ${block} when they come, or make ${owner.first} call it off.`,
            sold: `Somebody inside means to open the door. Be at ${block} when they come.`,
            falling: `${block[0]!.toUpperCase() + block.slice(1)} is coming down by itself. Be there when they come, and decide what to tell people.`,
          }),
        },
        {
          when: { all: ["head.meet"] },
          is: `Find out why somebody wants ${block} empty by six, and be there when they come.`,
        },
        { is: `${head.name} is waiting at ${block}.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "why",
          when: {
            some: [
              2,
              [
                "owner.asked",
                "clerk.found",
                "cellar.seen",
                "second.talks",
                "van.seen",
                "knows.friend",
              ],
            ],
          },
          note: on({
            under: `Put together: there is an old pumping hall under the cellar, dry and as big as a church, and somebody has already sold it. The people on top are in the way of the stairs.`,
            sold: `Put together: ${second.first} is going to open the back door at six, for a flat somewhere better.`,
            falling: `Put together: the letter is the first honest thing in this. One corner of ${block} is standing on nothing, and ${head.first} has known since the spring.`,
          }),
        },
      ],
      people: [
        head.plays({
          card: `Speaks for ${block}`,
          is: `the oldest tenant, on the top floor since before the lift stopped, who has a list of who cannot manage the stairs`,
          wants: `everybody still there at nine o’clock`,
          front: [
            {
              when: { all: ["got"] },
              is: `${head.He} is sitting on the bottom stair, for the first time in anybody’s memory, with ${head.his} shoes off.`,
            },
            {
              is: on({
                under: `${head.He} is out of breath, cheerful and furious, and introduces the player to everybody on the stairs by name.`,
                sold: `${head.He} says that they are all in it together, every one, and looks at ${second.first} with great pride.`,
                falling: `${head.He} is in a hurry to talk about the letter and not about the building. When something creaks ${head.he} talks louder.`,
              }),
            },
          ],
          where: [{ spot: "house", as: "On the stairs, with a list" }],
          phone: { all: ["head.meet"] },
        }),
        second.plays({
          card: "Mends everything in the block",
          is: `the one who keeps the water running: thirty, a tool belt, three children in one room, and the only full set of keys`,
          wants: on({
            under: "somebody to come down and look at the cellar wall",
            sold: "a room each for the children",
            falling: "to be told what to do by somebody who is not eighty",
          }),
          front: [
            {
              when: { any: ["second.talks"] },
              is: `${second.He} has said it, and is waiting to be shouted at.`,
            },
            {
              is: on({
                under: `${second.He} keeps bringing the talk round to the cellar wall, which is warm, and has started to hum.`,
                sold: `${second.He} is polite, and packed. There are flat boxes behind the door of the flat, folded, with the names of the children on them.`,
                falling: `${second.He} has a pocketful of little glass slips and a pencil, and stops talking whenever ${head.first} comes past.`,
              }),
            },
          ],
          where: [{ spot: "house", as: "Under a sink, talking to it" }],
          phone: { any: ["second.talks"] },
        }),
        owner.plays({
          card: `Bought ${block} in the spring`,
          is: `the landlord: young, tanned, two phones, and has never been inside`,
          wants: "six o’clock to come and go without having to hear about it",
          nerve: "hard",
          front: [
            {
              when: { any: ["owner.deals"] },
              is: `${owner.He} has taken out one of the phones and put it on the table, face down.`,
            },
            {
              is: on({
                under: `${owner.He} says it is about the roof. ${owner.He} says it before anybody has asked, and has very clean shoes with yellow clay in the seams.`,
                sold: `${owner.He} says that nobody is going to be thrown out, because by six there will be nobody holding the door. Then ${owner.he} smiles as if that had been a slip.`,
                falling: `${owner.He} gets louder every time the player says the word “rent”. Nobody will let ${owner.him} say the thing ${owner.he} is trying to say.`,
              }),
            },
          ],
          where: [{ spot: "office" }],
          phone: { any: ["owner.asked"] },
        }),
        clerk.plays({
          card: "Worked for the city, and kept the paper",
          is: `a retired clerk from the city’s building office, who took one box home when it shut, and drinks at the same table every day in case somebody asks about it`,
          wants: "to be asked",
          nerve: "soft",
          front: [
            {
              is: `${clerk.He} has a tube of rolled plans on the seat beside ${clerk.him}, with its own drink in front of it.`,
            },
          ],
          where: [
            { spot: "bar", as: "At the corner table, with a cardboard tube on the next chair" },
          ],
        }),
        ...crew.people(
          [
            { when: { any: ["end"], not: ["got"] }, spot: "house" },
            { when: { all: ["head.meet"], not: ["got"] }, spot: "works", as: "Loading a van" },
          ],
          `${block} empty by six, with as little written down about it as possible`,
          `${crew.boss.He} has the letter, a stamp on the letter, and a watch. ${crew.boss.He} says that this is the easy way.`,
        ),
      ],
      spots: [
        {
          id: "house",
          name: capital(block),
          placeKey: house,
          room: d.room(`the ground floor of ${block}`, "landing", [
            "bike",
            "clothes",
            "lockers",
            "plants",
          ]),
          why: `${head.name} and ${rooms} families live here.`,
          now: [
            is(
              `Every door on every landing is open, and people are carrying things up the stairs and not down: sofas, a bath, a piano nobody can play. Somebody is making soup for ${rooms * 3}.`,
              { not: ["got"] },
            ),
            is(
              `The stairs are full of people asleep where they were sitting. Nobody has moved the piano.`,
              { all: ["got"] },
            ),
          ],
        },
        {
          id: "office",
          name: "The landlord’s office",
          placeKey: office,
          open: { all: ["head.meet"] },
          why: `${owner.name}, who bought ${block}, has an office here.`,
          now: [
            is(
              `One good room rented by the month. The model on the table is of ${block}, or of where it is, with something else standing there.`,
            ),
          ],
        },
        {
          id: "bar",
          name: "The corner table",
          placeKey: bar,
          open: { all: ["head.meet"] },
          why: `Somebody who used to work for the city’s building office drinks here.`,
          now: [
            is(
              `A corner table that people have learned to leave free. Under it there is a cardboard box, held shut with a belt.`,
            ),
          ],
        },
        {
          id: "works",
          name: `Where ${crew.name} are loading up`,
          placeKey: works,
          open: { all: ["head.meet"] },
          why: `${crew.Name} are getting a van ready here.`,
          now: [
            is(
              `A van with its doors open. They have sledgehammers, a roll of new padlocks, and ${rooms} printed notices with the date already on them.`,
              { not: ["end.over"] },
            ),
            is(`An oil stain and a tire track. They have packed up and gone.`, {
              all: ["end.over"],
            }),
          ],
        },
      ],
      steps: [
        {
          id: "head.meet",
          what: `hear what ${head.first} has to say`,
          at: "house",
          with: "head",
          says: `The letter came on a Tuesday. ${owner.name} bought the place in the spring, and nobody has seen ${owner.him} since. The rents are paid. ${head.first} has the receipts, and so has everybody. ${crew.Name} have been seen loading a van. The hearing is at nine, and after nine a judge has to be asked. All they need is three hours. ${second.first} has the keys and knows the building. There was somebody from the city, once, who used to know about it, and drinks somewhere.`,
          note: `${capital(block)} is to be emptied at six, and the hearing is at nine. ${owner.name} bought it in the spring. ${second.name} has the keys.`,
        },
        {
          id: "owner.asked",
          what: `find out from ${owner.first} what it is really about`,
          at: "office",
          with: "owner",
          roll: { resists: true },
          says: on({
            under: `“It’s not the building,” says ${owner.first}, with some pity. Nobody would want the building. There is a hall under it that is not on any plan the city still has, dry, with its own way out to the water. Somebody has paid for it already, and is not a person ${owner.he} would care to keep waiting.`,
            sold: `${owner.first} has a second letter in the drawer: a lease, on a nice flat, three bedrooms, with a park. It is made out to somebody at ${block}, from the day after tomorrow, and wants only to be signed. The name has been covered with a thumb. The thumb is not quite wide enough. It begins with ${second.first[0]}.`,
            falling: `“It’s falling down!” shouts ${owner.first}. ${owner.He} has it from three engineers. One corner of the place is standing on nothing at all. ${owner.He} wrote to ${head.name} in the spring, and again in the summer, and was told in writing to go and boil ${owner.his} head. If it comes down with ${rooms} families in it ${owner.he} will go to prison. ${owner.He} is a crook, ${owner.he} says, but not that kind.`,
          }),
          note: on({
            under: `There is a hall under ${block} that somebody has already paid ${owner.first} for.`,
            sold: `${owner.first} has a lease ready for somebody at ${block} whose name begins with ${second.first[0]}.`,
            falling: `${owner.first} says that ${block} is falling down, and that ${head.first} has known since the spring.`,
          }),
          hint: `${owner.name} bought ${block} without ever going inside. Somebody might ask ${owner.him} what for.`,
        },
        {
          id: "clerk.found",
          what: `have ${clerk.first} unroll the plans`,
          at: "bar",
          with: "clerk",
          says: on({
            under: `${clerk.He} clears the glasses off with one arm. There: under the cellar, under the thing marked “cellar”, a hall with pillars, for pumps, from when the sea was going to be kept out. It was sealed up and struck off the plans. ${clerk.He} struck it off ${clerk.self}. “Somebody came to ask about it in the spring,” ${clerk.he} says. “Lovely manners. Clay all over the shoes.”`,
            sold: `It is a good, plain building, ${clerk.he} says, with great affection. Two doors. The front has a bar as thick as your leg. The back has a lock, and one key, and whoever holds it holds the house. That was always the trouble with it: in the riots of ’sixty-something somebody just opened the back.`,
            falling: `${clerk.first} finds the page, and is quiet. It was only ever meant to be four floors. Somebody put three more on. It has been leaning on the building next door for forty years, and the building next door was knocked down in the spring.`,
          }),
          note: on({
            under: `The old plans show a pumping hall under the cellar of ${block}, struck off the city’s maps.`,
            sold: `${capital(block)} has two doors. The back one has a single key.`,
            falling: `${capital(block)} has been leaning on the building next door for forty years. That was knocked down in the spring.`,
          }),
          hint: `Somebody who used to work for the city still has the plans of ${block}, and drinks at a corner table.`,
        },
        {
          id: "cellar.seen",
          gain: "evidence",
          what: "go down to the cellar with a light",
          at: "house",
          roll: { dv: 13 },
          says: on({
            under: `The back wall is warm, and hums. Somebody has taken out four bricks, low down, and put them back without mortar. Behind them the light goes on, and on, and finds a pillar, and another one behind it. There is a string of new lamps, off, and a pallet of something under a sheet.`,
            sold: `It is dry, and tidy, and there is nothing down here but bicycles. The back door gives on to the alley. Its big old lock has been oiled, and so have the hinges, by somebody who knows how. The key is not on the nail. There is a clean shape in the dust where it has hung for years.`,
            falling: `Little slips of glass have been glued across the cracks, with dates on them in pencil. It is how you tell if a wall is moving. The ones from the spring have snapped. So have the ones from the summer. The newest one is dated yesterday, and it snaps while the player is looking at it.`,
          }),
          note: on({
            under: `Behind the cellar wall there is a great dry hall, with new lamps hung in it and something under a sheet.`,
            sold: `Somebody has oiled the back door at ${block} and taken the key off its nail.`,
            falling: `Somebody has been measuring the cracks in the cellar. The building is moving, and faster than it was.`,
          }),
          hint: `Everybody at ${block} is busy upstairs. Nobody is in the cellar.`,
        },
        {
          id: "second.talks",
          what: `get ${second.first} alone, and get it out of ${second.him}`,
          at: "house",
          with: "second",
          roll: { resists: true },
          says: on({
            under: `${second.He} has tried to tell people. There have been lights in the drains at night, and voices, and once a forklift, under a building with no underneath. ${second.He} followed them as far as the river gate. ${crew.Name} carry things in there after dark. Whatever it is, it is worth more than ${rooms} families.`,
            sold: `${second.He} takes a key out of the tool belt, and looks at it. The baby has a cough that never stops. It is the damp. They said that it would only be a door, at six, and that nobody would be hurt, and that there was a park. ${second.He} has not signed it. ${second.He} has not not signed it.`,
            falling: `${second.He} opens a hand full of broken glass slips. ${head.first} knows. ${head.He} made ${second.him} promise. Where are ${rooms} families supposed to go? If they stand and win, they get to stay in it. If they lose, they are on the street with nothing. ${second.He} has worked it out, with a pencil. It has about a week.`,
          }),
          note: on({
            under: `${crew.Name} have been carrying things in under ${block} from the river, at night.`,
            sold: `${second.first} has been offered a flat to open the back door at six. ${second.He} has not signed yet.`,
            falling: `${second.first} says that ${block} has about a week before it comes down, and that ${head.first} made ${second.him} swear to say nothing.`,
          }),
          hint: `${second.name} has the keys at ${block}, and something on ${second.his} mind.`,
        },
        {
          id: "van.seen",
          what: `find out how ${crew.name} mean to go about it`,
          at: "works",
          roll: { dv: 15 },
          sets: ["van.known"],
          says:
            on({
              under: `They have a drill in there that has nothing to do with doors. Four of the sledgehammers are for show. They only want one thing out of the building, by the sound of it, and that is everybody in it, since the noise is going to be terrible.`,
              sold: `They are leaving the ram behind. One of them asks about it, and ${crew.boss.first} says that they won’t need it, as they have a friend. There is a drawing of the cellar door taped up inside the van.`,
              falling: `They have hard hats. Every one of them has been given a hard hat, and told on no account to go above the second floor. One of them has asked for more money.`,
            }) + ` The keys are in the van, and nobody is.`,
          note: on({
            under: `${crew.Name} have a drill with them, for the cellar floor. Their van has a flat battery now.`,
            sold: `${crew.Name} are leaving their ram behind, because they “have a friend” inside. Their van has a flat battery now.`,
            falling: `${crew.Name} have been told not to go above the second floor. Their van has a flat battery now.`,
          }),
          hint: `${crew.Name} are loading a van somewhere, and talking while they do it.`,
        },
        ...on<StoryStep[]>({
          under: [
            {
              id: "owner.deals",
              what: `tell ${owner.first} that the whole city will hear about the hall by breakfast`,
              with: "owner",
              needs: { all: ["owner.asked", "why"], not: ["end"] },
              roll: { resists: true },
              sets: ["end.back"],
              says: `${owner.He} does the sum in ${owner.his} head, twice. A secret hall is worth a fortune, and one that everybody has heard of is worth a fine. ${owner.He} picks up one of the phones, and says a single word into it. The van goes home.`,
              note: `${owner.first} has called ${crew.name} off. The hall is only worth having while nobody knows.`,
            },
          ],
          sold: [
            {
              id: "second.stays",
              what: `find ${second.first} a better way out than that`,
              at: "house",
              with: "second",
              needs: { all: ["second.talks"], not: ["end"] },
              roll: { resists: true },
              says: `${second.He} puts the key in the player’s hand and shuts the player’s fingers over it. Then ${second.he} goes upstairs and tells ${head.first} everything. Nobody shouts. Somebody on the third floor has a dry room, it turns out, that they were only using for a piano.`,
              note: `${second.first} gave you the only key to the back door. It will be shut at six.`,
            },
          ],
          falling: [
            {
              id: "head.told",
              what: `make ${head.first} tell them all what ${head.he} knows`,
              at: "house",
              with: "head",
              needs: {
                any: ["second.talks", "cellar.seen", "clerk.found", "owner.asked"],
                not: ["got"],
              },
              roll: { resists: true },
              says: `${head.He} does it from the fourth stair, in a small voice, and then again louder for the people at the back. There is a very long silence, with a creak in it. “Well,” says somebody, “we’re not going at six because they say so.” They will go at noon, on their own feet, and with their pictures. But first somebody is going to pay for it.`,
              note: `They all know about the building now. They mean to walk out at noon, on their own terms, and not at six on somebody else’s.`,
            },
          ],
        }),
        {
          id: "door.held",
          what: `stand in the hall with them and wait for six o’clock`,
          at: "house",
          needs: { all: ["why"], not: ["end", "end.back"] },
          says: `Somebody has found the player a chair. Nobody on the stairs is talking. The clock in the hall has not worked for years, and everybody is looking at it.`,
          note: `You are in the hall at ${block}, and it is nearly six.`,
          hint: `They will come at six. The place to be then is the hall, whenever you are ready for it.`,
        },
        {
          id: "end.back",
          what: "get everybody back in through the cellar before the locks are changed",
          at: "house",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It takes until eight, and somebody loses a tooth over it, and two of the windows are gone for good. But at nine o’clock they are inside, all of them, and singing.`,
          },
          says: `${rooms} families stand in the street with their chairs. Then somebody small goes in by the coal hole and opens a window from the inside. By nine o’clock every one of them is back in their own kitchen, and the new locks are on the wrong side of the door.`,
          note: `They were put out, and got back in, and were all at home at nine.`,
          hint: `The new locks at ${block} are on the front. Nobody thought about the coal hole.`,
        },
        {
          id: "do.stay",
          what: on({
            under: `tell the hearing about the hall, and let the tenants name their price`,
            sold: `stand up at the hearing with all of them, ${second.first} included`,
            falling: `have the hearing make ${owner.first} house them all before anybody moves`,
          }),
          at: "house",
          with: "head",
          needs: { all: ["got", "why"] },
          final: true,
          says: on({
            under: `The judge has the old plan held up to the window. It turns out that whoever has the cellar has the hall. It turns out that the cellar goes with the tenancies. ${head.first} asks for the judge to say that again, slowly.`,
            sold: `${rooms} families is a great many people to fit in one room, and none of them will sit down until all of them can. It takes eleven minutes. The stamp on the letter was a month out of date.`,
            falling: `Three engineers say the same thing, one after another, and ${owner.first} nods harder than anybody. Then the judge asks where they are all to sleep, and looks at ${owner.him}, and goes on looking.`,
          }),
          ends: "stayed",
        },
        {
          id: "do.cash",
          what: on({
            under: `sell ${owner.first} your silence about the hall`,
            sold: `tell them all who was going to open the door`,
            falling: `win it for them, and say nothing about the cellar`,
          }),
          ...on<Pick<StoryStep, "at" | "with">>({
            under: { with: "owner" },
            sold: { at: "house", with: "head" },
            falling: { at: "house", with: "head" },
          }),
          needs: { all: ["got", "why"] },
          final: true,
          says: on({
            under: `${owner.first} has it ready, in a bag, as if somebody were always going to turn up for it. The tenants keep their roofs. Nobody will ever tell them what they are living on top of.`,
            sold: `It goes up the stairs from floor to floor, faster than anybody could walk. By the time it gets to the top ${second.first} is already coming down, with a child on each hand and the flat boxes under one arm. People stand back to let them by. Nobody says a word.`,
            falling: `They win. They dance on the landings, all seven floors of them, and the player stands at the bottom of the stairs and listens to it dance.`,
          }),
          ends: "quiet",
        },
      ],
      events: [
        {
          id: "end",
          at: "house",
          when: { all: ["door.held"], not: ["end.back"] },
          is:
            `Six in the morning. ${crew.how} ${crew.boss.name} reads the letter out in the hall in a voice that carries up seven floors, and says that anybody who wants a hand with their furniture has only to say so. ` +
            on({
              under: `Two of the others are not looking at the stairs at all. They are looking at the cellar door, and they have a drill.`,
              sold: `Then ${crew.boss.he} looks at ${crew.boss.his} watch, and toward the back of the building, and waits for something.`,
              falling: `High up, something in the building goes off like a gunshot. Everybody who lives here pretends not to have heard it.`,
            }),
          threat: { who: "crew.1", over: "staying where they are" },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: "beat",
          crowd: "few",
          at: "house",
          beside: [{ when: { any: ["second.talks"] }, who: "second" }],
          plan: {
            as: { second: "bruiser" },
            goal: [
              on<PlannedGoal>({
                under: {
                  kind: "hold",
                  rounds: 5,
                  says: "Hold the hall until they have to give it up",
                  met: `Every window in the street had somebody at it by then, with a camera. ${crew.boss.first} looked up at them all, and folded the letter.`,
                },
                sold: {
                  kind: "hold",
                  rounds: 5,
                  says: "Hold the hall until they have to give it up",
                  met: `At the end the stairs simply came down on them: ${rooms} families, with saucepans. ${crew.Name} went out faster than they had come in.`,
                },
                falling: {
                  kind: "hold",
                  rounds: 4,
                  says: "Hold the hall, and do not bring the house down",
                  met: `A lump of ceiling the size of a car came down between them. When the dust cleared ${crew.name} were on the far side of the street, in their hard hats, looking up.`,
                },
              }),
            ],
            waves: [
              {
                when: { not: ["van.known"] },
                round: 3,
                warned: 2,
                foes: [{ role: "tough", name: "Somebody out of the van" }],
              },
              ...(truth === "sold"
                ? [
                    {
                      when: { not: ["second.stays"] },
                      round: 2,
                      warned: 1,
                      foes: [{ role: "ganger" as const, name: "Somebody who came in by the back" }],
                    },
                  ]
                : []),
            ],
          },
        },
      ],
      endings: [
        {
          id: "stayed",
          title: on({
            under: "What goes with the cellar",
            sold: "All of them",
            falling: "On their own feet",
          }),
          over: on({
            under: `The hall belongs to the people on top of it.`,
            sold: `They are staying, all of them.`,
            falling: `They walked out at noon, with somewhere to go.`,
          }),
          after: on({
            under: [
              is(
                `They voted on what to do with it. There is a market down there on Saturdays now, and a football pitch the rest of the week, with pillars.`,
              ),
              is(
                `Whoever had already paid ${owner.first} for the hall would like it back, or the money. ${owner.first} has moved, and left no address.`,
              ),
            ],
            sold: [
              is(
                `Somebody took the damp out of the top floor in the end. It was ${second.first}, with nine people holding the ladder.`,
              ),
              is(`The piano is still on the second landing. Somebody has begun to learn it.`),
            ],
            falling: [
              is(
                `${capital(block)} came down by itself on a Sunday, nine days later, at teatime. There was nobody in it. ${head.first} went to watch, and took a chair.`,
              ),
              is(
                `They are in a hotel that ${owner.first} is paying for. The manager has asked them, very politely, about the soup.`,
              ),
            ],
          }),
          pay: share(
            1,
            `The biscuit tin, down to the coins, and a card with ${rooms} names on it.`,
          ),
          broker: 2,
          keeps: [
            {
              who: "head",
              by: 4,
              is: on({
                under: "You were there at nine.",
                sold: "You were there at nine.",
                falling: "You made me say it.",
              }),
            },
            {
              when: { any: ["second.stays", "second.talks"] },
              who: "second",
              by: 3,
              is: "You asked before you told anybody.",
            },
          ],
          news: on({
            under: [
              {
                headline: "Tenants found to own the underground",
                deck: `A judge says that the hall goes with the cellar, and the cellar goes with ${block}.`,
              },
            ],
            sold: [
              {
                headline: "Six o’clock comes and goes",
                deck: `${rooms} families are still at home in ${block}. The letter was a month out of date.`,
              },
            ],
            falling: [
              {
                headline: "Block falls, nobody in it",
                deck: `The tenants of ${block} had walked out nine days earlier, in their own time.`,
              },
            ],
          }),
        },
        {
          id: "quiet",
          title: on({
            under: "What they are living on",
            sold: "Flat boxes",
            falling: "Seven floors, dancing",
          }),
          over: on({
            under: `They have their homes, and ${owner.first} has the hall.`,
            sold: `They held, less one family.`,
            falling: `They won, and nobody told them.`,
          }),
          after: on({
            under: [
              is(
                `There is a hum in the pipes at ${block} at night. ${second.first} has been told that it is the boiler. There is no boiler.`,
              ),
            ],
            sold: [
              is(
                `Nobody at ${block} says ${second.first}’s name. The water has been off since Thursday, and nobody else knows how.`,
              ),
            ],
            falling: [
              is(
                `There is a new crack on the third landing, with a picture hung over it. ${head.first} hung it. ${head.He} has stopped using the stairs.`,
              ),
            ],
          }),
          pay: on({
            under: share(
              1.75,
              `The biscuit tin, and a bag from ${owner.first} that nobody has to know about.`,
            ),
            sold: share(1, `The biscuit tin. Nobody quite looked at you.`),
            falling: share(
              1,
              `The biscuit tin, down to the coins, and a card with ${rooms} names on it.`,
            ),
          }),
          broker: 1,
          keeps: [
            { who: "head", by: 2, is: "You were there at nine." },
            { when: { any: ["second.talks"] }, who: "second", by: -2, is: "I told you that." },
          ],
          ...(truth === "falling" && {
            leaves: [
              {
                key: "tale_cracks",
                title: "Seven floors",
                summary: `${capital(block)} is going to come down, with ${rooms} families in it, and you know.`,
                days: 7,
              },
            ],
          }),
        },
        {
          id: "late",
          title: "Vacant possession",
          over: `${capital(block)} was empty by nine.`,
          after: [
            is(
              on({
                under: `There are lamps on under ${block} all night now. You can see them through the gratings, if you know.`,
                sold: `They came in by the back. ${second.first} has a very nice flat, with a park, and has not been seen in the park.`,
                falling: `It came down nine days later, on a Sunday. There was nobody in it, thanks to a crook and a letter. They are all still looking for somewhere to live.`,
              }),
            ),
          ],
          pay: nothing,
          broker: -2,
          keeps: [{ who: "head", by: -2, is: "You said nine." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
