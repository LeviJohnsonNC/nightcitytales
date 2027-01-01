/** What else gets in the way: written once, and dropped into any plot it fits. A job has one or
 * two of them, and somebody out of the player's own past besides if there is one to be had.
 *
 * Each only ever adds: people, something that happens, what can be done about it, and what is
 * said of it afterwards. None can shut a story down. House rule. */
import data from "@/data/missions/tales.json";
import type { Case, Story, StoryEnding, When } from "../stories/storyTypes";
import type { FoeRole } from "../skirmish/rules";
import type { Wave } from "../skirmish/types";
import type { Deal } from "./deal";
import type { TaleTie } from "./index";
import type { Tale } from "./tale";

type Part = Partial<Pick<Story, "people" | "steps" | "events" | "fights" | "turns">> & {
  /** What becomes of it, on every ending that is one. */
  after?: StoryEnding["after"];
  keeps?: StoryEnding["keeps"];
  leaves?: StoryEnding["leaves"];
  endings?: StoryEnding[];
  /** What it does to whatever it comes to in the end. */
  finale?: {
    beside?: NonNullable<Story["fights"][number]["beside"]>;
    against?: Story["fights"][number]["who"];
    waves?: Case<Wave>[];
    /** One of them has gone home, once this is so. */
    fewer?: string;
  };
};
type Complication = { id: string; make(tale: Tale, d: Deal, n: number): Part };

/** While it is under way, and before anything it could end in: the first of them once the
 * player has got anywhere, the next a little further on. */
const under = (tale: Tale, n: number): When => ({
  some: [Math.min(n, 2), tale.mid],
  not: tale.main,
});
/** What comes of leaving one of them alone, by the time the player has got on a good deal. */
const later = (tale: Tale, after: string, not: string[]): When => ({
  some: [3, tale.mid],
  all: [after],
  not: [...tale.main, ...not],
});

const rival: Complication = {
  id: "rival",
  make(tale, d, n) {
    const them = d.who("rival", { as: "solo" });
    const { first, he, his, He, him } = them;
    return {
      people: [
        them.plays({
          card: "Working the same job, for somebody else",
          is: `an Edgerunner whom somebody else has hired for the very same thing, good at it, and tired of arriving second`,
          wants: "to be paid by somebody by the end of the week, and is not fussy whom",
          kind: d.tier ? "solo" : "smg",
          front: [
            {
              when: { any: ["rival.join"] },
              is: `${He} has decided the player is all right, and shows it by complaining.`,
            },
            {
              when: { any: ["rival.paid"] },
              is: `${He} is on ${his} way home and in a good mood about it.`,
            },
            { is: `${He} is friendly in the way of somebody who has counted the player’s guns.` },
          ],
          where: [
            {
              when: { all: ["rival.join"] },
              spot: "with",
              as: `${He} is along for this, and is watching the way they came`,
            },
          ],
          phone: { all: ["rival.comes"] },
        }),
      ],
      events: [
        {
          id: "rival.comes",
          when: under(tale, n),
          is: `Somebody falls into step beside the player, or takes the next seat, as if they had arranged it. ${first}. ${He} is working the same job for somebody else, ${he} says, and has been about an hour behind the player all day, and it is getting embarrassing. ${He} leaves a number. ${He} would rather talk about it than the other thing.`,
          note: `${them.name}, an Edgerunner, has been hired for the same job by somebody else. You have ${his} number.`,
        },
        {
          id: "rival.back",
          when: later(tale, "rival.comes", ["rival.join", "rival.paid", "rival.out"]),
          is: `${first} is in the way, leaning on something, with one hand inside ${his} coat. “I did ask nicely,” ${he} says. ${He} wants everything the player has found out so far, and then ${he} wants them to go home.`,
          threat: { who: "rival", over: "carrying on with this job" },
        },
      ],
      steps: [
        {
          id: "rival.join",
          what: `talk ${first} into working with them instead`,
          with: "rival",
          needs: { all: ["rival.comes"], not: ["rival.paid", "rival.back"] },
          roll: { resists: true },
          says: `${He} thinks about it for as long as it takes to finish a cup of something. “Sixty-forty,” ${he} says, and then, “Fine. Fifty.” ${He} never brings it up again.`,
          note: `${first} is working with you now.`,
        },
        {
          id: "rival.paid",
          what: `pay ${first} to go home`,
          with: "rival",
          needs: { all: ["rival.comes"], not: ["rival.join", "rival.back"] },
          costs: 150,
          says: `${He} counts it, gives a ten back for luck, and says that whoever hired ${him} is going to hear it was a dead end.`,
          note: `You paid ${first} to call it a dead end and go home.`,
        },
      ],
      fights: [{ id: "rival.back", who: [{ who: "rival" }], wants: "beat", crowd: "few" }],
      finale: { beside: [{ when: { all: ["rival.join"] }, who: "rival" }] },
      after: [
        {
          when: { all: ["rival.join"], not: ["rival.out"] },
          is: `${first} took ${his} half, bought the drinks out of it, and told the whole bar it had been ${his} idea.`,
        },
        {
          when: { all: ["rival.dead"] },
          is: `Whoever ${first} was working for sent flowers. There was nobody to say who they were from.`,
        },
      ],
      keeps: [
        {
          when: { all: ["rival.join"], not: ["rival.dead"] },
          who: "rival",
          by: 2,
          is: "An Edgerunner who once took half.",
        },
        {
          when: { all: ["rival.back.over"], not: ["rival.dead", "rival.back.calm"] },
          who: "rival",
          by: -2,
          is: "An Edgerunner you left on the pavement.",
        },
      ],
    };
  },
};

