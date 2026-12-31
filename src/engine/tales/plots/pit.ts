/** A fighter who has been told to go down. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot, type Where } from "../tale";

type Truth = "trainer" | "wired" | "dying";

export const PIT: Plot = {
  id: "pit",
  truths: ["trainer", "wired", "dying"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const champ = d.who("champ", { as: "tough", hair: "tied" });
    const other = d.who("other", { as: "chromer" });
    const old = d.who("old", { as: "street", old: true });
    const bank = d.who("bank", { as: "rich" });
    const crew = d.crew(["maelstrom", "tygers", "ostlers", "valentinos"]);
    const gym = d.place("stores");
    const pit = d.place("ruin");
    const bar = d.place("meet");
    const clinic = d.place("clinic");
    const round = d.pick(["fourth", "fifth", "sixth"]);
    return {
      title: d.pick([`Down in the ${capital(round)}`, "The Long Count", "House Money"]),
      crew,
      mid: ["old.talks", "other.seen", "bank.drinks", "book.read"],
      main: ["end", "end.back"],
      left: `${champ.first} went down in the ${round}, as arranged, and did not get up, which had not been.`,
      gift: {
        asks: "You’re in the fighter’s corner? Listen to me before you put money on it.",
        says: on({
          trainer: `They lost money on ${champ.first} once, and only once, and it was the night ${old.name} had a new coat.`,
          wired: `They sat next to a kid with a deck at the last one. The kid never looked at the ring. The kid’s hands moved, and ${other.first} moved.`,
          dying: `They sold ${other.first} a coat last week, and it was three sizes too big. ${other.He} said that it would do.`,
        }),
        note: on({
          trainer: `${old.name} has had money before when ${champ.first} lost.`,
          wired: `Somebody with a deck sits near the ring when ${other.first} fights.`,
          dying: `${other.first} has been losing weight, and fast.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a fighter who has been asked to lie down",
        client: champ,
        org: "fights in the pit",
        pitch: `“${champ.name}, nineteen fights, nineteen wins, no license, no insurance. There’s one tomorrow against ${other.name}, who is mostly metal. ${champ.first}’s been told to go down in the ${round}, or somebody ${champ.he} loves gets a visit. ${champ.He}’d do it, too. Only ${champ.he} wants to know who’s asking, because it doesn’t smell right. ${champ.He}’s put ${d.pays} on ${champ.self}, and that’s yours if ${champ.he} walks out of there.”`,
        ask: `Find out who is fixing ${champ.name}’s fight, and see that ${champ.he} walks out of it`,
        risk: `${capital(crew.name)}, who hold the money at the pit, and ${other.name}, who has never been hurt by anybody.`,
        spot: "gym",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `The fight is over. There is a good deal of money on the floor, and people are looking at you.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            trainer: `You know who has bet against ${champ.first}. The fight is at the pit.`,
            wired: `${other.first} is not the one fighting. Whoever is will be at the pit.`,
            dying: `One of them is meant to die in there, and it is not ${champ.first}. The fight is at the pit.`,
          }),
        },
        {
          when: { all: ["champ.meet"] },
          is: `Find out who wants ${champ.first} down in the ${round}, and why.`,
        },
        { is: `${champ.name} is at the gym, hitting things.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [2, ["old.talks", "other.seen", "bank.drinks", "book.read", "knows.friend"]],
          },
          note: on({
            trainer: `Put together: it was ${old.first}. Twenty years in the corner, and ${old.he} has bet the gym that ${champ.first} loses.`,
            wired: `Put together: ${other.first} is being worked by wire from a seat at the pit, and has no say in it. They want ${champ.first} down so that nobody looks too closely.`,
            dying: `Put together: they do not care about the ${round}. ${other.first} has a week to live, and has been promised money for ${other.his} family to do it in the pit and take ${champ.first} along. People will pay to watch that.`,
          }),
        },
      ],
      people: [
        champ.plays({
          card: "Nineteen fights, nineteen wins",
          is: `a pit fighter: broken nose, beautiful manners, sends money home, and says a small prayer before every meal and every punch`,
          wants: `to win honestly or lose honestly, and to know which`,
          kind: "fists",
          front: [
            {
              when: { all: ["got"] },
              is: `${champ.He} is sitting on the edge of the pit with ${champ.his} hands in a bucket of ice, looking at nothing.`,
            },
            {
              is: `${champ.He} hits the bag between sentences, not hard. ${champ.He} looks up at ${old.first}’s chair every time ${champ.he} lands a good one.`,
            },
          ],
          where: [{ spot: "gym", as: "At the heavy bag" }],
          phone: { all: ["champ.meet"] },
        }),
        old.plays({
          card: `In ${champ.first}’s corner for twenty years`,
          is: `the trainer: found ${champ.first} on a fire escape at eleven years old and taught ${champ.him} to stand up straight, and owns the gym, or did`,
          wants: on({
            trainer: `it to be over, and for ${champ.first} never to know`,
            wired: `somebody to look at ${other.first}’s feet`,
            dying: `the fight called off`,
          }),
          front: [
            {
              when: { any: ["old.talks"] },
              is: `${old.He} has put the towel over ${old.his} own head.`,
            },
            {
              is: on({
                trainer: `${old.He} says that everybody goes down sooner or later, and there is no shame in it, and says it several times. There is a pale square on the wall, where the deeds to the gym used to hang.`,
                wired: `${old.He} is watching a film of ${other.first}’s last fight, with the picture slowed down, over and over, and swearing at the feet.`,
                dying: `${old.He} is binding ${champ.first}’s hands and not talking. ${old.He} has ${old.his} hat on. ${old.He} does not mean to let this happen.`,
              }),
            },
          ],
          where: [{ spot: "gym", as: "In a kitchen chair by the ring" }],
          phone: { any: ["old.talks"] },
        }),
        other.plays({
          card: "Mostly metal",
          is: `the other fighter: seven feet of chrome with a person in it somewhere, and has never been heard to speak`,
          wants: on({
            trainer: "a fair one, for a change",
            wired: "to stop",
            dying: "it to be quick, and for the money to go where they said",
          }),
          kind: "chrome",
          front: [
            {
              is: on({
                trainer: `${other.He} has a small, polite voice. ${other.He} says that ${other.he} hopes that ${champ.first} is well.`,
                wired: `${other.He} says nothing. ${other.His} mouth is slack. Only the eyes follow the player, all the way across the room, and they are wide open.`,
                dying: `${other.He} is gray under the plating, and has to stop on the stairs. ${other.He} is writing something, with a very small pencil, and turns it over.`,
              }),
            },
          ],
          where: [
            { when: { all: ["end"], not: ["got"] }, spot: "pit" },
            { spot: "clinic", as: "On two chairs, with a drip in" },
          ],
        }),
        bank.plays({
          card: "Owns the pit, in all but name",
          is: `the money: a fur collar, small cigars, a table of ${bank.his} own, and a way of asking after people’s families`,
          wants: "a full house, and to be the only one who knows how it ends",
          nerve: "hard",
          front: [
            { is: `${bank.He} is charmed to meet the player. ${bank.He} asks what they weigh.` },
          ],
          where: [{ spot: "bar", as: "At a table laid for one" }],
          phone: { any: ["bank.drinks"] },
        }),
        ...crew.people(
          [{ when: { all: ["trail"], not: ["got"] }, spot: "pit" }] satisfies Where,
          `everything to go as ${bank.first} has it written down`,
          `${crew.boss.He} is holding everybody’s money, in a bag, on a chain. ${crew.boss.He} says that the bets are closed.`,
        ),
      ],
      spots: [
        {
          id: "gym",
          name: "The gym",
          placeKey: gym,
          room: d.room("the gym", "workshop", ["lockers", "bench", "drums", "sofa"]),
          why: `${champ.name} trains here, and lives upstairs.`,
          now: [
            is(
              `One ring with the ropes taped, a row of bags, and a smell of liniment going back forty years. Every kid on the street has a hook with their name over it.`,
            ),
          ],
        },
        {
          id: "bar",
          name: "A table laid for one",
          placeKey: bar,
          open: { all: ["champ.meet"] },
          why: `${bank.name} runs the pit from a table here.`,
          now: [
            is(
              `The bar has gone quiet round one table. There is a white cloth on it, a steak, and a small black book with a pencil on a ribbon.`,
            ),
          ],
        },
        {
          id: "clinic",
          name: `Where ${other.first} is patched up`,
          placeKey: clinic,
          open: { all: ["champ.meet"] },
          why: `${other.name} is seen to here between fights.`,
          now: [
            is(
              `They have pushed two chairs together for ${other.first}, and it is not enough. A nurse is oiling one of ${other.his} knees and talking to ${other.him} about her mother.`,
            ),
          ],
        },
        {
          id: "pit",
          name: "The pit",
          placeKey: pit,
          room: d.room("the pit", "workshop", ["crates", "drums", "speakers", "bench"], {
            light: "white",
            walls: "concrete",
            state: "filthy",
          }),
          open: { all: ["trail"] },
          why: `The fight is here, tomorrow or whenever you turn up. They will not start without a crowd.`,
          now: [
            is(
              `They have dug out the floor and put seats round it. There is sawdust down, and it has been raked into a pattern. Four hundred people are eating out of paper.`,
              { not: ["got"] },
            ),
            is(`Four hundred seats, on their sides. The sawdust will not be raked again.`, {
              all: ["got"],
            }),
          ],
        },
      ],
      steps: [
        {
          id: "champ.meet",
          what: `hear what ${champ.first} was told`,
          at: "gym",
          with: "champ",
          says: `A voice on the phone, very civil. Down in the ${round}, and stay there. Or somebody would look in on ${old.first}, who lives alone and has a bad chest. ${champ.first} would lie down in the road for ${old.first}. But nobody pays that kind of money to beat ${champ.him}. ${other.name} could very likely do it for nothing. ${other.He} is seen to at a clinic. The money sits at a table in a bar, and is called ${bank.name}. ${champ.first} hits the bag. “I just want to know what I’m lying down for,” ${champ.he} says.`,
          note: `${champ.first} is to go down in the ${round}, or ${old.name} gets a visit. ${other.name} is the other fighter. ${bank.name} runs the money.`,
        },
        {
          id: "old.talks",
          what: `talk to ${old.first} while ${champ.first} is not listening`,
          at: "gym",
          with: "old",
          roll: { resists: true },
          says: on({
            trainer: `${old.first} watches ${champ.first} skip. The roof went in the winter, ${old.he} says, and then ${old.his} chest did. ${bank.first} lent it to ${old.him}. ${old.He} thought: ${champ.first} has nineteen, ${champ.he} can spare one. ${old.He} has put the gym on it. It was ${old.he} who said to use ${old.his} name on the phone. ${old.He} knew that ${champ.he} would do it for that.`,
            wired: `“Look at the feet,” says ${old.first}, and runs it back. There. ${other.first} starts to fall, like anybody would, and the feet say no. That is not a fighter. That is somebody driving a crane. ${old.He} has seen ${other.him} box, years ago, when ${other.he} was a person. ${other.He} was lovely.`,
            dying: `They came to ${old.first} first, to be decent. They told ${old.him} what is in ${other.first}’s chest where the heart used to be, and what it will do when it stops. ${other.He} knows. ${other.He} has a girl at school. ${old.first} said that ${champ.first} was not going. They said that ${champ.he} was, though, and asked after ${old.his} stairs.`,
          }),
          note: on({
            trainer: `${old.first} did it. ${old.He} owes ${bank.first}, and has bet the gym on ${champ.first} losing.`,
            wired: `${old.first} says that somebody is working ${other.first} like a crane.`,
            dying: `${other.first} is dying, and has something in ${other.his} chest that will go off when ${other.he} does. ${old.first} was warned to keep quiet.`,
          }),
          hint: `${old.name} has been in ${champ.first}’s corner for twenty years, and will not look at ${champ.him} this week.`,
        },
        {
          id: "other.seen",
          what: `get a proper look at ${other.first}`,
          at: "clinic",
          roll: { dv: 13 },
          says: on({
            trainer: `Seven feet of metal, and all of it honest. There is nothing wrong with ${other.him} at all. ${other.He} has been told nothing. When it comes up ${other.he} puts down ${other.his} pencil, and says that ${other.he} has been looking forward to it for a year, and if anybody lies down ${other.he} will go home.`,
            wired: `There is an aerial, where the neck goes into the plating, and it is warm. The nurse says that ${other.he} is a good patient, never a word. ${other.first}’s hand is lying open on the blanket. One finger is moving. It is spelling, over and over, the same four letters: H, E, L, P.`,
            dying: `The chart says a week. It has been signed by somebody who fits chrome and does not cure people. There is a second picture, of what they have put behind the breastbone, and it has a wire going to where the pulse is. ${other.first} takes the chart back, quite gently, and hangs it up again the right way round.`,
          }),
          note: on({
            trainer: `${other.first} knows nothing about any fix, and would walk out if ${other.he} did.`,
            wired: `Somebody else is moving ${other.first}’s body. One of ${other.his} fingers is still ${other.his} own, and is asking for help.`,
            dying: `${other.first} has a week to live, and there is a charge behind ${other.his} breastbone, wired to the pulse.`,
          }),
          hint: `Nobody has ever got close to ${other.name} except at the clinic.`,
        },
        {
          id: "bank.drinks",
          what: `sit down at ${bank.first}’s table and be asked questions`,
          at: "bar",
          with: "bank",
          roll: { resists: true },
          says: on({
            trainer: `${bank.first} enjoys company. The threat was not ${bank.his} idea, ${bank.he} says, it is terribly old-fashioned. It came from the corner. “The young one thinks it’s about love,” ${bank.he} says, cutting up ${bank.his} steak. “And it is. That is what makes it such a good bet.”`,
            wired: `${bank.first} does like a sure thing. Fighters get tired, and proud, and religious. ${bank.He} has a boy now with a deck, who sits in the third row with a bag of nuts. ${bank.He} is having two more of them made up. ${bank.He} looks at the player’s shoulders again.`,
            dying: `“People have seen a fight,” says ${bank.first}. ${bank.He} has sold it to nine cities, by the seat. They have been told that somebody will not get up. They have not been told how far back to sit. ${bank.He} is going to be watching from here, ${bank.self}. The steak is very good here.`,
          }),
          note: on({
            trainer: `${bank.first} says that the threat came out of ${champ.first}’s own corner.`,
            wired: `${bank.first} has somebody with a deck in the third row, working ${other.first}.`,
            dying: `${bank.first} has sold the fight to nine cities as one that somebody will not get up from. ${bank.He} will not be going ${bank.self}.`,
          }),
          hint: `${bank.name} knows how the fight ends, and likes to talk over dinner.`,
        },
        {
          id: "book.read",
          gain: "evidence",
          what: `get a look in the little black book`,
          at: "bar",
          needs: { all: ["champ.meet"] },
          roll: { dv: 15 },
          says: on({
            trainer: `There is one bet against ${champ.first} that is bigger than all of the others put together. There is no name. There is an address, the gym’s, and a little drawing of a hat.`,
            wired: `${other.first} has a page to ${other.self}. It is not wages. It is hire: so much a night, and so much for “the boy”, and a line at the bottom for “repairs to face”. Next to the boy it says “row 3”.`,
            dying: `Nobody has bet on who will win. They have all bet on how many. The numbers go up to forty. In the margin there is a list of seats that are not to be sold, for friends, and none of them is nearer than the back wall.`,
          }),
          note: on({
            trainer: `Somebody at the gym has bet more against ${champ.first} than everybody else together.`,
            wired: `The black book has ${other.first} down as hired by the night, along with a “boy” in row three.`,
            dying: `Nobody in the black book has bet on who wins. They have bet on how many will die.`,
          }),
          hint: `There is a small black book on ${bank.name}’s table, and ${bank.he} does put it down to eat.`,
        },
        ...on<StoryStep[]>({
          trainer: [
            {
              id: "old.owns",
              what: `have ${old.first} tell ${champ.first} ${old.self}`,
              at: "gym",
              with: "old",
              needs: { all: ["old.talks"], not: ["end"] },
              roll: { resists: true },
              says: `${champ.first} goes on hitting the bag all the way through it. Then ${champ.he} stops it with one hand. ${champ.He} asks how much the roof was. ${champ.He} would have gone down for that, ${champ.he} says, if ${old.first} had only asked. Now ${champ.he} is going to have to win.`,
              note: `${champ.first} knows about ${old.first}. ${champ.He} means to win.`,
            },
          ],
          wired: [],
          dying: [
            {
              id: "other.wired",
              what: `have the thing in ${other.first}’s chest made safe`,
              at: "clinic",
              with: "other",
              needs: { all: ["other.seen"], not: ["end"] },
              roll: { dv: 15 },
              says: `The nurse holds the lamp. It is one small snip, between one beat and the next, with ${other.first} counting out loud for them in a voice nobody there has heard before. “Three,” ${other.he} says. “Four.” Then ${other.he} asks if the money will still go to his girl. The nurse says that she would like to see them try and stop it.`,
              note: `The charge in ${other.first}’s chest has been cut. ${bank.first} does not know.`,
            },
          ],
        }),
        {
          id: "end.back",
          what: `get ${champ.first} out of the back of the pit before anybody counts to ten`,
          at: "pit",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `They are halfway up the ramp when somebody turns the lights on. ${champ.first} takes one more on the way out, for both of them, and does not let go of the player’s sleeve.`,
          },
          says: `There is a ramp that they bring the sawdust down. Nobody has ever thought about it, because nobody has ever been carried out of there who was in a hurry. ${champ.first} weighs a great deal, and says sorry for it all the way up.`,
          note: `You got ${champ.first} out by the sawdust ramp.`,
          hint: `They bring sawdust into the pit by the back, down a ramp.`,
        },
        {
          id: "take.even",
          what: on({
            trainer: `see that ${old.first} keeps the gym`,
            wired: `take ${other.first} to somebody who can cut the wire`,
            dying: `take the bag on the chain, and give it to ${other.first}’s girl`,
          }),
          at: on({ trainer: "gym", wired: "clinic", dying: "clinic" }),
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            trainer: `${champ.first} puts the deeds back on their nail ${champ.self}, over the pale square. It is crooked. ${old.first} looks at it for a long time, and does not dare put it straight.`,
            wired: `It takes until morning. When the last bit comes out ${other.first} makes a noise, and it is a word, and then there is no stopping ${other.him}. ${other.He} has got four years of things to say. The nurse pulls up a chair.`,
            dying: `She is nine, and very serious, and signs for it with her whole name. ${other.first} has written her a letter, in very small pencil. ${other.He} got to give it to her ${other.self}, with four days to spare.`,
          }),
          ends: "even",
        },
        {
          id: "take.bag",
          what: `take the bag of money for yourself, and leave them to it`,
          at: "pit",
          needs: { all: ["got"] },
          final: true,
          says: `It is heavier than it looks. Four hundred people have put their rent in there. Nobody stops the player. They have all just seen what happens.`,
          ends: "bag",
        },
      ],
      events: [
        {
          id: "end",
          at: "pit",
          when: { all: ["trail"], not: ["end.back"] },
          is:
            `The crowd is on its feet. ${champ.first} has won three rounds and is not looking at anybody. In the ${round} ${champ.he} is supposed to go down, and ` +
            on({
              trainer: `${champ.he} does not. ${old.first} has gone white under the hat. ${crew.how} ${crew.boss.name} unlocks the gate and steps into the sawdust, and says that there seems to have been a misunderstanding.`,
              wired: `${champ.he} does. ${other.first} should stop there. ${other.first}’s face is wet, and ${other.his} fists go on going up and down. ${crew.how} ${crew.boss.name} has come down to stand in front of the third row, where a boy with a deck is eating nuts.`,
              dying: `the lights go white. ${other.first} has got hold of ${champ.first}, very gently, like somebody dancing, and is not letting go. “Sorry,” ${other.he} says. ${crew.how} ${crew.boss.name} locks the gate, from the outside.`,
            }),
          threat: { who: "crew.1", over: `coming over the rail for ${champ.first}` },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: truth === "trainer" ? "beat" : "kill",
          crowd: "packed",
          at: "pit",
          beside: [{ who: "champ" }],
          plan: {
            as: { champ: "bruiser" },
            goal: [
              on<PlannedGoal>({
                trainer: {
                  kind: "catch",
                  who: "crew.1",
                  says: `Do not let ${crew.boss.first} get away with everybody’s money`,
                  met: `The chain broke. It rained small notes for some time. ${old.first} sat on the edge of the ring with ${old.his} hat in ${old.his} hands and let them land on ${old.him}.`,
                  missed: `${crew.boss.first} got out with the bag. Four hundred people would like a word with ${bank.first}.`,
                },
                wired: {
                  kind: "work",
                  rounds: 6,
                  work: {
                    need: 3,
                    name: "the deck in row three",
                    breaks: true,
                    near: ["speaker", "console", "terminal", "junction-box", "cabinet"],
                  },
                  says: `Cut the wire to ${other.first}`,
                  met: `${other.first} stopped with one fist in the air. It opened. Then ${other.he} sat down in the sawdust, all seven feet of ${other.him}, and put ${other.his} arms round ${champ.first}’s knees.`,
                  broke: `The deck went up with a bang and a smell of nuts. ${other.first} dropped like a curtain, and lay there laughing.`,
                  missed: `They never got the wire. ${champ.first} had to hold ${other.him} down until the battery went. They were both crying by then.`,
                },
                dying: {
                  kind: "hold",
                  rounds: 5,
                  guard: "champ",
                  says: `Keep them off ${champ.first} and ${other.first} until the gate gives`,
                  met: `The gate came off in the end. It was the crowd that did it: they had worked out where they were sitting.`,
                  hurt: `${champ.first} was hurt, badly, and would not let go of ${other.first}’s hand.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "even",
          title: on({ trainer: "Twenty", wired: "Four years of talk", dying: "Her whole name" }),
          over: on({
            trainer: `${champ.first} has twenty wins, and ${old.first} has the gym.`,
            wired: `${other.first} is ${other.his} own again.`,
            dying: `The money went where they had said it would.`,
          }),
          after: on({
            trainer: [
              is(
                `They do not talk about it. ${old.first} binds ${champ.his} hands every morning, and takes twice as long over it as ${old.he} used to.`,
              ),
              is(`The roof has been mended. ${champ.first} did it. It leaks.`),
            ],
            wired: [
              is(
                `${other.first} talks to everybody, about everything. ${other.He} and ${champ.first} are opening a café, and neither of them can cook.`,
              ),
              is(
                `Row three has been roped off. Somebody put a bag of nuts on the seat, and nobody will touch it.`,
              ),
            ],
            dying: [
              is(
                `${other.first} died on a Thursday, in a bed, with ${champ.first} on one side and the girl on the other. Nothing else happened at all.`,
              ),
              is(`${bank.first} had to give nine cities their money back.`),
            ],
          }),
          pay: share(
            1,
            `${champ.first} had put it on ${champ.self}, and it paid. ${champ.He} gave you all of it.`,
          ),
          broker: 2,
          keeps: [
            { who: "champ", by: 4, is: "Fights in the pit. You came over the rail." },
            ...those(
              truth === "wired" && {
                who: "other",
                by: 4,
                is: "You read what my finger was saying.",
              },
            ),
          ],
          leaves: [
            {
              key: "tale_bank",
              title: "Asked after by name",
              summary: `${bank.name}, who owned a pit until lately, has been asking what you weigh.`,
              who: "bank",
              days: 6,
            },
          ],
          news: on({
            trainer: [
              {
                headline: "It rained money",
                deck: "Four hundred people went home from a condemned building with more than they had come with, and no idea why.",
              },
            ],
            wired: [
              {
                headline: "Chrome giant sits down",
                deck: "The unbeaten fighter let go of an opponent, said “finally”, and has not stopped talking since.",
              },
            ],
            dying: [
              {
                headline: "Fight stopped",
                deck: "Nine cities are asking for their money back. A girl of nine has signed for hers.",
              },
            ],
          }),
        },
        {
          id: "bag",
          title: "House money",
          over: `You took the bag.`,
          after: [
            is(
              `Four hundred people know what you look like. Most of them know how you fight, too, which is why it has only been looks.`,
            ),
            is(
              on({
                trainer: `The gym is a car wash now. ${champ.first} has a job on the door of something.`,
                wired: `${other.first} was hired out again by the end of the month. ${other.His} finger still moves.`,
                dying: `Nobody could find the money that ${other.first}’s girl had been promised. ${champ.first} sells ${champ.his} trophies, one at a time, and sends her that.`,
              }),
            ),
          ],
          pay: share(2.25, `There was a great deal in it, in very small notes.`),
          broker: -1,
          keeps: [{ who: "champ", by: -4, is: "You took the bag." }],
        },
        {
          id: "late",
          title: "The long count",
          over: `The fight went on without you.`,
          after: [
            is(
              on({
                trainer: `${champ.first} went down in the ${round}. ${champ.He} has nineteen and one. ${old.first} bought ${champ.him} a new robe, and cannot look at it.`,
                wired: `${champ.first} went down in the ${round}, and it did not stop. They have two more giants now. One of them used to be ${champ.first}.`,
                dying: `They had bet on how many. It was thirty-one.`,
              }),
            ),
          ],
          pay: nothing,
          broker: -2,
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
