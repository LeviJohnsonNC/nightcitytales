/** The fixer's own night: what they keep everybody in has gone, and it turns out to matter who
 * is reading it. House rule from end to end. Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import type { OwnFixer } from "./fixers";
import { asThemselves, type Night, type Pal } from "./night";

/** Who took it: the one who taught them, to stop them; somebody who works for them, for a good
 * reason; or nobody, since the fixer gave it away themselves and cannot say so. */
export const FIXER_TRUTHS = ["teacher", "own", "self"] as const;
type Truth = (typeof FIXER_TRUTHS)[number];
const FEE = [2500, 4000, 6000] as const;
/** What they want for it, from anybody who would sooner pay. */
const PRICE = [900, 1500, 2500] as const;

export function fixerNight(d: Deal, pal: Pal<OwnFixer>, drawn: string): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one, near } = own;
  const P = pal.first;
  const O = one.first;
  const o = wordsFor(one.gender);
  const N = near.name;
  const book = own.book;
  const Book = book.replace(/^the/, "The");
  d.taken(own.home.placeKey);
  const crew = d.crew(["glass", "saka", "tygers", "valentinos", "ostlers", "militech"]);
  const more = d.crew([crew.id], "w");
  const man = d.who("man", { as: "suit" });
  const runner = d.who("runner", { as: "courier" });
  const quiet = d.place("home");
  const bar = d.place("meet");
  const sale = d.place(d.pick(["club", "office", "stores"] as const));
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const fee = FEE[atMost2(d.tier)]!;
  const price = PRICE[atMost2(d.tier)]!;
  const over = ["end.won", "end.calm", "end.back", "bought"];
  const gone = ["book.gone"];
  const before = { all: ["told"], not: ["end", "got"] };
  const nobody = [{ share: 0, says: `${P} asked what your rate was. You both let that go by.` }];

  return {
    title: "Off the Books",
    quit: "quit",
    offer: {
      line: `${P}, and not about work`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: own.pitch,
      ask: `Help ${P} find out where ${book} has got to`,
      risk: `Everybody that ${P} ever did business with is in it. So are you.`,
      spot: "home",
    },
    days: { most: 3, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"], all: ["got"], not: gone },
        is: `${P} is dead, and you’ve got ${book}. Somebody has to say what becomes of it.`,
      },
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead. People will be coming by tonight to do business, and nobody’s told them.`,
      },
      {
        when: { all: ["got", ...gone] },
        is: `${Book} has gone, and there’s no getting it back. Go and sit down with ${P}.`,
      },
      {
        when: { all: ["got"] },
        is: `You’ve got ${book}. ${P} wants to know what you would do with it.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `They still have ${book}, and by morning everybody will. There’s one more thing you could try.`,
      },
      {
        when: { all: ["sale.known", "trail"] },
        is: `They’re selling it tonight. You know where, and you know how it got there. Go in with ${P}, or without.`,
      },
      {
        when: { all: ["told"] },
        is: `Find out who’s got ${book}, and how they came by it.`,
      },
      { is: `${P} has asked for you, and doesn’t want to say it over an Agent.` },
    ],
    turns: [
      { id: "got", when: { any: over } },
      {
        id: "trail",
        when: { some: [2, ["page", "one.heard", "runner.heard", "bar.heard", "offer.heard"]] },
        note: on({
          teacher: `Put together: it was ${O} who took it. ${o.He} didn’t want it for ${o.self}. ${o.He} wanted ${P} not to have it.`,
          own: `Put together: it was ${N} who took it, to buy something back for ${P} that ${pal.he}’d never have asked for.`,
          self: `Put together: nobody took it. ${P} handed it over, and then rang you.`,
        }),
      },
      { id: "gone.sold", when: { all: ["end.missed", "end.won"] } },
      { id: "gone.broke", when: { all: ["end.broke"] } },
      {
        id: "book.gone",
        when: { any: ["gone.sold", "gone.broke", "back.bad"] },
        note: `There’s nothing left of ${book} to bring home.`,
      },
    ],
    people: [
      asThemselves(
        pal,
        `it back, and for the player not to have seen what is in it`,
        [
          {
            when: { all: ["got", ...gone] },
            is: `${pal.He} keeps reaching for it. ${pal.He} sees ${pal.self} doing it, and puts ${pal.his} hand away.`,
          },
          {
            when: { all: ["got"] },
            is: `${pal.He} has got it in front of ${pal.him}, and hasn’t opened it. ${pal.He} looks at the player as if they were next on it.`,
          },
          {
            when: { all: ["owns"] },
            is: `${pal.He} has nothing left to be clever with. ${pal.He} is a lot easier to like.`,
          },
          {
            when: { all: ["trail"] },
            is: on({
              teacher: `${pal.He} has gone very careful, like somebody much younger who’s been sent for.`,
              own: `${pal.He} is being gentle about it, and it doesn’t come easily.`,
              self: `${pal.He} asks the player what they’ve found out, and nods, and doesn’t look surprised by any of it.`,
            }),
          },
          {
            is: `${pal.He} does it all just as ${pal.he} always does, a half beat late, and watches the player to see if they’ve noticed.`,
          },
        ],
        "fixer",
      ),
      {
        id: "one",
        name: one.name,
        card: `Taught ${P} the trade`,
        is: one.is,
        voice: one.voice,
        wants: on({
          teacher: `${P} out of the trade, before it kills somebody else`,
          own: `to be left alone, and then, after a while, not to be`,
          self: `to know what ${P} thinks ${pal.he} is doing`,
        }),
        front: [
          {
            when: { all: ["one.heard"] },
            is: `${o.He} has said it, and has gone back to what ${o.he} was doing. ${o.He} is listening for the door.`,
          },
          {
            is: on({
              teacher: `${o.He} asks the player what took them so long, and hasn’t got up.`,
              own: `${o.He} asks who sent the player. When ${o.he} hears, ${o.he} takes a while to sit down.`,
              self: `${o.He} says that ${P} was here on Tuesday, and stood outside, and went away. ${o.He} wants to know why.`,
            }),
          },
        ],
        look: one.look,
        kind: "fists",
        resist: { stat: 7, level: 5 },
        where: [{ spot: "quiet" }],
      },
      man.plays({
        card: "Is running the sale",
        is: `an auctioneer of things that nobody ought to have, with lovely manners and no curiosity`,
        wants: `a quiet room, and three bidders`,
        front: [
          {
            when: { any: ["end"] },
            is: `${man.He} is putting ${man.his} little hammer back in its case.`,
          },
          {
            is: `${man.He} hands the player a paddle with a number on it, and is so glad that they could come.`,
          },
        ],
        nerve: "hard",
        where: [
          { when: { all: ["sale.known"] }, spot: "sale" },
          { spot: "bar", as: "At the bar, writing out numbers on cards" },
        ],
      }),
      runner.plays({
        card: `Runs for ${P}`,
        is: `who carries things for ${P}, and has been sick twice since yesterday`,
        wants: `somebody to ask, so that ${runner.he} can stop not saying it`,
        front: [
          {
            when: { any: ["runner.heard"] },
            is: `${runner.He} is eating like somebody who’s just remembered about food.`,
          },
          {
            is: `${runner.He} says that ${runner.he} doesn’t know anything, before anybody’s asked.`,
          },
        ],
        nerve: "soft",
        where: [{ spot: "home", as: "By the door, with a coat on" }],
      }),
      ...crew.people(
        [{ when: { any: ["go.in"], not: ["got"] }, spot: "sale" }],
        `${book}, and nobody else to have read it`,
        `${crew.boss.He} isn’t bidding. ${crew.boss.He} is just looking at the people who are.`,
      ),
      ...more
        .people(
          [{ when: { any: ["one.heard"], not: ["visit"] }, spot: "quiet" }],
          `anybody who can still read it, found and stopped`,
          `Wipes both feet on the mat, and looks round for somewhere to put a wet umbrella.`,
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
        now: [is(own.home.is)],
      },
      {
        id: "quiet",
        name: `Where ${O} lives now`,
        placeKey: quiet,
        room: d.room(`${O}’s place`, "flat", ["table", "kitchen", "plants", "shelves"], {
          light: "lamps",
          state: "kept",
        }),
        open: { all: ["told"] },
        why: `${O} taught ${P} everything, and hasn’t spoken to ${pal.him} since. ${o.He}’s the one other person who could read it.`,
        now: [
          is(
            `It’s small, and very neat, and there’s nothing in it that would tell you what ${o.he} used to be. There are two cups out.`,
          ),
        ],
      },
      {
        id: "bar",
        name: `Where the word’s going round`,
        placeKey: bar,
        open: { all: ["told"] },
        why: `Something’s for sale, and everybody in here knows what it is and is pretending not to.`,
        now: [
          is(
            `It’s full of people who don’t like one another, being pleasant. When you come in quite a few of them look at the floor.`,
          ),
        ],
      },
      {
        id: "sale",
        name: `Where they’re selling it`,
        placeKey: sale,
        room: d.room(`the room upstairs`, "office", ["table", "computers", "screen", "cabinets"], {
          light: "lamps",
          state: "kept",
        }),
        open: { all: ["sale.known"] },
        why: `There’s a sale tonight, by invitation. There is only one lot in it.`,
        now: [
          is(
            `There are three rows of little gold chairs, and at the front a table with a cloth on it. What’s under the cloth is about the right size.`,
          ),
          is(`The chairs are all over the place, and somebody’s left a shoe.`, { any: over }),
        ],
      },
    ],
    steps: [
      {
        id: "told",
        what: `sit down with ${P}, and hear what’s gone`,
        at: "home",
        with: "pal",
        says: `It’s ${book}. ${own.bookIs} It was there last night, and it isn’t there now, and nothing’s been broken. ${P} says that there’s nobody who’d know how to read it. Then ${pal.he} says that there’s one. ${own.first}`,
        note: own.firstNote,
      },
      {
        id: "yours",
        what: `ask ${P} what ${pal.he} has got in there about you`,
        with: "pal",
        needs: { all: ["told"], not: ["end"] },
        says: `${P} had been hoping that you wouldn’t. ${own.yours} ${pal.He} waits to see what the player’s going to do about it.`,
        note: own.yoursNote,
        hint: `You’re in there too. ${P} hasn’t mentioned it.`,
      },
      {
        id: "page",
        gain: "evidence",
        what: `go through what’s left: the scraps, the copies, the first page`,
        at: "home",
        needs: before,
        roll: { dv: 13 },
        says: `${P} has kept one bit of it apart, all these years. ${own.page} ${on({
          teacher: `There’s something else, too. Whoever was in here last night had sat down in ${P}’s chair to do it, and pushed it back in after. There’s a hair on it, a gray one.`,
          own: `There’s something else, too. The place where it’s kept has been opened with the key. The key’s been put back on the wrong hook, by somebody short.`,
          self: `There’s something else, too. It’s a receipt, for one item, handed over in good order. The signature’s ${P}’s.`,
        })}`,
        note: `${own.pageNote} ${on({
          teacher: `Somebody gray-haired sat in ${P}’s chair last night.`,
          own: `It was opened with ${P}’s own key.`,
          self: `There’s a receipt for it, and it’s ${P} who signed.`,
        })}`,
        hint: `Whoever took it had left the oldest page behind.`,
      },
      {
        id: "runner.heard",
        what: `get it out of ${runner.first}`,
        at: "home",
        with: "runner",
        needs: before,
        roll: { dv: 13 },
        says: on({
          teacher: `${runner.He} had let somebody in. It was somebody old, with a very nice voice, who had known ${runner.his} name, and ${runner.his} mother’s. They’d gone straight to it. They’d said, “I’m only taking it away from ${pal.him} till ${pal.he}’s grown up.” ${runner.first} had held the door for them.`,
          own: `It was ${N}. That’s ${near.who}. ${N} had come out with it under one arm, and stopped, and gone “shh”. “It’s for ${P},” ${N} said. “It’s ${pal.his} birthday or something, I don’t know. ${pal.He}’s going to be so pleased.”`,
          self: `${runner.first} had carried it. ${runner.He} doesn’t know what to do. ${P} had given it to ${runner.him} in a bag, and an address, and said, “Don’t tell me when it’s done.” Then this morning ${P} had come in and asked everybody who had taken it.`,
        }),
        note: on({
          teacher: `Somebody old, who knew their way about, walked in and took it off the shelf.`,
          own: `${N} walked out with it, and thought that it was a nice surprise.`,
          self: `${P} sent it off, by hand, and told nobody.`,
        }),
        hint: `${runner.first} was on the door last night, and won’t look at anyone.`,
      },
      {
        id: "one.heard",
        what: `ask ${O} for ${o.his} side of it`,
        at: "quiet",
        with: "one",
        needs: before,
        says: on({
          teacher: `“Of course I did,” says ${O}. ${o.He} hadn’t thought to keep it. ${o.He} had put it on the fire, and ${o.he}’d sat and looked at it, and couldn’t. So ${o.he} gave it to somebody to be got rid of, and they’ve gone and put it up for sale. ${o.He} says that ${o.he} is seventy, and still can’t tell who’s a thief. “I’d wanted ${pal.him} to have one night of not knowing what everybody’s worth.”`,
          own: `Somebody’s been to see ${O}. It was ${N}. ${N} had wanted to know what it would cost for ${O} to come back and talk to ${P}. ${O} had said, just to get some peace, “Bring me ${pal.his} book.” ${o.He} hadn’t thought that anybody would. “And then I said that I didn’t want it. So I suppose ${N} went to somebody who did.”`,
          self: `“${pal.He} wrote to me,” says ${O}. It was four lines. It said that ${pal.he} was getting rid of it, and that somebody’d offered to see to it, and that ${pal.he} would be free by the end of the week. ${O} had laughed. “I said to ${pal.him} once, you can’t put it down. They only let you hand it on.” ${o.He} looks at the letter. “I ought to have rung.”`,
        }),
        note: on({
          teacher: `${O} took it, to have it burned. Whoever ${o.he} gave it to is selling it.`,
          own: `${N} took it to ${O}, to get the two of them talking again. ${O} wouldn’t have it.`,
          self: `${P} wrote to ${O} that ${pal.he} was getting rid of it, and would be free by the end of the week.`,
        }),
        hint: `There’s only one other person alive who could read it. ${P} won’t go up there with you.`,
      },
      {
        id: "one.asked",
        what: `ask ${O} what really happened between the two of them`,
        at: "quiet",
        with: "one",
        needs: { all: ["one.heard"], not: ["end", "got"] },
        roll: { dv: 13 },
        says: `${o.He} tells it the same as ${P} does. Then ${o.he} says, “That’s how ${pal.he} tells it?” and it’s a good long while before ${o.he} goes on. “There’s a bit that ${pal.he} leaves out. I’ve known it all along. I’ve been waiting for ${pal.him} to say it. I’d only wanted ${pal.him} to say it. You could tell ${pal.him} that I’m not getting any younger.”`,
        note: `${P} leaves something out of that story. ${O} has always known, and has been waiting for ${pal.him} to say it.`,
        sets: ["one.knows"],
        hint: `${O} didn’t like the way that you’d heard it told.`,
      },
      {
        id: "bar.heard",
        what: `find out who has it now`,
        at: "bar",
        needs: before,
        roll: { dv: 15 },
        miss: {
          says: `By the time that the player’s got to the bar everybody knows who they’re asking for.`,
          sets: ["seen.asking"],
        },
        says: `${Crew} have got it. They can’t read it, and it’s driving them up the wall. So they’re selling it, tonight, to somebody who thinks that they can. ${
          own.owed
        } There’s half a room full of people in here who are in it, and each of them thinks that they’re the only one.`,
        note: `${Crew} are selling ${book} tonight, to whoever thinks they can read it.`,
        sets: ["sale.known"],
        hint: `Something as big as that can’t be sold without somebody talking.`,
      },
      {
        id: "offer.heard",
        what: `have a drink with ${man.first}`,
        at: "bar",
        with: "man",
        needs: before,
        says: `“It’s a pity about it,” says ${man.first}. “It’s gibberish. It wants a reader.” ${man.He} turns one of the cards round. There’s no number on it, there’s a sum. “I’m told that you’re close. Bring ${P} along at the end of the evening, and leave ${pal.him} with us, only until it’s been gone through. I should think a month. I can do ${fee} for that.” ${man.He} gives the player an address. “Or come and bid. Everybody’s welcome.”`,
        note: `${man.name} would give you ${fee}eb for ${P}, to go with the book.`,
        sets: ["sale.known"],
        hint: `There’s somebody at the bar writing out invitations, and there’s one that hasn’t got a name on it yet.`,
      },
      {
        id: "owns",
        what: `ask ${P} for the bit that ${pal.he} leaves out`,
        with: "pal",
        needs: { all: ["trail"], any: ["page", "one.knows"], not: ["end", "got"] },
        says: `${P} does what ${pal.he} always does, and it doesn’t come off. ${own.did} ${on({
          teacher: `${pal.He} says that ${O} was right to take it.`,
          own: `${pal.He} says that ${N} had better not hear about it. ${N} thinks that ${pal.he}’s a good person.`,
          self: `That’s why ${pal.he} gave it away. ${pal.He} says so now, quite calmly. ${pal.He} had thought that if it wasn’t there any more then it wouldn’t have happened. And then ${pal.he}’d seen who had come to collect it.`,
        })}`,
        note: own.didNote,
        hint: `${P} always tells that story the same way. There’s a step missing in it.`,
      },
      {
        id: "all.asked",
        what: `get ${P} to ring somebody in it, and ask`,
        with: "pal",
        needs: { all: ["sale.known"], not: ["end", "got"] },
        says: `${P} has never asked for anything. It isn’t how it’s done. You get asked. ${pal.He} looks at the Agent for a while as though it might have been wired. Then ${pal.he} rings a number that ${pal.he} knows by heart, and says who it is, and then can’t think what comes next. “I’m, ah,” says ${P}. “I’m in some trouble.” There’s no answer. The line’s gone dead. ${P} puts it down very slowly.`,
        note: `${own.owedNote} ${P} has rung one of them and asked, and they hung up.`,
        hint: `${P} knows everybody in this city, and it hasn’t crossed ${pal.his} mind to ask any of them for help.`,
      },
      {
        id: "looked",
        what: `have a look round the back of the place before the sale`,
        at: "sale",
        needs: { all: ["sale.known"], not: ["go.in", "end", "got"] },
        roll: { dv: 13 },
        says: `It’s caterers, and chairs being carried up, and a boy with a list who isn’t looking at it. There’s a fuse box behind the kitchen door. There’s one of ${crew.name} on the back stairs, and he’s been told that there’ll be cake. The player tells him that there’s cake.`,
        note: `There’s one fewer of them at the sale, and you know where the back stairs come out.`,
        sets: ["way.in"],
        hint: `They’re still carrying the chairs in. Nobody’s counting who’s carrying them.`,
      },
      {
        id: "bought",
        what: `bid for it, and pay`,
        at: "sale",
        with: "man",
        needs: { all: ["trail", "way.in"], not: ["go.in", "end", "got"] },
        costs: price,
        final: true,
        says: `It’s a thin room. Nobody can read it, and by now they all know that nobody can. ${man.first} looks for another bid in every row, twice, with real pain. Then down comes the little hammer. ${Crew} take the money, and laugh about it on the stairs. It’s ${price}. It weighs next to nothing.`,
        note: `You bought ${book} back, for ${price}eb.`,
        hint: `Nobody can read it, so it might go for less than they think.`,
      },
      {
        id: "go.in",
        what: `walk in with ${P}, up the middle, and ask for it back`,
        at: "sale",
        needs: { all: ["trail", "sale.known"], not: ["end", "got", "pal.out"] },
        final: true,
        says: `“Lot one,” ${man.first} is saying, “and there’s only the one,” and then nobody’s looking at ${man.him}. ${P} goes up between the gold chairs. ${pal.He} knows every single person in them, and says hello to them, one at a time, by name, and not one of them says it back. When ${pal.he} gets to the front ${pal.he} says, “${own.says}.” Nobody knows what ${pal.he} means. The player does. It’s what ${pal.he} says when a job’s on.`,
        note: `You walked in there with ${P}, in front of everybody.`,
        hint: `The sale’s tonight. After that it will be in a hundred hands.`,
      },
      {
        id: "go.alone",
        what: `walk in without ${P}, and ask for it back`,
        at: "sale",
        needs: { all: ["sale.known", "pal.out"], not: ["go.in", "end", "got"] },
        final: true,
        sets: ["go.in", "trail"],
        says: `The player goes up between the gold chairs. Nobody says hello. They all know who it is, and where ${P} is, and some of them had sent fruit. “We were so sorry to hear,” says somebody. Nobody gets up.`,
        note: `You walked in there on ${P}’s behalf.`,
        hint: `The sale’s still tonight, whether or not ${P} can come to it.`,
      },
      {
        id: "end.back",
        what: `go back once they’ve locked up, and take it out of the safe`,
        at: "sale",
        needs: { any: ["end.lost", "end.left"], not: ["got"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["back.bad"],
          says: `The safe’s got something in it for people who do that. It’s only a small fire, but it’s a very small safe.`,
        },
        says: `They’ve left it on the table, under the cloth. They’d all been so busy watching the door. There’s a boy asleep on three gold chairs. He opens one eye, and looks at the player, and shuts it again. He’s in it too, it turns out.`,
        note: `You went back.`,
        hint: `They’ll put it somewhere for the night, and most of them will go home.`,
      },
      {
        id: "keep.it",
        what: `give it back to ${P}, and tell ${pal.him} to write the rest of it in`,
        at: "home",
        with: "pal",
        needs: { all: ["got"], not: [...gone, "pal.out"] },
        final: true,
        says: `${P} opens it at the first page. ${pal.He} finds something to write with. It takes ${pal.him} three goes to start. It’s only a line, when it’s done, and ${pal.he} turns it round so that the player can read it, and then they both sit there and look at it. Outside there’s somebody on the step. It’s ${O}. ${o.He} says that ${o.he} was just passing. Nobody’s ever just passing here.`,
        ends: "kept",
      },
      {
        id: "burn.it",
        what: `tell ${P} to burn it`,
        at: "home",
        with: "pal",
        needs: { all: ["got"], not: [...gone, "pal.out"] },
        final: true,
        says: `“That’s twenty years of being careful,” says ${P}, or something like it, and laughs, and it goes wrong half way. “Who’d I be?” The player doesn’t know. They say so. It seems to be the right answer. ${P} looks for a light.`,
        ends: "burned",
      },
      {
        id: "sit.down",
        what: `sit with ${P}, and don’t say that it’s for the best`,
        at: "home",
        with: "pal",
        needs: { all: ["got", ...gone], not: ["pal.out"] },
        final: true,
        says: `${P} tries to do it from memory. ${pal.He} gets a surprisingly long way. It’s names, and what they’d said, and what they’d been wearing. After an hour or so ${pal.he} has stopped putting in what they owed. The player doesn’t mention it.`,
        ends: "burned",
      },
      {
        id: "take.it",
        what: `take it to ${P}, in bed, and ask what ${pal.he} wants done with it`,
        at: "home",
        needs: { all: ["got", "pal.out"], not: ["pal.dead"] },
        final: true,
        says: `They’ve got ${P} lying flat, and ${pal.he}’s talking to four people at once. When ${pal.he} sees the player ${pal.he} sends them all out. The player tells it, all of it, what there is left and what there isn’t. “You could’ve been killed,” says ${P}. ${pal.He} is furious. “For that?” ${pal.He} shuts ${pal.his} eyes. “You keep an eye on it. I’ve gone off it.”`,
        ends: "kept",
      },
      {
        id: "sell",
        what: `leave ${P} with them, and take the envelope`,
        at: "sale",
        with: "man",
        needs: { all: ["offer.heard"], not: ["go.in", "end", "got", "pal.out", "pal.dead"] },
        final: true,
        says: `“This is the reader,” says the player. ${P} looks round, to see who they mean. It takes ${pal.him} hardly any time at all. ${pal.He} has seen it done so often. “How much?” says ${P}. The player tells ${pal.him}. “You should’ve asked for double,” says ${P}, and sits down on one of the little gold chairs.`,
        ends: "gave",
      },
      {
        id: "shut.shop",
        what: `go and tell whoever’s waiting for ${P} that there’s no work tonight`,
        at: "home",
        needs: { all: ["pal.dead"] },
        final: true,
        says: `There are eleven of them. They’re all people who have never been in one room before, since ${P} saw to it that they weren’t. The player says it. Somebody asks who’s going to pay them, and somebody else tells him to shut up. Then, one after another, they start to say what ${pal.he} had told them to forget about.`,
        ends: "alone",
      },
    ] satisfies StoryStep[],
    events: [
      {
        id: "visit",
        at: "quiet",
        when: { all: ["one.heard"], not: ["end", "got"] },
        is: `Somebody has rung ${O}’s bell, very politely. There are two of them. It’s a question of who can read a certain item. They’ve heard that there’s a person here who can, and it’d be better, from the point of view of the price, if there weren’t. ${O} has gone on drying a cup.`,
        note: `Two of ${crew.name} came to see to it that ${O} would never read anything again.`,
        threat: { who: "w.2", over: `${O}, who can read it` },
      },
      {
        id: "end",
        at: "sale",
        when: { all: ["go.in"], not: ["got", "end.back", "pal.out"] },
        is: `${crew.how} ${boss} has got up, and the people in the gold chairs have started to remember that they’ve somewhere else to be. ${on(
          {
            teacher: `“We were told to burn it,” says ${boss}. “By somebody’s granny. We thought, what sort of a thing is it that you’d burn?”`,
            own: `“That’s ours,” says ${boss}. “We had it off ${N}, all fair and square, and I must say that ${N} was very proud of you.”`,
            self: `“But you gave it to us,” says ${boss} to ${P}. “You signed for it. I’ve got the receipt.” And ${P} says yes, that’s right, and could ${pal.he} have it back.`,
          },
        )}`,
        threat: { who: "crew.1", over: `${book}, and ${P}, who goes with it` },
        fight: "end",
      },
      {
        id: "end.solo",
        at: "sale",
        when: { all: ["go.in", "pal.out"], not: ["end", "got", "end.back"] },
        sets: ["end"],
        is: `${crew.how} ${boss} has got up. The gold chairs are emptying. “I don’t see what it’s got to do with you,” says ${boss}, and really does seem to want to know. “It’s not even yours. ${pal.He}’s not even here.”`,
        threat: { who: "crew.1", over: `${book}, which they’ve been to some trouble about` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "visit",
        who: [{ who: "w.2" }, { who: "w.3" }],
        wants: "kill",
        crowd: "empty",
        at: "quiet",
        beside: [{ who: "one" }],
        plan: { as: { one: "minded" } },
      },
      {
        id: "end",
        who: [
          { who: "crew.1" },
          { who: "crew.2" },
          { who: "crew.3" },
          { who: "w.3", when: { any: ["seen.asking"], not: ["way.in"] } },
        ],
        wants: "kill",
        crowd: "few",
        at: "sale",
        plan: {
          goal: [
            {
              when: { all: ["all.asked"] },
              kind: "hold",
              rounds: 5,
              says: `Hold on. ${P} did ask`,
              met: own.came,
              missed: `If anybody was coming, they came too late.`,
            },
            {
              when: { any: ["way.in"] },
              kind: "catch",
              who: "crew.3",
              says: `Don’t let them get out of the far door with it`,
              met: `It had slid under a gold chair. ${P} got down on ${pal.his} hands and knees for it, in front of everybody.`,
              missed: `It went out of the far door, under somebody’s arm. There was a car. By midnight there were forty copies.`,
            },
            {
              kind: "work",
              rounds: 7,
              work: {
                need: 3,
                name: "the lockbox",
                breaks: true,
                near: ["data-term", "terminal", "console", "cabinet"],
              },
              says: `Get ${book} out of the lockbox before they move it`,
              met: `The lid came up. ${P} put one hand on it, quite flat, like somebody feeling for a pulse.`,
              broke: `The lockbox went, and what was in it went too. It came down all over the room, in very small pieces, for quite a time.`,
              missed: `Nobody got the box open. One of them had a lighter, and put it out of everybody’s reach for good.`,
            } satisfies PlannedGoal,
          ],
        },
      },
    ],
    endings: [
      {
        id: "kept",
        call: "There’s one more line in the book. I want to show you what I wrote.",
        title: "The First Page",
        over: `${P} has it back, with one more line in it.`,
        after: [
          is(own.after.kept),
          is(
            on({
              teacher: `${O} comes by on the first of the month, and reads it through with ${pal.him}, and tells ${pal.him} what ${pal.he}’s done wrong.`,
              own: `${N} has been told not to do it again, and has been given a key.`,
              self: `${P} says that you were wrong, and that it doesn’t get any lighter. ${pal.He} says that ${pal.he} hadn’t known you could have somebody take the other end.`,
            }),
          ),
          is(`There’s a page with your name on it. ${pal.He} has let you hold the pen.`, {
            all: ["yours"],
          }),
          is(`${P} is up, and working from a sofa, and is worse than ever.`, { any: ["pal.out"] }),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [{ who: "one", by: 3, is: `Taught ${P} the trade. ${o.He} thinks that you’ll do.` }],
        news: [
          {
            when: { all: ["all.asked", "end.done"] },
            headline: "Private sale ends early",
            deck: "Guests at an invitation-only auction left without their coats. Nobody has come forward to say what was on the block, or who bought it.",
          },
        ],
      },
      {
        id: "burned",
        call: "My sleeve still smells of smoke. Can I run a name past you while I still remember it?",
        title: "Who I’d Be",
        over: `There isn’t a book any more. There’s still ${P}.`,
        after: [
          is(own.after.burned),
          is(
            on({
              teacher: `${O} rang up when ${o.he} heard. It was eleven seconds. ${P} says that ${o.he} sounded well.`,
              own: `${N} cried. ${P} said that it was the best present that anybody had ever got ${pal.him}, and found that ${pal.he} meant it.`,
              self: `It was what ${pal.he} had wanted to begin with. ${P} says that it’s not the same if you do it with somebody else in the room.`,
            }),
          ),
          is(
            `Nobody’s got anything on anybody, for a week or so. It’s been very quiet. It won’t last.`,
          ),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [
          { who: "one", by: 2, is: `Taught ${P} the trade, and was glad to see the end of it.` },
        ],
      },
      {
        id: "alone",
        title: "Forget About It",
        over: `${P} is dead.`,
        after: [
          is(
            `You’ve got ${book}. You can’t read it. Now and then somebody comes to your door, and tells you which one’s theirs.`,
            { all: ["got"], not: gone },
          ),
          is(`Nobody ever did learn to read it. They’ve stopped trying.`, { not: ["got"] }),
          is(`There were four hundred people there. ${O} stood by the door, and counted them.`),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
        keeps: [
          {
            who: "one",
            by: 2,
            is: `Taught ${P} the trade, and has nobody else to talk about it with.`,
          },
        ],
      },
      {
        id: "gave",
        title: "A Little Gold Chair",
        over: `You left ${P} there to read it to them.`,
        after: [
          is(own.after.gave),
          is(
            `They let ${pal.him} go after a month, as they had said. ${pal.He} knows what you got.`,
          ),
          is(
            `${P} still tells people that you’re reliable. ${pal.He} tells them exactly how much for.`,
          ),
        ],
        pay: [{ flat: fee, says: `${man.first} had it ready, with a receipt.` }],
        broker: -6,
        leaves: [
          {
            key: "theirs-reader",
            title: `${P} has you written down`,
            summary: `You sold ${P} for ${fee}eb. ${pal.He} knows a great many people, and now they all know what you go for.`,
            who: "pal",
            days: 12,
          },
        ],
      },
      {
        id: "late",
        title: "Forty Copies",
        over: `They sold it without you.`,
        after: [
          is(`Nobody was left who minded.`, { any: ["pal.dead"] }),
          is(
            `${P} was told about it in bed, by somebody who’d thought that ${pal.he} knew. ${pal.He} asked them to go on, and turned to the wall.`,
            { all: ["pal.out"], not: ["pal.dead", "got"] },
          ),
          is(
            `${P} went by ${pal.self}, on the night, and sat in one of the chairs, and bid. ${pal.He} was outbid. ${pal.He} has had to move twice.`,
            { not: ["pal.out", "pal.dead", "got"] },
          ),
          is(`You had it, and never brought it back. ${P} hasn’t liked to ask.`, {
            all: ["got"],
            not: ["pal.dead"],
          }),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "Something Came Up",
        over: `You told ${P} that you couldn’t.`,
        after: [
          is(
            `“That’s fine,” said ${P}. “That’s business.” It was what ${pal.he} always says. You’d just never had it said to you.`,
          ),
        ],
        pay: nothing,
        broker: -2,
      },
    ],
  };
}