const tail: Complication = {
  id: "tail",
  make(tale, d, n) {
    const them = d.who("tail", { as: d.pick(["courier", "office", "street"] as const) });
    const { first, he, his, He } = them;
    const { client } = tale.offer;
    return {
      people: [
        them.plays({
          card: "Has been following you",
          is: `somebody who follows people for a living, for forty eurobucks a day, and is only fairly good at it`,
          wants: `to be paid by ${client.first}, and not to be hit`,
          nerve: "soft",
          front: [
            {
              when: { any: ["tail.turned"] },
              is: `${He} finds being on two sides at once much more fun than being on one.`,
            },
            {
              is: `${He} says ${he} is waiting for a bus. There has not been a bus here for eleven years.`,
            },
          ],
          where: [
            {
              when: { all: ["tail.seen"], not: ["tail.turned"] },
              spot: "with",
              as: "Across the way, behind something that is not quite wide enough",
            },
          ],
          phone: { any: ["tail.told"] },
        }),
      ],
      events: [
        {
          id: "tail.seen",
          when: under(tale, n),
          is: `The same face for the third time today: across the way, reading the back of a noodle packet with great attention. It looks up, sees the player looking, and turns the packet over to read the other side.`,
          note: "Somebody has been following you.",
        },
        {
          id: "tail.sold",
          when: later(tale, "tail.seen", ["tail.told", "tail.out"]),
          is: `The face with the noodle packet has gone. There is a warm place on the wall where somebody was leaning, and a screamsheet with the player’s last three stops written down the margin, and a number that is not ${client.first}’s.`,
          note: `Whoever was following you has told ${tale.crew.name} everywhere you have been, for money. They will be ready.`,
        },
      ],
      steps: [
        {
          id: "tail.told",
          what: "find out who is paying whoever follows them",
          with: "tail",
          needs: { all: ["tail.seen"], not: ["tail.sold"] },
          roll: { resists: true },
          says: `It takes about a minute. ${client.name} is paying: not to stop them, ${first} says quickly, only to know where they go, and whom they talk to, and whether they mention anything. ${first} was not told what sort of thing. ${He} has a list of everywhere they have been. The spelling is terrible.`,
          note: `${client.name} is paying ${first} to follow you, and wants to know if you “mention anything”.`,
        },
        {
          id: "tail.turned",
          what: `have ${first} report what the player would like reported`,
          with: "tail",
          needs: { all: ["tail.told"], not: ["tail.sold"] },
          roll: { resists: true },
          says: `“What, make it up?” says ${first}, and lights up slowly like a sign. By that evening ${client.first} has been told that the player spent the afternoon at a ripperdoc about a rash.`,
          note: `${first} tells ${client.first} what you want ${client.him} told.`,
        },
      ],
      finale: {
        waves: [
          {
            when: { all: ["tail.sold"] },
            round: 3,
            warned: 2,
            foes: [{ role: "tough", name: "Somebody who was told to expect you" }],
          },
        ],
      },
      after: [
        {
          when: { all: ["tail.turned"] },
          is: `${first} has sent you a bill for a day’s lying, itemized. It is very reasonable.`,
        },
      ],
      keeps: [
        {
          when: { all: ["tail.turned"], not: ["tail.dead"] },
          who: "tail",
          by: 2,
          is: `Follows people for a living. ${He} would tell you if it was you.`,
        },
      ],
    };
  },
};

