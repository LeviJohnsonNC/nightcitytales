/** The ripperdoc's own night: somebody is on the table whom they have every reason to let die,
 * and other people are on the way to see that they do. House rule from end to end.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import type { OwnDoc } from "./docs";
import { asThemselves, type Night, type Pal } from "./night";

/** What the one on the table came for: to be mended, to say it, or to be found there. */
export const DOC_TRUTHS = ["chance", "sorry", "sent"] as const;
type Truth = (typeof DOC_TRUTHS)[number];
const FEE = [2500, 4000, 6000] as const;
/** What the one thing they need to do it with costs, from somebody who knows what it is worth. */
const PART = [400, 700, 1100] as const;

export function docNight(d: Deal, pal: Pal<OwnDoc>, drawn: string): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one, near } = own;
  const P = pal.first;
  const O = one.first;
  const o = wordsFor(one.gender);
  const N = near.name;
  d.taken(own.home.placeKey, own.away.placeKey);
  const crew = d.crew(["kestrel", "militech", "saka", "sixth", "ostlers"]);
  const more = d.crew([crew.id], "w");
  const man = d.who("man", { as: "suit", old: true });
  const keeper = d.who("keeper", { as: d.pick(["shopkeeper", "tech", "worker"] as const) });
  const bar = d.place("meet");
  const shop = d.place(d.pick(["market", "shop"] as const));
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const fee = FEE[atMost2(d.tier)]!;
  const part = PART[atMost2(d.tier)]!;
  /** The one on the table is past anything. */
  const lost = ["one.lost"];
  const before = { not: ["end", "through"] };
  const nobody = [{ share: 0, says: "Nobody was paying. It isn’t that sort of clinic, tonight." }];

  return {
    title: "Second Opinion",
    quit: "quit",
    offer: {
      line: `${P}, long after closing`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: own.pitch,
      ask: `Go and stand in the room with ${P} until it’s over`,
      risk: `There’s somebody on the table. Whoever put ${o.him} there will want to know how ${o.he}’s getting on.`,
      spot: "home",
    },
    days: { most: 2, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead. There’s still a light on over the table, and somebody ought to go and turn it off.`,
      },
      { when: { all: ["through", ...lost] }, is: `${O} is dead. Go and sit with ${P}.` },
      { when: { all: ["through"] }, is: `It’s nearly light. See what ${P} has made of it.` },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `They have ${O}, and ${o.he} is half sewn up. ${o.He} won’t last an hour like that. Get ${o.him} back.`,
      },
      {
        when: { all: ["op.on"] },
        is: `${P} has begun. Nobody is to come through that door until ${pal.he} has finished.`,
      },
      {
        when: { all: ["trail"] },
        is: `You know what ${O} came for, and ${P} doesn’t know what to do. One of you had better say it.`,
      },
      {
        when: { all: ["told"] },
        is: `Find out how ${O} came to be on that table, of all the tables there are, and who’s coming after ${o.him}. ${P} has kept ${o.him} going until you’re back.`,
      },
      { is: `${P} has asked you to come and stand in a room, and hasn’t said who’s in it.` },
    ],
    turns: [
      {
        id: "through",
        when: { any: ["end.won", "end.calm", "end.back"] },
      },
      {
        id: "trail",
        when: { some: [2, ["looked", "one.heard", "away.seen", "bar.heard", "offer.heard"]] },
        note: on({
          chance: `Put together: ${O} had no idea whose door it was. It was the nearest one with a light on.`,
          sorry: `Put together: ${O} walked past four other clinics, with that in ${o.him}, to get to this one.`,
          sent: `Put together: somebody drove ${O} to this door. If ${o.he} dies here, on ${P}’s table, then it’s ${P} who killed ${o.him}.`,
        }),
      },
      { id: "lost.hurt", when: { all: ["end.hurt", "through"] } },
      { id: "lost.table", when: { all: ["end.missed", "through"], not: ["part"] } },
      {
        id: "one.lost",
        when: { any: ["one.dead", "lost.hurt", "lost.table", "back.bad"] },
        note: `${O} didn’t get off the table.`,
      },
    ],
    people: [
      asThemselves(
        pal,
        `to be told what kind of a person ${pal.he} is, by somebody who won’t be nice about it`,
        [
          {
            when: { all: ["through", ...lost] },
            is: `${pal.He} is clearing up. ${pal.He} does each thing twice, and won’t be helped with it.`,
          },
          {
            when: { all: ["through"] },
            is: `${pal.He} is sitting on the floor with ${pal.his} back against the table leg. It’s the first time that anybody has ever seen ${pal.him} sit down.`,
          },
          {
            when: { all: ["op.on"] },
            is: `${pal.He} ${own.hums}. ${pal.He} hasn’t looked at anything but that one square of light since ${pal.he} started.`,
          },
          {
            when: { all: ["owns"] },
            is: `${pal.He} has said all of it now. ${pal.His} hands have stopped, and it frightens ${pal.him}. They’ve never done that.`,
          },
          {
            when: { all: ["told"] },
            is: `${pal.He} keeps finding things to do at the other end of the room from the table.`,
          },
          {
            is: `${pal.He} is dressed for an operation, and is standing as far off from it as the walls will let ${pal.him}.`,
          },
        ],
        "ripperdoc",
      ),
      {
        id: "one",
        name: one.name,
        card: "On the table",
        is: one.is,
        voice: one.voice,
        wants: on({
          chance: `to live, and to know what these people are looking at ${o.him} like that for`,
          sorry: `to say it, and then for ${P} to do as ${pal.he} likes`,
          sent: `to live, and to find out what ${o.he} did to somebody that they’d drive ${o.him} here`,
        }),
        front: [
          {
            when: { all: ["through"] },
            is: `${o.He} is asleep, properly. Now and then ${o.he} says something to somebody who isn’t there, and it’s all quite polite.`,
          },
          {
            when: { all: ["one.heard"] },
            is: on({
              chance: `${o.He} has understood where ${o.he} is. ${o.He} watches ${P}’s hands, and has stopped asking for anything.`,
              sorry: `${o.He} looks easier than anybody with that in them ought to. ${o.He} keeps telling people that there’s no hurry.`,
              sent: `${o.He} is counting something up, on ${o.his} fingers, and getting angrier.`,
            }),
          },
          {
            is: on({
              chance: `${o.He} says that ${o.he} can pay. ${o.He} says it to the ceiling, since nobody else will meet ${o.his} eye.`,
              sorry: `${o.He} keeps asking the player if ${P} has gone, and if ${pal.he}’s all right, and whether ${pal.he} has eaten.`,
              sent: `${o.He} asks the player who else they’ve told. Then ${o.he} asks who it was that rang ahead.`,
            }),
          },
        ],
        look: one.look,
        kind: "fists",
        resist: { stat: 5, level: 4 },
        where: [{ when: { not: lost }, spot: "home", as: "On the table, with a line in one arm" }],
      },
      man.plays({
        card: "Has come about the patient",
        is: `a very calm ${man.man} of business, who is having a drink a few streets away until this is over`,
        wants: `${O} dead by morning, and nobody to have done anything`,
        front: [
          {
            when: { any: ["end"] },
            is: `${man.He} says that it’s all been a misunderstanding, and asks after ${P}’s hands.`,
          },
          { is: `${man.He} is sympathetic. ${man.He} would feel the same, in ${P}’s place.` },
        ],
        nerve: "hard",
        where: [{ spot: "bar", as: "At a corner table, with a watch lying on it, face up" }],
      }),
      keeper.plays({
        card: "Sells what falls off ambulances",
        is: `the only one awake in this city who has what ${P} needs, and knows it`,
        wants: `to be paid, or to be owed`,
        front: [
          {
            when: { any: ["part"] },
            is: `${keeper.He} asks if it was any use.`,
          },
          { is: `${keeper.He} says that ${keeper.he}’s closed, and leaves the door open.` },
        ],
        where: [{ spot: "shop" }],
      }),
      ...crew.people(
        [{ when: { any: ["op.on"], not: ["through"] }, spot: "home" }],
        `${O}, dead, on that table`,
        `${crew.boss.He} looks at the clock on the wall, and then at ${O}, like somebody who has been told a time.`,
      ),
      ...more
        .people(
          [{ when: { any: ["away.seen"], not: ["tail"] }, spot: "away" }],
          `to see that nobody goes looking into it`,
          `Is reading over the player’s shoulder.`,
        )
        .slice(1),
    ],
    spots: [
      {
        id: "home",
        name: own.home.name,
        placeKey: own.home.placeKey,
        ...(own.home.room && { room: own.home.room }),
        why: own.home.why,
        now: [
          is(own.home.is),
          is(
            `${N} has gone home, and has left a flask, and a note that says to eat something. That’s ${near.who}.`,
            { not: ["op.on"] },
          ),
          is(`Everything’s been knocked over but the table. Nobody has touched the table.`, {
            any: ["through"],
          }),
        ],
      },
      {
        id: "away",
        name: own.away.name,
        placeKey: own.away.placeKey,
        ...(own.away.room && { room: own.away.room }),
        ...(own.away.ground && { ground: own.away.ground }),
        open: { all: ["told"] },
        why: own.away.why,
        now: [is(own.away.is)],
      },
      {
        id: "bar",
        name: `Where ${crew.name} are waiting`,
        placeKey: bar,
        open: { all: ["told"] },
        why: `Whoever did that to ${O} hasn’t gone far. They’re in here, with their coats on.`,
        now: [
          is(
            `There’s a table by the window with a good view of ${P}’s street. Nobody at it is drunk.`,
          ),
        ],
      },
      {
        id: "shop",
        name: `${keeper.first}’s back door`,
        placeKey: shop,
        open: { all: ["told"] },
        why: `${P} can’t do it without a part that ${pal.he} hasn’t got. ${keeper.first} has got one.`,
        now: [
          is(
            `It’s all in boxes, with the hospitals’ names still on. The good things are in the fridge, behind the milk.`,
          ),
        ],
      },
    ],
    steps: [
      {
        id: "told",
        what: `ask ${P} who it is on the table`,
        at: "home",
        with: "pal",
        says: `${own.knows} The player asks how ${pal.he} knows. “Sit down,” says ${P}. ${own.night}`,
        note: own.nightNote,
      },
      {
        id: "looked",
        gain: "evidence",
        what: `have a proper look at the wound, and at whatever came in with it`,
        at: "home",
        needs: { all: ["told"], ...before },
        roll: { dv: 13 },
        says: on({
          chance: `It was done in a doorway, in a hurry, by somebody shorter. There’s glass in it from the street outside. In ${o.his} pocket there is a card for a different clinic, and a taxi receipt that stops four doors short. ${o.He} had simply run out of road.`,
          sorry: `It’s an hour older than ${o.he} said. ${o.He} had tied it up ${o.self}, and tied it well, and then walked. There’s dust on ${o.his} shoes from the far side of the river. There are four clinics between here and there.`,
          sent: `Somebody’s dressed it. It’s a neat job, and it’s wrong. It’s been done so that it’ll hold for about as long as it takes to get ${o.him} onto a table and get gloves on, and then it will go all at once. ${P} looks at it for a good while. “That would’ve been in my hands,” says ${P}.`,
        }),
        note: on({
          chance: `${O} was cut down a few doors away. ${o.He} was on the way to another clinic.`,
          sorry: `${O} came across the river on foot with that in ${o.him}, and passed four clinics.`,
          sent: `Somebody dressed ${O}’s wound so that it would go while ${P} was working on it.`,
        }),
        hint: `Nobody has looked properly at what ${O} came in with. ${P} hasn’t liked to.`,
      },
      {
        id: "one.heard",
        what: `sit by the table, and let ${O} talk`,
        at: "home",
        with: "one",
        needs: { all: ["told"], ...before },
        roll: { dv: 13 },
        says: on({
          chance: `${o.He} says that it was a business matter. ${o.He} hadn’t known that anybody lived down here. Then ${o.he} stops, and looks past the player at ${P}’s back, and goes the color of the sheet. “Oh,” says ${O}. “It’s you.” It’s a while before ${o.he} says anything else, and it is: “I’d look after somebody else first, if I were you.”`,
          sorry: `“I’ve had the address for six years,” says ${O}. ${o.He} used to come and stand across the road. ${o.He} had it all worked out, what ${o.he} would say, and then there’d be a patient, and ${o.he}’d go home. Tonight ${o.he} had thought, well. It’ll have to be tonight. ${o.He} says that ${o.he} would like ${P} to hear it before ${pal.he} washes ${pal.his} hands.`,
          sent: `${o.He} doesn’t remember the car. ${o.He} remembers that they were very gentle. One of them had asked ${o.him} about that night, and wrote it all down, and said: that’s perfect. They’d put ${o.him} down on the step, and rung the bell, and one of them had fixed ${o.his} collar. “They said that you’d know what to do with me,” says ${O}.`,
        }),
        note: on({
          chance: `${O} hadn’t known whose table it was until ${o.he} saw ${P}’s back.`,
          sorry: `${O} has had this address for six years, and has something to say to ${P}.`,
          sent: `Whoever did it asked ${O} about that night first, and then drove ${o.him} to ${P}’s door.`,
        }),
        hint: `${O} is awake, and nobody’s talking to ${o.him}.`,
      },
      {
        id: "away.seen",
        what: `go and see what’s left of that night`,
        at: "away",
        needs: { all: ["told"], ...before },
        roll: { dv: 13 },
        says: `It’s all still there, if you know what you’re looking for. ${on({
          chance: `It’s as ${P} told it, to the hour. ${pal.He} hasn’t made any of it better or worse. The only thing ${pal.he} left out is what they called ${pal.him} afterward, and that somebody had crossed that out, and that somebody was ${O}.`,
          sorry: `Every year on the same day somebody’s been here. There’s a row of little things left on a ledge: a coin, a button, a candle in a jar. The last one’s from this year. It’s got ${O}’s card under it, face down.`,
          sent: `Somebody’s been here this week, with a torch and clean gloves. They’ve gone straight to the one page and taken a picture of it. They’ve left the lens cap. It says ${crew.name.replace(/^the |^some /, "")} on it, on a very small label.`,
        })}`,
        note: on({
          chance: `${P} told it straight. ${O} once tried to take back what they’d said about ${pal.him}.`,
          sorry: `${O} has been going back there, every year, on the day.`,
          sent: `${Crew} went looking for what lay between ${P} and ${O}, this week.`,
        }),
        hint: `What happened that night happened somewhere, and it’s still there.`,
      },
      {
        id: "bar.heard",
        what: `find out who put ${O} on that table`,
        at: "bar",
        needs: { all: ["told"], ...before },
        roll: { dv: 15 },
        miss: {
          says: `They stop talking. One of them turns ${d.pick(["a glass", "a chair", "a coat"])} round, and has a good look at the player’s face.`,
          sets: ["seen.asking"],
        },
        says: `They’re not hiding it. ${on({
          chance: `${O} had put ${o.his} name to something, and then had thought better of it, and said so to the wrong person. They’d caught up with ${o.him} on the corner. They hadn’t got to finish, and it’s been bothering them. They’ve been going door to door.`,
          sorry: `${O} had gone and told somebody everything, last week, in an office, with a tape running. It wasn’t only about ${P}. They would like ${o.him} not to do it twice.`,
          sent: `It’s a beautiful piece of work, and they’re proud of it. Nobody’s to lay a finger on ${o.him}. ${o.He} is going to die on the table of somebody with every reason in the world, and there’ll be nothing for anybody to look into.`,
        })} They’ll give it another hour, and then they’ll come over and see for themselves. There’s a way in through the back, one says, if you don’t mind a dog.`,
        note: `${Crew} did that to ${O}. They’re coming to see that ${o.he} dies of it.`,
        sets: ["way.known"],
        hint: `Whoever did it is close by, waiting to hear that it worked.`,
      },
      {
        id: "offer.heard",
        what: `sit down with ${man.first}, and hear ${man.him} out`,
        at: "bar",
        with: "man",
        needs: { all: ["told"], ...before },
        says: `“Nobody’s asking ${P} to do anything,” says ${man.first}. “That’s what’s so nice about it. I’m asking for nothing. I’d pay for it. ${fee}, and you go and get ${pal.him} some air for a quarter of an hour.” ${man.He} winds ${man.his} watch. “${pal.He}’d thank you. ${pal.He}’s wanted it for years. Has ${pal.he} told you what ${pal.he} has wanted? Ask ${pal.him}. I would.”`,
        note: `${man.name} would give you ${fee}eb to take ${P} outside for a quarter of an hour.`,
        hint: `Somebody at the bar has been told who you are, and has bought you a drink.`,
      },
      {
        id: "part.bought",
        what: `buy what ${P} needs`,
        at: "shop",
        with: "keeper",
        needs: { all: ["told"], not: ["part", ...before.not] },
        costs: part,
        sets: ["part"],
        says: `${keeper.first} names a figure, and looks at the ceiling while the player thinks. It’s a valve, about as big as a finger joint, in a bag of cold water. “It’ll be for somebody special,” says ${keeper.first}. Then ${keeper.he} counts it twice.`,
        note: `You have the part that ${P} needs to finish it.`,
        hint: `${P} can keep ${O} going, but can’t finish it. There is a part missing, and somebody has one behind the milk.`,
      },
      {
        id: "part.got",
        what: `get it out of ${keeper.first} some other way`,
        at: "shop",
        with: "keeper",
        needs: { all: ["told"], not: ["part", ...before.not] },
        roll: { dv: 15 },
        sets: ["part"],
        says: `It comes down to who it’s for. ${keeper.first} hadn’t asked. When ${keeper.he} hears that it’s ${P} who’s asking, ${keeper.he} rolls up a sleeve. There’s a scar the length of the arm, as neat as a hem. “${pal.He} never sent me a bill,” says ${keeper.first}, and goes to move the milk.`,
        note: `You have the part that ${P} needs to finish it. ${P} had once done ${keeper.first} a good turn.`,
      },
      {
        id: "keeps",
        what: `ask ${P} what ${pal.he} has kept from it`,
        at: "home",
        with: "pal",
        needs: { all: ["told"], ...before },
        says: `${own.keeps} ${P} says that nobody’s ever asked.`,
        note: own.keepsNote,
        hint: `There’s one thing in that room that isn’t for work. ${P} hasn’t once looked at it.`,
      },
      {
        id: "owns",
        what: `ask ${P} what ${pal.he} isn’t saying`,
        at: "home",
        with: "pal",
        needs: { all: ["keeps", "trail"], ...before },
        says: `It’s a long time coming. ${own.did} ${P} says that ${pal.he} has been so angry with ${O} for so long that ${pal.he} had never had to be angry with anybody else.`,
        note: own.didNote,
        hint: `${P} tells that story the same way every time, and stops at the same place.`,
      },
      {
        id: "held",
        what: `let ${P} show you what to hold, and how`,
        at: "home",
        with: "pal",
        needs: { all: ["trail"], ...before },
        says: `“This doesn’t need brains,” says ${P}. “It needs you not to let go.” It’s warm, and it moves. ${P} goes off to look for something, and is gone for much longer than it could take. When ${pal.he} comes back the player’s still holding it. ${P} looks at that, and not at the player’s face. “All right,” says ${P}. “So that’s you, then.”`,
        note: `${P} has shown you how to hold somebody shut.`,
        hint: `${pal.He} will want a second pair of hands, and yours are the ones that are here.`,
      },
      {
        id: "say.do",
        what: `tell ${P} to do it, and that you’ll be on the door`,
        at: "home",
        with: "pal",
        needs: { all: ["trail"], not: ["say.leave", ...before.not] },
        final: true,
        sets: ["op.on"],
        says: `${P} nods, a good few times. “I’d wanted you to say the other thing,” says ${P}. “I’d have done it anyway. I wanted to see if I would.” ${pal.He} pulls the light down. “${own.under},” ${pal.he} says to ${O}, and ${on(
          {
            chance: `${O} says, “Why are you being kind to me?” and then ${o.he}’s gone.`,
            sorry: `${O} says, “I hadn’t finished,” and ${P} says, “You can finish after.”`,
            sent: `${O} grabs the player’s wrist, and says, “Don’t let them say that it was ${pal.him},” and lets go of it a finger at a time.`,
          },
        )}`,
        note: `You told ${P} to do it.`,
        hint: `${P} is waiting for somebody to say it out loud.`,
      },
      {
        id: "say.leave",
        what: `tell ${P} that nobody would blame ${pal.him}, and that you’ll stay either way`,
        at: "home",
        with: "pal",
        needs: { all: ["trail"], not: ["say.do", ...before.not] },
        final: true,
        sets: ["op.on"],
        says: `“No,” says ${P}. “They wouldn’t, would they?” ${pal.He} takes ${pal.his} gloves off. ${pal.He} gets as far as the door and stands there, with one hand on the light switch. It’s very quiet. You can hear ${O} trying not to make a noise. Then ${P} says something under ${pal.his} breath, and it’s not a nice word, and ${pal.he} goes and gets another pair of gloves. “${own.under},” ${pal.he} says to ${O}, quite roughly.`,
        note: `You told ${P} that nobody would blame ${pal.him}. ${pal.He} put ${pal.his} gloves back on.`,
      },
      {
        id: "op.alone",
        what: `do it yourself, the way that ${P} would have, with ${O} telling you when it hurts`,
        at: "home",
        needs: { all: ["told", "pal.out"], not: ["op.on", "pal.dead", ...before.not] },
        final: true,
        sets: ["op.on", "trail"],
        says: `${P} is in a bed across town, on the phone, with the picture on. ${pal.He} says left. ${pal.He} says no, your other left. ${O} has got hold of the edge of the table. “Is that ${P}?” ${o.he} says. “${pal.He} sounds tired.” Nobody can think of anything to say to that.`,
        note: `You’re doing it yourself, with ${P} on the phone.`,
        hint: `${P} can’t be there to do it. ${pal.He} can still talk.`,
      },
      {
        id: "end.back",
        what: `go after them, and get ${O} back onto a table`,
        at: "bar",
        needs: { any: ["end.lost", "end.left"], not: ["through"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["back.bad"],
          says: `They get ${o.him} out of the car. It has only been ten minutes. ${o.He} is quite warm. ${o.He} has got a hand inside ${o.his} coat, holding the stitches shut, just as ${o.he} had been told to.`,
        },
        says: `They’ve left ${o.him} in the back of the car, with a blanket over ${o.him}, and gone in for a drink while they waited. ${O} is sitting up. ${o.He} has been holding ${o.self} together with both hands for ten minutes. “I was told not to let go,” says ${O}.`,
        note: `You went and got ${O} back.`,
        hint: `They haven’t gone far. They’re back in the bar, waiting for it to be over.`,
      },
      {
        id: "sit.up",
        what: `sit up with ${P} until ${O} wakes`,
        at: "home",
        needs: { all: ["through"], not: [...lost, "pal.out"] },
        final: true,
        says: `It gets light. ${O} opens ${o.his} eyes, and the first thing ${o.he} sees is ${P}, and it’s hard to say which of them looks more frightened. ${on(
          {
            chance: `“I’d have had it coming,” says ${O}. “Yes,” says ${P}. ${pal.He} takes ${o.his} pulse.`,
            sorry: `${O} says it then. It takes about a minute. It’s not very well put. ${P} listens to all of it with two fingers on ${o.his} wrist, and at the end says, “Eighty-one. That’s good.”`,
            sent: `“They’ll say that you did it anyway,” says ${O}. “Then you’d better get up and walk about,” says ${P}.`,
          },
        )} Then ${pal.he} washes ${pal.his} hands, and holds one of them out to the player. There’s something in it. ${own.puts} It takes twenty minutes. ${pal.He} asks the player to count, and nobody gets to the end of it.`,
        ends: "lived",
      },
      {
        id: "clear.up",
        what: `help ${P} clear up`,
        at: "home",
        needs: { all: ["through", ...lost], not: ["pal.out"] },
        final: true,
        says: `${P} does the face last. ${pal.He} says that somebody will have to be told, and that ${pal.he} supposes that it’s ${pal.him}. The player mops. When it’s all done, and there is nothing left to put away, ${P} opens a drawer and looks into it for a while. “Get up on the table,” says ${P}. “No. There’s nothing wrong with you. There isn’t going to be, either.” ${own.puts} ${pal.His} hands are perfectly steady.`,
        ends: "died",
      },
      {
        id: "sit.ill",
        what: `sit with ${O} till it’s light, and then go and tell ${P}`,
        at: "home",
        needs: { all: ["through", "pal.out"], not: [...lost, "pal.dead"] },
        final: true,
        says: `${O} wakes up, and wants to know where ${P} is. So the player tells ${o.him}, and ${o.he} doesn’t say anything for quite a time. They go together. ${P} is propped up on three pillows, and asks to see the stitches before ${pal.he} asks anything else. “That’s a disgrace,” says ${P}. “That’ll hold.” ${pal.He} has had somebody bring a thing over, in a box, and ${pal.he} does it from the bed, with one hand. ${own.puts}`,
        ends: "lived",
      },
      {
        id: "tell.ill",
        what: `go and tell ${P} how it came out`,
        at: "home",
        needs: { all: ["through", "pal.out", ...lost], not: ["pal.dead"] },
        final: true,
        says: `${P} had heard it, on the phone. ${pal.He} lets the player say it all the same. Then ${pal.he} asks where the player had put their thumb, and says that it was the right place. “I’d have lost ${o.him} too,” says ${P}. It might even be true. ${pal.He} has had somebody bring a thing over, in a box, and ${pal.he} does it from the bed, with one hand, and doesn’t ask. ${own.puts}`,
        ends: "died",
      },
      {
        id: "take.air",
        what: `take ${P} outside for a quarter of an hour, and shut the door behind you`,
        at: "home",
        with: "pal",
        needs: { all: ["offer.heard"], not: ["op.on", "pal.out", ...before.not] },
        final: true,
        says: `It’s a nice night. They stand by the bins. ${P} talks about what ${pal.he} might do to the place, if ${pal.he} had the money: a second bed, a window. Someone goes past them, and says good evening. After about ten minutes ${P} stops talking. ${pal.He} looks at the door, and then at the player, and ${pal.he} doesn’t go in. That’s the thing. ${pal.He} stands there with the player and doesn’t go in.`,
        ends: "gave",
      },
      {
        id: "lights",
        what: `go in, and turn off the light over the table`,
        at: "home",
        needs: { all: ["pal.dead"] },
        final: true,
        says: `There’s a line outside. They’ve been there since six. Nobody had told them. ${N} is going along it, one by one, and none of them are leaving. The player goes in past them all and finds the switch. ${P}’s gloves are on the side, one inside the other, the way that ${pal.he} always took them off.`,
        ends: "alone",
      },
    ] satisfies StoryStep[],
    events: [
      {
        id: "tail",
        at: "away",
        when: { all: ["away.seen"], not: ["end", "through", "pal.dead"] },
        is: `Two of ${crew.name} have come in behind the player, and one of them shuts whatever there is to shut. “It’s a sad story,” says the one who’s doing the talking. “We’d like it to stay as it is. We’d like you to go home and be sad.”`,
        note: `Two of ${crew.name} were waiting where it happened. They want nobody looking into it.`,
        threat: { who: "w.2", over: `what the player’s just read` },
      },
      {
        id: "end",
        at: "home",
        when: { all: ["op.on"], not: ["through", "end.back", "pal.out"] },
        is: `“Clamp,” says ${P}, and there’s a click. “That’ll keep for ten minutes, if nobody jogs the table.” And that’s when the door goes. ${crew.how} ${boss} takes in the table, and the light, and the gloves. ${on(
          {
            chance: `“Somebody’s got there before us,” says ${boss}. “You can stop now, Doctor. We’ll take it from here.”`,
            sorry: `“That’s ${o.him},” says ${boss}. “That’s the one who can’t keep a thing to ${o.self}.”`,
            sent: `“But you’re supposed to be glad,” says ${boss} to ${P}. ${crew.boss.He} sounds really put out. “Do you not know who that is?”`,
          },
        )} ${P} peels off one glove, and then the other, and says that visiting hours are over.`,
        threat: { who: "crew.1", over: `${O}, who’s not to get up off that table` },
        fight: "end",
      },
      {
        id: "end.solo",
        at: "home",
        when: { all: ["op.on", "pal.out"], not: ["end", "through", "end.back"] },
        sets: ["end"],
        is: `“Clamp,” says ${P}, on the phone, “and leave it, it’ll keep for ten minutes.” And that’s when the door goes. ${crew.how} ${boss} takes in the table, and the light, and that it’s only the player. “You’re not a doctor,” says ${boss}. “No,” says ${P}’s voice, out of the phone, “but I’m in the room.”`,
        threat: { who: "crew.1", over: `${O}, who’s not to get up off that table` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "tail",
        who: [{ who: "w.2" }, { who: "w.3" }],
        wants: "beat",
        crowd: "empty",
        at: "away",
      },
      {
        id: "end",
        who: [
          { who: "crew.1" },
          { who: "crew.2" },
          { who: "crew.3", when: { not: ["way.known"] } },
          { who: "w.3", when: { any: ["seen.asking"] } },
        ],
        wants: "kill",
        crowd: "empty",
        at: "home",
        beside: [{ who: "one" }],
        plan: {
          as: { one: "minded" },
          goal: [
            {
              when: { all: ["held"] },
              kind: "hold",
              rounds: 4,
              guard: "one",
              says: `Keep them off the table for as long as the clamp will hold`,
              met: `You’d both got back to the table with a minute in hand, and you knew where to hold. It was tied off, and somebody held up two red hands for everybody to see. ${O} was going to live. There was no sense in it any more, and they went home.`,
              missed: `The clamp came off with nobody there to see it. There was only time to do about half of what there was to do.`,
              hurt: `They got to the table. ${O} had a new hole in ${o.him}, in the one place where there hadn’t been room for it.`,
            },
            {
              kind: "hold",
              rounds: 5,
              guard: "one",
              says: `Keep them off the table for as long as the clamp will hold`,
              met: `The clamp held. It was tied off with about a breath to spare. ${O} was going to live, and anybody could see it, and there was no sense in it any more. They went home.`,
              missed: `The clamp came off with nobody there to see it. There was only time to do about half of what there was to do.`,
              hurt: `They got to the table. ${O} had a new hole in ${o.him}, in the one place where there hadn’t been room for it.`,
            } satisfies PlannedGoal,
          ],
          waves: [
            {
              when: { not: ["way.known"] },
              round: 3,
              warned: 2,
              foes: [{ role: "tough", name: "Somebody by the back way" }],
            },
          ],
        },
      },
    ],
    endings: [
      {
        id: "lived",
        call: "I just checked the vitals again. I can take a break now. Fancy a cup of coffee?",
        title: "Nobody Gets to Four",
        over: `${O} lived. So did ${P}.`,
        after: [
          is(own.after.lived),
          is(
            on({
              chance: `${O} asked for the address of the place ${o.he} had been trying to get to that night. ${o.He} went round and told them that they’d been lucky.`,
              sorry: `${O} said all of it a second time, in the office, with the tape running. ${P} went along and held ${o.his} coat.`,
              sent: `Somebody had already written the report. It had ${P}’s name in it, and a time. ${O} turned up at the desk to ask about the spelling.`,
            }),
          ),
          is(
            `You’d said that nobody would blame ${pal.him}. ${P} says that it’s the most useful thing that anybody has ever told ${pal.him}. ${pal.He} found that ${pal.he} would.`,
            { all: ["say.leave"] },
          ),
          is(`${P} says that you’ve good hands, and that it’s a pity about the rest of you.`, {
            all: ["held"],
          }),
          is(
            `${P} did two weeks in one of ${pal.his} own beds, and complained about the service.`,
            {
              any: ["pal.out"],
            },
          ),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [{ who: "one", by: 3, is: `Alive because you kept a door shut.` }],
        news: [
          {
            when: { all: ["end.done"] },
            headline: "Clinic open as usual",
            deck: "Neighbors reported a disturbance at a small practice after hours. Patients arriving at six this morning were asked to mind the glass.",
          },
        ],
      },
      {
        id: "died",
        call: "I’ve been through the chart three times. Will you sit with me while I put it away?",
        title: "Under Physician",
        over: `${O} died, with ${P} trying.`,
        after: [
          is(own.after.died),
          is(
            on({
              chance: `Nobody came asking about ${o.him}. ${P} had thought that somebody would.`,
              sorry: `${o.He} never did get to finish. There was a letter in the coat. ${P} hasn’t opened it. ${pal.He} knows where it is.`,
              sent: `It came out just the way that they had wanted it to, only nobody believed it. There was you, and you’d seen ${pal.his} hands.`,
            }),
          ),
          is(`${P} knows now what ${pal.he} would do. ${pal.He} says that it’s worth knowing.`),
        ],
        pay: nobody,
        there: true,
        broker: 1,
      },
      {
        id: "alone",
        title: "The Line Outside",
        over: `${P} is dead.`,
        after: [
          is(
            `${N} keeps the place open two mornings a week, for the dressings. There’s always somebody there who wants to tell you what ${P} did for them.`,
          ),
          is(
            `${O} comes too, and stands at the end of the line, and lets everybody else go first.`,
            {
              all: ["through"],
              not: lost,
            },
          ),
          is(`Nobody ever found out who was on the table.`, { not: ["through"] }),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
      },
      {
        id: "gave",
        title: "A Quarter of an Hour",
        over: `You took ${P} out for some air.`,
        after: [
          is(own.after.gave),
          is(
            on({
              chance: `It turns out that ${O} had been on ${o.his} way to take something back. Nobody will ever know what.`,
              sorry: `There was a letter in the coat, addressed to ${P}. Somebody pushed it under the door. It was six years old, and had been rewritten a good many times.`,
              sent: `On the Monday somebody came about ${P}’s license. They had a photograph of a page, and a time of death, and a witness who’d seen ${pal.him} standing outside.`,
            }),
          ),
          is(
            `${P} doesn’t blame you. ${pal.He} has said so. ${pal.He} just doesn’t turn ${pal.his} back on you.`,
          ),
        ],
        pay: [{ flat: fee, says: `${man.first} had it ready in an envelope, with a black edge.` }],
        broker: -6,
        leaves: [
          {
            key: "theirs-air",
            title: `${P} has been thinking about those fifteen minutes`,
            summary: `You took ${P} outside, and somebody died. ${pal.He} has worked out by now that it wasn’t for the air.`,
            who: "pal",
            days: 12,
          },
        ],
      },
      {
        id: "late",
        title: "Six in the Morning",
        over: `It got to be morning without you.`,
        after: [
          is(`There was nobody to open up.`, { any: ["pal.dead"] }),
          is(
            `${O} was on that table all night with nobody at it. ${P} rang every hour, from ${pal.his} own bed. It was only the last time that no one picked up.`,
            { all: ["pal.out"], not: ["pal.dead", "through"] },
          ),
          is(
            `${P} did it alone, in the end, with the door locked and a chair against it. It took until six. ${pal.He} won’t say how it came out, and ${pal.he} has given the table away.`,
            { not: ["pal.out", "pal.dead", "through"] },
          ),
          is(`${P} had sat up, and nobody had come to sit with ${pal.him}.`, {
            all: ["through"],
            not: ["pal.dead"],
          }),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "Unqualified",
        over: `You told ${P} that you couldn’t come.`,
        after: [
          is(
            `“No,” said ${P}. “Quite right. It’s late.” You could hear the water running again before ${pal.he}’d rung off.`,
          ),
        ],
        pay: nothing,
        broker: -2,
      },
    ],
  };
}
