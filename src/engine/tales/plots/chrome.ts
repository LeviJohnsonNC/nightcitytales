/** Cheap chrome that has started doing things by itself. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryFight, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, type Plot } from "../tale";

type Truth = "graves" | "recall" | "partner";

export const CHROME: Plot = {
  id: "chrome",
  truths: ["graves", "recall", "partner"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const doc = d.who("doc", { as: "doctor" });
    const hand = d.who("hand", { as: "medic" });
    const sick = d.who("sick", { as: d.pick(["roadcrew", "worker", "bouncer"] as const) });
    const seller = d.who("seller", { as: d.pick(["chromer", "scavver", "tech"] as const) });
    const crew = d.crew(
      on({
        graves: ["scavs", "maelstrom"],
        recall: ["militech", "saka", "kestrel"],
        partner: ["maelstrom", "tygers", "glass"],
      } as const),
    );
    const clinic = d.place("clinic");
    const home = d.place("home");
    const market = d.place("market");
    const end = d.place(on({ graves: "ruin", recall: "office", partner: "stores" } as const));
    const part = d.pick(["arm", "hand"] as const);
    const aPart = part === "arm" ? "an arm" : "a hand";
    const many = d.pick(["nine", "eleven", "fourteen"]);
    return {
      title: d.pick(["Warranty Void", "Somebody Else’s Hands", "The Cheap Ones"]),
      crew,
      details: { part },
      mid: ["sick.shows", "part.opened", "seller.talks", "hand.talks"],
      main: ["end", "end.back"],
      left: `Three more ${part}s went wrong that week, and one of them was driving. People have started sleeping with theirs tied to the bed.`,
      gift: {
        asks: "You taking that clinic job? Step out of earshot of the doc a minute.",
        says: on({
          graves: `They buried somebody in the winter, good chrome and all, and went back with flowers and found the ground soft.`,
          recall: `They know somebody who answers the phones at a chrome maker. All leave has been canceled, and there is a word on the wall of the office, and the word is “amnesty”.`,
          partner: `They had ${aPart} looked at in that clinic once. It was not ${doc.first} who did it, whatever the bill said. It was the other one, at night, and very cheap.`,
        }),
        note: on({
          graves: `People who were buried with good chrome have been dug up.`,
          recall: `One of the big chrome makers is up to something it calls an “amnesty”.`,
          partner: `${hand.first} does work of ${hand.his} own at ${doc.first}’s clinic, at night.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a ripperdoc who is not sleeping",
        client: doc,
        org: "a street clinic",
        pitch: `“${doc.name} fits chrome for people who can’t pay for chrome. Good work, secondhand parts, no questions. In the last ten days ${many} of ${doc.his} patients have come back in with ${aPart} that does things. Opens doors. Writes. One of them woke up with it round somebody’s neck. ${doc.He} wants to know what’s wrong with the parts, and where they came from, and for it to stop. ${d.pays}, and your next fitting at cost.”`,
        ask: `Find out what is wrong with the ${part}s, and put a stop to it`,
        risk: `Somebody has been selling those parts cheap. ${crew.Name} have been seen about.`,
        spot: "clinic",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `It has stopped. ${doc.first} is waiting to hear why, and you can say what you like.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            graves: `They are cutting them out of the dead. Go and see where it is done.`,
            recall: `Somebody is sending them orders. Find the thing that sends, and shut it off.`,
            partner: `${hand.first} has a room somewhere. Go and see what is in it.`,
          }),
        },
        { when: { all: ["doc.meet"] }, is: `Find out what the bad ${part}s have in common.` },
        { is: `${doc.name} is waiting at the clinic.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [2, ["sick.shows", "part.opened", "seller.talks", "hand.talks", "knows.friend"]],
          },
          note: on({
            graves: `Put together: the ${part}s are out of graves, and nobody wiped them first. They are doing what their last owners did. The people who dig work out of a place nobody goes.`,
            recall: `Put together: there is nothing wrong with the ${part}s. Somebody is switching them on from an office, to frighten people into handing them in.`,
            partner: `Put together: ${hand.first} has been putting something of ${hand.his} own into them, for ${crew.name}, from a room by the stores.`,
          }),
        },
      ],
      people: [
        doc.plays({
          card: "Ripperdoc. Hired you",
          is: `a street ripperdoc with steady hands and no sleep, who writes down what people owe and then loses the book`,
          wants: `to be able to say that it is safe, and for it to be true`,
          front: [
            {
              when: { all: ["got"] },
              is: `${doc.He} has washed ${doc.his} hands three times since the player came in.`,
            },
            {
              is: `${doc.He} has ${doc.his} own ${part} off, on the bench, just in case. It is one of the same ones. ${doc.He} is doing everything with the other.`,
            },
          ],
          where: [{ spot: "clinic" }],
          phone: { all: ["doc.meet"] },
        }),
        hand.plays({
          card: `Assists at ${doc.first}’s clinic`,
          is: `${doc.first}’s assistant: quick, clever, underpaid, and does most of the closing up`,
          wants: on({
            graves: `never to have to say who brought the first box in`,
            recall: `to be let have ten minutes with one of them and a scanner`,
            partner: `to be somebody whose name is on the door`,
          }),
          nerve: truth === "partner" ? "hard" : "soft",
          front: [
            {
              when: { any: ["hand.talks"] },
              is: `${hand.He} looks as if ${hand.he} had been sick, and felt better for it.`,
            },
            {
              is: on({
                graves: `${hand.He} will not touch the parts with ${hand.his} bare hands, and says that it is for hygiene, and has never bothered before.`,
                recall: `${hand.He} is waving a homemade aerial about, and says that they all twitch at once. All of them. On the hour. Nobody has time to listen.`,
                partner: `${hand.He} has an answer for everything, and says “we” until something goes wrong and then says “${doc.first}”. ${hand.His} shoes cost more than the operating table.`,
              }),
            },
          ],
          where: [{ spot: "clinic" }],
          phone: { any: ["hand.talks"] },
        }),
        sick.plays({
          card: `Has one of the ${part}s`,
          is: `one of ${doc.first}’s patients: big, gentle, off work, and has tied one ${part} to the radiator with a dressing-gown cord`,
          wants: `to be told that it was not them who did it`,
          nerve: "soft",
          front: [
            {
              is: on({
                graves: `${sick.He} is embarrassed. The ${part} is knitting. It has done most of a sleeve. ${sick.He} does not know how to knit.`,
                recall: `${sick.He} watches the clock. At one minute to the hour ${sick.he} sits on it.`,
                partner: `${sick.He} is lying low. ${sick.He} says that things have gone missing from everywhere ${sick.he} has been this week, and that ${sick.he} woke up with somebody’s watch in it.`,
              }),
            },
          ],
          where: [{ spot: "home", as: "On the floor by the radiator" }],
          phone: { any: ["sick.shows"] },
        }),
        seller.plays({
          card: "Sells parts off a blanket",
          is: `a street seller of secondhand chrome, who has a blanket, a stool and a very good memory for faces`,
          wants: `not to be the last person anybody saw with the box`,
          front: [
            {
              is: `${seller.He} packs up one item at a time while talking, starting from the far end, and is very interested in who sent the player.`,
            },
          ],
          where: [{ spot: "market", as: "Behind a blanket with hands on it" }],
        }),
        ...crew.people(
          [{ when: { all: ["trail"], not: ["got"] }, spot: "end" }],
          on({
            graves: `to be left alone to work, as the customers do not complain`,
            recall: `the thing on the desk to go on sending until Friday`,
            partner: `the rest of what they paid ${hand.first} for`,
          }),
          on({
            graves: `${crew.boss.He} says that nobody down there was using them.`,
            recall: `${crew.boss.He} says that this floor is let, and that it is a customer service exercise.`,
            partner: `${crew.boss.He} asks after the player’s own hands, and whether they are happy with them.`,
          }),
        ),
      ],
      spots: [
        {
          id: "clinic",
          name: `${doc.first}’s clinic`,
          placeKey: clinic,
          why: `${doc.name} works here.`,
          now: [
            is(
              `The waiting room is full, and very quiet. Everybody in it is holding one hand with the other. In the back there is a tray with six ${part}s on it, unplugged. Every so often one of them turns over.`,
            ),
          ],
        },
        {
          id: "home",
          name: `${sick.first}’s place`,
          placeKey: home,
          room: d.room(`${sick.first}’s room`, "bedsit", ["bed", "kitchen", "screen"]),
          open: { all: ["doc.meet"] },
          why: `${sick.name} has one of the ${part}s, and is afraid to go out.`,
          now: [is(`One room, one bed, one radiator. All the knives are on top of the wardrobe.`)],
        },
        {
          id: "market",
          name: "The blanket",
          placeKey: market,
          open: { all: ["doc.meet"] },
          why: `${seller.name} sold ${doc.first} the parts, off a blanket.`,
          now: [
            is(
              `Hands, laid out in pairs, palms up, with prices on the fingertips. People step round the blanket without looking down.`,
            ),
          ],
        },
        {
          id: "end",
          name: on({
            graves: "Where the digging is done",
            recall: "The rented floor",
            partner: `${hand.first}’s other room`,
          }),
          placeKey: end,
          open: { all: ["trail"] },
          why: on({
            graves: `${crew.Name} take the dead apart here.`,
            recall: `Whatever is telling the ${part}s what to do is up here.`,
            partner: `${hand.first} rents a room here, and it is not for living in.`,
          }),
          now: on({
            graves: [
              is(
                `Tarpaulins, lamps on poles, and mud on everything. There is a long table, with somebody’s good suit folded up at the end of it.`,
                { not: ["got"] },
              ),
              is(`The lamps are still on. There are names to be found for eleven people.`, {
                all: ["got"],
              }),
            ],
            recall: [
              is(
                `An empty office floor with one desk in the middle. On the desk there is a gray cabinet with a clock on it, counting down to the hour. There is a poster on the wall, with a smiling family on it: BRING IT BACK. NO QUESTIONS.`,
                { not: ["got"] },
              ),
              is(`The clock on the gray cabinet has stopped at four minutes to.`, { all: ["got"] }),
            ],
            partner: [
              is(
                `A clean, bright, expensive little workshop behind a roller door. On the bench there is a row of ${part}s with the backs off. On the wall there is a row of somebody else’s watches.`,
              ),
            ],
          }),
        },
      ],
      steps: [
        {
          id: "doc.meet",
          what: `let ${doc.first} explain`,
          at: "clinic",
          with: "doc",
          says: `They were a bargain: a crate of good ${part}s from ${seller.name}, who sells off a blanket. ${doc.first} tested every one of them, and they were fine. They were fine for a month. ${doc.He} has shut the book on new fittings. ${sick.name} has it worst, and will not leave home. ${hand.first} has a theory, or did, and has gone quiet about it. ${doc.first} has to go. Somebody in the waiting room has started to clap.`,
          note: `The bad ${part}s all came in one crate from ${seller.name}. ${sick.name} has it worst.`,
        },
        {
          id: "sick.shows",
          what: `sit with ${sick.first} and watch what it does`,
          at: "home",
          with: "sick",
          says: on({
            graves: `It wakes at four. It feels about for something that is not there, a second pillow by the look of it, and pats the place. Then it makes a cup of tea, very neatly, with two sugars. ${sick.first} does not take sugar. It has been somebody’s hand for a long time, and nobody has told it that they are dead.`,
            recall: `At the hour it jumps, like a dog that has heard its name. It opens and shuts eleven times, and then it goes for the nearest thing that is warm. Then it stops, and it is only ${aPart} again. ${sick.first} has been keeping count on the wall. It is never a minute early.`,
            partner: `Nothing, for an hour. Then ${sick.first} nods off, and it unties the cord. It goes through ${sick.first}’s own pockets, finds nothing, and starts very gently on the player’s. It is quick, and light, and it has been taught.`,
          }),
          note: on({
            graves: `${sick.first}’s ${part} makes tea with two sugars, and pats a pillow that is not there. It is remembering somebody.`,
            recall: `${sick.first}’s ${part} goes wrong on the hour, every hour, to the minute.`,
            partner: `${sick.first}’s ${part} picks pockets while ${sick.first} is asleep, and is very good at it.`,
          }),
          hint: `${sick.name} has one of the bad ${part}s, and nobody has stayed long enough to see what it does.`,
        },
        {
          id: "part.opened",
          gain: "evidence",
          what: `take one of the ${part}s apart`,
          at: "clinic",
          roll: { dv: 15 },
          says: on({
            graves: `Under the casing there is clay. It has been washed, and not well. On the inside of the wrist plate, where nobody but a ripperdoc would ever see it, somebody has engraved: “To Ines, for the piano. Love always.” There is a year. It was this one.`,
            recall: `There is a second radio in it, no bigger than a grain of rice, that is not on any drawing. It came from the factory that way. They all have one. They probably all always have. It has been listening the whole time, and ten days ago somebody started to talk.`,
            partner: `Somebody has been in here, and it was somebody neat. There is a chip under the thumb that does not belong. The solder is lovely. It is the same solder, with the same little flick at the end, that is holding together half of the clinic.`,
          }),
          note: on({
            graves: `There is clay inside the ${part}, and an inscription to somebody called Ines, from this year.`,
            recall: `Every one of the ${part}s has a hidden receiver in it, from the factory.`,
            partner: `Somebody added a chip to the ${part}s, and the soldering is the same as on everything else at the clinic.`,
          }),
          hint: `There is a tray of the bad ${part}s in the back of the clinic, and nobody has had one open.`,
        },
        {
          id: "seller.talks",
          what: `get ${seller.first} to say where the crate came from`,
          at: "market",
          with: "seller",
          roll: { resists: true },
          says: on({
            graves: `“They come washed,” says ${seller.first}. ${seller.He} has never asked. They come on a Thursday, off the back of ${crew.name}’s truck, and there are always more after a cold week. ${seller.He} thought it was hospitals. ${seller.He} looks at the blanket for a while. ${seller.He} did not think that it was hospitals.`,
            recall: `Honestly, says ${seller.first}. It was honest, for once. Repossessions, from the maker’s own yard, with a stamp. Somebody in a nice coat practically gave them away, and wanted to know which clinics they went to. ${seller.He} has the coat’s card. It has an address, and a floor.`,
            partner: `${seller.first} counts on ${seller.his} fingers. ${seller.He} sold ${doc.first} twenty, clean. And the next week somebody from the clinic came by with a bag and asked if ${seller.he} would like some watches. The assistant, with the shoes. ${crew.Name} were waiting across the road, holding the door of a car.`,
          }),
          note: on({
            graves: `${seller.first} gets them from ${crew.name}, washed, and there are more after a cold week.`,
            recall: `The maker sold them off cheap on purpose, and wanted to know which clinics they went to. ${seller.first} has an address.`,
            partner: `The parts were clean when ${seller.first} sold them. ${hand.first} has been selling watches since, with ${crew.name} waiting outside.`,
          }),
          hint: `${seller.name}, with the blanket at the market, sold ${doc.first} the whole crate.`,
        },
        {
          id: "hand.talks",
          what: `ask ${hand.first} what ${hand.he} thinks is wrong with them`,
          at: "clinic",
          with: "hand",
          roll: { resists: true },
          says: on({
            graves: `${hand.He} knew by the second one. Ripperdocs leave marks, like tailors, and ${hand.he} found ${hand.his} own. ${hand.He} had fitted it, last year, to a nice old man with a cough. ${hand.He} went to the funeral. ${hand.He} has not told ${doc.first}. It would finish ${doc.him}.`,
            recall: `${hand.He} nearly weeps with relief. It’s a signal, ${hand.he} says, look, and holds up the aerial. It comes from one place, high up, and it is strongest downtown. ${hand.He} walked about with a coat hanger for three nights to find the street. ${hand.He} did not dare go in.`,
            partner: `${hand.He} has a very good theory, about cheap batteries. It takes ten minutes, and is full of long words, and there is a hole in the middle of it. Asked about the hole, ${hand.he} loses the thread, and then ${hand.his} temper. ${hand.He} pulls on a coat. A key falls out of it, with the tag of a storage place. ${hand.He} does not come back for it.`,
          }),
          note: on({
            graves: `${hand.first} knew one of the ${part}s. ${hand.He} had fitted it to a man who died.`,
            recall: `${hand.first} has followed a signal to an office downtown.`,
            partner: `${hand.first} walked out sooner than explain. ${hand.He} dropped the key to a storage unit.`,
          }),
          hint: `${hand.name}, at the clinic, has a theory about the ${part}s and has stopped sharing it.`,
        },
        ...on<StoryStep[]>({
          graves: [],
          recall: [
            {
              id: "line.cut",
              what: `have ${hand.first} drown the signal out from the clinic roof`,
              at: "clinic",
              with: "hand",
              needs: { all: ["trail", "hand.talks"], not: ["end"] },
              roll: { dv: 17 },
              sets: ["end.back"],
              says: `It takes four coat hangers, a hospital generator and all the good language ${hand.first} knows. On the hour, all over the city, ${many} ${part}s lift their heads, and hear nothing but a jingle for noodles, and lie down again.`,
              note: `You and ${hand.first} drowned out the signal from the clinic roof.`,
            },
          ],
          partner: [
            {
              id: "hand.back",
              what: `ring ${hand.first}, and talk ${hand.him} into taking the chips out again`,
              with: "hand",
              needs: { all: ["trail", "hand.talks"], not: ["end"] },
              roll: { resists: true },
              sets: ["end.back"],
              says: `${hand.He} says nothing for a long time. It was only going to be until ${hand.he} had enough for a place of ${hand.his} own. Then ${crew.name} wanted throats and not watches, and had stopped asking nicely. ${hand.He} comes back at midnight, by the fire escape, and has all ${many} of them open by morning. ${hand.He} does not once look at ${doc.first}’s stool.`,
              note: `${hand.first} came back, and took every one of the chips out.`,
            },
          ],
        }),
        {
          id: "end.back",
          what: on({
            graves: `go back at noon, when they are asleep, and burn the lot`,
            recall: `go back up as the cleaners, and pull out every plug there is`,
            partner: `go back when they have gone for more people, and empty the bench`,
          }),
          at: "end",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `They are seen, and it is a near thing, and somebody’s eyebrows are gone. But it is done.`,
          },
          says: on({
            graves: `Tarpaulin burns very well. They come out coughing, and look at it, and one of them takes off his hat. There is nothing left to sell.`,
            recall: `Nobody ever looks at a cleaner. The clock on the gray cabinet stops at four minutes to the hour, and stays there.`,
            partner: `It all goes into one bag: the chips, the good little tools, the watches. It weighs less than you would think.`,
          }),
          note: `You went back, and finished it.`,
          hint: `Whoever ran you off that place cannot watch it all day.`,
        },
        {
          id: "doc.truth",
          what: on({
            graves: `tell ${doc.first} where the ${part}s came from`,
            recall: `tell ${doc.first}, and everybody who will listen, who was sending`,
            partner: `tell ${doc.first} that it was ${hand.first}`,
          }),
          at: "clinic",
          with: "doc",
          needs: { all: ["got"] },
          final: true,
          says: on({
            graves: `${doc.first} sits down. After a while ${doc.he} puts ${doc.his} own ${part} back on, and moves the fingers, one by one. Then ${doc.he} asks if there is a list. ${doc.He} would like to write to some people.`,
            recall: `“Amnesty,” says ${doc.first}. ${doc.He} says it again. Then ${doc.he} goes out into the waiting room, and climbs on a chair.`,
            partner: `${doc.first} asks if the player is sure, and then does not wait to hear. ${doc.He} takes a white coat down from its hook, and folds it, and cannot think where to put it.`,
          }),
          ends: "told",
        },
        {
          id: "doc.lie",
          what: on({
            graves: `say it was only dirt in the joints, and let ${doc.him} sleep`,
            recall: `sell what you know back to the maker`,
            partner: `say it was a bad batch, and let ${hand.first} go quietly`,
          }),
          at: "clinic",
          with: "doc",
          needs: { all: ["got"] },
          final: true,
          says: on({
            graves: `“Dirt,” ${doc.he} says, and laughs until ${doc.he} has to hold on to the bench. Behind ${doc.him} on the tray one of the ${part}s pats about for a pillow.`,
            recall: `Somebody in a very nice coat is there before the player has finished the sentence. There is a form. There is a number on the form. ${doc.first} is told that it was a bad batch.`,
            partner: `${doc.first} says that ${hand.first} has given notice, just like that, by message. ${doc.He} says that it is a great pity. ${hand.He} had the makings.`,
          }),
          ends: "kind",
        },
      ],
      events: [
        {
          id: "end",
          at: "end",
          when: { all: ["trail"], not: ["end.back"] },
          is: on({
            graves: `A spade stops. ${crew.how} ${crew.boss.name} comes round the end of the table wiping ${crew.boss.his} hands. It is a public service, ${crew.boss.he} says. Do you know what they charge for these, new? There is a click from the dark at the back, where somebody has put down a spade and picked up something else.`,
            recall: `The lights come on by themselves. ${crew.how} ${crew.boss.name} says that the floor is private. The gray cabinet on the desk has eleven minutes left on its clock. All over the building, small doors lock, one after another.`,
            partner: `${hand.first} is at the bench, and does not turn round. “You could have just said it was batteries,” ${hand.he} says. ${crew.how} ${crew.boss.name} has been sitting in the corner the whole time. On the bench, all in a row, ${many} ${part}s make a fist.`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              graves: "stopping the work",
              recall: "going any nearer to that desk",
              partner: `taking ${hand.first} or the bench away`,
            }),
          },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: "kill",
          crowd: "empty",
          at: "end",
          plan: {
            // The bigger the job, the more of a thing whoever is waiting has made of themselves.
            ...(truth === "graves" && d.tier > 0 && { as: { "crew.1": "mauler" as const } }),
            goal: [
              on<PlannedGoal>({
                graves:
                  d.tier > 0
                    ? {
                        kind: "boss",
                        who: "crew.1",
                        says: `Put ${crew.boss.first} down`,
                        met: `${crew.boss.first} had other people’s arms, four or five of them, and they went on arguing for some time after ${crew.boss.he} had stopped.`,
                      }
                    : {
                        kind: "catch",
                        who: "crew.1",
                        says: `Stop ${crew.boss.first} getting to the truck with the list`,
                        met: `${crew.boss.first} had a list of where everybody was buried. It is in the player’s pocket.`,
                        missed: `${crew.boss.first} got to the truck. The digging here is done with, and it will start again somewhere.`,
                      },
                recall: {
                  kind: "work",
                  rounds: 6,
                  work: {
                    need: 4,
                    name: "the gray cabinet",
                    breaks: true,
                    near: ["server-rack", "data-term", "terminal", "console", "cabinet"],
                  },
                  says: "Shut off the gray cabinet before the hour",
                  met: `The clock stopped at four minutes to. Somewhere ${aPart} that had been about to do something scratched its owner’s nose.`,
                  broke: `There was a good deal of smoke. All over the city, on the hour, ${many} ${part}s did nothing at all.`,
                  missed: `The hour struck. It went out one last time, and somebody across the city screamed. Then they got it unplugged.`,
                },
                partner: {
                  kind: "work",
                  rounds: 6,
                  work: {
                    need: 3,
                    name: `the bench that is running the ${part}s`,
                    breaks: true,
                    near: ["data-term", "terminal", "console", "junction-box", "cabinet"],
                  },
                  says: `Cut the bench off before the ${part}s are sent out again`,
                  met: `The fists on the bench came open, one after another, like flowers.`,
                  broke: `There was a bang and a smell of solder, and ${many} ${part}s went limp.`,
                  missed: `They did go out, one last time. There were some very bad dreams across the city, and some worse mornings.`,
                },
              }),
            ],
          },
        } satisfies StoryFight,
      ],
      endings: [
        {
          id: "told",
          title: on({ graves: "Two sugars", recall: "No questions", partner: "The white coat" }),
          over: `${doc.first} knows what was wrong with them.`,
          after: on({
            graves: [
              is(
                `${doc.first} wrote ${many} letters. Six people have come so far. Somebody’s husband sat for an hour in the waiting room, holding hands with ${sick.first}.`,
              ),
              is(`${sick.first} has asked to keep it. ${sick.He} has got used to the tea.`),
            ],
            recall: [
              is(
                `People brought them back, all right. They brought them back to the maker’s front steps, about four hundred of them, and left them there, opening and shutting.`,
              ),
              is(
                `${hand.first} takes the little radio out for nothing now, on Tuesdays. The queue goes round the block.`,
              ),
            ],
            partner: [
              is(
                `${doc.first} does ${doc.his} own closing up. The waiting room has filled again, slowly.`,
              ),
              is(
                `${hand.first} opened a shop across the city, under another name. It has ${hand.his} own solder on the sign.`,
                { not: ["hand.dead"] },
              ),
            ],
          }),
          pay: share(1, `${doc.first} paid all of it, and fits you at cost.`),
          broker: 2,
          keeps: [
            {
              who: "doc",
              by: 3,
              is: "A street ripperdoc. You found out what was wrong with them.",
            },
            { when: { all: ["sick.shows"] }, who: "sick", by: 2, is: "You stayed and watched." },
          ],
          news: on({
            graves: [
              {
                headline: "Dead lend a hand",
                deck: "Relatives are asked to check on the recently buried. Bring the serial number.",
              },
            ],
            recall: [
              {
                headline: "Maker’s chrome took orders",
                deck: `Owners say that their ${part}s were switched on to scare them. The maker says that it was an amnesty.`,
              },
            ],
            partner: [
              {
                headline: "Light-fingered, literally",
                deck: "Watches go missing across the city. A clinic has some to give back.",
              },
            ],
          }),
        },
        {
          id: "kind",
          title: on({ graves: "Only dirt", recall: "A bad batch", partner: "By message" }),
          over: on({
            graves: `${doc.first} thinks that it was dirt.`,
            recall: `The maker bought it back from you.`,
            partner: `${doc.first} thinks that ${hand.first} gave notice.`,
          }),
          after: on({
            graves: [
              is(
                `${doc.first} has started fitting again. ${doc.He} still thinks of it as the crate with the dirt in it. ${hand.first} washes everything twice, and says nothing.`,
              ),
            ],
            recall: [
              is(
                `There was a small notice about a bad batch. Everybody’s ${part}s are quiet now. They still have the radio in.`,
              ),
            ],
            partner: [
              is(
                `${hand.first} sends ${doc.first} a card at New Year. ${doc.first} has it up over the bench.`,
                { not: ["hand.dead"] },
              ),
              is(
                `${doc.first} is looking for an assistant. It has to be somebody with good hands, ${doc.he} says, like the last one.`,
              ),
            ],
          }),
          pay: on({
            graves: share(1, `${doc.first} paid all of it, and fits you at cost.`),
            recall: share(
              1.75,
              `${doc.first} paid, and so did the maker, and the maker paid better.`,
            ),
            partner: share(1, `${doc.first} paid all of it, and fits you at cost.`),
          }),
          broker: on({ graves: 1, recall: 0, partner: 1 }),
          keeps: [
            { who: "doc", by: 2, is: "A street ripperdoc. You made it stop." },
            {
              when: { any: ["hand.talks"] },
              who: "hand",
              by: 2,
              is: "You know, and you did not say.",
            },
          ],
        },
        {
          id: "late",
          title: "Tied to the bed",
          over: `It got worse, and ${doc.first} shut the clinic.`,
          after: [
            is(
              `${doc.name} took back every ${part} ${doc.he} could find, and gave people their money. ${doc.He} did not have the money. There is a dentist there now.`,
            ),
          ],
          pay: nothing,
          broker: -1,
          keeps: [{ who: "doc", by: -1, is: "It did not stop." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