const cop: Complication = {
  id: "cop",
  make(tale, d, n) {
    const them = d.who("cop", { as: "cop" });
    const { first, he, his, He, him, name } = them;
    return {
      people: [
        them.plays({
          card: "NCPD, on nobody’s side in particular",
          is: `a detective eleven months from a pension, who has three open files with the same name in them and has just been handed the player’s`,
          wants: "one of the three files closed, by anybody, honestly or not",
          kind: "cop",
          front: [
            {
              when: { any: ["cop.fed"] },
              is: `${He} has shut ${his} notebook and is standing easier.`,
            },
            { is: `${He} says it is only a few questions, and has them on a card.` },
          ],
          where: [
            {
              when: { all: ["cop.stops"], not: ["cop.fed", "cop.bribed", "cop.stops.over"] },
              spot: "with",
              as: "In the way, with a badge out",
            },
          ],
          phone: { any: ["cop.fed"] },
        }),
      ],
      events: [
        {
          id: "cop.stops",
          when: { ...under(tale, n), heat: 2 },
          is: `A gray car with a dent in it mounts the curb. Detective ${name} gets out in stages. Somebody has complained about the player, ${he} says, twice, and used the word “asking”. ${He} would like to know what they are asking about, and if ${he} does not like the answer ${he} would like them to come and give it again somewhere with a table.`,
          note: `Detective ${name} of the NCPD has noticed you.`,
          threat: { who: "cop", over: "walking off without an answer" },
          until: { any: ["cop.fed", "cop.bribed", "cop.stops.over"] },
        },
      ],
      steps: [
        {
          id: "cop.fed",
          what: "give the detective something true enough to go away with",
          with: "cop",
          needs: { all: ["cop.stops"], not: ["cop.bribed"] },
          roll: { resists: true },
          says: `${first} writes it down, reads it back, crosses out the player’s name and puts “a member of the public”. “If it comes to it,” ${he} says, “ring me before, for once. Everybody always rings after.”`,
          note: `You gave Detective ${name} enough to go on. ${He} said to ring before, and not after.`,
        },
        {
          id: "cop.bribed",
          what: "pay the detective to have seen nobody",
          with: "cop",
          needs: { all: ["cop.stops"], not: ["cop.fed"] },
          costs: 100,
          says: `${He} looks at it, and at the car, and at the dent in the car. ${He} says that what ${he} really wants is a new bumper, and drives away in the old one.`,
          note: `You paid Detective ${name} not to have seen you.`,
        },
      ],
      fights: [{ id: "cop.stops", who: [{ who: "cop" }], wants: "arrest", crowd: "few" }],
      finale: {},
      after: [
        {
          when: { all: ["cop.fed"], not: ["cop.dead"] },
          is: `Detective ${name} closed a file. It was not the right one, but ${he} has been waiting eleven months to use the stamp.`,
        },
        {
          when: { all: ["cop.dead"] },
          is: `There is a photograph of ${name} on the wall at the precinct, and underneath it a list of names to be asked about ${him}. Yours is on it.`,
        },
      ],
      keeps: [
        {
          when: { all: ["cop.fed"], not: ["cop.dead"] },
          who: "cop",
          by: 2,
          is: "NCPD, and nearly out of it.",
        },
      ],
      leaves: [
        {
          when: { all: ["cop.dead"] },
          key: "tale_cop",
          title: "A detective is dead",
          summary: `${name} of the NCPD had your name in a notebook, and somebody at the precinct has read the notebook.`,
          days: 7,
        },
      ],
    };
  },
};

