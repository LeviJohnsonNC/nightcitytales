/** The second of the friend's own nights, for somebody who was there for the first or missed
 * it. House rule from end to end. Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import { asThemselves, good, type Before, type Night, type Pal } from "./night";

export const SECOND_TRUTHS = ["shield", "hook", "true"] as const;
type Truth = (typeof SECOND_TRUTHS)[number];
const PRICE = [3000, 5000, 8000] as const;
/** What it takes to be left alone, for whoever would sooner pay. */
const OFF = [900, 1500, 2500] as const;

/** Anywhere there is some to look at. */
const WATER = ["j3", "j4", "p1", "s2", "w5"] as const;

export function secondNight(d: Deal, pal: Pal, drawn: string, before: Before): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const P = pal.first;
  const O = own.one.first;
  const o = wordsFor(own.one.gender);
  const N = own.near.name;
  const view = d.pick(WATER);
  d.taken(own.home.placeKey, view);
  const crew = d.crew(["scavs", "sixth", "maelstrom", "tygers", "valentinos"]);
  const more = d.crew([crew.id], "w");
  const book = d.who("book", { as: "office", old: true });
  const diner = d.place("meet");
  const flat = d.place("cubes");
  const yard = d.place("stores");
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const price = PRICE[atMost2(d.tier)]!;
  const off = OFF[atMost2(d.tier)]!;
  const over = ["end.won", "end.calm", "end.back", "paid.off"];
  const why =
    before === "home" || before === "bye"
      ? `Somebody lost a great deal of money on the night that you went up those stairs for ${O}. They have been very patient about it.`
      : before === "gone"
        ? `It’s about the night that ${O} died. You weren’t quiet about it, on the way out, and somebody’s brother was on the stairs.`
        : before === "paid"
          ? `The people whom ${P} did that one night’s work for thought it over, and decided that there’d been one person too many in the room.`
          : `It’s about a job that you did. ${book.first} won’t say which, and seems surprised that you’d have to ask.`;
  const mid = { all: ["out.met"], not: ["end", "got"] };

  return {
    title: "Nothing, Really",
    quit: "quit",
    offer: {
      line: `${P}, who says that it’s nothing`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: `“It’s nothing. No, really. I just thought, we never go anywhere, do we? Without somebody bleeding.” ${P} laughs a bit too soon. “There’s a place with pies. And then I thought that we could go and look at the water, or something. My treat. Tonight, I mean. It’d have to be tonight.” Somewhere behind ${pal.him} a car door shuts, and ${pal.he} waits until it has. “Say yes. Go on. I’ve ironed a shirt.”`,
      ask: `Spend the night going nowhere much with ${P}`,
      risk: `None at all, says ${P}. Twice.`,
      spot: "diner",
    },
    days: { most: 1, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead. Somebody ought to go back to ${pal.his} place, and it’s you.`,
      },
      {
        when: { all: ["got"] },
        is: `Nobody is coming for you anymore. That leaves you and ${P}.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `The price still stands, and they know your face now. There’s one more way to get at that book.`,
      },
      {
        when: { any: ["told"] },
        is: `There is ${price}eb on you, and it is in one person’s book. See to it, and decide what to do about ${P}.`,
      },
      {
        when: { all: ["trail"] },
        is: `${P} is lying to you, and it’s about you. Either have it out, or give ${pal.him} the room to say it.`,
      },
      {
        when: { all: ["out.met"] },
        is: `Go along with it, and find out what’s the matter with ${P}.`,
      },
      { is: `${P} wants to take you out for a pie. That’s all.` },
    ],
    turns: [
      { id: "got", when: { any: over } },
      { id: "told", when: { any: ["faced", "waited", "book.asked"] } },
      {
        id: "trail",
        when: { some: [2, ["agent.seen", "coat.felt", "view.sat", "tail", "near.asked"]] },
        note: on({
          shield: `Put together: ${P} has been paying somebody, for weeks, and is running out. Whatever it is that ${pal.he} is buying, it’s to do with you.`,
          hook: `Put together: ${P} is supposed to have you somewhere at a certain hour, and has been driving round and round so as not to get there.`,
          true: `Put together: somebody has paid ${P} already. ${pal.He} knows where you’re meant to be tonight, since ${pal.he} was the one who told them.`,
        }),
      },
    ],
    people: [
      asThemselves(
        pal,
        on({
          shield: `the player never to find out`,
          hook: `the night to go on, and not to have to choose`,
          true: `to be caught`,
        }),
        [
          {
            when: { all: ["got"] },
            is: `${pal.He} stands a little way off, with ${pal.his} hands where they can be seen, as if that had been asked for.`,
          },
          {
            when: { any: ["told"] },
            is: `${pal.He} has stopped being funny. ${pal.He} does what the player says, at once, and doesn’t look up.`,
          },
          {
            is: `${pal.He} is having a lovely time. ${pal.He} says so every few minutes. For once ${pal.he} never ${own.tell}.`,
          },
        ],
      ),
      {
        id: "near",
        name: N,
        card: `Somebody ${P} looks out for`,
        is: `${own.near.who}. Worried, and trying not to be a nuisance`,
        voice: "asks if it’s a bad time, and means it",
        wants: `${P} to eat something`,
        front: [
          { when: { any: ["near.out"] }, is: `Has a bag packed, and is being brave about it.` },
          {
            is: on({
              shield: `Says that ${P} has been selling things. Isn’t supposed to have noticed.`,
              hook: `Talks about the weather, and keeps looking at the wardrobe door.`,
              true: `Is very proud of a new coat, and of who it came from.`,
            }),
          },
        ],
        look: { as: "street" },
        kind: "fists",
        where: [{ when: { not: ["near.out"] }, spot: "flat" }],
      },
      book.plays({
        card: "Keeps the book",
        is: `an accountant: writes down who is worth what, takes a tenth, and has not wished anybody ill in ${book.his} life`,
        wants: `the columns to agree`,
        front: [
          {
            is: `${book.He} is pleased to meet the player at last. ${book.He} has had them down as taller.`,
          },
        ],
        nerve: "hard",
        where: [{ spot: "yard", as: "At a card table, under the one good lamp" }],
      }),
      ...crew.people(
        [{ when: { any: ["go.in"], not: ["got"] }, spot: "yard" }],
        `${price}eb`,
        `${crew.boss.He} is looking at the player the way that you would look at a parcel with your name on it.`,
      ),
      ...more
        .people(
          [{ when: { any: ["view.sat"], not: ["tail"] }, spot: "view" }],
          `it to be over`,
          `Nods to ${P}, and then looks as if that had been a mistake.`,
        )
        .slice(1),
    ],
    spots: [
      {
        id: "diner",
        name: "The place with pies",
        placeKey: diner,
        room: d.room("the pie shop", "diner", ["counter", "vending", "table"], { light: "neon" }),
        why: `${P} has got a table in the window, and then changed it for one that isn’t.`,
        now: [
          is(
            `It’s warm and it smells of onions. There are four pies on the table, for two people. ${P} has cut all of them up very small.`,
            { not: ["got"] },
          ),
          is(`They’ve kept the table. There’s one pie on it, and two forks.`, { all: ["got"] }),
        ],
      },
      {
        id: "view",
        name: "Somewhere to look at the water",
        placeKey: view,
        ground: {
          at: "waterfront",
          light: "lamps",
          state: "worn",
          things: ["bench", "car", "barriers"],
        },
        open: { all: ["out.met"] },
        why: `${P} says that it’s the best view in the city, and has never mentioned it before.`,
        now: [
          is(
            `It is not much of a view. There’s a bench, and a good deal of dark, and a car parked with its lights off that was behind them on the way.`,
          ),
        ],
      },
      {
        id: "flat",
        name: `Where ${N} lives`,
        placeKey: flat,
        room: d.room(`${N}’s room`, "bedsit", ["bed", "clothes", "table"], { state: "kept" }),
        open: { any: ["agent.seen", "coat.felt", "tail", "told"] },
        why: `${N} is ${own.near.who}. ${P} has been here every night this week.`,
        now: [
          is(
            on({
              shield: `One room, and three locks, all of them new. ${P} put them on.`,
              hook: `One room. There’s a big pair of boots by the door that wouldn’t fit anybody who lives here.`,
              true: `One room, and everything in it’s been bought in the last month, with somebody else’s money.`,
            }),
            { not: ["near.out"] },
          ),
          is(`It’s empty. The light has been left on.`, { any: ["near.out"] }),
        ],
      },
      {
        id: "yard",
        name: "Where the book is kept",
        placeKey: yard,
        room: d.room("the counting room", "office", ["computers", "desk", "shelves", "crates"], {
          light: "lamps",
          walls: "concrete",
        }),
        open: { any: ["told"] },
        why: `It’s where you were meant to be taken. ${book.name} does the accounts here, and the price on you is one of them.`,
        now: [
          is(
            `Crates to the roof, and one lamp, and under the lamp a card table with a terminal on it and a very sharp pencil.`,
          ),
          is(`The lamp’s been knocked over. Nobody has done any adding up here lately.`, {
            any: ["end.won", "end.back"],
          }),
        ],
      },
      {
        id: "home",
        name: own.home.name,
        placeKey: own.home.placeKey,
        ...(own.home.room && { room: own.home.room }),
        open: { any: ["got", "pal.out"] },
        why: `It’s where ${P} would go, after all that. The two of you have something to finish.`,
        now: [is(own.home.is)],
      },
    ],
    steps: [
      {
        id: "out.met",
        what: `sit down and eat a pie with ${P}`,
        at: "diner",
        with: "pal",
        says: `${P} talks. ${pal.He} talks about the pies, and about somebody whom they both know, and a thing with a dog. It’s funny. It’s all funny. It is a good ten minutes before the player works out what’s wrong with it. ${P} always ${own.tell}. Tonight ${pal.he} hasn’t, not once.`,
        note: `${P} is having a lovely time, and there’s something the matter with it.`,
      },
      {
        id: "agent.seen",
        gain: "evidence",
        what: `get a look at what keeps lighting up ${P}’s agent`,
        needs: mid,
        roll: { dv: 13 },
        says: on({
          shield: `It’s the same name every time, and it only says: LATE. Under it are six weeks of payments out, every Friday, each of them a bit bigger than the last. The line for what it’s for has been filled in, by hand, with the player’s name.`,
          hook: `It is a picture. It’s ${N}, sitting on a bed, waving, looking puzzled. There’s a new one every hour. Under the last it says: MIDNIGHT TOMORROW. DON’T BE CLEVER.`,
          true: `It says WHERE ARE YOU, and it has said so eleven times. Before that, five weeks ago, there is one in the other direction. It’s from ${P}. It’s the player’s address, and which nights they’re in.`,
        }),
        note: on({
          shield: `${P} has been paying somebody every Friday for six weeks, and has written your name beside it.`,
          hook: `Somebody sends ${P} a picture of ${N} every hour, and the words “midnight tomorrow”.`,
          true: `Five weeks ago ${P} gave somebody your address, and the nights that you’re in.`,
        }),
        hint: `${P} keeps turning ${pal.his} agent over on its face.`,
      },
      {
        id: "coat.felt",
        what: `go through ${P}’s coat while ${pal.he} is up`,
        at: "diner",
        needs: mid,
        roll: { dv: 13 },
        miss: {
          says: `${P} comes back sooner than that, and sees whose coat it is that the player’s holding. ${pal.He} doesn’t say anything. ${pal.He} just gets redder.`,
          sets: ["caught"],
        },
        says: on({
          shield: `Pawn tickets, a whole pack of them, held together with a hair band. ${good(
            pal.good,
            {
              trigger: `One’s for a rifle.`,
              bruiser: `One is for a pair of steel knuckles, engraved.`,
              sawbones: `One is for a surgeon’s kit in a leather roll.`,
              wirehead: `One is for a cyberdeck, home-made, no reserve.`,
            },
          )} It’s ${P}’s own. ${pal.He} wouldn’t let the player so much as touch it.`,
          hook: `There’s a street plan, folded small, with a cross on it. Somebody has drawn a way of getting there. Somebody else has drawn all over that in a different pen, round and round, every way that would take longer.`,
          true: `There’s an envelope, with a lot of money in it, and it hasn’t been opened. It’s been carried about for a month, it’s gone soft. On the front there is a figure, and the player’s initials.`,
        }),
        note: on({
          shield: `${P} has pawned everything that ${pal.he} had, even that.`,
          hook: `${P} has a map with a cross on it, and has been working out every way not to get there.`,
          true: `${P} is carrying an envelope of money with your initials on it, and has never opened it.`,
        }),
        hint: `${P} hung ${pal.his} coat on the far side of the table, and keeps looking to see that it’s still there.`,
      },
      {
        id: "view.sat",
        what: `sit on the bench with ${P} and look at the water`,
        at: "view",
        says: `They sit there. ${before === "home" || before === "bye" ? `${P} says that ${O} used to say that you should never trust a view.` : before === "gone" || before === "paid" ? `${P} says that ${O} would have liked it, or would have said so.` : `${P} says that there was somebody whom ${pal.he} used to come here with, once, and that it’s a long story, and that ${pal.he} had rung the player about it at the time.`} Then, looking straight ahead: “If somebody did something to you, and it was a good reason. Would you want to know the reason? Or only what it was?” ${pal.He} says that it was in a film.`,
        note: `${P} asked you whether you’d want to know the reason, or only what it was. It wasn’t in a film.`,
        hint: `${P} has been trying to get you to come and look at some water.`,
      },
      {
        id: "near.asked",
        what: `ask ${N} what ${P} has been up to`,
        at: "flat",
        with: "near",
        needs: { not: ["near.out"] },
        says: on({
          shield: `${N} isn’t meant to say. ${P} comes here to eat, because there isn’t anything left at home to eat off. ${pal.He} says it’s for a friend, that it’s only till Friday, and it’s been only till Friday for six weeks. “Is it you?” says ${N}. “You look all right to me.”`,
          hook: `${N} says that everything’s fine. ${N} says it to the wardrobe. There’s a very nice man who has come to stay, and ${N} isn’t to go out, and he’s going to be gone by midnight tomorrow, whatever happens. The wardrobe breathes.`,
          true: `There’d been a bill, for ${N}, a big one, with a date on it. And then there wasn’t. ${P} said that ${pal.he}’d had some luck. ${N} thinks it can’t have been good luck, since ${P} was sick in the sink. “I said I’d give it all back,” says ${N}. “I’ve kept the receipts.”`,
        }),
        note: on({
          shield: `${P} has nothing left at home, and says that it’s for a friend.`,
          hook: `There is somebody in ${N}’s wardrobe, and he’s staying until midnight tomorrow.`,
          true: `${N} had a bill that would have finished them, five weeks ago, and ${P} paid it.`,
        }),
        hint: `${P} has been to see ${N} every night this week.`,
      },
      {
        id: "faced",
        what: `put it to ${P}, straight out`,
        with: "pal",
        needs: { all: ["trail"], not: ["waited", "end", "got"] },
        says: `${P} puts down whatever ${pal.he} was holding. ${on({
          shield: `Somebody has put ${price} on the player’s head. ${P} heard about it first, and went to see them. ${pal.He} said, how much not to? It’s been every Friday since. “You’d only have gone round there,” says ${P}. “You’d have gone round there, and you would have been so pleased with yourself.” This Friday ${pal.he} hadn’t got it. That’s today.`,
          hook: `They have ${N}. It’s ${price} for the player, delivered, by midnight tomorrow. ${P} had said yes on the phone, and got dressed, and rung the player. And then ${pal.he} had thought, just the pies first. “I was going to think of something,” says ${P}. “I’ve been thinking of something since eight o’clock.”`,
          true: `“It was five weeks ago,” says ${P}. ${N} had a week. Somebody came up to ${P} in a corridor and said a number. ${pal.He} only had to say where the player lived. “I said it. It took about a second. I’ve been trying to get it back ever since.” ${pal.He} has never spent the rest. ${pal.He} doesn’t say that ${pal.he} is sorry. ${pal.He} says that ${pal.he} did it.`,
        })} ${why
          .replace(/\byou\b/g, "the player")
          .replace(/\bYou weren’t\b/g, "The player wasn’t")
          .replace(/\byou’d\b/g, "they’d")}`,
        note: `${on({
          shield: `There’s ${price}eb on you. ${P} has been paying to have you left alone, and has run out.`,
          hook: `There’s ${price}eb on you, and they have ${N}. ${P} was told to bring you in by midnight tomorrow.`,
          true: `There’s ${price}eb on you. ${P} sold them your address, five weeks ago, to pay for ${N}.`,
        })} ${why}`,
        hint: `${P} would tell you, if you were to ask in so many words.`,
      },
      {
        id: "waited",
        what: `say nothing, order another pie, and let ${P} get there by ${pal.self}`,
        at: "diner",
        with: "pal",
        needs: { all: ["trail"], not: ["faced", "end", "got"] },
        says: `It takes an hour and twenty minutes, and there’s a point when the player nearly gives in. Then ${P} says, in the middle of something about a dog, “I’ve done a terrible thing.” ${on(
          {
            shield: `There’s ${price} on the player. ${pal.He} has been paying them off, every Friday, out of whatever would sell. “I didn’t tell you. That’s the terrible thing. I liked it. I liked that you didn’t know.” ${pal.He} hasn’t got this week’s.`,
            hook: `They’ve got ${N}. It’s ${price}, and it’s the player they want, by midnight tomorrow, and ${P} had only to drive. “You were so pleased about the pie,” says ${P}. ${pal.He} pushes the keys across the table.`,
            true: `Five weeks ago ${N} had a week left, and somebody had said a number, and ${P} had said where the player lives. ${pal.He} gets out the envelope and puts it down between the plates. ${pal.He} never opened it. “I’d like you to hit me,” says ${P}. “I’ve thought about it. I think that it’d help.”`,
          },
        )} ${P} hasn’t been asked, and ${pal.he} knows it.`,
        note: `${on({
          shield: `There’s ${price}eb on you. ${P} has been paying to have you left alone, and told you so without being asked.`,
          hook: `There’s ${price}eb on you, and they have ${N}. ${P} gave you the keys, without being asked.`,
          true: `There’s ${price}eb on you. ${P} sold them your address, five weeks ago, for ${N}, and told you so without being asked.`,
        })} ${why}`,
      },
      {
        id: "book.asked",
        what: `find out about it without ${P}`,
        needs: { all: ["pal.out"], not: ["faced", "waited", "end", "got"] },
        says: `It isn’t hard, once the player asks the right way. There’s ${price} on them, and it’s in one person’s book, and everybody had thought that they knew. ${why
          .replace(/\byou\b/g, "the player")
          .replace(/\bYou weren’t\b/g, "The player wasn’t")
          .replace(/\byou’d\b/g, "they’d")} ${on({
          shield: `“Your friend’s been paying,” somebody says. “Every Friday. Didn’t ${pal.he} say?”`,
          hook: `“Your friend was meant to bring you,” somebody says. “They’ve got that ${N}. Didn’t ${pal.he} say?”`,
          true: `“It was your friend who told them where you live,” somebody says. “Didn’t ${pal.he} say?”`,
        })}`,
        note: `There’s ${price}eb on you, in one person’s book. ${why}`,
        hint: `Somebody out there has a price on you. Ask anybody.`,
      },
      {
        id: "near.out",
        what: on({
          shield: `get ${N} out of there before anybody thinks of it`,
          hook: `get ${N} away from the man in the wardrobe`,
          true: `get ${N} out of there before anybody wants the money back`,
        }),
        at: "flat",
        needs: { any: ["told"], not: ["got"] },
        roll: { dv: 13 },
        miss: {
          gets: true,
          sets: ["near.hurt", "seen.coming"],
          says: `${N} is out, and on the stairs, when a door opens. It’s one blow. It’s not even meant. ${N} says that it’s nothing, and will go on saying so for months.`,
        },
        says: on({
          shield: `${N} has a bag packed by the time the player’s finished asking. It turns out that it has been packed for six weeks.`,
          hook: `The wardrobe has a key in it, on the outside. It’s an old, solid, heavy thing. The player turns the key. There’s a short silence, and then a good deal of knocking. ${N} says goodbye to it, from habit.`,
          true: `${N} brings the receipts, in a tin, and the coat, and won’t be argued with about either.`,
        }),
        note: `${N} is out of it, with somebody whom nobody would think of.`,
        hint: `If anybody wanted to hurt ${P} they’d go to ${N} first.`,
      },
      {
        id: "pay.off",
        what: `buy yourself out of the book for ${off}eb`,
        at: "yard",
        with: "book",
        needs: { any: ["told"], not: ["end", "got"] },
        costs: off,
        final: true,
        sets: ["paid.off"],
        says: `${book.first} is delighted. Hardly anybody thinks of asking. ${book.He} counts it twice, finds the line, rules it out with the edge of a card, and blows on it. “There. You were never here.” It’s true in two or three ways. ${boss} is sitting on a crate, and looks like somebody who has got dressed up for nothing.`,
        note: `You paid ${off}eb, and there’s a line through your name.`,
        hint: `${book.name} has no hard feelings. ${book.He} has a figure for that, too.`,
      },
      {
        id: "leave.pal",
        what: `go in there without ${P}, and say so`,
        with: "pal",
        needs: { any: ["told"], not: ["together", "end", "got"] },
        final: true,
        says: `“Right,” says ${P}. “No. Of course. I wouldn’t either.” ${pal.He} sits down on the nearest thing. ${pal.He} is still sitting on it when the player turns the corner. ${pal.He} has put ${pal.his} hands under ${pal.his} knees, like somebody who’s been told not to touch.`,
        note: `You told ${P} that you would do this without ${pal.him}.`,
        sets: ["alone.now"],
      },
      {
        id: "together",
        what: `tell ${P} that the two of you are going in there together`,
        with: "pal",
        needs: { any: ["told"], not: ["leave.pal", "end", "got"] },
        final: true,
        says: `${P} doesn’t say anything. ${pal.He} checks ${pal.his} pockets, one after another, for nothing. “You’d want me behind you?” says ${P}. “After that? Behind you?” Then ${pal.he} goes and stands there, to see how it feels.`,
        note: `You’re going in with ${P} behind you.`,
        hint: `You and ${P} haven’t settled whether you’re going in there together.`,
      },
      {
        id: "go.in",
        what: `walk in and ask to see the book`,
        at: "yard",
        needs: { any: ["together", "leave.pal", "pal.out"], not: ["end", "got"] },
        final: true,
        says: `${book.first} gets up and shakes hands. It’s all in there: who asked, who’ll pay, and to whom. ${book.He} turns it round so that the player can see. They’re on a page with eleven other people. Nine of those have been ruled out, very neatly, with the edge of a card. It’s only the one terminal. There has never been a copy. ${book.first} says that it’d be asking for trouble.`,
        note: `The price on you is in one terminal, on one table, and there’s no copy.`,
        hint: `The price on you is only written down in one place.`,
      },
      {
        id: "end.back",
        what: `go back for the book, by night, when there’s only a watchman`,
        at: "yard",
        needs: { any: ["end.lost", "end.left"], not: ["got"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["back.bad"],
          says: `The terminal goes into the river, and that’s that. But there was a light on upstairs. ${book.first} had stayed late, to finish a column, and had come down to see who it was, holding the pencil.`,
        },
        says: `The watchman’s asleep, with his mouth open and a pie on his chest. It’s heavier than it looks. It makes a very small splash. ${book.first} will come in tomorrow, and sit down, and not know what anybody’s worth.`,
        note: `The book is at the bottom of the river.`,
        hint: `They won’t think that you’d come back for it.`,
      },
      {
        id: "forgive",
        what: `tell ${P} that you’re all right, the two of you`,
        at: "home",
        needs: { all: ["got"], not: ["pal.dead"] },
        final: true,
        says: on({
          shield: `“You sold your things,” says the player. “They were only things,” says ${P}. Then they have a proper row, a long one, about whose neck it was and who asked whom. It’s wonderful. Somebody bangs on the wall. In the end ${P} says never again, and the player says never again without telling me, and ${P} thinks about it, and says no.`,
          hook: `“You got as far as the pies,” says the player. ${P} puts a hand over ${pal.his} eyes. “I’d have got as far as the bridge,” says ${P}. “I want you to know that. I’d have turned round on the bridge.” The player says that they know. They don’t. They say it again anyway, and by the third time it’s true.`,
          true: `“You’ve a key to this place,” says ${P}. “I had it on the hook for you, to give back.” The player tells ${pal.him} to put it away. It takes ${pal.him} three goes to get it on the hook. ${pal.He} asks how, and the player says that they’ve no idea. It’s not fixed. It’s a thing that they both have now.`,
        }),
        ends: "even",
      },
      {
        id: "cut",
        what: `tell ${P} that you’re done`,
        at: "home",
        needs: { all: ["got"], not: ["pal.dead"] },
        final: true,
        says: `${P} nods all the way through it. ${pal.He} has thought of most of it already, and helps with a word when the player can’t find one. At the end ${pal.he} says thank you for coming to say it. ${pal.He} holds the door. ${pal.He} doesn’t shut it until the player is all the way down.`,
        ends: "cut",
      },
      {
        id: "sell",
        what: `offer them ${P} instead`,
        at: "yard",
        with: "book",
        needs: { any: ["told"], not: ["end", "got", "pal.out"] },
        final: true,
        says: `“It’s irregular,” says ${book.first}, and gets out a ruler. One name’s as good as another, so long as it comes to the same. ${book.He} rules a line, and writes one in over it, and turns it round for the player to check the spelling. The player checks the spelling. Outside, ${P} is keeping a lookout.`,
        ends: "sold",
      },
      {
        id: "alone",
        what: `go back to ${P}’s, and see to things`,
        at: "home",
        needs: { all: ["pal.dead"] },
        final: true,
        says: `There are two shirts over the chair, both ironed. ${P} had not been able to decide. ${on(
          {
            shield: `There’s a list of everything that ${pal.he} had pawned, with a tick by each, and at the bottom: worth it.`,
            hook: `There’s a speech, on the back of a bill, crossed out, and crossed out again. It gets as far as “the thing is”.`,
            true: `There’s a letter to the player. It’s been written about nine times. All of them have the same first line, and it’s “I did it.”`,
          },
        )} The player sits down for a bit. Then they lock up.`,
        ends: "alone",
      },
    ],
    events: [
      {
        id: "tail",
        at: "view",
        when: { all: ["view.sat"], not: ["end", "got", "pal.out", "pal.dead"] },
        is: `The car with no lights on has two people in it, and they get out, and come over and stand at each end of the bench. ${on(
          {
            shield: `“It’s Friday,” one of them says to ${P}. ${P} says, not now. “It’s always Friday,” says the other. They look at the player, and one of them starts to smile. “Is this them? Is this what you’ve been buying?”`,
            hook: `“It’s this way,” one of them says to ${P}, as you would to a driver. “You’ve gone past it four times.” They haven’t looked at the player once. They’re being very careful about that.`,
            true: `“Evening,” says one of them, to ${P}, like an old acquaintance. “You could have said that you’d be bringing them out. We’ve been sat outside their place since six.” ${P} has shut ${pal.his} eyes.`,
          },
        )}`,
        note: `Two of ${crew.name} know ${P} by sight, and were looking for you.`,
        threat: { who: "w.2", over: `the player, who’s coming for a drive` },
      },
      {
        id: "end",
        at: "yard",
        when: { all: ["go.in"], not: ["got", "end.back"] },
        is: `${crew.how} ${boss} has come in from the back, with the others, and stops. “Well, that’s saved us the petrol,” says ${boss}. ${book.first} asks everybody, please, to mind the table. “${price},” says ${boss} to the player. “I’d thought that it’d be more, once I saw you.”`,
        threat: { who: "crew.1", over: `${price}eb, which is what the player comes to` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "tail",
        who: [{ who: "w.2" }, { who: "w.3" }],
        wants: "beat",
        crowd: "empty",
        at: "view",
      },
      {
        id: "end",
        who: [
          { who: "crew.1" },
          { who: "crew.2" },
          { who: "crew.3", when: { not: ["alone.now"] } },
          { who: "w.3", when: { any: ["seen.coming"], not: ["alone.now"] } },
        ],
        wants: "kill",
        crowd: "empty",
        at: "yard",
        plan: {
          goal: [
            {
              kind: "work",
              rounds: 7,
              work: {
                need: 3,
                name: "the book",
                breaks: true,
                near: ["data-term", "terminal", "computer", "junction-box", "console"],
              },
              says: `Wipe the book before they stop you`,
              met: `The last line went. ${book.first} gave a small cry, like somebody who has dropped a plate. After that there was really nothing to fight about, and everybody seemed to see it at once.`,
              broke: `The book went up in one white flash. ${book.first} stood there with the pencil. “But there’s no copy,” said ${book.first}.`,
              missed: `Nobody got to the book in time. Somebody will have to go through it, with a wet thumb, after.`,
            } satisfies PlannedGoal,
          ],
        },
      },
    ],
    endings: [
      {
        id: "even",
        call: "I’d like a night where the biggest argument we have is what to eat. Hungry?",
        title: "Three Goes at the Hook",
        over: `You and ${P} are all right.`,
        after: [
          is(
            on({
              shield: `You went round the pawnshops, the two of you, with the tickets. It took a whole Saturday. ${P} cried at the one with ${pal.his} own ${good(pal.good, { trigger: "rifle", bruiser: "knuckles", sawbones: "leather roll", wirehead: "deck" })} in the window, and said that it was the dust.`,
              hook: `${P} has shown you the bridge. ${pal.He} stopped the car on it, and got out, and showed you where ${pal.he} would have turned round.`,
              true: `The envelope went to ${N}, who has framed it. ${P} walks past the frame very quickly.`,
            }),
          ),
          is(
            `${P} told you without being asked. Neither of you has ever mentioned that. You both know it.`,
            {
              all: ["waited"],
            },
          ),
          is(`${P} says that the bit ${pal.he} remembers is you saying “together”.`, {
            all: ["together"],
          }),
          is(`${N} has a scar now, just by the eye, and tells people that it was a door.`, {
            any: ["near.hurt"],
          }),
          is(`You go for pies, once a month. ${pal.He} always ${own.tell}.`),
        ],
        pay: [{ share: 0, says: "It was a night out. It cost you, if anything." }],
        there: true,
        broker: 3,
        keeps: [{ who: "near", by: 2, is: `${P} looks out for them, and now so do you.` }],
      },
      {
        id: "cut",
        call: "You said you were done. Can we arrange to give each other our things back?",
        title: "All the Way Down",
        over: `You told ${P} that you were done.`,
        after: [
          is(
            on({
              shield: `${P} hasn’t rung. On Friday somebody left a pie on your step, still hot. There wasn’t a note.`,
              hook: `${P} hasn’t rung. ${N} did, once, and asked if it was a bad time.`,
              true: `${P} hasn’t rung. The envelope came, by hand. It still hasn’t been opened.`,
            }),
          ),
          is(`Nobody is looking for you. It’s very quiet.`),
        ],
        pay: [{ share: 0, says: "It was a night out. It cost you, if anything." }],
        broker: -3,
        keeps: [{ who: "near", by: 1, is: `Rang once, to ask if it was a bad time.` }],
      },
      {
        id: "alone",
        title: "Two Shirts",
        over: `${P} is dead.`,
        after: [
          is(
            before === "home" || before === "bye"
              ? `${O} did all the arrangements, and told nobody how it had happened. ${o.He} put you in the front row and held on to your sleeve.`
              : `There were a great many people there. All of them had a story about something that ${P} had done for them, and none of them had known about the others.`,
          ),
          is(`They keep a table for you at the pie place. It’s not the one in the window.`),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
        keeps: [{ who: "near", by: 2, is: `${P} looked out for them. That’s you, now.` }],
      },
      {
        id: "sold",
        title: "Check the Spelling",
        over: `You gave them ${P}, in place of you.`,
        after: [
          is(
            `${P} got away from them, somehow, and is not well. ${pal.He} has read the page. ${pal.He} knows your handwriting: you’d corrected the spelling.`,
          ),
          is(`There’s a line through your name. It’s very straight.`),
        ],
        pay: [
          {
            flat: Math.round(price / 10),
            says: `${book.first} paid you a tenth. “Finder’s fee,” ${book.he} said. “It has to go somewhere.”`,
          },
        ],
        broker: -6,
        leaves: [
          {
            key: "theirs-sold-two",
            title: `${P} has read the page`,
            summary: `You put ${P}’s name where yours was. ${pal.He} lived, and ${pal.he} knows.`,
            who: "pal",
            days: 10,
          },
        ],
      },
      {
        id: "late",
        title: "Got as Far as the Bridge",
        over: `You ran out of night.`,
        after: [
          is(`${N} was told by a stranger, on the stairs. It should have been you.`, {
            any: ["pal.dead"],
          }),
          is(
            `${P} got out of bed and went to see them, holding on to the walls. ${pal.He} won’t say what it cost. Nobody’s been to your door.`,
            { all: ["pal.out"], not: ["pal.dead"] },
          ),
          is(
            on({
              shield: `${P} went to see them instead, on the Friday, with nothing. They took it out of ${pal.him} another way. You’re paid up until spring.`,
              hook: `${P} went in your place, at midnight, and told them that you were dead. They very nearly believed it. ${N}’s home. ${P} can’t hear on one side.`,
              true: `${P} went to give them back their envelope. They took that, and a finger. Nobody’s been to your door.`,
            }),
            { not: ["pal.out", "pal.dead"] },
          ),
          is(`Nobody told you. You heard it from somebody who’d thought that you knew.`, {
            not: ["pal.dead"],
          }),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "Some Other Time",
        over: `You told ${P} that it’d have to be some other time.`,
        after: [
          is(
            `“No, no,” said ${P}. “Some other time.” There was a pause. ${pal.He} said that you ought to lock your door, and laughed, and rang off.`,
          ),
        ],
        pay: nothing,
        broker: -1,
        leaves: [
          {
            key: "theirs-price",
            title: `There’s a price on you`,
            summary: `${P} tried to tell you something, and you had to be somewhere. Somebody has written your name in a book, with ${price}eb beside it.`,
            days: 6,
          },
        ],
      },
    ],
  };
}
