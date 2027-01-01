/** Somebody who has to be alive on Thursday. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "leak" | "paid" | "found";

export const WITNESS: Plot = {
  id: "witness",
  truths: ["leak", "paid", "found"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const law = d.who("law", { as: "suit" });
    const wit = d.who("wit", { as: d.pick(["cook", "courier", "clubber"] as const) });
    const clerk = d.who("clerk", { as: "office" });
    const held = d.who("held", { as: "tough" });
    const crew = d.crew(["tygers", "valentinos", "maelstrom", "sixth"]);
    const safe = d.place("home");
    const office = d.place("office");
    const bar = d.place("meet");
    const away = d.place("village");
    const day = d.pick(["Thursday", "Friday", "Monday"]);
    const knock =
      `${crew.how} ${crew.boss.name} knocks, which is polite. ` +
      on({
        leak: `“Only checking the address,” ${crew.boss.he} says, through the wood. “For the form.”`,
        paid: `“Nobody wants to hurt ${wit.first},” says somebody behind ${crew.boss.him}. “We only want ${wit.him} to stop.” But ${crew.boss.first} does not want ${wit.him} to stop. ${crew.boss.first} looks at the player over their heads, and very slightly shakes ${crew.boss.his} own. ${crew.boss.He} cannot have ${wit.first} talking to anybody now.`,
        found: `“Jun’s in the car,” ${crew.boss.he} says, through the wood. “We thought that would be kinder.” Behind the player ${wit.first} makes a very small sound.`,
      });
    return {
      title: d.pick([`Alive on ${day}`, "The Quiet Room", "Nobody Knocks Twice"]),
      crew,
      details: { hearing: day },
      mid: ["wit.sat", "phone.checked", "clerk.asked", "bar.heard", "held.seen"],
      main: ["end", "end.away", "end.back"],
      left: `There was a hearing on ${day}. It took four minutes, since there was nobody to speak at it.`,
      gift: {
        asks: "Word is you’re looking after a witness. Can we talk off the record?",
        says: on({
          leak: `They used to clean ${law.first}’s building. Somebody in there makes a call from the stairs every night at eight, and it is not to their mother.`,
          paid: `They saw ${wit.first} last week, buying a coat. A good one. Cash.`,
          found: `They know ${crew.name}, and one of them has been going about like a ghost for a month. Had somebody, they say, and the somebody ran.`,
        }),
        note: on({
          leak: `Somebody in ${law.first}’s office makes a call from the stairs every night at eight.`,
          paid: `${wit.first} has had money lately, in cash.`,
          found: `One of ${crew.name} was in love with somebody who ran.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a lawyer with one witness and no budget",
        client: law,
        org: "the public counsel’s office",
        pitch: `“${law.name}, public counsel, which means that ${law.he} buys ${law.his} own pencils. ${law.He}’s got one witness, ${wit.name}, who saw ${held.name} of ${crew.name} kill somebody in a kitchen doorway. The hearing’s on ${day}. ${law.He}’s moved ${wit.him} twice, and both times somebody’s come knocking inside the day. The police say it’s not a priority. So it’s you. Keep ${wit.him} breathing until ${day}. ${d.pays}, out of something called a sundries account.”`,
        ask: `Keep ${wit.name} alive until the hearing on ${day}`,
        risk: `${capital(crew.name)}, who have found ${wit.first} twice already.`,
        spot: "safe",
      },
      days: { most: 3, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `It is ${day}, and ${wit.first} is alive. The hearing is waiting.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            leak: `You know how they keep finding ${wit.first}. They will come once more. Choose where to be when they do.`,
            paid: `You know what ${wit.first} is going to say, and who has paid for it. Somebody will still come. Choose where to be when they do.`,
            found: `You know who tells them where ${wit.first} is. They will come once more. Choose where to be when they do.`,
          }),
        },
        {
          when: { all: ["wit.meet"] },
          is: `Keep ${wit.first} alive, and find out how they keep finding ${wit.him}.`,
        },
        { is: `${wit.name} is in a safe house, with a chair against the door.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              ["wit.sat", "phone.checked", "clerk.asked", "bar.heard", "held.seen", "knows.friend"],
            ],
          },
          note: on({
            leak: `Put together: ${clerk.first}, in ${law.first}’s own office, rings ${crew.name} with every new address.`,
            paid: `Put together: ${wit.first} was never in that doorway. ${crew.boss.first} is paying ${wit.him} to put ${held.first} away, and take ${held.his} chair. And it is ${held.first}’s friends who keep knocking.`,
            found: `Put together: ${wit.first} has been ringing one of ${crew.name}, every night, just to listen to them say hello. ${wit.He} does not want to be saved from everybody.`,
          }),
        },
      ],
      people: [
        wit.plays({
          card: `Has to be alive on ${day}`,
          is: `the witness: worked nights at a restaurant until a month ago, talks when nervous, cooks when very nervous, and has cooked everything in the flat`,
          wants: on({
            leak: "to go back to work",
            paid: `for it to be ${day}, and then for it to be over`,
            found: "to be asked about anything but the doorway",
          }),
          front: [
            {
              when: { any: ["wit.owns"] },
              is: `${wit.He} has stopped cooking. ${wit.He} sits still, and says what ${wit.he} means, a few words at a time.`,
            },
            {
              is: on({
                leak: `${wit.He} jumps at the lift. ${wit.He} tells it the same way every time, all out of order, with the smell of the bins in it.`,
                paid: `${wit.He} tells it beautifully. It is word for word the same every time, with a pause in the same place.`,
                found: `${wit.He} is not nearly as frightened as ${wit.he} ought to be. ${wit.He} has asked for a flat with a window on the street, twice.`,
              }),
            },
          ],
          where: [{ spot: "safe", as: "At the stove, with every ring lit" }],
          phone: { all: ["wit.meet"] },
        }),
        law.plays({
          card: "Public counsel. Hired you",
          is: `a public lawyer with a stack of files held shut with a shoelace, who has lost to ${crew.name} four times, and can recite all four`,
          wants: "to win one",
          front: [
            {
              is: `${law.He} eats standing up. ${law.He} trusts everybody in the office, since there are only two of them and ${law.he} cannot afford not to.`,
            },
          ],
          where: [{ spot: "office" }],
          phone: { all: ["wit.meet"] },
        }),
        clerk.plays({
          card: `Works for ${law.first}`,
          is: `${law.first}’s clerk: neat, helpful, does the work of six, and has filled in every form that moves ${wit.first} from one place to another`,
          wants: on({
            leak: "it to stop ringing",
            paid: `somebody to read page nine`,
            found: `somebody to look at the phone bill`,
          }),
          nerve: "soft",
          front: [
            {
              is: on({
                leak: `${clerk.He} knocks over a cup when the phone goes. There is a photograph of an old man on the desk, and ${clerk.he} has turned it so that nobody can see it but ${clerk.him}.`,
                paid: `${clerk.He} has a file with a pink slip sticking out of page nine, and moves it nearer the player, and nearer, without saying anything.`,
                found: `${clerk.He} is worried about the bills for the safe house. ${clerk.He} says that somebody is running up the phone, every night at the same time, for two minutes.`,
              }),
            },
          ],
          where: [{ spot: "office", as: "Behind a wall of files" }],
          phone: { any: ["clerk.asked"] },
        }),
        held.plays({
          card: `Of ${crew.name}. Said to have done it`,
          is: `the one who is going to be tried for it: enormous, slow, exact, and on the end of a tag that lets ${held.him} go as far as one bar and back`,
          wants: on({
            leak: "to be left to finish a game of dominoes",
            paid: `to know who hates ${held.him} that much`,
            found: "it done with, one way or the other",
          }),
          kind: "enforcer",
          front: [
            {
              is: on({
                leak: `${held.He} does not say that ${held.he} did not do it. ${held.He} asks if ${wit.first} is eating.`,
                paid: `${held.He} has read the statement, ${held.he} says. It is very good. There is only the one thing wrong with it.`,
                found: `${held.He} says that ${held.he} did it, and would again, and who it was. ${held.He} says that nobody is going to touch ${wit.first} while one of theirs still sets a place for ${wit.him}.`,
              }),
            },
          ],
          where: [{ spot: "bar", as: "At the back, over dominoes, with a tag on one ankle" }],
        }),
        ...crew.people(
          [
            { when: { any: ["end"], not: ["got"] }, spot: "safe" },
            { when: { any: ["end.away"], not: ["got"] }, spot: "away" },
          ],
          on({
            leak: `no hearing on ${day}`,
            paid: `${wit.first} not to say it`,
            found: `${wit.first} not to say it, or anything, ever`,
          }),
          on({
            leak: `${crew.boss.He} has the address written on a pink slip, in a very neat hand.`,
            paid: `${crew.boss.He} says that ${wit.first} is a liar, and that they only want to talk about it.`,
            found: `${crew.boss.He} keeps looking at one of the others, who is looking at ${wit.first}.`,
          }),
        ),
      ],
      spots: [
        {
          id: "safe",
          name: "The safe house",
          placeKey: safe,
          room: d.room("the safe house", "flat", ["kitchen", "table", "sofa", "screen"]),
          why: `${wit.name} is hidden here, on the ninth floor.`,
          now: [
            is(
              `A borrowed flat with somebody else’s pictures. Every surface has a dish on it, with a plate on top. There is a chair against the door, and a knife under the cushion of the chair.`,
              { not: ["got"] },
            ),
            is(`The chair has been put back at the table. Somebody has laid three places.`, {
              all: ["got"],
            }),
          ],
        },
        {
          id: "office",
          name: `${law.first}’s office`,
          placeKey: office,
          open: { all: ["wit.meet"] },
          why: `${law.name} works here, and so does the only other person who knows where ${wit.first} is.`,
          now: [
            is(
              `Two desks and four hundred files. There is a bucket under the leak, and a file under the bucket.`,
            ),
          ],
        },
        {
          id: "bar",
          name: `Where ${crew.name} drink`,
          placeKey: bar,
          open: { all: ["wit.meet"] },
          why: `${capital(crew.name)} drink here, and ${held.name} is allowed to come this far and no further.`,
          now: [
            is(
              `They have the back half of the room. Nobody has ever told anybody else so. At one small table somebody has laid a place, with a napkin, and there is nobody at it.`,
            ),
          ],
        },
        {
          id: "away",
          name: "Somewhere out of the way",
          placeKey: away,
          open: { all: ["wit.meet"] },
          why: `It is quiet out here, and nobody has filled in a form about it.`,
          now: [
            is(
              `A few houses, a dog, a well. You would see anybody coming for a mile, and they would see you.`,
            ),
          ],
        },
      ],
      steps: [
        {
          id: "wit.meet",
          what: `get ${wit.first} to take the chair away from the door`,
          at: "safe",
          with: "wit",
          says: `${wit.first} puts a plate in the player’s hands before the door is shut. It was the back door of the kitchen, a month ago, and ${held.name} was in it, and somebody else was on the ground. They have moved ${wit.him} twice since. Both times ${crew.name} were on the stairs by night. ${law.name} fills in the form and ${clerk.name} takes it round. Nobody else is told. ${wit.first} has worked it out: it is either one of them, or it is the food. ${wit.He} laughs. ${wit.He} asks if it needs salt.`,
          note: `${wit.first} saw ${held.name} in the kitchen doorway. Only ${law.name} and the clerk, ${clerk.name}, know where ${wit.he} is kept, and ${crew.name} have come both times.`,
        },
        {
          id: "wit.sat",
          what: `sit up the night with ${wit.first}`,
          at: "safe",
          with: "wit",
          needs: { all: ["wit.meet"], not: ["end", "end.away"] },
          says: on({
            leak: `${wit.He} cannot sleep, and tells it again, a different way round. The dead one had been washing up beside ${wit.him} for two years, and was called Osei, and sang. Nobody ever asks about that part. At eight o’clock, on the dot, there had been a knock and a voice through the door: just checking the address, love, for the form.`,
            paid: `They play cards. ${wit.first} loses, and says that ${wit.he} always does, and then that it doesn’t matter anymore. ${wit.He} is wearing a very good coat, indoors. Around four the player asks which way the kitchen door opens. ${wit.He} thinks about it for a good deal too long.`,
            found: `At midnight ${wit.he} takes the agent into the bathroom and runs the tap. Under the water somebody says hello, and hello, and who is this? ${wit.He} does not say a word. ${wit.He} listens until they hang up. ${wit.He} comes out with a wet face and says that the pipes are noisy.`,
          }),
          note: on({
            leak: `Somebody rang the bell and asked ${wit.first} to confirm the address “for the form”.`,
            paid: `${wit.first} does not know which way the kitchen door opens. ${wit.He} has a very good coat.`,
            found: `${wit.first} rings somebody at midnight, and only listens.`,
          }),
          hint: `${wit.first} is awake all night. So far nobody has sat up with ${wit.him}.`,
        },
        {
          id: "phone.checked",
          gain: "evidence",
          what: `go over the flat, and ${wit.first}’s agent`,
          at: "safe",
          needs: { all: ["wit.meet"], not: ["end", "end.away"] },
          roll: { dv: 13 },
          says: on({
            leak: `The flat is clean, and so is the agent. There is nothing here that could tell anybody anything. What there is, under the mat, is the carbon of a form. Address, floor, which window. It is in triplicate, and somebody has had the third copy.`,
            paid: `The lining of the coat has been sewn up again by somebody in a hurry. Inside there are two thousand eddies, and a sheet of paper, typed. “I was putting out the bins. I heard a shout. (PAUSE.)” It is ${wit.first}’s statement, and it is dated the day before it happened.`,
            found: `There is one number on the agent, forty calls to it, all at midnight, and none of them over two minutes. It has no name. It has a little picture of a pair of hands. It is a number that ${crew.name} use.`,
          }),
          note: on({
            leak: `The forms about ${wit.first} are in triplicate, and one copy always goes missing.`,
            paid: `${wit.first} has two thousand in the lining of ${wit.his} coat, and a statement that was typed the day before the killing.`,
            found: `${wit.first} has rung one of ${crew.name} forty times.`,
          }),
          hint: `Nobody has searched the safe house since they put ${wit.first} in it.`,
        },
        {
          id: "clerk.asked",
          what: `ask ${clerk.first} who has seen the forms`,
          at: "office",
          with: "clerk",
          roll: { resists: true },
          says: on({
            leak: `${clerk.He} puts down the pen, and squares it with the edge of the desk. It is ${clerk.his} father. ${crew.Name} have a man who sits with him in the evenings, and is very kind, and peels him an orange. At eight o’clock ${clerk.he} rings, and says an address, and they put ${clerk.his} father on. ${clerk.He} has been filling in the forms as slowly as ${clerk.he} can.`,
            paid: `“Page nine,” says ${clerk.first}, the moment that the door is shut. It is the doctor’s page. The killing was done by somebody left-handed and not tall. ${held.first} has to turn sideways for a door. ${clerk.He} showed it to ${law.first}. ${law.first} said not to show it to anybody. ${law.He} has lost four.`,
            found: `${clerk.first} has the bill. Every night, at midnight, a number across town. ${clerk.He} rang it. A young voice said, please, is that you? And then, please don’t come back, they’ll make me choose. ${clerk.He} has not put it in the file. ${clerk.He} does not know what you would file it under.`,
          }),
          note: on({
            leak: `${clerk.first} gives them the addresses. ${crew.Name} have somebody sitting with ${clerk.his} father.`,
            paid: `The doctor says that the killer was small and left-handed. ${held.first} is neither. ${law.first} knows.`,
            found: `Somebody in ${crew.name} is begging ${wit.first} not to come back.`,
          }),
          hint: `${clerk.name} fills in every form about ${wit.first}.`,
        },
        {
          id: "bar.heard",
          what: `drink in the front half of the bar, and listen to the back half`,
          at: "bar",
          roll: { dv: 15 },
          says: on({
            leak: `They are laughing about somebody who peels oranges. He has got through a crate of them. It is the easiest money he ever made, he says, and the old boy is good company. “Eight o’clock,” somebody says, and they all look at the clock, and hold up their glasses to it.`,
            paid: `They are split. You can see it, there is a gap along the bench. Half of them are ${held.first}’s and half of them are ${crew.boss.first}’s. ${crew.boss.first} is saying what a pity it is. ${crew.boss.He} is paying for everybody. ${crew.boss.He} is lighting ${crew.boss.his} cigarettes with ${crew.boss.his} left hand.`,
            found: `There is one of them who does not drink. The others leave a space. Every so often somebody puts a hand on that one’s shoulder, and takes it away. “When we find ${wit.first},” says ${crew.boss.first}, “you can wait in the car.” There is no answer at all.`,
          }),
          note: on({
            leak: `${crew.Name} have somebody who peels oranges for an old man, until eight o’clock.`,
            paid: `${crew.Name} are split down the middle. ${crew.boss.first} is left-handed.`,
            found: `One of ${crew.name} is grieving for ${wit.first}, and has been told to wait in the car.`,
          }),
          hint: `${capital(crew.name)} drink in one place, and talk while they do it.`,
        },
        {
          id: "held.seen",
          what: `sit down across the dominoes from ${held.first}`,
          at: "bar",
          with: "held",
          says: on({
            leak: `${held.first} puts down a double six. ${held.He} did it. The one in the doorway had been selling to children. ${held.He} will say so on ${day}, if anybody asks ${held.him}, and take what comes. It is the others who are nervous. They think that ${held.he} might say who sold it to him in the first place.`,
            paid: `${held.first} was here. Forty people saw ${held.him}, and not one of them will say so, because ${crew.boss.first} has asked them not to. ${held.He} lays a tile. “${wit.first} says I ran,” ${held.he} says. ${held.He} pulls up a trouser leg. It is an old, cheap, stiff one, from the hip down. ${held.He} has not run anywhere for nine years.`,
            found: `“That kid saw me,” says ${held.first}, “because that kid was waiting at the back door for one of ours. Every night. With a covered dish.” ${held.He} thinks about a tile, and does not play it. “You think that I want them killing each other over me?”`,
          }),
          note: on({
            leak: `${held.first} did it, and will say so. It is the rest of ${crew.name} who do not want it to come to a hearing.`,
            paid: `${held.first} was in the bar that night, and could not have run from anywhere.`,
            found: `${wit.first} was at the back door to meet one of ${crew.name}, as ${wit.he} did every night.`,
          }),
          hint: `${held.name} is allowed as far as one bar, and is always there.`,
        },
        ...on<StoryStep[]>({
          leak: [
            {
              id: "wit.owns",
              what: `get ${clerk.first}’s father out of there before eight o’clock`,
              at: "office",
              with: "clerk",
              needs: {
                any: ["clerk.asked", "bar.heard"],
                all: ["trail"],
                not: ["end", "end.away"],
              },
              roll: { dv: 13 },
              says: `The man with the oranges is reading aloud when the lights go out. By the time that he has found the switch there is an empty chair and a draft. The old man wants to know if the player likes the seaside. At eight ${clerk.first} makes the call. ${clerk.He} gives an address across the river, a bakery, in a very steady voice.`,
              note: `${clerk.first}’s father is safe, and ${clerk.first} has sent half of them to a bakery across the river.`,
            },
          ],
          paid: [
            {
              id: "wit.owns",
              what: `put the typed page in front of ${wit.first}`,
              at: "safe",
              with: "wit",
              needs: { all: ["phone.checked"], not: ["end", "end.away"] },
              roll: { resists: true },
              says: `${wit.He} reads it as if somebody else had written it, and somebody else had. It was two thousand, and two more after, and ${wit.his} mother’s rent. ${crew.boss.first} had it typed out already. ${wit.He} was on a bus that night. ${wit.He} has been frightened of the wrong people the whole time. ${wit.He} takes the coat off.`,
              note: `${wit.first} was on a bus. ${crew.boss.first} wrote the statement, and paid for it.`,
            },
          ],
          found: [
            {
              id: "wit.owns",
              what: `ask ${wit.first} who is on the other end at midnight`,
              at: "safe",
              with: "wit",
              needs: {
                any: ["phone.checked", "clerk.asked", "bar.heard", "held.seen", "wit.sat"],
                not: ["end", "end.away"],
              },
              says: `${wit.He} turns off all the rings, one by one. They are called Jun, and they drive for ${crew.name}, and were going to stop. ${wit.first} only wanted to hear them say hello. ${wit.He} never said where ${wit.he} was. But Jun has heard the lift, and the bells of that church, and somebody has been listening on the line. ${wit.first} will say what ${wit.he} saw. ${wit.He} just wants Jun not to be in the car when it happens.`,
              note: `Whoever ${wit.first} rings is called Jun, drives for ${crew.name}, and does not want to choose.`,
            },
          ],
        }),
        {
          id: "stand.here",
          what: `stay put in the safe house, and be ready for them`,
          at: "safe",
          needs: { all: ["trail"], not: ["end", "end.away", "end.back", "stand.away"] },
          says: `They turn the table on its side. ${wit.first} takes everything off the stove, and then puts one pan back, full of oil, and lights it, and looks quite pleased with ${wit.self}.`,
          note: `You and ${wit.first} are staying put. They will be here tonight.`,
          hint: `They will come for ${wit.first} once more before ${day}. You could choose where.`,
        },
        {
          id: "stand.away",
          what: `take ${wit.first} somewhere that is on no form at all, and wait there`,
          at: "away",
          needs: { all: ["trail"], not: ["end", "end.away", "end.back", "stand.here"] },
          says: `It takes two buses and a farm cart. ${wit.first} has never seen so much sky, and does not like it. By dark somebody has lent them a kitchen, and there is a pot on. Then the dog lifts its head.`,
          note: `You took ${wit.first} out of the city. There are fewer of them who could be spared to come so far.`,
        },
        {
          id: "end.back",
          what: `get ${wit.first} back out of the bar’s back room before the hearing`,
          at: "bar",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It is untidy, and somebody goes through a window, and it is the player. But ${wit.first} is standing in the street, in one shoe.`,
          },
          says: `They have not made up their minds, which is the only reason that ${wit.he} is alive. ${held.first} gets up from the dominoes, slowly, and goes and stands in the doorway of the back room, facing in. There is no getting past ${held.him}. There is a good deal of room to get out behind.`,
          note: `You got ${wit.first} back, with some help from ${held.first}.`,
          hint: `${held.name} does not care for how this is being done.`,
        },
        {
          id: "say.it",
          what: on({
            leak: `walk ${wit.first} in to the hearing`,
            paid: `walk ${wit.first} in to say who wrote it`,
            found: `walk ${wit.first} in to the hearing, and have a car waiting after`,
          }),
          at: "office",
          with: "law",
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            leak: `It takes nine minutes. ${wit.He} tells it all out of order, with the bins in it, and the singing. Nobody who hears it could think that it was made up. ${held.first} nods all the way through. ${law.first} forgets to sit down afterward.`,
            paid: `${law.first} goes white, and then red, and then very slowly takes the shoelace off the file. ${law.He} has page nine in ${law.his} own drawer. When they get to the pause ${wit.first} does not pause. ${wit.He} points. ${crew.boss.first} has a pen in ${crew.boss.his} left hand.`,
            found: `${wit.first} says it in six sentences, looking at a door at the back. When ${wit.he} has done it opens, and somebody is there with their hands in their pockets, and no jacket on that would tell you who they work for. There is a full tank, and two covered dishes on the back seat.`,
          }),
          ends: "heard",
        },
        {
          id: "say.nothing",
          what: on({
            leak: `put ${wit.first} on a bus instead, and let ${held.first} go`,
            paid: `let ${wit.first} say it as it was typed`,
            found: `put ${wit.first} on a bus instead, and say nothing to anybody`,
          }),
          at: "safe",
          with: "wit",
          needs: { all: ["got"] },
          final: true,
          says: on({
            leak: `${wit.first} washes up first. All of it, every dish. ${wit.He} asks twice if it is really all right. ${wit.He} waves from the back window until the bus has gone round the corner.`,
            paid: `It is a lovely piece of work, pause and all. ${held.first} listens with ${held.his} head on one side. Once, near the end, ${held.he} looks at the player, not angrily, and pulls the trouser leg down over the stiff one.`,
            found: `There is somebody else on the bus. They do not sit together, not at first. The player sees one of them, through the back window, hold out a covered dish.`,
          }),
          ends: "unsaid",
        },
      ],
      events: [
        {
          id: "end",
          at: "safe",
          when: { all: ["stand.here"], not: ["end.back"] },
          is: `The lift comes up. It stops at the ninth floor, and nobody gets out of it. That is because they have all come by the stairs. ${knock}`,
          threat: { who: "crew.1", over: `keeping ${wit.first} from them` },
          fight: "end",
        },
        {
          id: "end.away",
          at: "away",
          when: { all: ["stand.away"], not: ["end.back"] },
          is: `The dog barks, and then stops barking. A car has pulled up a long way short, with its lights off. ${knock}`,
          threat: { who: "crew.1", over: `keeping ${wit.first} from them` },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: [
            ...everybody(crew).slice(0, -1),
            ...everybody(crew)
              .slice(-1)
              .map((w) => ({ ...w, when: { not: ["stand.away"] } })),
          ],
          wants: "kill",
          crowd: "empty",
          beside: [{ who: "wit" }],
          plan: {
            as: { wit: "minded" },
            goal: [
              {
                when: { all: ["stand.away"] },
                ...on<PlannedGoal>({
                  leak: {
                    kind: "out",
                    guard: "wit",
                    says: `Get ${wit.first} away from here`,
                    met: `${wit.first} came out of there at a dead run, with the pot.`,
                    hurt: `${wit.first} was hurt, and would not let go of the pot.`,
                  },
                  paid: {
                    kind: "out",
                    guard: "wit",
                    says: `Get ${wit.first} away from here`,
                    met: `${wit.first} came out of there at a dead run. The good coat is still on its hook.`,
                    hurt: `${wit.first} was hurt. ${wit.He} said that it served ${wit.him} right.`,
                  },
                  found: {
                    kind: "out",
                    guard: "wit",
                    says: `Get ${wit.first} away from here`,
                    met: `There was a car across the road with its engine running and all its doors open. Jun was at the wheel, crying, and did not ask where to.`,
                    hurt: `${wit.first} was hurt. Jun drove.`,
                  },
                }),
              },
              on<PlannedGoal>({
                leak: {
                  kind: "hold",
                  rounds: 5,
                  guard: "wit",
                  says: `Keep ${wit.first} alive until help comes up the stairs`,
                  met: `Everybody on the ninth floor had been eating ${wit.first}’s cooking for a week. They came out on the landing with whatever they had. Most of it was plates.`,
                  hurt: `${wit.first} was hurt, and is still talking.`,
                },
                paid: {
                  kind: "hold",
                  rounds: 5,
                  guard: "wit",
                  says: `Keep ${wit.first} alive until help comes up the stairs`,
                  met: `It was the other half of them who came up the stairs in the end. They had been told about the typing. They did not look at the player. They took ${crew.boss.first} by the elbows.`,
                  hurt: `${wit.first} was hurt. ${wit.He} said that it served ${wit.him} right.`,
                },
                found: {
                  kind: "hold",
                  rounds: 5,
                  guard: "wit",
                  says: `Keep ${wit.first} alive until help comes up the stairs`,
                  met: `Somebody leaned on a car horn in the street, and did not stop. Every window on nine floors lit up. It was Jun.`,
                  hurt: `${wit.first} was hurt. Somebody ran up nine floors to hold ${wit.his} hand.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "heard",
          title: on({ leak: "All out of order", paid: "Page nine", found: "Six sentences" }),
          over: on({
            leak: `${law.first} won one.`,
            paid: `The right one is going to answer for it.`,
            found: `${wit.first} said it, and got away.`,
          }),
          after: on({
            leak: [
              is(
                `${law.first} has had it framed, all nine minutes. ${clerk.first}’s father is living over the office. He has gone off oranges.`,
              ),
              is(
                `${wit.first} is back at work. Somebody else has the washing up. They do not sing, but they are learning.`,
              ),
            ],
            paid: [
              is(
                `${held.first} still has the tag on. ${held.He} says that ${held.he} has got used to it. Nobody has sat in ${held.his} chair.`,
              ),
              is(
                `${law.first} has lost five now, by ${law.his} own count, and says that it was the best one.`,
              ),
            ],
            found: [
              is(
                `There was a postcard, to nobody in particular, care of ${law.first}. It has a picture of a restaurant on it, with two chairs outside.`,
              ),
              is(`${held.first} got twelve years, and has started a dominoes league.`),
            ],
          }),
          pay: share(1, `The sundries account paid, all of it, in three installments on one day.`),
          broker: 2,
          keeps: [
            {
              who: "law",
              by: 4,
              is: "Public counsel. Buys their own pencils, and would lend you one.",
            },
            { who: "wit", by: 3, is: "Cooks when nervous. You ate it." },
            ...those(
              truth === "leak" && {
                when: { all: ["wit.owns"] },
                who: "clerk",
                by: 3,
                is: "You went and got my father.",
              },
            ),
            ...those(
              truth === "paid" && {
                who: "held",
                by: 3,
                is: "Plays dominoes, and owes you a chair.",
              },
            ),
          ],
          news: on({
            leak: [
              {
                headline: "Public counsel wins one",
                deck: "The court heard about a killing in a doorway, in no particular order, and believed it.",
              },
            ],
            paid: [
              {
                headline: "Witness names the author",
                deck: "The statement was typed the day before the killing, by the killer, with stage directions.",
              },
            ],
            found: [
              {
                headline: "Witness gone before the ink dried",
                deck: "Six sentences, and a car with a full tank.",
              },
            ],
          }),
        },
        {
          id: "unsaid",
          title: on({ leak: "Every dish", paid: "(PAUSE.)", found: "Not at first" }),
          over: on({
            leak: `There was no hearing.`,
            paid: `It went just as it was typed.`,
            found: `There was no hearing.`,
          }),
          after: on({
            leak: [
              is(
                `${law.first} has lost five now. ${law.He} says that at least this one is still breathing. ${held.first} turned up on ${day} anyway, and sat there, and was sent home.`,
              ),
            ],
            paid: [
              is(
                `${held.first} got twenty years. ${crew.boss.first} has ${held.his} chair, and has had it covered in something soft.`,
              ),
              is(
                `${wit.first} sent ${wit.his} mother’s rent for the year, and has not been able to cook since.`,
              ),
            ],
            found: [
              is(
                `${law.first} has lost five now. Somebody sent ${law.him} a very good stew, by courier, with no name on it.`,
              ),
            ],
          }),
          pay: on({
            leak: share(0.5, `The sundries account paid half. There was no hearing.`),
            paid: share(
              1.75,
              `The sundries account paid, and so did ${crew.boss.first}, with ${crew.boss.his} left hand.`,
            ),
            found: share(0.5, `The sundries account paid half. There was no hearing.`),
          }),
          broker: on({ leak: 0, paid: 0, found: 0 }),
          keeps: [
            {
              who: "wit",
              by: on({ leak: 4, paid: -1, found: 5 }),
              is: on({
                leak: "You put me on a bus.",
                paid: "You let me say it.",
                found: "You put us both on a bus.",
              }),
            },
            {
              who: "law",
              by: on({ leak: -2, paid: 1, found: -2 }),
              is: "Public counsel. Has lost five.",
            },
          ],
        },
        {
          id: "late",
          title: "Four minutes",
          over: `There was nobody to speak on ${day}.`,
          after: [
            is(
              `They moved ${wit.first} a third time, with a form. ${law.first} has lost five now. ${law.He} went to the flat afterward to turn the stove off.`,
            ),
          ],
          pay: nothing,
          broker: -2,
          keeps: [{ who: "law", by: -3, is: "I had one witness." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