const offer: Complication = {
  id: "offer",
  make(tale, d, n) {
    const { crew } = tale;
    const sum = Math.round((d.pays * 1.2) / 50) * 50;
    return {
      events: [
        {
          id: "offer.rings",
          when: under(tale, n),
          is: `The player’s agent rings. It is ${crew.boss.name}, who speaks for ${crew.name}, and is calling from somewhere with an echo. Nobody is angry, ${crew.boss.he} says. ${crew.boss.He} only wants to know what they are being paid, because ${crew.boss.he} would like to pay them more than that to have a quiet week. ${sum}eb. ${crew.boss.He} will stay on this number.`,
          note: `${crew.boss.name}, who speaks for ${crew.name}, offered you ${sum}eb to leave it alone.`,
        },
      ],
      steps: [
        {
          id: "offer.taken",
          what: `take ${crew.boss.first}’s money and leave the job alone`,
          needs: { all: ["offer.rings"], not: [...tale.main, "crew.1.out"] },
          final: true,
          says: `It is there before the call is over, all ${sum} of it, with a message that only says “Good choice.”`,
          ends: "bought",
        },
        {
          id: "offer.listened",
          what: `keep ${crew.boss.first} talking, and hear what is worth that much`,
          needs: { all: ["offer.rings"], not: [...tale.main, "crew.1.out"] },
          roll: { dv: 13 },
          says: `${crew.boss.He} says more than ${crew.boss.he} means to. Nobody offers ${sum}eb over a thing like this unless they are short of people. ${crew.boss.He} is short of people. ${crew.boss.He} has sent somebody home with a broken arm this week, and has not told the others who did it.`,
          note: `${crew.Name} cannot spare many people. That is why they are paying.`,
        },
      ],
      endings: [
        {
          id: "bought",
          title: "A quiet week",
          over: "You took the money and had a quiet week.",
          after: [
            { is: tale.left },
            {
              is: `Your fixer found out what you were paid, and by whom, and has not said anything about it. That is how you know.`,
            },
          ],
          pay: [{ flat: sum, says: `${crew.Name} paid ${sum}eb for nothing at all.` }],
          broker: -3,
        },
      ],
      finale: { fewer: "offer.listened" },
    };
  },
};

