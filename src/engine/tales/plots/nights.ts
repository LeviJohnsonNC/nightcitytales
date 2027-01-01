/** Somebody who works nights has stopped coming home, and their messages have not. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot, type Where } from "../tale";

type Truth = "ran" | "held" | "gone";

export const NIGHTS: Plot = {
  id: "nights",
  truths: ["ran", "held", "gone"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const kin = d.who("kin", { as: d.pick(["worker", "cook", "shopkeeper"] as const), old: true });
    const lost = d.who("lost", { as: "worker", of: kin });
    const mate = d.who("mate", { as: d.pick(["punk", "street", "clubber"] as const) });
    const boss = d.who("boss", { as: "office" });
    const crew = d.crew(
      truth === "ran"
        ? ["ostlers", "glass", "valentinos", "sixth"]
        : ["kestrel", "militech", "saka", "maelstrom"],
    );
    const [meet, home, work, end] = [
      d.place("meet"),
      d.place("home"),
      d.place("office"),
      d.place(on({ ran: "cubes", held: "stores", gone: "rest" } as const)),
    ];
    const job = d.pick(["cleans offices", "guards an empty lobby", "restocks vending machines"]);
    const kid = lost.man === "woman" ? "daughter" : "son";
    return {
      title: d.pick(["Nobody on Nights", "The Night Shift", "Still Typing"]),
      crew,
      mid: ["msgs.read", "flat.look", "mate.talks", "boss.pays", "work.film"],
      main: ["end"],
      left: `The messages from ${lost.first} go on arriving. ${kin.first} reads them out to people on the train.`,
      gift: {
        asks: "I know something about the night shift. Can you keep my name out of it?",
        says: on({
          ran: `They once helped ${lost.first} move out of a place at four in the morning, and it was ${kin.first} that ${lost.he} was moving out on.`,
          held: `They used to drink with somebody who drove for ${crew.name}. ${crew.Name} have a place where people are kept while somebody makes up their mind.`,
          gone: `They were at a funeral last month with five people at it. Nobody would say who it was for, and one of the five was ${mate.name}.`,
        }),
        note: on({
          ran: `${lost.first} has run from ${kin.first} before.`,
          held: `${crew.Name} hold on to people who have seen things.`,
          gone: `${mate.first} was at a very small, very quiet funeral last month.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "somebody who does not ring about family, as a rule",
        client: kin,
        org: "nobody but family",
        pitch: `“It’s a missing person, only the person isn’t missing, that’s the trouble. ${kin.name}’s ${kid} ${job} at night, and hasn’t been home in three weeks, and writes every single day to say everything’s fine. Same time every day. ${kin.first} says that’s not ${lost.first} writing. Everybody tells ${kin.him} ${kin.he}’s being old. ${kin.He}’ll pay ${d.pays} to be told ${kin.he}’s being old by somebody who has actually looked.”`,
        ask: `Find ${lost.name}, and find out who is writing the messages`,
        risk: "Nobody knows. That is what the money is for.",
        spot: "meet",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["lost.found"] },
          is: on({
            ran: `You have found ${lost.first}. Decide what ${kin.first} is told.`,
            held: `Get ${lost.first} to somewhere safe, and decide who hears about it.`,
            gone: `You know where ${lost.first} is. Decide what ${kin.first} is told.`,
          }),
        },
        { when: { all: ["trail"] }, is: `You know where to look for ${lost.first}. Go there.` },
        {
          when: { all: ["kin.meet"] },
          is: `Find out where ${lost.first} went three weeks ago, and who has been writing since.`,
        },
        { is: `${kin.name} is waiting to tell you about it.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        // Any two of the ways in are enough to say where to look.
        {
          id: "trail",
          when: {
            some: [
              2,
              ["msgs.read", "flat.look", "mate.talks", "boss.pays", "work.film", "knows.friend"],
            ],
          },
          note: on({
            ran: `Put together, it says that ${lost.first} left on purpose, and has been paying for a cube by the night.`,
            held: `Put together, it says that ${crew.name} have ${lost.first}, and somewhere to keep ${lost.him}.`,
            gone: `Put together, it says that ${lost.first} never left the building ${lost.he} worked in. Somebody else did, carrying ${lost.him}.`,
          }),
        },
        { id: "lost.found", when: { any: ["lost.talks", "got", "mate.owns"] } },
      ],
      people: [
        kin.plays({
          card: "Hired you",
          is: `${lost.first}’s ${kin.man === "woman" ? "mother" : "father"}, sixty, who has raised ${lost.him} on tips and still sets a place on Sundays`,
          wants: `${lost.first} back at the table`,
          front: [
            {
              when: { all: ["trail"] },
              is: on({
                ran: `${kin.He} wants an address and nothing else, and has asked for it three times. ${kin.He} says “after everything I did” in the middle of sentences about something else.`,
                held: `${kin.He} has packed a bag of ${lost.first}’s clothes, and holds it on ${kin.his} knees.`,
                gone: `${kin.He} has stopped asking when. ${kin.He} asks whether.`,
              }),
            },
            {
              is: `${kin.He} reads the messages out loud, one a day, in order. ${kin.He} says ${lost.first} would never write “no worries”.`,
            },
          ],
          where: [{ spot: "meet", as: "At the table nearest the door, with two cups" }],
          phone: { all: ["kin.meet"] },
        }),
        lost.plays({
          card: "Works nights. Not missing, officially",
          is: `the person everybody is looking for: thirty, ${job} at night, and has been told all ${lost.his} life that ${lost.he} is no trouble`,
          wants: on({
            ran: `to be let alone, and for nobody to have to be the villain of it`,
            held: `out`,
            gone: `nothing any more`,
          }),
          front: [
            {
              is: on({
                ran: `${lost.He} is not surprised. ${lost.He} asks which of them is paying, and laughs when ${lost.he} is told.`,
                held: `${lost.He} has a split lip and a very good memory, and does not believe the player is real until they are out of the door.`,
                gone: `${lost.He} is not there to be spoken to.`,
              }),
            },
          ],
          where: on<Where>({
            ran: [
              {
                when: { all: ["trail"] },
                spot: "end",
                as: "On the edge of the bunk with the door open an inch",
              },
            ],
            held: [
              { when: { all: ["got"] }, spot: "with", as: "Walking under their own power, just" },
              {
                when: { all: ["trail"] },
                spot: "end",
                as: "On a chair behind the racks, with a blanket somebody was decent enough to bring",
              },
            ],
            gone: [],
          }),
          ...(truth === "ran" && { phone: { all: ["lost.talks"] } }),
        }),
        mate.plays({
          card: `Shares a flat with ${lost.first}`,
          is: `${lost.first}’s flatmate. Five people pay rent on a flat for two, and ${mate.first} is the one who answers the door`,
          wants: on({
            ran: `to be asked nicely enough times`,
            held: `somebody else to be brave about it`,
            gone: `not to have this conversation before ten past six`,
          }),
          nerve: truth === "gone" ? "usual" : "soft",
          front: [
            {
              when: { any: ["mate.owns"] },
              is: `${mate.He} has handed over ${lost.first}’s agent and keeps feeling in ${mate.his} pocket for it.`,
            },
            {
              is: on({
                ran: `${mate.He} says ${lost.first} is “around”, and looks pleased.`,
                held: `${mate.He} talks through the gap in the door with the chain on, and keeps looking past the player at the stairs.`,
                gone: `${mate.He} says ${lost.first} was here only yesterday, and says it first, before anybody has asked. An agent in the kitchen buzzes once. ${mate.He} does not look at it.`,
              }),
            },
          ],
          where: [{ spot: "flat" }],
          phone: { any: ["mate.talks"] },
        }),
        boss.plays({
          card: "Runs the night shift",
          is: `the night supervisor, fifty-eight, with a bad back and a wall of keys, who knows everybody’s children’s names`,
          wants: `to go home at six and not be thought about`,
          front: [
            {
              is: on({
                ran: `${boss.He} says ${lost.first} is a grown ${lost.man}, and offers the player a biscuit.`,
                held: `${boss.He} answers every question with “you would have to ask the client”, and is sweating in a cold room.`,
                gone: `${boss.He} says ${lost.first} is on tonight, in fact, in the other building. The service lift has a sheet of new steel over the doors. ${boss.He} stands in front of it.`,
              }),
            },
          ],
          where: [{ spot: "work" }],
        }),
        ...crew.people(
          on<Where>({
            ran: [{ when: { all: ["end"], not: ["end.over"] }, spot: "end" }],
            held: [
              {
                when: { all: ["trail"], not: ["got"] },
                spot: "end",
                as: "At a folding table with cards on it",
              },
            ],
            gone: [{ when: { all: ["end"], not: ["end.over"] }, spot: "end" }],
          }),
          on({
            ran: `to take ${lost.first} home to ${kin.first}, for the other half of the money`,
            held: `to know who else has seen the film`,
            gone: `for ${lost.first} to go on being alive, on paper, until the lift has been mended`,
          }),
          on({
            ran: `${crew.boss.He} says that ${kin.first} hired them first, and that nobody has to get upset.`,
            held: `${crew.boss.He} says there is nobody here, and that they are looking after ${lost.him} very well.`,
            gone: `${crew.boss.He} says it is a private service, and asks the player to think of the family.`,
          }),
        ),
      ],
      spots: [
        {
          id: "meet",
          name: "Where you met",
          placeKey: meet,
          why: `${kin.name} is waiting here.`,
          now: [
            is(
              `${kin.first} has the table nearest the door and has bought two cups of something, one of which is getting cold. Nobody has hurried ${kin.him}.`,
            ),
          ],
        },
        {
          id: "flat",
          name: `${lost.first}’s flat`,
          placeKey: home,
          room: d.room(`${lost.first}’s flat`, "flat", ["sofa", "kitchen", "shelves", "clothes"]),
          open: { all: ["kin.meet"] },
          why: `${lost.first} shares a flat here with ${mate.name}.`,
          now: [
            is(
              on({
                ran: `A flat for two with five people’s coats in the hall. ${lost.first}’s door is shut and somebody has put a chair against it, on this side, as if for a joke.`,
                held: `A flat for two. The lock on the front door is newer than the door. In ${lost.first}’s room a mug has grown a skin.`,
                gone: `A flat for two with five people’s coats in the hall. ${lost.first}’s room is the only tidy one. The bed has been made by somebody who does not usually make beds.`,
              }),
            ),
          ],
        },
        {
          id: "work",
          name: `Where ${lost.first} works`,
          placeKey: work,
          open: { all: ["kin.meet"] },
          why: `${lost.first} ${job} here, nights. ${boss.name} runs the shift.`,
          now: [
            is(
              `${boss.first} has a desk under the stairs with a kettle and a wall of keys. By the clock there is a card for everybody on the shift. ${lost.first}’s has been stamped every night, including last night.`,
            ),
          ],
        },
        {
          id: "end",
          name: on({ ran: "The cube hotel", held: "The lockup", gone: "Where somebody was taken" }),
          placeKey: end,
          open: { all: ["trail"] },
          why: on({
            ran: `Somebody has paid cash for a cube here, by the night, for three weeks.`,
            held: `${crew.Name} have the use of a floor here.`,
            gone: `Somebody was brought here three weeks ago, in the back of a laundry van, with no name.`,
          }),
          now: on({
            ran: [
              is(
                `Rows of doors the size of oven doors. The one that has been paid for by the night has a pair of work boots outside it, clean, side by side.`,
              ),
            ],
            held: [
              is(
                `Racks, a folding table, a kettle. Somebody has put a radio on loud at the far end, and it is not for the music.`,
                { not: ["end.over"] },
              ),
              is(`The radio is still on. The chair behind the racks is empty.`, {
                all: ["end.over"],
              }),
            ],
            gone: [
              is(
                `A book of the unnamed, kept in pencil. Three weeks back there is a number, a weight, and “worker, 30, fall”. Somebody has left a cup of noodles by the number, from the all-night place by the office. It has been changed for a fresh one more than once.`,
              ),
            ],
          }),
        },
      ],
      steps: [
        {
          id: "kin.meet",
          what: `hear about ${lost.first} from ${kin.first}`,
          at: "meet",
          with: "kin",
          says: `${lost.first} ${job} at night, and has come to dinner every Sunday for nine years. Three weeks ago ${lost.he} did not, and wrote instead. Since then there has been one message a day, at ten past six in the evening. ${kin.first} has all of them. ${lost.He} shares a flat with ${mate.name}. The shift is run by ${boss.name}. ${kin.first} went there. They were very kind and shut the door.`,
          note: `${lost.name} ${job} and has not been home for three weeks. One message a day, always at ten past six. ${lost.He} shares a flat with ${mate.name}, and ${boss.name} runs the shift.`,
        },
        {
          id: "msgs.read",
          gain: "evidence",
          what: "go over the messages, one against another",
          needs: { all: ["kin.meet"] },
          roll: { dv: 13 },
          says: on({
            ran: `It is ${lost.first}, all right. Nobody else would misspell “Wednesday” the same way for nine years. What is missing is any question. Not once in three weeks has ${lost.he} asked how ${kin.first} is.`,
            held: `The words are ${lost.first}’s, and somebody else has chosen the order. In every one, the third word is wrong: “fine” for “find”, “mi” for “me”. Three weeks of third words.`,
            gone: `There are four messages. There have only ever been four, sent round and round with the days changed. They are old ones, from the spring, about a cold.`,
          }),
          note: on({
            ran: `${lost.first} is writing the messages, and does not once ask how ${kin.first} is.`,
            held: `${lost.first} is writing them with somebody standing over ${lost.him}. Every third word spells it out: “find me”.`,
            gone: `The messages are four old ones from the spring, sent round and round.`,
          }),
          hint: `Nobody has sat down with all of ${lost.first}’s messages at once.`,
        },
        {
          id: "flat.look",
          what: `go through ${lost.first}’s room`,
          at: "flat",
          roll: { dv: 13 },
          says: on({
            ran: `The bag from the top of the wardrobe is gone, and the good shoes, and a photograph out of its frame. The frame is still there. On the back of the card in it somebody has written the price of a cube by the night, times twenty, times thirty, times sixty.`,
            held: `Whoever searched it was tidy. The lining of a coat has been unpicked and sewn up again in the wrong color. They did not find what they were after: behind the light switch is a receipt for a memory chip, and no chip.`,
            gone: `Everything ${lost.he} owns is here. Shoes, bag, the inhaler ${lost.he} never went to work without. Whatever ${lost.he} went out in three weeks ago, ${lost.he} meant to be back by breakfast.`,
          }),
          note: on({
            ran: `${lost.first} packed, and worked out what a cube costs by the night for two months.`,
            held: `Somebody has searched ${lost.first}’s room for a memory chip, neatly, and not found it.`,
            gone: `${lost.first} took nothing with ${lost.him}. ${lost.He} meant to be back by breakfast.`,
          }),
          hint: `${lost.first}’s room at the flat has not been looked at by anybody who was looking.`,
        },
        {
          id: "mate.talks",
          what: `get ${mate.first} to say when ${mate.he} last saw ${lost.first}`,
          at: "flat",
          with: "mate",
          roll: { resists: true },
          says: on({
            ran: `“I drove the van,” ${mate.first} says, delighted, as if it had been dragged out of ${mate.him}. Four in the morning, one bag. ${lost.first} did not say where. ${lost.He} said that if anybody came asking for ${kin.first}, ${mate.he} should ask them what color the front door used to be, and why it was changed.`,
            held: `A van, three weeks ago, at breakfast time. Two people with ${lost.first} between them, being helpful with ${lost.his} elbows. They came back the next day for the room. ${mate.first} got part of what was written on the van. ${mate.He} has been carrying it about on a bus ticket.`,
            gone: `${mate.first} says yesterday, then last week, then looks at the clock on the cooker, which says six minutes past six, and stops. ${mate.He} asks the player to go and come back in five minutes.`,
          }),
          note: on({
            ran: `${mate.first} drove ${lost.first} away at four in the morning, with one bag. It was ${kin.first} ${lost.he} was leaving.`,
            held: `Two people took ${lost.first} away in a van three weeks ago. ${mate.first} got part of the lettering: it was ${crew.name}.`,
            gone: `${mate.first} is lying about when ${mate.he} saw ${lost.first}, and has something to do at ten past six.`,
          }),
          hint: `${mate.name}, at the flat, knows more about the night ${lost.first} left than ${mate.he} has said.`,
        },
        {
          id: "boss.pays",
          what: `have ${boss.first} explain who is stamping ${lost.first}’s card`,
          at: "work",
          with: "boss",
          roll: { resists: true },
          says: on({
            ran: `${boss.first} is. ${lost.first} asked for a month, and there is no such thing as a month, so ${boss.first} stamps the card and does the round ${boss.self}, at fifty-eight, with that back. ${lost.He} looked, ${boss.first} says, like somebody who had finally put something down.`,
            held: `Somebody came down from upstairs who was not from upstairs. ${lost.first} was “seconded”. ${boss.first} was to keep stamping. There was an envelope. ${boss.He} has not opened it, and gets it out to prove so. The paper inside is headed with the name of ${crew.name}.`,
            gone: `${boss.first} looks at the new steel on the lift doors, and then cannot stop looking at it. The owners said they would see to everything. They sent ${crew.name}, with a laundry van. Somebody had to keep stamping, they said, until it was all settled. ${boss.first} asked where they were taking ${lost.him}. Nobody had asked before, they said.`,
          }),
          note: on({
            ran: `${boss.first} is covering for ${lost.first}, who asked for a month off and looked relieved.`,
            held: `${crew.Name} told ${boss.first} to go on clocking ${lost.first} in.`,
            gone: `There was an accident with the service lift. The owners had ${crew.name} take somebody away in a laundry van.`,
          }),
          hint: `Somebody stamps ${lost.first}’s card every night at work. ${boss.name} would know who.`,
        },
        {
          id: "work.film",
          what: "get at the building’s own cameras for that night",
          at: "work",
          roll: { dv: 15 },
          says: on({
            ran: `There ${lost.he} is, three weeks ago, walking out of the front at the end of a shift. ${lost.He} stops in front of the camera and waves at it.`,
            held: `There ${lost.he} is, on the ninth floor, stopping dead outside a glass door. ${lost.He} gets out ${lost.his} agent and holds it up for eleven seconds. Behind the glass somebody turns round.`,
            gone: `There ${lost.he} is, pushing a cart to the service lift, and pressing the button, and stepping back to let the cart go first out of good manners. The doors open. There is no lift. The film has been cut there, and badly.`,
          }),
          note: on({
            ran: `${lost.first} walked out of work on ${lost.his} own feet, and waved.`,
            held: `${lost.first} filmed something through a glass door at work, and was seen doing it.`,
            gone: `The last anybody saw of ${lost.first} was in front of the service lift. The film stops when the doors open.`,
          }),
          hint: `The building where ${lost.first} works films everything, and keeps it a month.`,
        },
        ...on<StoryStep[]>({
          ran: [
            {
              id: "lost.talks",
              what: `hear ${lost.first}’s side of it`,
              at: "end",
              with: "lost",
              says: `The front door used to be red. ${kin.first} painted it the day ${lost.first} came home with a black eye that ${kin.he} had given ${lost.him}, because there was a mark on it. That was one time out of a great many. ${lost.He} is thirty years old and has gone to dinner every Sunday for nine years because it was easier. ${lost.He} writes every day so that nobody will come. Now somebody has come. What ${lost.he} would like, if it is all the same, is to have been dead.`,
              note: `${lost.first} ran from ${kin.first}, who used to hit ${lost.him}. ${lost.He} would like ${kin.him} to be told that there is nobody to find.`,
            },
          ],
          held: [
            {
              id: "lost.chip",
              what: `ask ${lost.first} what was behind the glass door`,
              with: "lost",
              needs: { all: ["got"] },
              says: `Eleven seconds of a meeting. Four people, two of whom are at war with the other two, in public, every night, on the news. They were laughing. ${lost.first} swallowed the chip in the van, and, well. It has been three weeks. ${lost.He} still has it. ${lost.He} would like it to have been worth it, and does not much mind how.`,
              note: `${lost.first} still has the film: two sides of a public feud, laughing together in private.`,
            },
            {
              id: "end.back",
              what: `go back in for ${lost.first} by the way the rubbish goes out`,
              at: "end",
              needs: { any: ["end.lost", "end.left"] },
              roll: { dv: 15 },
              miss: {
                gets: true,
                says: `It is not quiet, and it costs some skin and most of a sleeve. But ${lost.first} is through the hatch first, and nobody follows them into the alley.`,
              },
              says: `Nobody guards a rubbish chute. ${lost.first} hears the hatch, and has already worked one hand out of the tape by the time the player gets there. They go out the same way, in the dark, holding on to each other like people on ice.`,
              note: `You got ${lost.first} out by the rubbish chute.`,
              hint: `Whoever guards the front of that lockup is not guarding where the rubbish goes out.`,
            },
          ],
          gone: [
            {
              id: "mate.owns",
              what: `put it to ${mate.first} that ${lost.first} is dead`,
              at: "flat",
              with: "mate",
              needs: {
                all: ["trail"],
                any: ["msgs.read", "end.book", "boss.pays", "work.film", "mate.talks"],
              },
              says: `${mate.first} gets ${lost.first}’s agent out of the bread bin and puts it on the table between them. There were five of them at it, and nobody had a suit. The wages come as long as the card is stamped, and the wages are the rent for five people, and the first message was only so that ${kin.first} would not come round before anybody had thought what to say. Then it was Tuesday. ${mate.He} has been sending the ones about the cold because ${lost.first} was funny in them.`,
              note: `${mate.first} has been sending the messages since ${lost.first} died in the lift, for the sake of the wages that pay five people’s rent. The owners know. ${mate.He} gave you ${lost.first}’s agent.`,
            },
            {
              id: "end.book",
              what: "find the number in the book, and what goes with it",
              at: "end",
              says: `They kept what was in the pockets, because somebody always comes in the end. A bus ticket. An inhaler, empty. A work pass with ${lost.first}’s face on it, looking as if somebody had just said something funny. The people who brought ${lost.him} paid cash and gave the name of ${crew.name}.`,
              note: `${lost.first} is here, under a number. ${crew.Name} brought ${lost.him}.`,
            },
          ],
        }),
        {
          id: "tell.truth",
          what: on({
            ran: `give ${kin.first} the address`,
            held: `bring ${lost.first} home to ${kin.first} and say nothing more about it`,
            gone: `tell ${kin.first} that ${lost.first} is dead, and how`,
          }),
          with: "kin",
          ...(truth === "held" && { at: "meet" }),
          needs: { all: on({ ran: ["lost.found"], held: ["got"], gone: ["mate.owns"] }) },
          final: true,
          says: on({
            ran: `${kin.He} has ${kin.his} coat on before the end of the sentence. ${kin.He} pays, exactly, and does not finish ${kin.his} cup.`,
            held: `Nobody says anything. ${kin.first} gets up so fast that both cups go over.`,
            gone: `${kin.He} asks if it was quick, and what ${lost.he} had in ${lost.his} pockets. ${kin.He} asks who has been writing, then, and listens to all of it. “The one about the cold,” ${kin.he} says after a while. “I liked that one.”`,
          }),
          ends: on({ ran: "sent", held: "home", gone: "told" }),
        },
        {
          id: "tell.lie",
          what: on({
            ran: `tell ${kin.first} that there is nobody to find`,
            held: `sell the film to whoever wants it most`,
            gone: `tell ${kin.first} that ${lost.first} is well, and let the messages go on`,
          }),
          with: truth === "held" ? "lost" : "kin",
          needs: { all: on({ ran: ["lost.talks"], held: ["lost.chip"], gone: ["mate.owns"] }) },
          final: true,
          says: on({
            ran: `${kin.He} takes it standing up. ${kin.He} asks if ${lost.he} said anything. Then ${kin.he} asks what color the door was, where ${lost.he} was living, and looks at the player for a long time.`,
            held: `There are three bidders inside the hour, and two of them were in the room.`,
            gone: `“There,” ${kin.he} says, and breathes out for the first time in three weeks. “I said ${lost.he} was fine. Didn’t I say?” At ten past six ${kin.his} agent buzzes.`,
          }),
          ends: on({ ran: "nobody", held: "sold", gone: "kept" }),
        },
        ...those<StoryStep>(
          truth === "gone" && {
            id: "tell.owners",
            what: `make the owners pay ${kin.first} for the lift`,
            at: "work",
            needs: { all: ["mate.owns"], any: ["boss.pays", "work.film", "end.over"] },
            roll: { dv: 17 },
            final: true,
            says: `It takes a dead ${lost.man}’s work pass, a strip of film and a very quiet voice. The owners’ lawyer says a number. Then the lawyer says another one. There will be a pension, in ${lost.first}’s name, to ${lost.his} family. The word “family” has been left open, and five people’s rent will fit in it.`,
            ends: "owned",
          },
        ),
      ],
      events: [
        {
          id: "end",
          at: "end",
          when: on({
            ran: { all: ["lost.talks"] },
            held: { all: ["trail"] },
            gone: { any: ["end.book", "mate.owns"] },
          }),
          is: on({
            ran: `Boots on the ladder. ${kin.first} did not only hire the player. ${crew.how} ${crew.boss.name} says the family is worried, and holds up a picture of ${lost.first} at about twelve. Behind the player ${lost.first} says, “Oh, no,” very quietly, as if ${lost.he} had dropped a plate.`,
            held: `The radio goes off. ${crew.how} ${crew.boss.name} puts ${crew.boss.his} cards face down on the table. Behind the racks somebody has started to shout, hoarse, through something tied over their mouth.`,
            gone: `Three people have come in by the back, with a can of something and a list. The number ${lost.first} was given is on the list. ${crew.how} ${crew.boss.name} says that the family would like it dealt with quietly, and is only a little put out to be told that the player is here for the family.`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              ran: `standing in front of ${lost.first}`,
              held: "coming any nearer to the racks",
              gone: "getting between them and the book",
            }),
          },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: truth === "held" ? "kill" : "beat",
          crowd: truth === "held" ? "empty" : "few",
          at: "end",
          ...(truth !== "gone" && { beside: [{ who: "lost" }] }),
          plan: {
            ...(truth !== "gone" && { as: { lost: "minded" } }),
            goal: [
              on<PlannedGoal>({
                ran: {
                  kind: "out",
                  guard: "lost",
                  says: `Get ${lost.first} out past them`,
                  met: `${lost.first} is out in the street with one boot on, laughing, or something like it.`,
                  hurt: `${lost.first} was hurt getting out.`,
                },
                held: {
                  kind: "out",
                  guard: "lost",
                  says: `Get ${lost.first} out of there`,
                  met: `Outside, ${lost.first} stands with ${lost.his} face turned up to whatever is falling out of the sky tonight, and will not be moved for a minute.`,
                  hurt: `${lost.first} had to be carried the last of the way.`,
                },
                gone: {
                  kind: "hold",
                  rounds: 4,
                  says: "Keep them from the book until somebody comes",
                  met: `Lights, and an old voice shouting that this is a decent house. They went out the way they came in. The page is still there, and the pencil.`,
                },
              }),
            ],
            ...(d.tier > 0 && {
              waves: [
                { round: 3, warned: 2, foes: [{ role: "tough", name: "Somebody from the van" }] },
              ],
            }),
          },
        },
      ],
      endings: [
        ...on<StoryEnding[]>({
          ran: [
            {
              id: "sent",
              title: "Home for Sunday",
              over: `${kin.first} knows where ${lost.first} is.`,
              after: [
                is(
                  `${lost.first} was at dinner on Sunday. There was a place set. The messages have stopped, since there is nobody to write to.`,
                ),
                is(`${mate.first} moved the chair away from the door of the empty room.`),
              ],
              pay: share(1, `${kin.first} paid all of it, and asked for the receipt.`),
              broker: 0,
              keeps: [
                { who: "lost", by: -4, is: "You gave the address." },
                { who: "kin", by: 2, is: "You found my child." },
              ],
            },
            {
              id: "nobody",
              title: "Nobody to find",
              over: `${kin.first} has been told that there is nobody to find.`,
              after: [
                is(
                  `At ten past six that evening nothing came. ${kin.first} sat with it for an hour. Then ${kin.he} took the second plate off the table.`,
                ),
                is(`${lost.first} has a room with a window now, and has painted the door red.`),
              ],
              pay: share(0.5, `${kin.first} paid half, and said you would know why.`),
              broker: 0,
              keeps: [{ who: "lost", by: 4, is: "You told them there was nobody." }],
            },
          ],
          held: [
            {
              id: "home",
              title: "Back by breakfast",
              over: `${lost.first} is home.`,
              after: [
                is(
                  `${lost.first} slept for two days on ${kin.first}’s floor, with ${kin.first} on a chair by the door with a kitchen knife.`,
                ),
                is(
                  `Four people who met on the ninth floor have heard that there was a chip. None of them is sure who has it.`,
                ),
              ],
              pay: share(1, `${kin.first} paid all of it, in small notes, from a tin.`),
              broker: 2,
              keeps: [
                { who: "lost", by: 3, is: "You came through the door." },
                { who: "kin", by: 3, is: "You brought my child home." },
              ],
              leaves: [
                {
                  when: { all: ["lost.chip"] },
                  key: "tale_chip",
                  title: "Eleven seconds of film",
                  summary: `${lost.name} filmed something through a glass door, and the people behind it know that you got ${lost.him} out.`,
                  days: 8,
                },
              ],
              news: [
                {
                  headline: "Night worker found after three weeks",
                  deck: "Relatives say that they were told not to worry, at ten past six every day.",
                },
              ],
            },
            {
              id: "sold",
              title: "Eleven seconds",
              over: "The film went to the highest bidder.",
              after: [
                is(
                  `Whoever bought it had been in the room. It has not been seen since, and neither has the ninth floor, which is being redecorated.`,
                ),
                is(
                  `${lost.first} is home. ${lost.He} asked what you got for it, and nodded, and has not asked anything else.`,
                ),
              ],
              pay: share(2, `Between ${kin.first} and the film, you were paid twice over.`),
              broker: 1,
              keeps: [
                { who: "lost", by: -1, is: "You sold it back to them." },
                { who: "kin", by: 2, is: "You brought my child home." },
              ],
            },
          ],
          gone: [
            {
              id: "told",
              title: "Ten past six",
              over: `${kin.first} knows.`,
              after: [
                is(
                  `Seven people came this time. ${kin.first} brought the plate from Sunday and put it by the number, and then there was a name.`,
                ),
                is(
                  `${mate.first} and the other three were out of the flat by the end of the month. ${kin.first} has a spare room. It has bunks in it now.`,
                ),
              ],
              pay: share(
                1,
                `${kin.first} paid all of it. You tried to give some back, and it was put in your pocket.`,
              ),
              broker: 1,
              keeps: [
                { who: "kin", by: 3, is: "You told me." },
                { who: "mate", by: 1, is: "You did it so that I did not have to." },
              ],
            },
            {
              id: "kept",
              title: "No worries",
              over: "The messages go on.",
              after: [
                is(
                  `Every day at ten past six, ${mate.first} writes to ${kin.first}. ${mate.He} has started making new ones. ${mate.He} is getting good at it.`,
                ),
                is(
                  `${kin.first} tells everybody that ${lost.first} has been so much better about keeping in touch.`,
                ),
              ],
              pay: share(1, `${kin.first} paid all of it, and gave you a cake.`),
              broker: 0,
              keeps: [
                { who: "mate", by: 3, is: "You let it go on." },
                { who: "kin", by: 2, is: "You put my mind at rest." },
              ],
            },
            {
              id: "owned",
              title: "The word “family”",
              over: "The owners are paying for the lift.",
              after: [
                is(
                  `${kin.first} was told by a lawyer, in a good room, with water. You went with ${kin.him}. The pension goes to six people.`,
                ),
                is(`The lift has been mended.`),
              ],
              pay: share(
                1.5,
                `${kin.first} paid what was agreed, and the lawyer paid you to stop talking in that quiet voice.`,
              ),
              broker: 2,
              keeps: [
                { who: "kin", by: 3, is: "You made them say it." },
                { who: "mate", by: 3, is: "You kept the roof on." },
              ],
              news: [
                {
                  headline: "Owners settle over lift",
                  deck: "A night worker fell in a shaft that had been reported in March. The family has asked to be left alone, all six of them.",
                },
              ],
            },
          ],
        }),
        {
          id: "late",
          title: "Still typing",
          over: "It ran out.",
          after: [
            is(
              on({
                ran: `${crew.Name} found the cube before you did, and ${lost.first} was at dinner on Sunday.`,
                held: `The messages stopped on a Thursday. Nobody has told ${kin.first} why. The flat has been let.`,
                gone: `Somebody went through the book with a rubber, and there is no such number. The messages go on.`,
              }),
            ),
          ],
          pay: nothing,
          broker: -1,
          keeps: [{ who: "kin", by: -1, is: "You said you would look." }],
        },
      ],
    };
  },
};
