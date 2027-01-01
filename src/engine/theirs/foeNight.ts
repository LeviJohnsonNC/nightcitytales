/** The night that whoever wants the player dead asks to see them. Somebody has got hold of the one
 * person they never told anybody about, and there is nobody else that they can ask. How it is
 * left between the two of them is what it is really about. House rule from end to end.
 * Whoever plays this game should not read on. */
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import type { OwnFoe } from "./foes";
import { WHO, type Night, type Pal } from "./night";

/** Who gave that person away: somebody who works for them, a debt of that person's own, or they
 * themselves, by keeping it so well hidden. */
export const FOE_TRUTHS = ["near", "one", "pal"] as const;
type Truth = (typeof FOE_TRUTHS)[number];
const FEE = [2000, 3500, 5000] as const;

export function foeNight(
  d: Deal,
  pal: Pal<OwnFoe>,
  drawn: string,
  /** What they fight with, and what they look like, which is the same as on any other day. */
  arms: Pick<Night["people"][number], "kind" | "look"> & { as: string },
): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one, near } = own;
  const P = pal.first;
  // "the Deacon" is "The Deacon" at the front of a line.
  const Pc = P.replace(/^./, (c) => c.toUpperCase());
  const O = one.first;
  const o = wordsFor(one.gender);
  const N = near.name;
  d.taken(own.home.placeKey, own.away.placeKey);
  const crew = d.crew(["scavs", "kestrel", "ostlers", "glass", "sixth"]);
  const payer = d.who("payer", { as: "rich" });
  const boss = crew.boss.first;
  const bar = d.place("meet");
  const den = d.place(d.pick(["stores", "ruin"] as const));
  const fee = FEE[atMost2(d.tier)]!;
  const before = { not: ["swing", "end", "through"] };
  const lost = ["one.lost"];

  return {
    title: "The Name on Both Lists",
    quit: "quit",
    offer: {
      line: `${Pc} wants to see you, by yourself, and it isn’t for that`,
      client: pal.name,
      clientOrg: "nobody at all, tonight",
      pitch: own.pitch,
      ask: `Go and hear what ${P} wants, or don’t`,
      risk: `${Pc} has tried to have you killed. If you don’t go, ${pal.he} will come and see you instead.`,
      spot: "home",
    },
    days: { most: 3, ends: "late" },
    goal: [
      {
        when: { all: ["through", ...lost] },
        is: `${O} is dead, and ${P} is still there. Settle it between the two of you, however you’re going to.`,
      },
      {
        when: { all: ["through"] },
        is: `${O} is out of it. That leaves you and ${P}. Settle it, however you’re going to.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `It went wrong, and they’ve still got ${O}. There’s one more thing to try.`,
      },
      {
        when: { all: ["den.known", "helping"] },
        is: `You know where they have ${O}. Go and get ${o.him}, with ${P} or without.`,
      },
      {
        when: { all: ["helping"] },
        is: `You’ve said that you’ll help. Find out where they’re keeping ${O}, and who told them that there was such a person.`,
      },
      {
        when: { all: ["told"] },
        is: `${Pc} has asked for your help. Say yes, or finish it here, or walk out.`,
      },
      { is: `${Pc} has asked you to come by yourself. ${pal.He} says that it isn’t a trap.` },
    ],
    turns: [{ id: "through", when: { any: ["end.won", "end.calm", "end.back"] } }],
    people: [
      {
        id: "pal",
        name: pal.name,
        card: "Wants you dead",
        is: `the player’s ${WHO.enemy}. As a rule ${pal.he} ${own.tell}`,
        voice: "the way they have always talked to the player, with something the matter under it",
        wants: `${O} back, and not to have to say thank you for it`,
        front: [
          {
            when: { all: ["through", ...lost] },
            is: `${pal.He} is very quiet, and very exact, and has put ${pal.his} coat over ${O}.`,
          },
          {
            when: { all: ["through"] },
            is: `${pal.He} keeps looking at the player, and starting to say something, and then seeing to ${O} instead.`,
          },
          {
            when: { any: ["swing"] },
            is: `${pal.He} looks almost relieved.`,
          },
          {
            when: { all: ["sore", "first"] },
            is: `${pal.He} has told the player more than ${pal.he} has told anyone in years, and is appalled, and hasn’t stopped.`,
          },
          {
            when: { any: ["helping"] },
            is: `${pal.He} does as the player says, at once, and hates it. ${pal.He} still won’t stand with ${pal.his} back to them.`,
          },
          {
            when: { any: ["told"] },
            is: `${pal.He} has asked, and is waiting, and would sooner be shot.`,
          },
          { is: `${pal.He} is being civil. Both of ${pal.his} hands are where they can be seen.` },
        ],
        look: arms.look,
        kind: arms.kind,
        resist: { stat: 6, level: 5 },
        where: [
          { when: { all: ["through"] }, spot: "away" },
          { when: { any: ["go.in"] }, spot: "den" },
          { spot: "home" },
        ],
        phone: { any: ["helping"] },
      },
      {
        id: "one",
        name: one.name,
        card: `Is ${P}’s ${one.kin}`,
        is: one.is,
        voice: one.voice,
        wants: `to be out of there, and to know who it is that ${P} has brought`,
        front: [
          {
            when: { all: ["through"] },
            is: `${o.He} looks the player up and down, and says, “So you’re the one.”`,
          },
          {
            is: on({
              near: `${o.He} says that they knew where the spare key was. Only somebody who’d been there could have.`,
              one: `${o.He} says, straight off, that it’s ${o.his} own fault, and that nobody’s to tell ${P}.`,
              pal: `${o.He} says that they weren’t looking for ${o.him} at all. They’d only wanted to see where ${P} goes.`,
            }),
          },
        ],
        look: one.look,
        kind: "fists",
        resist: { stat: 5, level: 4 },
        where: [
          { when: { all: ["through"], not: lost }, spot: "away" },
          { when: { not: ["through", ...lost] }, spot: "den", as: "On a crate, with a blanket" },
        ],
      },
      payer.plays({
        card: `Is paying for all this`,
        is: `somebody comfortable who did business with ${P} once, and came out of it poorer`,
        wants: `${P} finished, slowly, and in front of people`,
        front: [
          {
            when: { any: ["offer.heard"] },
            is: `${payer.He} treats the player as an old friend, and has ordered for them.`,
          },
          {
            is: `${payer.He} raises a glass, and says that they ought to have met years ago. They’ve so much in common.`,
          },
        ],
        nerve: "hard",
        where: [{ spot: "bar", as: "At the table by the window, for two" }],
      }),
      ...crew.people(
        [{ when: { not: ["through"] }, spot: "den" }],
        `${P} to come through that door by ${pal.self}`,
        `${crew.boss.He} has a list of things that ${P} is to say, and a camera to say them into.`,
      ),
    ],
    spots: [
      {
        id: "home",
        name: own.home.name,
        placeKey: own.home.placeKey,
        ...(own.home.room && { room: own.home.room }),
        why: own.home.why,
        now: [is(own.home.is), is(`${N} is about somewhere. That’s ${near.who}.`)],
      },
      {
        id: "away",
        name: own.away.name,
        placeKey: own.away.placeKey,
        ...(own.away.room && { room: own.away.room }),
        open: { any: ["helping", "through"] },
        why: own.away.why,
        now: [
          is(own.away.is),
          is(`Somebody has been taken out of here in a hurry. There’s a cup on its side.`, {
            not: ["through"],
          }),
          is(`Somebody has picked the cup up, and washed it.`, { any: ["through"] }),
        ],
      },
      {
        id: "bar",
        name: `Where the money is`,
        placeKey: bar,
        open: { any: ["helping"] },
        why: `Whoever is paying ${crew.name} is sitting in here, and has asked for you by name.`,
        now: [is(`There’s a table by the window, and your chair’s been pulled out.`)],
      },
      {
        id: "den",
        name: `Where they’ve got ${O}`,
        placeKey: den,
        open: { any: ["den.known"] },
        why: `${crew.Name} have ${O} in here.`,
        now: [
          is(`There’s one light on, and a camera on three legs, pointing at an empty chair.`, {
            not: ["through"],
          }),
          is(`Somebody has kicked the camera over.`, { any: ["through"] }),
        ],
      },
    ],
    steps: [
      {
        id: "told",
        what: `sit down, and ask ${P} what this is`,
        at: "home",
        with: "pal",
        says: `${own.asks} ${pal.He} looks at the player, then, properly, for the first time. “You can say no,” says ${P}. “I would.”`,
        note: own.asksNote,
        hint: `${Pc} is waiting for you, and hasn’t brought anybody.`,
      },
      {
        id: "helping",
        what: `say that they’ll help`,
        at: "home",
        with: "pal",
        needs: { all: ["told"], ...before },
        says: `${Pc} doesn’t say thank you. ${pal.He} opens ${pal.his} mouth to, and what comes out is an address. “It doesn’t change anything,” says ${P}. “No,” says the player. They both look at the wall for a while.`,
        note: `You’ve told ${P} that you’ll help. It doesn’t change anything, ${pal.he} says.`,
        hint: `${Pc} has asked, and is waiting to be answered.`,
      },
      {
        id: "sore",
        what: `ask ${P} what it was, really, that ${pal.he} couldn’t let go`,
        with: "pal",
        needs: { all: ["told"], ...before },
        says: own.sore,
        note: own.soreNote,
        hint: `You know what you did to ${P}. You’ve never asked what it was about it.`,
      },
      {
        id: "first",
        what: `ask ${P} about the night that ${pal.he} made up ${pal.his} mind to it`,
        with: "pal",
        needs: { all: ["sore"], ...before },
        roll: { dv: 13 },
        says: `It takes ${pal.him} a while. ${own.first}`,
        note: own.firstNote,
        hint: `There was a night when ${P} decided on it, and something else had happened that day.`,
      },
      {
        id: "saw",
        what: `ask ${P} what ${pal.he} has found out about them, from all that watching`,
        with: "pal",
        needs: { all: ["helping"], ...before },
        says: own.saw,
        note: `${Pc} has had you followed for weeks, and has noticed things that your friends haven’t.`,
        hint: `Somebody who’s been following you for weeks must have got to know something.`,
      },
      {
        id: "meant",
        what: `ask what’s in the drawer`,
        at: "home",
        with: "pal",
        needs: { all: ["helping"], ...before },
        says: `${pal.He} could say that it was nothing. ${own.meant}`,
        note: own.meantNote,
        hint: `There’s something in that room with your name on it, and ${P} is standing in front of it.`,
      },
      {
        id: "looked",
        gain: "evidence",
        what: `go over the place that ${O} was taken from`,
        at: "away",
        needs: { all: ["helping"], ...before },
        says: on({
          near: `The door hasn’t been forced. The spare key’s still in the lock, on the outside, with a bit of string on it. Whoever used it had known which brick. There’s a list by the door of who has been round this month, in ${O}’s writing, and there are two names on it, and one of them’s ${N}.`,
          one: `The door hasn’t been forced. There are two cups out, and one of them’s for company. In the bin there’s an envelope with a red stamp on, and there are nine more behind the cooker, all sent to ${O}, and none of them opened.`,
          pal: `The door’s been taken off neatly, with tools. Across the way there’s a window with a chair in it, and a hundred cigarette ends. Somebody had sat there for weeks. They’d written down every night that ${P} came, and for how long, and how ${pal.he} looked going home.`,
        }),
        note: on({
          near: `Whoever took ${O} had used the spare key. Only ${N} and ${P} had ever been there.`,
          one: `${O} had let them in. There are ten red letters that ${o.he} had never opened.`,
          pal: `Somebody had watched ${P} come here for weeks. That’s how they knew.`,
        }),
        hint: `You’ve not been to look at the place that ${O} was taken from.`,
      },
      {
        id: "whose",
        what: on({
          near: `have it out with ${N}, about the key`,
          one: `ring the number on the red letters, and find out what was owed`,
          pal: `tell ${P} that it was ${pal.he} who had led them here`,
        }),
        ...(truth === "one" ? { at: "away" } : { at: "home" }),
        ...(truth === "pal" && { with: "pal" }),
        needs: { all: ["looked"], ...before },
        roll: { dv: 13 },
        sets: ["den.known"],
        says: on({
          near: `It isn’t hard. ${N} has been wanting to be asked. They’d said that nobody would be hurt, and that it’d only be to get ${P} to stop. “You’d have been next,” says ${N}. “I’ve seen the file on you. Somebody had to stop it.” ${N} had written down where they were taking ${O}, to have it, just in case, and holds it out as if it were hot.`,
          one: `It’s been sold on, twice, to ${crew.name}. ${O} had been borrowing. ${o.He} hadn’t wanted to go on taking it from ${P}, and hadn’t known how to say so. The voice on the phone is very sorry. There’s an address for paying in person, says the voice, and gives it to you, and asks how you’d heard about their rates.`,
          pal: `${Pc} doesn’t argue. ${pal.He} looks at the page with the times on. “I’d been so careful,” says ${P}. ${pal.He} had gone round by a different way, every night, and never told a soul. “If I’d just had ${o.him} to dinner, like anyone.” On the last page they’d written where they would take ${o.him}. They’d underlined it.`,
        }),
        note: on({
          near: `It was ${N} who’d told them, to make ${P} stop coming after you. You know where they’ve got ${O}.`,
          one: `${O} owed money, and hadn’t told ${P}. It’s been sold to ${crew.name}, and you know where they are.`,
          pal: `${Pc} had led them there ${pal.self}, by going every night. You know where they’ve got ${O}.`,
        }),
        hint: on({
          near: `There were only ever two people who’d been to see ${O}, and one of them’s ${P}.`,
          one: `Somebody had written to ${O} ten times, in red, and nobody has rung them back.`,
          pal: `They’d followed somebody to that door, night after night, and ${P} ought to be told who.`,
        }),
      },
      {
        id: "asked.den",
        what: `find out where they’re keeping ${O}`,
        at: "bar",
        needs: { all: ["helping"], not: ["den.known", ...before.not] },
        roll: { dv: 15 },
        miss: {
          says: `The barman says that he couldn’t possibly. Then he goes and has a word with somebody, and they both look over.`,
          sets: ["seen.asking"],
        },
        sets: ["den.known", "way.in"],
        says: `One of ${crew.name} has been drinking on the slate all week, and talks. They’ve got somebody who won’t eat what they’re given, and has had them out twice for something else. There’s a loading door round the back that won’t shut.`,
        note: `You know where they’ve got ${O}. There’s a loading door round the back that won’t shut.`,
        hint: `Whoever’s paying drinks in one place, and so do the people being paid.`,
      },
      {
        id: "offer.heard",
        what: `sit down with ${payer.first}, and hear what ${payer.he} has to say`,
        at: "bar",
        with: "payer",
        needs: { all: ["helping"], ...before },
        says: `“You of all people,” says ${payer.first}, and pours. “I do like that. ${Pc} had to come to you.” ${payer.He} has it all worked out. “Go home. That’s all. Don’t turn up. ${pal.He}’ll go in there by ${pal.self}, and you’ll never have to look behind you again, and there’s ${fee} in it. You won’t have done a thing.” ${payer.He} slides a dish of nuts across. “You’ve thought about it already. Anybody would.”`,
        note: `${payer.name} would pay you ${fee}eb to go home, and let ${P} walk in there alone.`,
        hint: `There’s a chair pulled out for you in there, and somebody who’s bought your drink.`,
      },
      {
        id: "go.in",
        what: `go in there with ${P}`,
        at: "den",
        needs: { all: ["helping", "den.known"], not: ["go.in", ...before.not] },
        final: true,
        says: `${Pc} comes. Outside there’s a moment when one of the two of you has got to go first, and have the other one behind them. ${Pc} looks at the player. Then ${pal.he} turns round, and goes in, and doesn’t look back to see.`,
        note: `You’ve gone in for ${O}, and ${P} went first.`,
        hint: `You know where they are. ${Pc} is waiting to be told that it’s time.`,
      },
      {
        id: "end.back",
        what: `go back in there, and get ${O} out`,
        at: "den",
        needs: { any: ["end.lost", "end.left"], not: ["through"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["one.lost"],
          says: `They’d been in a hurry. ${O} is where they’d left ${o.him}, with the blanket pulled up. ${o.He} had been drawing something in the dust with one finger, and had nearly finished.`,
        },
        says: `They’re loading up, and rowing about whose fault it was. ${O} is on the crate with nobody looking. ${o.He} has already got the rope off. “I was giving it ten minutes,” says ${O}.`,
        note: `You went back in there for ${O}.`,
        hint: `They’re still there, and they’re packing. It’ll be too late in an hour.`,
      },
      {
        id: "one.told",
        what: `ask ${O} what ${P} is really like`,
        at: "away",
        with: "one",
        needs: { all: ["through"], not: lost },
        says: `${o.He} puts the water on first. ${own.told} In the next room something gets dropped, and picked up again, very quietly.`,
        note: own.toldNote,
        hint: `There’s one person who’s known ${P} since before any of it, and is putting the water on.`,
      },
      {
        id: "side",
        what: `tell ${P} that it’s over, and that ${pal.he} isn’t by ${pal.self}`,
        at: "away",
        needs: {
          all: ["through"],
          any: ["first", "one.told", "saw"],
          not: ["swing"],
        },
        final: true,
        says: `${Pc} was going to say something else. ${pal.He} had it ready. “Why?” says ${P}. The player hasn’t got a very good answer to that, and gives ${pal.him} the one they have. ${own.over.side} Before you go ${pal.he} gives you something. ${own.gift}.`,
        hint: `It could stop here. You know ${pal.him} rather better than you did.`,
        ends: "side",
      },
      {
        id: "peace",
        what: `call it quits with ${P}, fair and square`,
        at: "away",
        needs: { all: ["through"], not: ["swing"] },
        final: true,
        says: `“So,” says ${P}. “So,” says the player. ${own.over.peace} They both go out by different doors.`,
        hint: `You’re about as even as two people get. One of you has to say so.`,
        ends: "peace",
      },
      {
        id: "swing",
        what: `finish it with ${P}, here and now`,
        at: "home",
        with: "pal",
        needs: { all: ["told"], not: ["go.in", "through"] },
        final: true,
        says: `${Pc} nods, slowly, as if the player had got the right answer. “I’d hoped,” says ${P}, and doesn’t say what. ${pal.He} moves the chair out of the way, to give the both of them some room.`,
        note: `You’ve told ${P} that it finishes here.`,
        hint: `${pal.He} is by ${pal.self}, and nobody knows that you’re here. It’s never going to be easier.`,
      },
      {
        id: "sell",
        what: `take ${payer.first}’s money, and go home`,
        at: "bar",
        with: "payer",
        needs: { all: ["offer.heard"], not: ["go.in", ...before.not] },
        final: true,
        says: `It’s in an envelope, under the nuts. ${payer.first} doesn’t look at it. “There,” says ${payer.first}. “And you never lifted a finger.” It isn’t late. The player walks home by the long way. Their phone goes twice, and it’s ${P} both times, and then it doesn’t go again.`,
        ends: "sold",
      },
    ] satisfies StoryStep[],
    events: [
      {
        id: "duel",
        at: "home",
        when: { all: ["swing"] },
        is: `${Pc} has stopped talking. ${pal.He} is looking at the player’s hands, and has begun, very slightly, to smile. There’s nobody else in it. There never was.`,
        threat: { who: "pal", over: `everything there’s been between them` },
        fight: "duel",
      },
      {
        id: "end",
        at: "den",
        when: { all: ["go.in"], not: ["through", "end.back"] },
        is: `${crew.how} ${boss} has the camera going. “Just the one of you, we’d said,” says ${boss}, and then sees which two it is, and has to sit down. “Oh, that’s good,” says ${boss}. “That’s lovely. You two hate each other!” ${on(
          {
            near: `“${N} said that you’d be glad of it,” ${crew.boss.he} says, to the player.`,
            one: `“It’s only what’s owed,” ${crew.boss.he} says. “It’s just that it’s owed by somebody with such an interesting family.”`,
            pal: `“You want to vary your evenings,” ${crew.boss.he} says, to ${P}.`,
          },
        )} ${O} is on the crate behind them, and has started to edge along it.`,
        threat: { who: "crew.1", over: `${O}, and what ${P} is going to say to the camera` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "duel",
        who: [{ who: "pal" }],
        wants: "kill",
        crowd: "empty",
        at: "home",
        plan: { as: { pal: arms.as as "runner" } },
      },
      {
        id: "end",
        who: [{ who: "crew.1" }, { who: "crew.2" }, { who: "crew.3", when: { not: ["way.in"] } }],
        wants: "kill",
        crowd: "empty",
        at: "den",
        beside: [{ who: "pal" }, { who: "one" }],
        plan: {
          as: { one: "minded" },
          goal: [
            {
              when: { any: ["way.in"] },
              kind: "out",
              guard: "one",
              says: `Get ${O} out by the loading door`,
              met: `${O} was out of the back before anybody had turned round. ${Pc} came last, walking backwards, between the player and all of it.`,
              hurt: `${O} was hit on the way to the door. ${Pc} carried ${o.him} the rest of it, and didn’t say a word.`,
            },
            {
              kind: "hold",
              rounds: 6,
              guard: "one",
              says: `Keep them off ${O} until ${N} gets here with the car`,
              met: `There was a horn outside, and it didn’t stop. ${N} had driven it as far in as it’d go.`,
              hurt: `${O} was hit. ${Pc} had seen it coming, and hadn’t been near enough.`,
            },
          ],
        },
      },
    ],
    endings: [
      {
        id: "dead",
        when: { any: ["pal.dead"] },
        title: "One List",
        over: `${pal.name} is dead.`,
        after: [
          is(
            `${O} rang, a week later, off a phone that wasn’t ${o.his}. ${o.He} asked if it was quick. ${o.He} didn’t ask who it was that had picked up.`,
            { not: lost },
          ),
          is(`They were buried on the same day. ${N} had seen to it.`, { all: lost }),
          is(`Nobody is coming for you. You still go home a different way.`),
        ],
        pay: nothing,
        broker: 0,
        news: [
          {
            headline: "A quiet funeral",
            deck: "Nobody would say who had paid for the flowers. The deceased is understood to have had a long list of people who might have sent them, and one who did.",
          },
        ],
      },
      {
        id: "beaten",
        call: "I know you could have gone further. I want to know what stopped you.",
        when: { any: ["duel.won"] },
        title: "Exactly What It Looked Like",
        over: `You beat ${P}, and left it there.`,
        after: [
          is(own.over.beaten),
          is(own.after.beaten),
          is(
            `${O} was let go, in the end. There’d been nobody left worth showing the film to. ${o.He} has been told that it was a fall.`,
          ),
        ],
        pay: nothing,
        broker: 0,
      },
      {
        id: "peace.duel",
        call: "I’ve been thinking about that chair. Meet me there again? Just to sit this time.",
        when: { any: ["duel.calm"] },
        title: "Nobody Moved the Chair Back",
        over: `It was going to be finished there, and it wasn’t. You and ${P} are quits.`,
        after: [
          is(
            `You both stood there until it had got silly. Then ${P} sat down, and you did. ${pal.He} was out of that door before you were, and had ${O} home by morning. ${pal.He} has never said how.`,
          ),
          is(own.after.peace),
        ],
        pay: nothing,
        broker: 0,
      },
      {
        id: "worse",
        when: { any: ["duel.lost", "duel.left"] },
        title: "It Doesn’t Change Anything",
        over: `You didn’t finish it, and neither did ${P}.`,
        after: [
          is(own.after.worse),
          is(
            `${pal.He} went in there for ${O} by ${pal.self}, and came out with ${o.him}. ${pal.He} has had some practice, lately, at coming out of things.`,
          ),
        ],
        pay: nothing,
        broker: 0,
      },
      {
        id: "side",
        call: "I’m trying to work out how to ask you for a drink without making it sound like a threat.",
        title: "The Only One on It",
        over: `It’s over, and ${P} is on your side.`,
        after: [
          is(own.after.side),
          is(`${O} has you down for Sundays. Nobody asked either of you.`, { not: lost }),
          is(`You were the only two people at it. ${pal.He} stood next to you.`, { all: lost }),
          is(
            on({
              near: `${N} still has the job. ${Pc} says that it was the first time in years that anybody had told ${pal.him} no.`,
              one: `The red letters have been paid. ${Pc} says that ${o.he} is never to hide a thing like that again, and then you both look at ${pal.him}.`,
              pal: `${Pc} goes round there by the front, now, in daylight.`,
            }),
          ),
        ],
        pay: nothing,
        there: true,
        broker: 0,
        keeps: [
          {
            when: { not: lost },
            who: "one",
            by: 2,
            is: `${Pc}’s ${one.kin}. ${o.He} thinks that you’re good for ${pal.him}.`,
          },
        ],
        news: [
          {
            headline: "Old enemies seen eating",
            deck: "Two people who were widely expected to kill one another have been seen sharing a table. Several bets have been called off, and a man is being comforted.",
          },
        ],
      },
      {
        id: "peace",
        call: "I’ve crossed your name off. I want to hear you say you did the same.",
        title: "By Different Doors",
        over: `You and ${P} are quits.`,
        after: [
          is(own.after.peace),
          is(`${O} waves, if ${o.he} sees you across the street. ${Pc} doesn’t. ${pal.He} nods.`, {
            not: lost,
          }),
          is(
            `There’s a stone. It’s got ${O}’s name on it, and you know who comes, since the grass is worn.`,
            {
              all: lost,
            },
          ),
        ],
        pay: nothing,
        broker: 0,
        keeps: [
          {
            when: { not: lost },
            who: "one",
            by: 1,
            is: `${Pc}’s ${one.kin}. You got ${o.him} out of somewhere.`,
          },
        ],
      },
      {
        id: "sold",
        title: "Never Lifted a Finger",
        over: `You took the money, and went home.`,
        after: [
          is(
            `${Pc} went in there by ${pal.self}. ${pal.He} came out of it, and ${O} did too. It was a near thing, and ${pal.he} had waited outside for you for an hour.`,
          ),
          is(`${payer.name} has moved, and hasn’t said where. ${payer.He} was in a hurry.`),
        ],
        pay: [{ flat: fee, says: `${payer.first} had it ready. It’s been counted twice.` }],
        broker: -3,
      },
      {
        id: "peace.late",
        when: { all: ["through"], from: 4 },
        title: "Nobody Said Anything",
        over: `Neither of you ever said that it was over. It was, though.`,
        after: [
          is(
            `You’d got ${O} out, and ${P} had been meaning to ring, and so had you. After a while it was silly. Nobody has come for you.`,
            { not: lost },
          ),
          is(
            `There was ${O} to bury, and you’d both gone home from that by different ways. Nobody has come for you.`,
            { all: lost },
          ),
          is(own.after.peace),
        ],
        pay: nothing,
        broker: 0,
      },
      {
        id: "late",
        title: "Until Friday",
        over: `It got to be the third night.`,
        after: [
          is(
            `${Pc} went without you. ${pal.He} got ${O} out, and left something of ${pal.his} own behind, and hasn’t told anybody what.`,
          ),
        ],
        pay: nothing,
        broker: 0,
      },
      {
        id: "quit",
        title: "You Would Say That",
        over: `You told ${P} no.`,
        after: [
          is(
            `“I’d have said the same,” said ${P}. ${pal.He} sounded as if ${pal.he} had been hoping to be wrong. ${own.after.worse}`,
          ),
        ],
        pay: nothing,
        broker: 0,
      },
    ],
  };
}