const insider: Complication = {
  id: "insider",
  make(tale, d, n) {
    const { crew } = tale;
    const them = d.who("insider", { as: "street" });
    const { first, he, his, He, him, name } = them;
    const liar = d.chance(0.35);
    return {
      people: [
        them.plays({
          card: `Works for ${crew.name}, and wishes otherwise`,
          is: `somebody on the edge of ${crew.name} who drives, fetches and washes the van out, ${
            liar
              ? `and who is about to sell the player to ${crew.boss.first} for the second time today`
              : "and who washed something out of it last week and has not slept since"
          }`,
          wants: liar
            ? "to be somebody by Friday"
            : "a ticket to anywhere, and to be told it was not their fault",
          nerve: "soft",
          front: [
            {
              is: liar
                ? `${He} is helpful, quick, and has an answer for everything before it is quite asked. ${He} never once asks what will happen to ${him} if this goes wrong.`
                : `${He} keeps the engine running, and jumps when an agent buzzes. ${He} asks twice whether this will come back to ${him}.`,
            },
          ],
          where: [
            {
              when: { all: ["insider.rings"], not: ["insider.done"] },
              spot: "with",
              as: "In a parked van with the window down two fingers",
            },
          ],
          phone: { all: ["insider.rings"] },
        }),
      ],
      events: [
        {
          id: "insider.rings",
          when: under(tale, n),
          is: `A van slows down beside the player and does not quite stop. The window comes down two fingers. ${name} drives for ${crew.name}, and wants a hundred, and for that ${he} can see to it that somebody who ought to be there when it matters is somewhere else.`,
          note: `${name}, who drives for ${crew.name}, says that for 100eb there will be one fewer of them when it matters.`,
        },
      ],
      steps: [
        {
          id: "insider.pays",
          what: `give ${first} the hundred`,
          with: "insider",
          needs: { all: ["insider.rings"], not: ["insider.done", ...tale.main] },
          costs: 100,
          sets: ["insider.done", liar ? "insider.lied" : "insider.fewer"],
          says: `${He} takes it through the gap without looking at it. “Whoever it is, you’ll see the space where they’d have been,” ${he} says.`,
          note: `You paid ${first} to make sure one of them is somewhere else.`,
        },
        {
          id: "insider.read",
          what: `work out whether ${first} means it`,
          with: "insider",
          needs: { all: ["insider.rings"], not: ["insider.done", ...tale.main] },
          roll: { resists: true },
          sets: ["insider.done", "insider.fewer"],
          says: liar
            ? `It does not hold up. ${He} has the time right and the name wrong, and the name is one ${crew.boss.first} would have told ${him} to use. Asked again, ${he} goes the color of the van. ${He} will do it now for nothing, and do it properly, so long as nobody ever mentions this to ${crew.boss.first}.`
            : `${He} means it. ${He} would have done it for nothing, it turns out, if anybody had only asked ${him} how ${he} was. ${He} drives off with the hundred still in the player’s pocket.`,
          note: liar
            ? `${first} was going to sell you to ${crew.boss.first}. Now ${he} is doing what ${he} promised, for free.`
            : `${first} means it, and is doing it for nothing.`,
        },
      ],
      finale: {
        fewer: "insider.fewer",
        ...(liar && {
          waves: [
            {
              when: { all: ["insider.lied"] },
              round: 2,
              warned: 1,
              foes: [{ role: "tough", name: `Somebody ${first} swore would not be here` }],
            },
          ],
        }),
      },
      after: [
        {
          when: { all: ["insider.fewer"] },
          is: `${first} parked the van outside a police station, with the keys in it, and got on a bus.`,
        },
        ...(liar
          ? [
              {
                when: { all: ["insider.lied"] },
                is: `${first} has a new jacket. ${He} was wearing it when somebody asked ${him} what had gone wrong.`,
              },
            ]
          : []),
      ],
      keeps: [
        {
          when: { all: ["insider.read"] },
          who: "insider",
          by: 2,
          is: `Used to drive for ${crew.name}.`,
        },
      ],
    };
  },
};

const plea: Complication = {
  id: "plea",
  make(tale, d, n) {
    const { crew } = tale;
    const them = d.who("plea", { as: d.pick(["worker", "cook", "robe"] as const), old: true });
    const { first, he, his, He, name } = them;
    const theirs = crew.ids[1]!;
    const who = tale.people.find((p) => p.id === theirs)!.name.replace(/^The/, "the");
    return {
      people: [
        them.plays({
          card: `Somebody’s ${them.man === "woman" ? "mother" : "father"}`,
          is: `the ${them.man === "woman" ? "mother" : "father"} of ${who}, who is with ${crew.name}. ${He} has raised four, and has one left`,
          wants: "one of them alive at Christmas",
          nerve: "soft",
          front: [
            {
              is: `${He} has brought something hot to eat in a towel, and holds it out before saying a word.`,
            },
          ],
          where: [
            {
              when: { all: ["plea.comes"], not: ["plea.yes", "plea.no"] },
              spot: "with",
              as: "Waiting for the player with a hot dish in a towel",
            },
          ],
          phone: { any: ["plea.yes"] },
        }),
      ],
      events: [
        {
          id: "plea.comes",
          when: { ...under(tale, n), not: [...tale.main, `${theirs}.out`] },
          is: `Somebody gray-haired is waiting for the player, with a dish wrapped in a towel. ${name}. ${He} knows what the player does, and ${he} knows who is on the other side of it, because one of them is ${his}: ${who}. ${He} is not asking them to stop. ${He} is asking that when it comes to it they aim low.`,
          note: `${name} asked you not to kill ${who}, who is with ${crew.name}.`,
        },
      ],
      steps: [
        {
          id: "plea.yes",
          what: `promise ${first}`,
          with: "plea",
          needs: { all: ["plea.comes"], not: ["plea.no"] },
          says: `${He} nods, a good few times. ${He} says where the boy or girl of ${his} always stands, which is on the left, by the way out, from habit: there were four of them and one door. The dish is dumplings. They are very good.`,
          note: `You promised ${first} that ${who} would go home.`,
        },
        {
          id: "plea.no",
          what: `tell ${first} that they can promise nothing`,
          with: "plea",
          needs: { all: ["plea.comes"], not: ["plea.yes"] },
          says: `“No,” ${he} says. “Well. Thank you for not saying it.” ${He} leaves the dish anyway.`,
        },
      ],
      after: [
        {
          when: { all: ["plea.yes"], not: [`${theirs}.dead`] },
          is: `${first} rang you at an ungodly hour to say that somebody had come home and was asleep on the couch with their boots on.`,
        },
        {
          when: { all: ["plea.yes", `${theirs}.dead`] },
          is: `You had promised ${first}. ${He} did not ring. The dish is still in your kitchen, washed.`,
        },
      ],
      keeps: [
        {
          when: { all: ["plea.yes"], not: [`${theirs}.dead`] },
          who: "plea",
          by: 3,
          is: "You sent somebody home.",
        },
        {
          when: { all: ["plea.yes", `${theirs}.dead`] },
          who: "plea",
          by: -4,
          is: "You made a promise.",
        },
      ],
    };
  },
};

