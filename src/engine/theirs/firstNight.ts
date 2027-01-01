/** The first of the friend's own nights. House rule from end to end.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing, those } from "../tales/tale";
import { asThemselves, good, whose, type Night, type Pal } from "./night";

export const FIRST_TRUTHS = ["bait", "in", "left"] as const;
type Truth = (typeof FIRST_TRUTHS)[number];
const FEE = [2500, 4000, 6000] as const;

export function firstNight(d: Deal, pal: Pal, drawn: string): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one } = own;
  const P = pal.first;
  const O = one.first;
  const o = wordsFor(one.gender);
  d.taken(own.home.placeKey, own.old.placeKey);
  const crew = d.crew(["glass", "kestrel", "ostlers", "saka", "militech"]);
  const more = d.crew([crew.id], "w");
  const man = d.who("man", { as: "suit", old: true });
  const bar = d.place("meet");
  const lair = d.place(d.pick(["stores", "club", "office"] as const));
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const fee = FEE[atMost2(d.tier)]!;
  const lost = ["one.lost"];
  const over = ["end.won", "end.calm", "end.back"];
  const both = { all: ["got"], not: [...lost, "pal.dead"] };

  return {
    title: "Come Over",
    quit: "quit",
    offer: {
      line: `${P}, at an hour when nobody rings`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: own.pitch,
      ask: own.ask,
      risk: `${pal.He} doesn’t know, and has said so twice.`,
      spot: "home",
    },
    days: { most: 3, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead. Somebody has to go back to ${pal.his} place and see to things. It ought to be you.`,
      },
      {
        when: { all: ["got", ...lost] },
        is: `It is over, and ${O} is not coming home. Go back with ${P}.`,
      },
      {
        when: { all: ["got"] },
        is: `${O} is out of there, and so are you. What happens now is up to the three of you.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `They still have ${O}, and they will be moving ${o.him} by morning. There is one more way in.`,
      },
      {
        when: { any: ["lair.known"], all: ["trail"] },
        is: `You know where they are, and what they want with ${P}. Once you go in there will be no time to talk about it, so talk about it first.`,
      },
      {
        when: { all: ["old.seen"] },
        is: `Find out who rang ${P}, and where from.`,
      },
      {
        when: { all: ["pal.sat"] },
        is: `Go with ${P} to where it happened.`,
      },
      { is: own.ask + "." },
    ],
    turns: [
      { id: "got", when: { any: over } },
      {
        id: "trail",
        when: {
          some: [
            2,
            ["rang", "rung.back", "old.searched", "watch", "bar.heard", "offer.heard", "trade"],
          ],
        },
        note: on({
          bait: `Put together: ${O} was made to do it, and said so in the only way ${o.he} could. ${Crew} are holding ${o.him} so that ${P} will come.`,
          in: `Put together: nobody has got ${O}. ${Crew} answer to somebody, and stop talking when that somebody comes in. The somebody is ${O}.`,
          left: `Put together: ${O} could have rung at any time. ${o.He} wants to see whether ${P} would come this time.`,
        }),
      },
      { id: "lost.hurt", when: { all: ["end.hurt", "end.won"] } },
      { id: "lost.run", when: { all: ["promise.pal", "end.missed", "end.won"] } },
      {
        id: "one.lost",
        when: { any: ["one.dead", "lost.hurt", "lost.run", "back.bad"] },
        note: `${O} did not get out.`,
      },
    ],
    people: [
      asThemselves(pal, `to know, and not to be on ${pal.his} own when ${pal.he} does`, [
        {
          when: { all: ["got", ...lost] },
          is: `${pal.He} does what is in front of ${pal.him}: a door, a coat, a cup. ${pal.He} answers if ${pal.he} is asked twice.`,
        },
        {
          when: { all: ["got"] },
          is: `${pal.He} keeps looking at ${O} and then at the player, as if one of them might not be there the next time.`,
        },
        {
          when: { all: ["pal.owns"] },
          is: `${pal.He} has said the worst of it, and is lighter, and does not trust it. ${pal.He} is very polite.`,
        },
        {
          when: { all: ["old.seen"] },
          is: on({
            bait: `${pal.He} is angry, and it’s doing ${pal.him} good.`,
            in: `${pal.He} has begun to go quiet in the wrong places, and to ask the player what they think of things.`,
            left: `${pal.He} starts to say something to the player, and says something else.`,
          }),
        },
        { is: `${pal.He} is making a joke of it, and it is not a good one, and ${pal.he} knows.` },
      ]),
      {
        id: "one",
        name: one.name,
        card: whose(pal),
        is: one.is,
        voice: one.voice,
        wants: on({
          bait: `${P} to have stayed at home`,
          in: `${P} to say yes, and then to stay to supper`,
          left: `to hear ${P} say it`,
        }),
        front: [
          {
            when: { all: ["got"] },
            is: on({
              bait: `${o.He} is standing very close to the nearest door, and has not noticed that it is open.`,
              in: `${o.He} gives an order to somebody who is no longer there. Then ${o.he} laughs, and does not know what to do with ${o.his} hands.`,
              left: `${o.He} cannot stop looking at ${P}. It isn’t kind yet. It is not the other thing, either.`,
            }),
          },
          {
            is: on({
              bait: `${o.He} says what ${o.he} has been told to say, a little too well, and looks at ${P}’s shoes, and then at the way out.`,
              in: `${o.He} is pleased, and at home, and gets up to find ${P} the good chair. Nobody else in the room sits down.`,
              left: `${o.He} does not get up. ${o.He} asks ${P} what the weather was like that night, and waits.`,
            }),
          },
        ],
        look: one.look,
        kind: "pistol",
        resist: { stat: 6, level: 5 },
        where: [{ when: { not: lost }, spot: "lair" }],
        phone: { all: ["rung.back"], not: ["got", "end", ...lost] },
      },
      man.plays({
        card: "Does the talking, for a price",
        is: `a broker with nothing on ${man.his} conscience, since ${man.he} only ever introduces people`,
        wants: `${P}, delivered, and no unpleasantness on the way`,
        front: [
          {
            when: { any: ["end"] },
            is: `${man.He} has never seen the player before in ${man.his} life, and says so before anybody asks.`,
          },
          {
            is: `${man.He} has kept a chair for the player and not for ${P}. ${man.He} is charming about it.`,
          },
        ],
        nerve: "hard",
        where: [{ spot: "bar", as: "In a booth, with two glasses poured already" }],
      }),
      ...crew.people(
        [{ when: { any: ["go.in"], not: ["got"] }, spot: "lair" }],
        `${P}, able to work`,
        `${crew.boss.He} looks ${P} over the way that you would look at a tool that somebody’s lent you.`,
      ),
      ...more
        .people(
          [{ when: { any: ["old.seen"], not: ["watch"] }, spot: "old" }],
          `to bring ${P} in, and to be home by eleven`,
          `Looks from ${P} to a picture of ${P}, and back.`,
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
        id: "old",
        name: own.old.name,
        placeKey: own.old.placeKey,
        ...(own.old.room && { room: own.old.room }),
        ...(own.old.ground && { ground: own.old.ground }),
        open: { all: ["pal.sat"] },
        why: own.old.why,
        now: [
          is(own.old.is),
          is(`Nobody has cleaned up after the other night.`, { any: ["watch.won"] }),
        ],
      },
      {
        id: "bar",
        name: `Where ${crew.name} do business`,
        placeKey: bar,
        open: { all: ["old.seen"] },
        why: `The people who rang ${P} do their talking here. One of them would like to do some with you.`,
        now: [
          is(
            `It’s busy, and there’s a ring of empty tables round one booth. Nobody has put a sign on them.`,
          ),
        ],
      },
      {
        id: "lair",
        name: `Where they have ${O}`,
        placeKey: lair,
        room: d.room(`the upstairs of it`, "office", ["table", "sofa", "screen", "cabinets"], {
          light: "lamps",
          state: "kept",
        }),
        open: { all: ["lair.known"] },
        why: `${O} is in there, upstairs, behind the one window with a light in it.`,
        now: [
          is(
            on({
              bait: `There’s a bolt on the outside of the door. On the inside somebody has kept count of something on the wall, very small, in fives.`,
              in: `There’s a long table laid for supper, with one place at the head of it, and one beside that. The one beside it has been laid for years. You can tell by the glass.`,
              left: `The door’s not locked. There’s a chair in the middle of the room, facing it, and the floor in front of the chair is worn.`,
            }),
          ),
          is(`Everything that could be broken has been. The light is still on.`, { any: over }),
        ],
      },
    ],
    steps: [
      {
        id: "pal.sat",
        what: `sit down with ${P} and hear all of it`,
        at: "home",
        with: "pal",
        says: `${own.lost} Nobody else knows any of this. ${P} looks at the player to see what it has done to their face.`,
        note: own.knew,
      },
      {
        id: "rang",
        what: `go over what came today, word by word`,
        with: "pal",
        needs: { all: ["pal.sat"], not: ["got"] },
        says: `${own.wrong} ${P} says, very quietly, that nobody else could have known that.`,
        note: own.wrongNote,
        hint: `There’s something about what came today that ${P} keeps going back to, and hasn’t said.`,
      },
      {
        id: "rung.back",
        what: `get ${P} to ring back, and listen in`,
        with: "pal",
        needs: { all: ["rang"], not: ["end", "got"] },
        roll: { dv: 13 },
        says: on({
          bait: `It’s picked up before it has rung. ${O} says that ${o.he} is fine, that everybody’s been lovely, and that ${P} ought to come tonight, and come alone. It’s said like something read off a card. Then there is a small knock, like a chair, and ${O} says, all in a rush, that it’s cold out, and to stay in. Nobody says anything after that. Somebody breathes.`,
          in: `${O} laughs. It’s a real one. ${o.He} asks if ${P} is still cold all the time. ${o.He} asks who that is, listening, and what they do, and says that they sound sensible. Behind ${o.him} a great many people have stopped talking so that ${o.he} can. Then somebody asks ${o.him} what they ought to do about the other thing, and calls ${o.him} boss.`,
          left: `It is picked up, and there’s nobody there. ${P} says hello, and says it again. ${P} says ${pal.his} own name. After nearly a minute a voice says, are you by yourself? And then: you were always good at that. It isn’t cruel. It’s only very tired. The line goes on being open for a while.`,
        }),
        note: on({
          bait: `${O} was reading off a card, with somebody else in the room, and still managed to say: stay in.`,
          in: `${O} was at ease on the phone, and somebody in the room called ${o.him} boss.`,
          left: `${O} asked if ${P} was alone, and said that ${pal.he} was always good at that.`,
        }),
        hint: `There’s a number. ${P} hasn’t dared to ring it back.`,
      },
      {
        id: "old.seen",
        what: `go with ${P} to where it happened`,
        at: "old",
        says: `${own.there} There is something new here, though. ${on({
          bait: `Somebody has scratched an arrow in the dirt, with a nail or a spoon, and it points at the way out.`,
          in: `Somebody’s been keeping it swept. There is a good lock on the door, and it’s the same make as the one that ${P} has at home.`,
          left: `There’s a chair, with nobody in it, turned to face the way that ${P} came in. There is a ring of cigarette ends round it. It must have taken years.`,
        })}`,
        note: on({
          bait: `Somebody was brought back here lately, and left an arrow that points at the way out.`,
          in: `Somebody has been looking after the old place, and has a lock on it like ${P}’s own.`,
          left: `Somebody’s been sitting in the old place for years, watching the way that ${P} would come.`,
        }),
        hint: `${P} has not been back to where it happened since it happened.`,
      },
      {
        id: "old.searched",
        gain: "evidence",
        what: `go over every inch of it`,
        at: "old",
        needs: { all: ["old.seen"], not: ["end", "got"] },
        roll: { dv: 13 },
        says: `There’s a card trodden into the floor, for a booth in a bar, with an hour on it. On the back there is a list in three different hands. It is ${P}’s week: when ${pal.he} gets up, which door, who ${pal.he} eats with. ${on(
          {
            bait: `At the bottom somebody else has added, in pencil, and pressed so hard that it’s gone through: LEAVE ${pal.him.toUpperCase()} ALONE.`,
            in: `Somebody has gone through it and corrected the spelling, and written “not on a ${d.pick(["Sunday", "Tuesday", "Friday"])}, ${pal.he} sulks” in the margin.`,
            left: `It goes back a good deal further than a week. The oldest line on it is six words long. “Went home. Lights on. Laughing. Laughing.”`,
          },
        )}`,
        note: on({
          bait: `${Crew} have been watching ${P} for weeks. Somebody of theirs wanted ${pal.him} left alone.`,
          in: `${Crew} have been watching ${P}, for somebody who knows ${pal.him} well enough to correct them.`,
          left: `Somebody has been keeping an eye on ${P} for years, and minded that ${pal.he} was laughing.`,
        }),
        hint: `Whoever has been in the old place lately will have left something behind.`,
      },
      {
        id: "pal.owns",
        what: `ask ${P} what ${pal.he} has been not saying`,
        with: "pal",
        needs: { all: ["old.seen", "trail"], not: ["got", "end"] },
        says: on({
          bait: `“I stopped looking,” says ${P}. It was a year and a bit. It was a Thursday. ${pal.He} woke up and thought about breakfast first. ${pal.He} never told anybody, since they’d all have said that it was healthy. ${pal.He} asks the player not to say that it was healthy.`,
          in: `“I knew,” says ${P}. “Not knew. You know when you count the stairs in the dark, and there is one more?” There had been too little to bury. There’d been a kindness, here and there, over the years, with no name on it: a debt that went away, a man who stopped coming round. ${pal.He} had thanked God. ${pal.He} hadn’t wanted to ask which one.`,
          left: `${own.deed} ${pal.He} has never said it out loud. ${pal.He} says that now the player can go home, if they like, and that nobody would think anything of it.`,
        }),
        note: on({
          bait: `${P} stopped looking for ${O} after a year, and has never told anybody.`,
          in: `${P} has half known for years that ${O} was alive and doing well out of it.`,
          left: own.deedNote,
        }),
        hint: `${P} has nearly told you something three times.`,
      },
      {
        id: "bar.heard",
        what: `find out what ${crew.name} want with ${P}`,
        at: "bar",
        needs: { not: ["end", "got"] },
        roll: { dv: 15 },
        says: `It takes a round, and somebody who likes to be asked. ${own.wanted} They keep ${on({
          bait: `“the bird”`,
          in: `“the chief”`,
          left: `“that one with the chair”`,
        })} upstairs, a few streets off. Everybody round here knows which window. Nobody looks up at it.`,
        note: own.wantedNote,
        sets: ["lair.known", "wanted.known"],
        hint: `${Crew} drink in one place, and are proud of what they’re about to do.`,
      },
      {
        id: "offer.heard",
        what: `sit down in the booth, and hear ${man.first} out`,
        at: "bar",
        with: "man",
        needs: { not: ["end", "got"] },
        says: `${man.first} slides a glass over. ${own.wantedNote} It’s an evening’s work, and ${P} would be brought home after, ${man.he} should think. “${P} trusts you. That’s worth something. I’d put it at ${fee}.” There is a card with an address, a few streets off, and the hour left blank. All that the player has to do is walk in with ${P}, and remember something that they’d left in the car. Over at the bar ${P} has bought two drinks, and is looking for somewhere to put them down.`,
        note: `${man.name} would give you ${fee}eb to walk ${P} in there, and walk out again.`,
        sets: ["lair.known", "wanted.known"],
        hint: `Somebody has been keeping a chair for you, in the bar where ${crew.name} do business.`,
      },
      {
        id: "trade",
        what: good(pal.good, {
          trigger: `let ${P} have a word with the one by the door`,
          bruiser: `let ${P} have a word with the one by the door`,
          sawbones: `let ${P} see to the one who’s bleeding in the corner`,
          wirehead: `let ${P} have five minutes with the thing behind the bar`,
        }),
        at: "bar",
        with: "pal",
        needs: { not: ["end", "got"] },
        roll: { dv: 13 },
        says: good(pal.good, {
          trigger: `${P} sits down next to him and puts one round on the table, on its end, and then another one. ${pal.He} doesn’t say anything at all. By the time that there are four of them the man has remembered an address, and which stair creaks.`,
          bruiser: `${P} puts an arm round him. From across the room it looks like an old friend. You can hear the bench creak. He gives them the address, and which stair creaks as well, and ${P} straightens his collar for him.`,
          sawbones: `Somebody has done a bad job on that hand, and ${P} can’t look at it. ${pal.He} undoes it, and does it again, properly, and scolds him the whole time. He’s nearly crying. Nobody at his work has ever asked how it was. He tells them where his work is.`,
          wirehead: `The till knows who paid, and the door knows who came in, and the cab rank knows where they all went after. ${P} asks them in turn. ${pal.He} says thank you to each of them. Every one of those cabs went to the same step, a few streets off.`,
        }),
        note: `${P} found out where they are. It’s a few streets away, up one stair.`,
        sets: ["lair.known"],
        hint: `${P} is better at this than you’d think, if you’d let ${pal.him}.`,
      },
      {
        id: "taught",
        what: `let ${P} show you how it’s done, in case`,
        with: "pal",
        needs: { any: ["lair.known"], not: ["end", "got"] },
        says: good(pal.good, {
          trigger: `They go up on a roof with a box of bottles. ${P} stands behind the player and moves their elbow a finger’s width, and then moves it again. “Don’t shoot at the bottle. Look at where the bottle’s going to be sorry.” It makes no sense at all. The ninth one goes. ${P} is so pleased that ${pal.he} forgets what it’s for.`,
          bruiser: `They push the furniture back. ${P} says that everybody thinks it’s in the arm. It’s in the heel. ${pal.He} puts the player on the floor, kindly, eleven times. On the twelfth it’s ${P} who’s looking at the ceiling. “Oh, that was lovely,” says ${P}. “Do that.”`,
          sawbones: `${P} gets out a roll of tape, a needle and an orange. ${pal.He} makes the player do it with their eyes shut, and then with one hand. “It’ll be dark, and it will be you, and you’ll be cross. Do it badly. Badly’s fine. Badly is alive.” They eat the orange.`,
          wirehead: `${P} hands the player a little gray box with one button, and a lamp, and says to put it out. Not at the wall. From here. It takes an hour. “They all want to be off,” says ${P}. “You’re only giving them the idea.” When it goes the whole street goes with it.`,
        }),
        note: good(pal.good, {
          trigger: `${P} showed you how ${pal.he} does it, on a roof, with bottles.`,
          bruiser: `${P} showed you how ${pal.he} does it. It’s in the heel.`,
          sawbones: `${P} showed you how to do it one-handed, on an orange.`,
          wirehead: `${P} showed you how to put a light out from across a street.`,
        }),
        hint: `${P} would sooner that you could do what ${pal.he} does, in case ${pal.he} isn’t there to do it.`,
      },
      {
        id: "all.asked",
        what: `tell ${P} to ask for help, from anybody ${pal.he} ever helped`,
        with: "pal",
        needs: { all: ["lair.known"], not: ["end", "got"] },
        says: own.all,
        note: `${P} has asked everybody ${pal.he} knows. Neither of you has any idea who will come.`,
        hint: `${P} has done a great many people a good turn, and never once sent in a bill.`,
      },
      {
        id: "promise.one",
        what: `give ${P} your word that you will get ${O} out, whatever happens to ${P}`,
        with: "pal",
        needs: { all: ["lair.known", "trail"], not: ["promise.pal", "end", "got"] },
        final: true,
        says: `${P} makes the player say it again, properly, with the name in it. Then ${pal.he} breathes out. “Good. So if it’s one of us, don’t you look round.” ${pal.He} hits the player on the arm, much too hard.`,
        note: `You gave ${P} your word: ${O} first, whatever happens to ${P}.`,
        hint: `There may only be time in there to look after one of them. You and ${P} haven’t talked about which.`,
      },
      {
        id: "promise.pal",
        what: `tell ${P} that it’s ${P} you are coming out with, whatever happens to ${O}`,
        with: "pal",
        needs: { all: ["lair.known", "trail"], not: ["promise.one", "end", "got"] },
        final: true,
        says: `${P} looks at the player for a long time. Nobody’s ever said that to ${pal.him}, and it’s the wrong day for it. “I won’t forgive you,” says ${P}. “I want you to know that I know that, and that you’re still asked.” Then ${pal.he} goes and puts on ${pal.his} boots.`,
        note: `You told ${P} that you are coming out with ${pal.him}, whatever happens to ${O}.`,
      },
      {
        id: "lair.looked",
        what: `find another way up than the front stair`,
        at: "lair",
        needs: { not: ["go.in"] },
        roll: { dv: 15 },
        miss: {
          says: `A curtain moves, and somebody comes down to stand in the street door who wasn’t there before.`,
          sets: ["seen.coming"],
        },
        says: `There’s a goods lift, and a cook who’s been left on the wrong side of a locked door with a cigarette and a grievance. One of them goes home early on Fridays. For the player’s purposes it’s Friday.`,
        note: `There is a way up through the kitchen, and one fewer of them at the top of it.`,
        sets: ["way.in"],
        hint: `They only watch the front stair.`,
      },
      {
        id: "go.in",
        what: `go up, and find ${O}`,
        at: "lair",
        needs: {
          all: ["trail"],
          any: ["promise.one", "promise.pal"],
          not: ["end", "got", "pal.out"],
        },
        final: true,
        says: on({
          bait: `${O} gets up so fast that the chair goes over. “You stupid,” says ${O}, “you absolute,” and cannot find the end of it. ${own.kept} There’s time for about that much. The bolt goes across, on the outside, and then somebody thinks better of it and opens the door again.`,
          in: `${O} gets up, with both hands out. “You’ve eaten? Sit, sit.” It’s warm in here. ${own.grown} ${o.He} tells it well, and ${o.he} is a little afraid of the end of it, and then ${o.he} asks. It’s one night’s work. ${o.He} would never have asked anybody else. By the door ${boss} looks at a watch.`,
          left: `${O} doesn’t get up. “That’s the coat,” says ${O}. “You’ve still got the coat.” ${own.kept} ${o.He} had been told that ${P} got out. Nobody had needed to tell ${o.him} how. ${o.He} has had a long time to think of what to say, and it was very good, and now it’s gone. “I’d just like to hear it from you,” says ${O}. On the stairs somebody has started to come up.`,
        }),
        note: on({ bait: own.keptNote, in: own.grownNote, left: own.keptNote }),
        hint: `${O} is upstairs. Whatever you and ${P} have to say to each other, say it first.`,
      },
      {
        id: "go.alone",
        what: `go up without ${P}, and find ${O}`,
        at: "lair",
        needs: { all: ["pal.out"], not: ["end", "got", "go.in"] },
        final: true,
        sets: ["go.in"],
        says: `${on({
          bait: `${O} looks past the player for ${P}, and goes on looking.`,
          in: `${O} has laid the place at the table. ${o.He} looks past the player for ${P}, and then slowly moves the glass back.`,
          left: `“Of course,” says ${O}, when it’s only the player in the door. “Of course.”`,
        })} The player says where ${P} is, and how that came about, and who ${pal.he} was on the way to when it did. ${O} sits down. ${on({ bait: own.kept, in: own.grown, left: own.kept })}`,
        note: on({ bait: own.keptNote, in: own.grownNote, left: own.keptNote }),
        hint: `${O} is still up there, and still thinks that ${P} is coming.`,
      },
      {
        id: "end.back",
        what: `go in once more by the roof, before they can move ${O}`,
        at: "lair",
        needs: { any: ["end.lost", "end.left"], not: ["got"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["back.bad"],
          says: `They’re through the skylight and halfway down the back stairs, with ${O} between them, when somebody fires up the well without looking. It isn’t aimed at anybody. ${O} says “oh,” as if ${o.he} had remembered something, and sits down on the step.`,
        },
        says: `It’s the hour when even bad people are asleep. ${O} is sitting on a packed case, with ${o.his} shoes on. ${o.He} doesn’t say anything until they’re four streets off, and then ${o.he} can’t stop.`,
        note: `You went back.`,
        hint: `They will be moving ${O} by morning, and there is a skylight.`,
      },
      {
        id: "take.home",
        what: `take the two of them home`,
        at: "home",
        needs: { ...both, not: [...both.not, "pal.out"] },
        final: true,
        says: on({
          bait: `${O} stands in the doorway and doesn’t come in. It takes the player a moment to see why. Nobody has told ${o.him} that ${o.he} can. ${P} goes back out on the landing and stands there beside ${o.him}. After a bit they count to three.`,
          in: `“It’s small,” says ${O}. “You can sleep on the floor,” says ${P}. There’s a long, very dangerous silence. ${O} takes off a watch that is worth more than the building, and looks for somewhere to hang ${o.his} coat.`,
          left: `They don’t talk. ${P} puts water on. ${O} looks at everything there is in the room, one thing after another, and every so often says, “That’s new.” Around four in the morning somebody laughs. It’s not clear which of them it was.`,
        }),
        ends: "home",
      },
      {
        id: "take.in",
        what: `bring ${O} to the bed that ${P} is in`,
        at: "home",
        needs: { all: [...both.all, "pal.out"], not: both.not },
        final: true,
        says: `They’ve let ${P} come home to be ill, against advice. ${O} walks in past the player, looks at the bandages, and tells ${P} that ${pal.he} looks terrible. ${P} says that ${pal.he} had been going to say that. Then nobody can say anything, for about as long as it takes to boil water.`,
        ends: "home",
      },
      {
        id: "let.go",
        what: `let ${O} go, and don’t let anybody stop ${o.him}`,
        at: "lair",
        with: "one",
        needs: both,
        final: true,
        says: on({
          bait: `“I can’t have a landing,” says ${O}. “Not yet. I want somewhere with no doors in it.” ${o.He} kisses the player, for some reason, and walks off down the exact middle of the road, looking at both sides of it. At the bridge ${o.he} turns left.`,
          in: `“They’ll need somebody,” says ${O}, looking at the ones who are left. “They’re useless. They’re children.” ${o.He} is putting ${o.his} cuffs straight. “It won’t come near you again. Any of it. That’s a thing that I can do.” ${o.He} doesn’t look back until the corner, and then ${o.he} does.`,
          left: `“I thought that I’d feel something else,” says ${O}. “I thought it’d be bigger.” ${o.He} does up ${o.his} coat. ${o.He} says that ${o.he} isn’t angry, and seems surprised, and says that ${o.he}’ll send a card. It is not forgiveness. It’s the bit before it.`,
        }),
        ends: "bye",
      },
      {
        id: "do.it",
        what: `let ${P} do what they wanted, once, so that nobody ever comes again`,
        at: "bar",
        with: "man",
        needs: { all: ["got"], not: [...both.not, "pal.out"] },
        final: true,
        says: `${man.first} has the paper ready. It’s for one night, and then they are nobody’s, for good, both of them. ${P} reads it to the end. ${pal.He} goes off in a clean shirt, and comes back at seven in the morning, and washes ${pal.his} hands, and then does it again. ${pal.He} doesn’t say how it went. It went very well. They’ve sent a bottle.`,
        ends: "paid",
      },
      {
        id: "sell",
        what: `tell ${man.first} yes, and walk ${P} in there`,
        at: "bar",
        with: "man",
        needs: { all: ["offer.heard"], not: ["end", "got", "pal.out", "pal.dead"] },
        final: true,
        says: `“You go on up,” the player says. “I’ve left something in the car.” ${P} says all right. ${pal.He} gets to the turn of the stairs, and stops, since the player hasn’t got a car. ${pal.He} doesn’t shout, or run. ${pal.He} looks down over the rail for just as long as it takes. Then a door opens, up there, with a light on in it.`,
        ends: "sold",
      },
      {
        id: "bring.back",
        what: `go home with ${P}, and say what there is to say`,
        at: "home",
        needs: { all: ["got", ...lost], not: ["pal.dead"] },
        final: true,
        says: `There’s not much. ${P} wants it told again, all of it, in the right order. The player tells it. When they get to the end ${P} asks if ${O} was cold. Then ${pal.he} asks the player to stay where they are, in that chair, and not to do anything.`,
        ends: "gone",
      },
      ...those<StoryStep>({
        id: "alone",
        what: `go back to ${P}’s, and see to things`,
        at: "home",
        needs: { all: ["pal.dead"] },
        final: true,
        says: `The player has never been here without ${P} in it. It’s all just where ${pal.he} left it, since ${pal.he} was coming back. There’s a cup. There is a list, with the player’s name on it, and next to that something to buy. They turn off the lights one by one, and lock up, and then they have a key.`,
        ends: "alone",
      }),
    ],
    events: [
      {
        id: "watch",
        at: "old",
        when: { all: ["old.seen"], not: ["end", "got", "pal.out", "pal.dead"] },
        is: `Two people have been sitting in a parked car across the way with the heater on. They get out of it. One of them has a picture. “That’s ${pal.him},” says the other. “You’re wanted,” they tell ${P}, and to the player, not rudely: “You’re not.”`,
        note: `Two of ${crew.name} were waiting at the old place. It was ${P} they wanted.`,
        threat: { who: "w.2", over: `${P}, who’s going nowhere with them` },
      },
      {
        id: "end",
        at: "lair",
        when: { all: ["go.in"], not: ["got", "end.back", "pal.out"] },
        is: `${crew.how} ${boss} has come in, and shut the door, and is standing against it. ${on({
          bait: `“That’s nice,” says ${boss}. “That’s family. Now, one of you is coming to work, and one of you’s staying here so that they do it properly. I don’t mind which.”`,
          in: `“No,” says ${boss}, to ${O}. “With respect. You’ve gone soft, and everybody’s been waiting to see if you would.” ${crew.boss.He} doesn’t raise ${crew.boss.his} voice. “${P} does the job. You can sit at the end of the table from now on.” ${O} has turned a very odd color.`,
          left: `“Have you had your talk?” says ${boss}. “Good. ${P} comes with us now. That was the arrangement.” ${O} gets up out of the chair, for the first time. “I’ve changed my mind,” says ${O}. ${boss} says that it’s a pity, since nobody had asked.`,
        })}`,
        threat: { who: "crew.1", over: `${P}, and ${O} too, now that they’re both here` },
        fight: "end",
      },
      {
        id: "end.solo",
        at: "lair",
        when: { all: ["go.in", "pal.out"], not: ["end", "got", "end.back"] },
        sets: ["end"],
        is: `${crew.how} ${boss} has come in, and shut the door. “That’s not ${P},” says ${boss}. ${crew.boss.He} thinks about it. “Then nobody here’s any use to anybody.” ${O} has got up, and is standing nearer to the player than ${o.he} was.`,
        threat: { who: "crew.1", over: `${O}, who’s no more use to them` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "watch",
        who: [{ who: "w.2" }, { who: "w.3" }],
        wants: "beat",
        crowd: "few",
        at: "old",
      },
      {
        id: "end",
        who: [
          { who: "crew.1" },
          { who: "crew.2" },
          { who: "crew.3", when: { any: ["promise.pal"] } },
          { who: "crew.3", when: { not: ["way.in"] } },
          { who: "w.3", when: { all: ["seen.coming"], not: ["way.in"] } },
        ],
        wants: "kill",
        crowd: "empty",
        at: "lair",
        beside: [{ who: "one", when: { not: ["promise.pal"] } }],
        plan: {
          as: { one: "minded" },
          goal: [
            {
              when: { all: ["promise.pal"], not: ["pal.out"] },
              kind: "catch",
              who: "crew.3",
              says: `Stop them from getting ${O} out by the far door`,
              met: `${O} got up off the floor with somebody else’s blood on ${o.him}, and said, quite crossly, that ${o.he} had been about to do that.`,
              missed: `They got ${O} out of the far door. There was a car. There was one shot from inside it, a street away, and it didn’t slow down.`,
            },
            {
              when: { all: ["all.asked"] },
              kind: "hold",
              rounds: 5,
              guard: "one",
              says: `Keep ${O} alive until somebody comes`,
              met: own.came,
              hurt: `${O} was hit. ${o.He} held on to ${P}’s sleeve, and then ${o.he} let go of it.`,
            },
            {
              kind: "out",
              guard: "one",
              says: `Get ${O} out of there`,
              met: `They went down the back stairs on their heels, with ${O} in the middle, and out into the rain. ${O} put ${o.his} face up to it.`,
              hurt: `${O} was hit, and got as far as the street. ${o.He} had wanted to see the street.`,
            } satisfies PlannedGoal,
          ],
        },
      },
    ],
    endings: [
      {
        id: "home",
        call: "I’m getting a second key cut. Will you come down with me to pick it up?",
        title: "A Second Key",
        over: `You brought ${O} home.`,
        after: [
          is(own.after.home),
          is(
            on({
              bait: `${O} sleeps with the door open. It’s wide open, all night, and ${P} sits up and watches it.`,
              in: `Three separate people have come to the door to ask ${O} what to do next. ${P} answers it now, in ${pal.his} slippers.`,
              left: `They had it out in the end, in the kitchen, at the top of their voices. The neighbors say that it went on for two hours, and that then somebody put some music on.`,
            }),
          ),
          is(
            `You’d told ${P} that you were coming out with ${pal.him}, whatever happened. ${P} has told ${O} about that. They’ve agreed that it was unforgivable, and that you’re to come on Sunday.`,
            { all: ["promise.pal"] },
          ),
          is(
            `You’d given your word about ${O}, and you kept it. ${P} has stopped hitting you on the arm.`,
            {
              all: ["promise.one"],
            },
          ),
          is(`${P} is up again, on a stick, and is being unbearable about the stick.`, {
            any: ["pal.out"],
          }),
        ],
        pay: [{ share: 0, says: "Nobody was paying, and nobody asked." }],
        there: true,
        broker: 3,
        keeps: [{ who: "one", by: 4, is: `${whose(pal)}. You went up the stairs for ${o.him}.` }],
        news: [
          {
            when: { all: ["all.asked", "end.done"] },
            headline: "Nobody called it in",
            deck: "There was a disturbance, and a great many people on hand who say, in the same words, that they saw nothing.",
          },
        ],
      },
      {
        id: "bye",
        call: "I was all set to bring somebody home. Any idea what to do with the spare bed?",
        title: "Left at the Bridge",
        over: `${O} went off on ${o.his} own feet.`,
        after: [
          is(own.after.bye),
          is(
            on({
              bait: `There was a picture, with no message. It’s of the sea. There isn’t one door in it.`,
              in: `Nobody has bothered ${P} since. A man who owed ${pal.him} money came all the way across town to pay it, and was sweating.`,
              left: `There was a card. It said: still thinking. ${P} has read it so often that it has come apart at the fold.`,
            }),
          ),
          is(`${P} says that you were right to let ${o.him}. ${pal.He} says it about once a day.`),
        ],
        pay: [{ share: 0, says: "Nobody was paying, and nobody asked." }],
        there: true,
        broker: 2,
        keeps: [
          {
            who: "one",
            by: on({ bait: 3, in: 3, left: 2 }),
            is: `You didn’t stop them at the door. They’ve not forgotten it.`,
          },
        ],
      },
      {
        id: "paid",
        call: "It’s paid. I want to sit down with somebody who knows what it cost.",
        title: "Once",
        over: `${P} did it, and it’s done.`,
        after: [
          is(
            `Nobody will ever come for either of them again. ${P} has it in writing. ${pal.He} keeps it in a drawer, face down.`,
          ),
          is(
            `${O} is safe, and knows what it cost, and has not found a way of saying so. They’re very careful with each other.`,
          ),
          is(
            `${P} asked you, later, if you’d have done it. ${pal.He} left before you could answer.`,
          ),
        ],
        pay: [
          {
            share: 0,
            says: `There was an envelope on the table for you. ${P} watched to see what you’d do, and you left it there.`,
          },
        ],
        there: true,
        broker: 1,
        keeps: [{ who: "one", by: 1, is: `Safe, because ${P} paid for it.` }],
      },
      {
        id: "gone",
        call: "Every time the lift stops on my floor I look up. Come over and give me a reason to.",
        title: "Don’t Do Anything",
        over: `${O} didn’t come home.`,
        after: [
          is(own.after.gone),
          is(
            `You’d given your word about ${O}. ${P} has never brought it up. ${pal.He} brought you a coat.`,
            {
              all: ["promise.one"],
            },
          ),
          is(
            `You came out with ${P}, as you’d said you would. ${pal.He} did not speak to you for four days. On the fifth ${pal.he} rang, and said that ${pal.he} was still here, and that you’d better be.`,
            { all: ["promise.pal"] },
          ),
          is(
            `This time ${pal.he} was there. ${P} says that it is a different thing. ${pal.He} says that it’s a lot heavier, and ${pal.he} can lift it.`,
          ),
        ],
        pay: [{ share: 0, says: "There was nothing to pay for." }],
        there: true,
        broker: 1,
      },
      {
        id: "alone",
        title: "You Have a Key",
        over: `${P} is dead.`,
        after: [
          is(
            `${O} came to it, and stood at the back, and was the only one there whom nobody knew. Afterward ${o.he} asked you what ${P} had been like. You told ${o.him} for about three hours.`,
            { all: ["got"], not: lost },
          ),
          is(
            `They put the two of them together. It was your idea. Nobody else had known that there were two.`,
            {
              all: ["got", ...lost],
            },
          ),
          is(`Nobody ever went up those stairs. The light in that window’s gone off.`, {
            not: ["got"],
          }),
          is(`You still do it the way that ${P} did it. You didn’t know that you’d picked it up.`),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
        keeps: [
          {
            who: "one",
            when: { all: ["got"], not: lost },
            by: 3,
            is: `You’re the only other person who knew ${P}.`,
          },
        ],
      },
      {
        id: "sold",
        title: "Something in the Car",
        over: `You walked ${P} in there, and walked out again.`,
        after: [
          is(
            `They let ${P} go in the morning, as they’d said. ${own.wantedNote.replace(/^They want/, "They’d wanted")} They got it.`,
          ),
          is(`Nobody has seen ${O}. ${P} is the only one who’s looking.`),
          is(
            `${P} has not told anybody what you did. ${pal.He} has just stopped having heard of you.`,
          ),
        ],
        pay: [
          {
            flat: fee,
            says: `${man.first} paid at once, in full, and said that it’d been a pleasure.`,
          },
        ],
        broker: -6,
        leaves: [
          {
            key: "theirs-sold",
            title: `${P} knows what you did`,
            summary: `You sold ${P} for an evening. ${pal.He} has had time to think about it, and has always known a good many people.`,
            who: "pal",
            days: 12,
          },
        ],
      },
      {
        id: "late",
        title: "The Light Went Off",
        over: `It went on without you.`,
        after: [
          is(`Nobody else knew that there was anybody up those stairs.`, { any: ["pal.dead"] }),
          is(
            `${P} was still in a bed when the light went off. They’d told ${pal.him} to rest. ${pal.He} hasn’t, since.`,
            { all: ["pal.out"], not: ["pal.dead"] },
          ),
          is(
            `On the third night ${P} stopped waiting, and went by ${pal.self}. ${pal.He} came back, and won’t say what happened. There’s something wrong with one hand.`,
            { not: ["pal.out", "pal.dead"] },
          ),
          is(`${O} hasn’t rung again.`),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "You Had to Be Somewhere",
        over: `You told ${P} that you couldn’t.`,
        after: [
          is(
            `${P} said that it was fine, of course it was, and not to worry. ${pal.He} said it so nicely that it was an hour before you noticed what you’d done.`,
          ),
        ],
        pay: nothing,
        broker: -2,
      },
    ],
  };
}
