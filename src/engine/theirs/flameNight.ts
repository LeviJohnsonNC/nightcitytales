/** The old flame's own night: something that the two of them hid, back when there were two of
 * them, has turned out to be worth somebody's life. House rule from end to end.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import type { OwnFlame } from "./flames";
import { asThemselves, type Night, type Pal } from "./night";

/** Where it has got to: still where they put it, dug up long since by the third of them, or
 * with the one who asked the player round. */
export const FLAME_TRUTHS = ["there", "third", "pal"] as const;
type Truth = (typeof FLAME_TRUTHS)[number];
const FEE = [2500, 4000, 6000] as const;

export function flameNight(d: Deal, pal: Pal<OwnFlame>, drawn: string): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one, near, thing } = own;
  const P = pal.first;
  const O = one.first;
  const o = wordsFor(one.gender);
  const N = near.name;
  d.taken(own.home.placeKey, own.away.placeKey);
  const crew = d.crew(["saka", "militech", "glass", "maelstrom", "ostlers"]);
  const more = d.crew([crew.id], "w");
  const man = d.who("man", { as: "rich", old: true });
  const sitter = d.who("sitter", { as: d.pick(["shopkeeper", "worker", "street"] as const) });
  const bar = d.place("meet");
  const den = d.place(d.pick(["stores", "ruin"] as const));
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const fee = FEE[atMost2(d.tier)]!;
  const lost = ["one.lost"];
  const before = { not: ["end", "through"] };
  const Thing = thing.replace(/^the/, "The");
  const nobody = [{ share: 0, says: "Nobody was paying. It was yours to begin with." }];

  return {
    title: "Whoever’s Left",
    quit: "quit",
    offer: {
      line: `${P}, about something the two of you had put away`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: own.pitch,
      ask: `Go to ${P}, and hear what it is before you say no`,
      risk: `Somebody has ${O}, and wants a thing that you and ${P} once hid. They’ve given ${pal.him} three nights.`,
      spot: "home",
    },
    days: { most: 3, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead. There’s still the place that you’d both lived in. Somebody ought to go there, and it can only be you.`,
      },
      {
        when: { all: ["through", ...lost] },
        is: `${O} is dead, and there are only two of you who know. Go back with ${P} to where it was.`,
      },
      {
        when: { all: ["through"] },
        is: `${O} is out. You’ve got ${thing}, and there are three of you again. Go back to where it was, and settle what becomes of it.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `It went wrong, and they’ve still got ${O}. There’s one more thing to try.`,
      },
      {
        when: { all: ["got", "den.known"] },
        is: `You’ve got ${thing}, and you know where they have ${O}. Go there, and don’t let them have both.`,
      },
      {
        when: { all: ["got"] },
        is: `You’ve got ${thing}. Find out where they’re keeping ${O}.`,
      },
      {
        when: { all: ["looked"] },
        is: on({
          there: `Get ${thing} out from where you’d put it, and find out where they’re keeping ${O}.`,
          third: `${Thing} isn’t where you’d put it. Find out who’s got it, and where they’re keeping ${O}.`,
          pal: `${Thing} isn’t where you’d put it, and only three people ever knew. Find out who’s got it.`,
        }),
      },
      {
        when: { all: ["told"] },
        is: `Go back to where you’d both lived, and see if it’s still there.`,
      },
      { is: `${P} has asked you to come, and it isn’t for old times’ sake.` },
    ],
    turns: [
      { id: "through", when: { any: ["end.won", "end.calm", "end.back"] } },
      { id: "one.lost", when: { any: ["one.dead", "end.hurt"] } },
      { id: "gone.thing", when: { all: ["end.missed", "through"] } },
    ],
    people: [
      asThemselves(
        pal,
        `to have ${O} back, and for the player to go on thinking whatever it is that they think`,
        [
          {
            when: { all: ["through", ...lost] },
            is: `${pal.He} asks if the player remembers something, and then can’t say what it was.`,
          },
          {
            when: { all: ["through"] },
            is: `${pal.He} keeps starting to laugh. ${pal.He} is standing a little closer than people do, and has noticed, and hasn’t moved.`,
          },
          {
            when: { any: ["owns"] },
            is: `${pal.He} has said it, and the player is still there. ${pal.He} doesn’t know where to look.`,
          },
          {
            when: { any: ["once.a", "once.b"] },
            is: `${pal.He} has forgotten to be careful. ${pal.He} sounds about ten years younger. Now and then ${pal.he} hears it.`,
          },
          {
            when: { all: ["looked"], not: ["got"] },
            is: on({
              there: `${pal.He} is being brisk about it, and has dirt on both knees.`,
              third: `${pal.He} is going through who it could have been. ${pal.He} has got to ${O} twice, and gone round.`,
              pal: `${pal.He} has gone rather pale. ${pal.He} says that it must be ${O} who took it, and doesn’t look at the player.`,
            }),
          },
          {
            is: `${pal.He} is polite. ${pal.He} has thanked the player for coming as if there were a list of people who might not have.`,
          },
        ],
        "old_flame",
      ),
      {
        id: "one",
        name: one.name,
        card: "The third of you",
        is: one.is,
        voice: one.voice,
        wants: `to be out of there, and for the two of them to have come together`,
        front: [
          {
            when: { all: ["through"] },
            is: `${o.He} looks from one of them to the other, and back, and is far too pleased.`,
          },
          {
            is: on({
              there: `${o.He} says that ${o.he} hasn’t told them where. They’d only ever asked ${o.him} what.`,
              third: `${o.He} says, before anything else, that ${o.he}’s sorry, and that it was only the once.`,
              pal: `${o.He} looks at ${P}, and says, “You didn’t tell them, then.”`,
            }),
          },
        ],
        look: one.look,
        kind: "fists",
        resist: { stat: 5, level: 4 },
        where: [
          { when: { all: ["through"], not: lost }, spot: "away" },
          { when: { not: ["through", ...lost] }, spot: "den", as: "On a chair, with a coat over" },
        ],
      },
      man.plays({
        card: "Wants what you put away",
        is: `somebody very rich, very old and not at all well, who has bought everything else`,
        wants: `${thing}, and it doesn’t matter what’s in it. ${man.He} was there once, at the edge of it, and wasn’t asked in`,
        front: [
          {
            when: { any: ["offer.heard"] },
            is: `${man.He} asks what they were like, the three of them, and wants all of it, down to the shoes.`,
          },
          {
            is: `${man.He} says that it’s a collection. ${man.He} doesn’t say of what.`,
          },
        ],
        nerve: "hard",
        where: [{ spot: "bar", as: "In a wheeled chair by the heater, with a rug" }],
      }),
      sitter.plays({
        card: `Has your old place now`,
        is: `whoever lives there these days, and has wondered about the marks on the wall`,
        wants: `to be told what they are, and not to have the floor up`,
        front: [
          {
            when: { any: ["looked"] },
            is: `${sitter.He} is making something hot, and won’t hear of being paid for the hole.`,
          },
          {
            is: `${sitter.He} says, “Oh, it’s you two,” and then goes red, and says that there’s a photograph.`,
          },
        ],
        nerve: "soft",
        where: [{ spot: "away" }],
      }),
      ...crew.people(
        [{ when: { not: ["through"] }, spot: "den" }],
        `${thing}, for somebody who’s paying a silly amount for it`,
        `${crew.boss.He} has a box ready, lined with cloth, and it’s the wrong size.`,
      ),
      ...more
        .people(
          [{ when: { any: ["looked"], not: ["tail"] }, spot: "away" }],
          `to see what gets dug up`,
          `Is pretending to read a notice.`,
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
        now: [is(own.home.is), is(`${N} isn’t far off. That’s ${near.who}.`)],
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
        name: `Where the money is`,
        placeKey: bar,
        open: { all: ["told"] },
        why: `Whoever wants ${thing} is paying for all this, and is sitting in here, waiting to be found.`,
        now: [is(`It’s been hired for the evening. There’s one table laid, and it’s for three.`)],
      },
      {
        id: "den",
        name: `Where they’ve got ${O}`,
        placeKey: den,
        open: { any: ["den.known"] },
        why: `${Crew} have ${O} in here.`,
        now: [
          is(
            `There’s a lamp, and a chair, and ${O} is on it, asking them whether they’re warm enough.`,
            { not: ["through"] },
          ),
          is(`There’s a chair lying on its side.`, { any: ["through"] }),
        ],
      },
    ],
    steps: [
      {
        id: "told",
        what: `ask ${P} what it is that they want`,
        at: "home",
        with: "pal",
        says: `“You’ll have forgotten,” says ${P}. You hadn’t. It’s ${own.thingIs}. ${own.then} “I haven’t been back,” says ${P}. “Have you?”`,
        note: own.thenNote,
      },
      {
        id: "looked",
        gain: "evidence",
        what: `go to where the two of you had hidden it, and look`,
        at: "away",
        needs: { all: ["told"], ...before },
        says: `It’s smaller than it was. You both go straight to it, without having to say, and bump heads. ${on(
          {
            there: `It hasn’t been touched. There’s dust on it that you could write in. But the pipe’s come down across it since, and it’ll want some shifting, and it’s going to make a noise.`,
            third: `There’s a hole. It’s an old one, and tidy. There’s a coin in it. It’s the sort that you’d leave, if you’d taken something and had felt bad about it.`,
            pal: `There’s a hole. It’s an old one, and tidy. It’s been filled in again, and patted flat, by somebody who’d cared how it looked. ${P} says, “Oh, no,” a little bit too soon.`,
          },
        )} ${sitter.first} is standing in the door with three cups.`,
        note: on({
          there: `${Thing} is still where you’d put it, under something heavy.`,
          third: `${Thing} has gone. Whoever took it had left a coin.`,
          pal: `${Thing} has gone. Whoever took it had been careful to leave it tidy.`,
        }),
        ...(truth === "there" && { sets: ["whose"] }),
        hint: `You both know where it was put. Neither of you has been back to see.`,
      },
      {
        id: "sitter.told",
        what: `ask ${sitter.first} who else has been here`,
        at: "away",
        with: "sitter",
        needs: { all: ["looked"], ...before },
        roll: { dv: 13 },
        sets: ["whose"],
        says: on({
          there: `Nobody has. Only a car, on Tuesday, that stopped across the way, with somebody very old in the back. They’d had the window down. They’d just sat and looked at the building. “I thought that they must have lived here,” says ${sitter.first}. “They had that sort of a face.”`,
          third: `“There was one who came with cake,” says ${sitter.first}. It was years back. It’s ${O}, to the life. ${o.He} had asked to use the bathroom, and had been a good while, and had come out with dust on ${o.his} knees, and crying. ${o.He}’d left an address, for if you ever came. ${sitter.first} has kept it. It’s behind the photograph.`,
          pal: `“But you’ve been,” says ${sitter.first} to ${P}. “You come every year.” ${pal.He} always brings something, ${sitter.he} says, and sits for an hour, and says that ${pal.he} used to know somebody here. It gets very quiet. “Was I not to say?” says ${sitter.first}.`,
        }),
        note: on({
          there: `Somebody old and rich came to look at the building on Tuesday, and never got out of the car.`,
          third: `It was ${O} who’d taken ${thing}, years ago. There’s an address.`,
          pal: `${P} has been coming back here every year, and had never told you.`,
        }),
        hint: `Somebody lives there now, and has been dying to ask you both something.`,
      },
      {
        id: "got",
        what: on({
          there: `shift what’s on it, and get ${thing} out`,
          third: `go to the address, and get ${thing} out of ${O}’s cupboard`,
          pal: `ask ${P} where ${pal.he} has put it`,
        }),
        at: truth === "pal" ? "home" : "away",
        ...(truth === "pal" && { with: "pal" }),
        needs: {
          all: ["looked", "whose"],
          not: [...(truth === "there" ? ["pal.out"] : []), ...before.not],
        },
        ...(truth !== "pal" && { roll: { dv: 13 } }),
        says: on({
          there: `It takes the both of you, and it’s a two-handed sort of a job, with somebody having to say when. You’re out of time with each other for about a minute, and then you aren’t. It comes up. ${P} blows the dust off. Your hands are next to one another on it, and they’re both a good deal older than when they put it there.`,
          third: `It’s two doors down. ${o.He} had taken a room there. It’s got nothing in it but a chair by the window, and you can see your old place from the chair. ${Thing} is on the sill, with a flower in front of it, in a glass. There’s a card with your two names on. “Minding it,” says the card. “You never came.”`,
          pal: `It isn’t far. It’s in the room. It’s been in whatever room ${pal.he} was in for years. “I didn’t open it,” says ${P}. “I’d just thought that if you ever went back for it, and it was still there, then you’d know that I hadn’t been. And if it was gone you would have to come and ask me.” ${pal.He} holds it out. “You took your time.”`,
        }),
        note: on({
          there: `You and ${P} have dug up ${thing}.`,
          third: `${O} had been looking after ${thing}, two doors down. You’ve got it now.`,
          pal: `${P} had ${thing} all along. You’ve got it now.`,
        }),
        hint: on({
          there: `It’s right there. It only wants moving, and there are two of you.`,
          third: `Whoever took it had felt bad about it, and would have kept it somewhere close.`,
          pal: `Three people knew. One’s on a chair somewhere, and one’s you.`,
        }),
      },
      ...(truth === "there"
        ? [
            {
              id: "got.solo",
              what: `shift what’s on it by yourself, and get ${thing} out`,
              at: "away",
              needs: { all: ["looked", "whose", "pal.out"], not: ["got", ...before.not] },
              roll: { dv: 15 },
              sets: ["got"],
              says: `It’s a two-handed sort of a job. You do it with your back. You say when, out loud, to nobody. It comes up, and you blow the dust off, and you’ve looked round to show somebody before you’ve thought.`,
              note: `You’ve dug up ${thing} by yourself.`,
              hint: `It’s right there. It only wants moving, and there’s only you.`,
            },
          ]
        : []),
      {
        id: "once.a",
        what: `ask ${P} if ${pal.he} remembers a certain night`,
        at: "away",
        with: "pal",
        needs: { all: ["looked"], ...before },
        says: `${own.once[0]} ${P} had it slightly different. ${pal.He} was sure that it’d been raining. You go through it again, the two of you, and get it so that it fits.`,
        note: `You and ${P} have been over it, and it was a good night.`,
        hint: `There’s a photograph on the wall there, of the pair of you, and somebody ought to say something.`,
      },
      {
        id: "once.b",
        what: `sit for five minutes, and let ${P} tell one`,
        at: "home",
        with: "pal",
        needs: { all: ["told", "once.a"], ...before },
        says: `${own.once[1]} That’s how ${P} tells it. You’d forgotten. You’d have sworn that you had forgotten nothing. “I tell it to people,” says ${P}. “I don’t say that it was you.”`,
        note: `${P} remembers something that you’d lost.`,
        hint: `${P} has one of these as well, and hasn’t said, since you didn’t ask.`,
      },
      {
        id: "keeps",
        what: `ask ${P} what else ${pal.he} kept`,
        at: "home",
        with: "pal",
        needs: { all: ["told"], ...before },
        says: `“From then?” says ${P}. “Nothing. God, no.” And then, after a bit: ${own.keeps}`,
        note: own.keepsNote,
        hint: `There’s something of yours in that room, and you’ve been looking straight at it.`,
      },
      {
        id: "owns",
        what: `ask ${P} how it really ended`,
        at: "home",
        with: "pal",
        needs: { all: ["keeps", "looked"], ...before },
        says: `You’ve each got a way of telling that. You’ve both told it to a good many people. ${P} begins on ${pal.his}, and gets as far as the second sentence, and stops. ${own.did} Neither of you says anything. It’s all right. It’s even rather peaceful. It was a long time ago, and it was only ever about the two of you. “That’s everything,” says ${P}. “I haven’t got any more.”`,
        note: own.didNote,
        hint: `${P} tells how it ended in just the way that you do, and it can’t have been like that.`,
      },
      {
        id: "saw",
        what: `ask ${P} what ${pal.he} ever saw in you`,
        with: "pal",
        needs: { all: ["owns"], ...before },
        says: `${pal.He} doesn’t have to think. ${own.saw}`,
        note: `You’ve asked ${P} what ${pal.he} ever saw in you, and ${pal.he} told you.`,
        hint: `There’s only one more thing left to ask ${pal.him}, and you’ve wondered for years.`,
      },
      {
        id: "asked.den",
        what: `find out where they’re keeping ${O}`,
        at: "bar",
        needs: { all: ["told"], not: ["den.known", ...before.not] },
        roll: { dv: 15 },
        miss: {
          says: `The driver finishes ${d.pick(["a sandwich", "a cigarette", "a crossword"])}, and says that he’d been told that you’d be better than this, and makes a call.`,
          sets: ["seen.asking"],
        },
        sets: ["den.known", "way.in"],
        says: `The old ${man.man}’s driver is outside, being bored. He’s been running hot food over there twice a day. ${O} had sent back the soup. There’s a door at the side that they leave open for him, he says, since his hands are full.`,
        note: `You know where they’ve got ${O}. There’s a side door that they leave open for the food.`,
        hint: `Whoever’s paying has a driver, and the driver has been taking somebody soup.`,
      },
      {
        id: "one.rung",
        what: `have ${P} ring them, and say that you’ve got it`,
        at: "home",
        with: "pal",
        needs: { all: ["got"], not: ["den.known", ...before.not] },
        sets: ["den.known"],
        says: `${P} says it very well. ${pal.He} asks to speak to ${O}. “Are they with you?” says ${O}, first thing, and ${P} looks at the player and says yes. There’s a noise at the other end, and you’d both have known it anywhere. ${o.He} is laughing. And then somebody else comes on and says where to bring it.`,
        note: `They’ve told you where to bring ${thing}. ${O} is alive, and laughed.`,
        hint: `They’re waiting for a call to say that you’ve got it.`,
      },
      {
        id: "offer.heard",
        what: `sit down at the table that’s been laid, and hear ${man.first} out`,
        at: "bar",
        with: "man",
        needs: { all: ["told"], ...before },
        says: `“I was at the next table,” says ${man.first}. “You won’t remember. It was some awful place. The three of you came in at five in the morning, and you were laughing so much that you couldn’t order. I’d just signed something that was worth about a district.” ${man.He} moves a fork. “I have bought the table. I’ve bought the awful place. I would like whatever it was. It’s ${fee}, and you can have your friend. But it’s to come from only the one of you, and you’re not to tell the other. I want to have been told a secret.”`,
        note: `${man.name} would pay you ${fee}eb for ${thing}, if you sold it without telling ${P}.`,
        hint: `There’s a table laid, and one of the places at it is yours.`,
      },
      {
        id: "copy",
        what: `make up another one that’d pass, so as not to bring them the real one`,
        at: "home",
        needs: { all: ["got"], ...before },
        with: "pal",
        roll: { dv: 15 },
        says: `It’s the wear that’s hard. You sit at either end of it, passing things across, and hardly need to ask. ${P} holds it up at arm’s length. ${pal.He} says that it’s lovely, and that it’s got no idea what it’s supposed to be. It’d take in anybody who hadn’t been there.`,
        note: `You’ve made up another one that ought to pass.`,
        hint: `They’ve never seen ${thing}. They’ve only been told about it.`,
      },
      {
        id: "go.in",
        what: `go in there with ${thing}, and ask for ${O}`,
        at: "den",
        needs: { all: ["got", "den.known"], not: ["go.in", "pal.out", "pal.dead", ...before.not] },
        final: true,
        says: `${on({
          there: `“You go first, or do I?” says ${P}, outside, and you both say, “You,” and that’s how it always went.`,
          third: `“If ${o.he}’s all right,” says ${P}, outside, “I’m going to hug ${o.him}, and then I’m going to ask ${o.him} about that cake.”`,
          pal: `“I’d have brought it to them by myself,” says ${P}, outside. “If you’d said no. I want you to know that I wouldn’t have minded.” “Yes, you would,” says the player.`,
        })} The door’s not locked. They’re expected.`,
        note: `You’ve gone in for ${O}.`,
        hint: `You’ve got what they want, and you know where they are.`,
      },
      {
        id: "go.solo",
        what: `go in there by yourself with ${thing}, and ask for ${O}`,
        at: "den",
        needs: {
          all: ["got", "den.known", "pal.out"],
          not: ["go.in", "pal.dead", ...before.not],
        },
        final: true,
        sets: ["go.in"],
        says: `You stop outside, to let ${P} go first, and there’s nobody there. ${pal.He} had made you promise to say it was from the both of you. The door’s not locked. You’re expected.`,
        note: `You’ve gone in for ${O} by yourself.`,
        hint: `You’ve got what they want, and you know where they are. ${P} isn’t going anywhere.`,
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
          says: `${O} had got as far as the door by ${o.self}. ${o.He} had heard you go, and thought that ${o.he} had better come after you. ${o.He} is sitting against the frame, with ${o.his} chin on ${o.his} chest, for all the world as if ${o.he} was having a rest.`,
        },
        says: `They’re packing up. They have a van to load, and nobody’s watching the chair. ${O} gets up off it as soon as ${o.he} sees who it is, with the rope still on, and comes along with the chair. “I’d been getting on so well with them, too,” says ${O}.`,
        note: `You went back in and got ${O}.`,
        hint: `They’re still there, and they’re packing. It’ll be too late in an hour.`,
      },
      {
        id: "open.it",
        what: `open it, the three of you`,
        at: "away",
        needs: { all: ["through"], not: [...lost, "pal.out", "gone.thing"] },
        final: true,
        says: `You’d sworn to, once, and it had been for if it all went wrong, or for when you were rich, or for whoever was left. Nobody can remember now just how it went. You put it on the floor. ${O} says that one of you had better do it. You and ${P} both reach out. It isn’t much. It never was. You’d been so young. All three of you look at it for a good while, and ${sitter.first} has come to the door, and is trying to see, and ${P} says, “Oh, come in. Come and look at this.”`,
        ends: "opened",
      },
      {
        id: "put.back",
        what: `put it back where it was`,
        at: "away",
        needs: { all: ["through"], not: ["pal.dead", "pal.out", "gone.thing"] },
        final: true,
        says: `“It’s not time, is it?” says ${P}. It’s not. You both get down on the floor. It goes in more easily than it had come out. There’s a moment at the end of it when your hands are both flat on the place, and neither of you gets up. Then ${P} does, with a grunt, and holds out a hand, and hauls. “Same time in ten years?” says ${P}. ${pal.He} says that ${pal.he} will bring the cake.`,
        ends: "shut",
      },
      {
        id: "nothing.left",
        what: `go and look at the empty place where it was, and not mind`,
        at: "away",
        needs: { all: ["through", "gone.thing"], not: ["pal.dead", "pal.out"] },
        final: true,
        says: `There’s just the hole. You sit on either side of it with your feet in. You’d thought that there would be more to feel about it. “What was it that it said?” says ${P}. “Do you remember?” So you tell ${pal.him} what you remember, and ${pal.he} tells you, and it takes until it’s light. It turns out that between the two of you you’ve got pretty nearly all of it.`,
        ends: "shut",
      },
      {
        id: "bring.bed",
        what: `take it to ${P}, in bed`,
        at: "home",
        needs: { all: ["through", "pal.out"], not: ["pal.dead"] },
        final: true,
        says: `They’ve let ${pal.him} go home, as long as ${pal.he} lies still. ${pal.He} isn’t lying still. ${N} has given up on it. The player sits down on the edge of the bed, and tells it all, and does the voices. ${P} laughs, and holds ${pal.his} side, and says a bad word. “I used to be the one who’d sit there,” says ${P}. It’s true. It’s the same side of the bed.`,
        ends: "shut",
      },
      {
        id: "sell",
        what: `give ${man.first} what ${man.he} wants, and say nothing to ${P}`,
        at: "bar",
        with: "man",
        needs: { all: ["offer.heard", "got"], not: ["go.in", "pal.dead", ...before.not] },
        final: true,
        says: `${man.first} doesn’t open it. ${man.He} holds it in ${man.his} lap, under the rug, with both hands. “Tell me about it,” says ${man.first}. “Tell me what you were laughing at.” So the player tells ${man.him}. It takes a surprisingly short time. When it’s done there’s an envelope, and it’s a funny thing, but they go to think about that night, on the way home, and there’s somebody else sitting at the next table.`,
        ends: "gave",
      },
      {
        id: "alone.there",
        what: `go back there by yourself`,
        at: "away",
        needs: { all: ["pal.dead", "told"] },
        final: true,
        says: `${sitter.first} lets the player in, and has a look at their face, and goes out for a walk. It’s quiet. You’re the only one now who knows about the mark on the wall, and what the noise was, and who’d said what. You go through it from one end to the other. You do ${pal.his} bits as well.`,
        ends: "alone",
      },
    ] satisfies StoryStep[],
    events: [
      {
        id: "tail",
        at: "away",
        when: { all: ["looked"], not: ["end", "through", "pal.dead"] },
        is: `There are two of ${crew.name} in the way out. They’ve been watching the pair of you with your heads together. “Don’t stop,” says one of them. “It’s sweet. My mum’s never going to believe it.” ${on(
          {
            there: `They’d like you to step away from it, now that you’ve shown them where it is.`,
            third: `They’d like to know what was in the hole.`,
            pal: `They’d like to know what was in the hole, and which of you has got the face on.`,
          },
        )}`,
        note: `Two of ${crew.name} had followed you to where you used to live.`,
        threat: { who: "w.2", over: `whatever the two of them came here for` },
      },
      {
        id: "end",
        at: "den",
        when: { all: ["go.in"], not: ["through", "end.back", "pal.out"] },
        is: `${crew.how} ${boss} puts out a hand for it, and with the other hand has got hold of the back of ${O}’s chair. “I’ve got to ask,” says ${boss}. “What is it? Only we’ve had a sweepstake.” You tell ${crew.boss.him}. ${boss} looks at it, and at the two of you. “Is that all?” says ${boss}. “We’ll have to say that we lost some people getting it. I’m sorry. It’s just that nobody’d believe the invoice.”`,
        threat: { who: "crew.1", over: `${thing}, and the only three people who know what it is` },
        fight: "end",
      },
      {
        id: "end.solo",
        at: "den",
        when: { all: ["go.in", "pal.out"], not: ["end", "through", "end.back"] },
        sets: ["end"],
        is: `${crew.how} ${boss} puts out a hand for it, and with the other hand has got hold of the back of ${O}’s chair. “There’s supposed to be two of you,” says ${boss}. “There are,” says the player. ${O} looks past them, at the door, and then sees that it’s only a way of speaking.`,
        threat: { who: "crew.1", over: `${thing}, and whoever knows what it is` },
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
          { who: "crew.3" },
          { who: "w.3", when: { any: ["seen.asking"], not: ["way.in"] } },
        ],
        wants: "kill",
        crowd: "empty",
        at: "den",
        beside: [{ who: "one" }],
        plan: {
          as: { one: "minded" },
          goal: [
            {
              when: { all: ["copy"] },
              kind: "out",
              guard: "one",
              says: `They’ve got the wrong one. Get ${O} out of there before they look at it`,
              met: `You were three streets away when somebody opened it. You could hear the shout from there. ${O} had to sit down on a step.`,
              hurt: `${O} was hit on the way to the door. ${o.He} was still laughing about the look on their faces.`,
            },
            {
              when: { any: ["way.in"] },
              kind: "out",
              rounds: 9,
              guard: "one",
              says: `Get ${O} out by the side door, where the food comes in`,
              met: `You went out past a stack of dirty bowls. ${O} said that you’d missed nothing, with the soup.`,
              missed: `Somebody had shut the side door by then. You went out over whoever it was that had shut it, and ${thing} had been trodden on, and there was nothing to pick up.`,
              hurt: `${O} was hit on the way to the door. ${o.He} said that it was nothing, and looked surprised.`,
            },
            {
              kind: "catch",
              who: "crew.3",
              says: `Don’t let them run off with ${thing}`,
              met: `It’d been dropped in the doorway. ${P} trod on the hand that was going for it, and picked it up, and put it inside ${pal.his} coat.`,
              missed: `It went out of the door under somebody’s arm. Neither of you went after it. You were both holding on to ${O}.`,
            } satisfies PlannedGoal,
          ],
        },
      },
    ],
    endings: [
      {
        id: "opened",
        call: "I keep thinking about the look on your face when we opened it. Can we talk, just us?",
        title: "Come and Look at This",
        over: `The three of you opened it.`,
        after: [
          is(own.after.opened),
          is(
            on({
              there: `${O} rings the both of you up on Sundays, one after the other, to tell each of you what the other one said.`,
              third: `${O} has given up the room with the chair in it. ${o.He} says that ${o.he} doesn’t need to look across at it any more.`,
              pal: `${P} still goes there, once a year. There are two of you now, and ${sitter.first} does a cake.`,
            }),
          ),
          is(
            `Nobody has said that anything’s starting up again. Nothing is. You’ve just got somebody who was there.`,
          ),
          is(`You know how it ended now. ${P} says that you’re taking it well.`, {
            all: ["owns"],
          }),
          is(`${man.name} died that winter. ${man.He} had left you the table.`),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [
          { who: "one", by: 3, is: `The third of you. ${o.He} always knew that you’d come.` },
        ],
        news: [
          {
            when: { all: ["end.done"] },
            headline: "Collector disappointed",
            deck: "A private buyer who had offered a very large sum for an item of no value has been told that it’s not for sale. The seller could not be reached, and was heard laughing.",
          },
        ],
      },
      {
        id: "shut",
        call: "I’m glad we left it shut. I think I am, anyway. How about you?",
        title: "Same Time in Ten Years",
        over: `You left it where it was.`,
        after: [
          is(own.after.shut, { not: ["gone.thing"] }),
          is(
            `${Thing} never turned up. ${P} says that ${pal.he} had thought that ${pal.he}’d mind more. It turns out that ${pal.he} had mostly been minding you.`,
            { all: ["gone.thing"] },
          ),
          is(`${O} has it down in a diary. ${o.He} is telling everybody.`, {
            not: [...lost, "gone.thing"],
          }),
          is(
            `${O} would have wanted to look. You both know that. You went back and told ${o.him}.`,
            {
              all: lost,
            },
          ),
          is(
            `${P} was up again in two weeks. ${pal.He} says that you’re not to come round every day, and looks at the door when you don’t.`,
            { any: ["pal.out"] },
          ),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [
          {
            when: { not: lost },
            who: "one",
            by: 2,
            is: `The third of you. ${o.He} thinks that you ought to have looked.`,
          },
        ],
      },
      {
        id: "alone",
        title: "Their Bits as Well",
        over: `${P} is dead.`,
        after: [
          is(
            `You’ve got ${thing}. There’s nobody to open it with. ${sitter.first} says that you can leave it there as long as you like.`,
            { all: ["got"], not: ["gone.thing"] },
          ),
          is(
            `They let ${O} go the day after. There was nobody left to ring up about it. ${o.He} walked home, and heard about ${P} from somebody on the stairs.`,
            { not: ["through", ...lost] },
          ),
          is(
            `${N} asked you how you’d known ${pal.him}. You started to say, and it went on for some time.`,
          ),
          is(`${O} comes with you, on the day. ${o.He} tells it all wrong.`, {
            all: ["through"],
            not: lost,
          }),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
        keeps: [
          {
            when: { all: ["through"], not: lost },
            who: "one",
            by: 2,
            is: `The third of you, and there are two now.`,
          },
        ],
      },
      {
        id: "gave",
        title: "The Next Table",
        over: `You sold it.`,
        after: [
          is(own.after.gave),
          is(
            `${O} was let go the same night. ${o.He} had asked them what it was that you’d got for it, and they told ${o.him}.`,
          ),
          is(`${P} had worked it out before you’d got home. ${pal.He} used to live with you.`),
        ],
        pay: [{ flat: fee, says: `${man.first} had it ready, and said that it was cheap.` }],
        broker: -6,
        leaves: [
          {
            key: "theirs-sold",
            title: `${P} knows what it went for`,
            summary: `You sold ${thing} for ${fee}eb, and told ${pal.him} nothing. ${pal.He} was the only other person who knew what it was worth.`,
            who: "pal",
            days: 12,
          },
        ],
      },
      {
        id: "late",
        title: "Three Cups",
        over: `It got to be the third night.`,
        after: [
          is(`There was nobody left for them to ring.`, { any: ["pal.dead"] }),
          is(
            `${P} had tried to go from ${pal.his} bed, and had got as far as the stairs. They kept ${O} for another week. ${o.He} isn’t the same.`,
            { all: ["pal.out"], not: ["pal.dead", "through"] },
          ),
          is(
            `${P} went by ${pal.self}, with something in a bag that might have been it. ${pal.He} got ${O} back. ${pal.He} won’t say what it cost ${pal.him}, and ${pal.he} hasn’t asked you what kept you.`,
            { not: ["pal.out", "pal.dead", "through"] },
          ),
          is(`You had it, all three of you, and never got round to it. Somebody was always busy.`, {
            all: ["through"],
            not: ["pal.dead"],
          }),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "For Old Times’ Sake",
        over: `You told ${P} that it was a long time ago.`,
        after: [
          is(
            `“It was,” said ${P}. “Wasn’t it? You’re right.” ${pal.He} thanked you for picking up. It was very nicely said, and it was how you’d talk to anybody.`,
          ),
        ],
        pay: nothing,
        broker: -2,
      },
    ],
  };
}