const press: Complication = {
  id: "press",
  make(tale, d, n) {
    const them = d.who("press", { as: "reporter" });
    const { first, he, his, He, name } = them;
    return {
      people: [
        them.plays({
          card: "A Media, with a deadline",
          is: `a freelance Media who sells to whoever is up latest, and who has got hold of one corner of this and is pulling`,
          wants: "one true sentence from somebody who was there, and will buy lunch for it",
          front: [
            {
              when: { any: ["press.told"] },
              is: `${He} is typing with both thumbs and nodding as if the player were still talking.`,
            },
            {
              is: `${He} knows about half of it, pretends to know all of it, and has the other half wrong.`,
            },
          ],
          where: [
            {
              when: { all: ["press.comes"], not: ["press.told", "press.hushed"] },
              spot: "with",
              as: "Keeping up, walking backward, with a camera for an eye",
            },
          ],
          phone: { all: ["press.comes"] },
        }),
      ],
      events: [
        {
          id: "press.comes",
          when: under(tale, n),
          is: `“You’re the one going round asking,” says somebody walking backward in front of the player with a light on over one eye. ${name}, of nowhere in particular, for whoever pays. ${He} is running something tomorrow with or without them. ${He} would like it to be right. ${He} has it that ${tale.crew.name} are in this, and nothing else that is true.`,
          note: `${name}, a Media, is going to print something about this, with or without you.`,
        },
      ],
      steps: [
        {
          id: "press.told",
          what: `tell ${first} what is really going on, for print`,
          with: "press",
          needs: { all: ["press.comes"], not: ["press.hushed"] },
          final: true,
          says: `${He} does not interrupt. At the end ${he} says it back in forty words, and it is worse in forty words. It will be on every screen by the time this is finished, and so, in the third line, will “an Edgerunner known to this reporter”.`,
          note: `You told ${first} what is going on. It is going to be printed.`,
        },
        {
          id: "press.hushed",
          what: `talk ${first} into sitting on it until this is over`,
          with: "press",
          needs: { all: ["press.comes"], not: ["press.told"] },
          roll: { resists: true },
          says: `${He} makes a noise like a kettle. Then ${he} looks at the time, and at the player, and says two days, and first call when it is done, and it had better be good.`,
          note: `${first} will print nothing until this is over.`,
        },
      ],
      after: [
        {
          when: { all: ["press.told"] },
          is: `${name}’s piece ran on every screen on the Metro. Two people quoted it to you, wrongly, in the same day.`,
        },
        {
          when: { all: ["press.hushed"] },
          is: `You gave ${first} the first call, as you had said you would. ${He} had already written it. ${He} changed one word.`,
        },
      ],
      keeps: [
        {
          when: { any: ["press.told", "press.hushed"], not: ["press.dead"] },
          who: "press",
          by: 2,
          is: "A Media who got it right, for once.",
        },
      ],
    };
  },
};

const COMPLICATIONS = [rival, tail, cop, offer, insider, plea, press];

/** Somebody the player already knows. Their own number, and their own mind about them. */
function known(tale: Tale, d: Deal, tie: TaleTie, n: number): Part {
  const { key, name } = tie;
  const history = tie.memory ? ` ${tie.memory}` : "";
  // Whatever they are called to their face, which is not “Dr.”.
  const words = name.split(" ").filter((w) => !/[."“”]/.test(w));
  const first = words[0] ?? name;
  const memory = tie.memory ? { memory: tie.memory } : {};
  const base = {
    id: key,
    name,
    card: tie.is,
    is: `To the player: “${tie.is}”. The two of them have known each other since before this job${history ? ". " + tie.memory : ""}`,
    voice: "the way they have always talked to the player",
    look: tie.gender ? { gender: tie.gender } : {},
  };
  if (tie.feels === "warm")
    return {
      people: [
        {
          ...base,
          wants: "to see the player through this in one piece, without being thanked for it",
          front: [
            {
              is: "They are glad to hear from the player, and are pretending it is about something else.",
            },
          ],
          kind: "pistol",
          where: [],
          phone: { all: ["friend.rings"] },
        },
      ],
      events: [
        {
          id: "friend.rings",
          call: { who: key, asks: tale.gift.asks, ...memory },
          when: under(tale, n),
          is: `The player’s agent rings, and it is ${name}. Word gets about. They heard which job the player is on, and they have had something to do with somebody in it, years ago, and would sooner say it than not.`,
          note: `${name} rang. They know something about somebody in this.${history}`,
        },
      ],
      steps: [
        {
          id: "friend.tells",
          what: `hear what ${first} knows about it`,
          with: key,
          needs: { all: ["friend.rings"] },
          says: `${tale.gift.says} ${first} does not say how they come to know it, and would be happier not being asked.`,
          note: `${first} told you: ${tale.gift.note}`,
          sets: tale.gift.sets,
        },
      ],
      after: [
        {
          when: { all: ["friend.tells"] },
          is: `${name} rang the next day to ask how it had gone, and then talked about the weather for ten minutes.`,
        },
      ],
      keeps: [
        {
          when: { all: ["friend.tells"] },
          who: key,
          by: 1,
          is: tie.memory ? `${first} put you on the trail on “${tale.title}”.` : "",
        },
      ],
    };
  return {
    people: [
      {
        ...base,
        wants: "to be there when it goes wrong for the player",
        front: [
          {
            when: { any: ["grudge.settled"] },
            is: "They have said what they came to say. They look as if they had put something heavy down and miss it.",
          },
          {
            is: `They are being paid by ${tale.crew.name} for this, and make sure the player knows they would have done it for less.`,
          },
        ],
        kind: d.tier ? "smg" : "pistol",
        resist: { stat: 6, level: 5 },
        where: [],
        phone: { all: ["grudge.rings"], not: ["grudge.settled"] },
      },
    ],
    events: [
      {
        id: "grudge.rings",
        call: {
          who: key,
          ...memory,
          asks: `I took ${tale.crew.name}’s money for this one. Give me one good reason to give it back.`,
        },
        when: under(tale, n),
        is: `The player’s agent rings and nobody speaks at first. Then ${name} does. They have taken ${tale.crew.name}’s money, they say. They asked for this one specially. They wanted the player to hear it from them.`,
        note: `${name} is working for ${tale.crew.name} on this, and asked to. You will be seeing them.${history}`,
      },
    ],
    steps: [
      {
        id: "grudge.settled",
        what: `settle what there is between them and ${first}, or enough of it`,
        with: key,
        needs: { all: ["grudge.rings"], not: tale.main },
        roll: { resists: true },
        says: `It is not a short call. Nobody apologizes, quite. At the end ${first} says they have a bad stomach, and that it might last a few days, and that ${tale.crew.name} can have their money back.`,
        note: `${first} will not be there after all.`,
      },
    ],
    finale: { against: [{ when: { all: ["grudge.rings"], not: ["grudge.settled"] }, who: key }] },
    after: [
      {
        when: { all: ["grudge.settled"] },
        is: `${name} has not rung again. You notice yourself noticing.`,
      },
      {
        when: { all: [`${key}.dead`] },
        is: `${name} is dead. It was a long time coming, and you had thought it would feel like something else.`,
      },
    ],
    keeps: [
      {
        when: { all: ["grudge.settled"] },
        who: key,
        by: 2,
        is: tie.memory
          ? `You persuaded ${first} to walk away from ${tale.crew.name} on “${tale.title}”.`
          : "",
      },
    ],
  };
}

/** The most that can come at anybody at once. */
const MOST = 4;

export function complicate(tale: Tale, d: Deal, tie: TaleTie | undefined): Tale {
  const left = [...COMPLICATIONS];
  const parts: Part[] = tie ? [known(tale, d, tie, 1)] : [];
  for (let i = 0; i < data.complications[d.tier]!; i++)
    parts.push(
      left.splice(Math.floor(d.rng() * left.length), 1)[0]!.make(tale, d, parts.length + 1),
    );
  const whole = parts.reduce(mixed, tale);
  return d.tier === 3 ? hardest(whole, d) : whole;
}

/** The work nobody else will take: somebody who can't be bought, somebody they pay extra for,
 * and two more of those on the way. */
function hardest(tale: Tale, d: Deal): Tale {
  const { who, round, warned } = data.hard;
  const here = d.pick(who);
  const late = d.pick(who.filter((w) => w !== here));
  const last = d.pick(who.filter((w) => w !== here && w !== late));
  const [lead, second] = tale.crew.ids as [string, string];
  return {
    ...tale,
    people: tale.people.map((p) =>
      p.id === second
        ? { ...p, card: here.card, is: `${here.is[0]!.toUpperCase()}${here.is.slice(1)}` }
        : p,
    ),
    fights: tale.fights.map((f) =>
      tale.main.includes(f.id)
        ? {
            ...f,
            plan: {
              ...f.plan,
              as: { [second]: here.as as FoeRole, ...f.plan?.as },
              // Whoever else was coming is enough of them.
              waves: f.plan?.waves ?? [
                {
                  ...{ round, warned },
                  foes: [late, last].map((w) => ({ role: w.as as FoeRole, name: w.late })),
                },
              ],
              loyal: [lead, second],
            },
          }
        : f,
    ),
  };
}

function mixed(tale: Tale, part: Part): Tale {
  const { finale } = part;
  const more = <T>(a: readonly T[], b: readonly T[] | undefined): T[] => [...a, ...(b ?? [])];
  const real = (e: StoryEnding) => e.pay.length > 0;
  return {
    ...tale,
    people: more(tale.people, part.people),
    steps: more(tale.steps, part.steps),
    // What the plot itself has to happen comes first.
    events: more(tale.events, part.events),
    turns: more(tale.turns ?? [], part.turns),
    fights: more(
      tale.fights.map((f) => {
        if (!finale || !tale.main.includes(f.id)) return f;
        const last = tale.crew.ids.at(-1);
        const who = f.who.map((w) =>
          finale.fewer && w.who === last
            ? { ...w, when: { ...w.when, not: more(w.when?.not ?? [], [finale.fewer]) } }
            : w,
        );
        const beside = more(f.beside ?? [], finale.beside);
        const waves = more(f.plan?.waves ?? [], finale.waves);
        return {
          ...f,
          // Somebody with a reason to be there is worth more than one who was paid to be.
          who: finale.against ? [...who.slice(0, MOST - 1), ...finale.against] : who,
          ...(beside.length && { beside }),
          ...((f.plan || waves.length) && { plan: { ...f.plan, ...(waves.length && { waves }) } }),
        };
      }),
      part.fights,
    ),
    endings: more(
      tale.endings.map((e) =>
        real(e)
          ? {
              ...e,
              after: more(e.after, part.after),
              ...((e.keeps || part.keeps) && { keeps: more(e.keeps ?? [], part.keeps) }),
              ...((e.leaves || part.leaves) && { leaves: more(e.leaves ?? [], part.leaves) }),
            }
          : e,
      ),
      part.endings,
    ),
  };
}
