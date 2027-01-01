/** The landlord's own night: there is a room in the building that is not let, and somebody has
 * been told what is in it. House rule from end to end.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../stories/fightPlan";
import type { StoryStep } from "../stories/storyTypes";
import { atMost2, wordsFor, type Deal } from "../tales/deal";
import { by, is, nothing } from "../tales/tale";
import type { OwnLandlord } from "./landlords";
import { asThemselves, type Night, type Pal } from "./night";

/** How it got out: somebody in the building talked, the one up there did, or they never knew,
 * and somebody is only going round every building there is. */
export const LANDLORD_TRUTHS = ["tenant", "self", "guess"] as const;
type Truth = (typeof LANDLORD_TRUTHS)[number];
const FEE = [2500, 4000, 6000] as const;
/** A seat in the back of something that is leaving anyway. */
const RIDE = [300, 500, 800] as const;

export function landlordNight(d: Deal, pal: Pal<OwnLandlord>, drawn: string): Night {
  const truth = drawn as Truth;
  const on = <T>(all: Record<Truth, T>) => by(truth, all);
  const { own } = pal;
  const { one, near, shut } = own;
  const P = pal.first;
  const O = one.first;
  const o = wordsFor(one.gender);
  const N = near.name;
  d.taken(own.home.placeKey);
  const crew = d.crew(["ostlers", "kestrel", "valentinos", "tygers", "sixth"]);
  const more = d.crew([crew.id], "w");
  const man = d.who("man", { as: "office" });
  const driver = d.who("driver", { as: d.pick(["nomad", "courier", "worker"] as const) });
  const lodger = d.who("lodger", { as: d.pick(["street", "clubber", "ragged"] as const) });
  const bar = d.place("meet");
  const office = d.place("office");
  const yard = d.place(d.pick(["camp", "stores"] as const));
  const boss = crew.boss.first;
  const Crew = crew.Name;
  const fee = FEE[atMost2(d.tier)]!;
  const ride = RIDE[atMost2(d.tier)]!;
  const lost = ["one.lost"];
  const before = { not: ["end", "through"] };
  const nobody = [{ share: 0, says: "Nobody was paying. There’s no rent due this week, either." }];

  return {
    title: "Not on the Plans",
    quit: "quit",
    offer: {
      line: `${P}, about the building`,
      client: pal.name,
      clientOrg: "nobody at all",
      pitch: own.pitch,
      ask: `Go and see ${P}, and be there when they come`,
      risk: `Somebody is coming to go through the building, door by door. ${P} doesn’t want them to get to the last one.`,
      spot: "home",
    },
    days: { most: 3, ends: "late" },
    goal: [
      {
        when: { any: ["pal.dead"] },
        is: `${P} is dead, and there’s a building full of people who’ll want to know what happens now.`,
      },
      { when: { all: ["through", ...lost] }, is: `${O} is dead. Go up and find ${P}.` },
      {
        when: { all: ["through"] },
        is: `They’ve gone, and they won’t be back. There’s a door standing open, and somebody has to say what happens to ${O} now.`,
      },
      {
        when: { any: ["end.lost", "end.left"] },
        is: `They’ve got ${O}. They’ll have to stop somewhere before they hand ${o.him} over. Get ${o.him} back.`,
      },
      {
        when: { any: ["stand", "run"] },
        is: `They’re on their way. Be at the building when they come through the door.`,
      },
      {
        when: { all: ["trail"] },
        is: `You know how it got out. They’ll come tonight, whatever you do. Settle with ${P} and ${O} whether you’re keeping them out or getting ${O} away.`,
      },
      {
        when: { all: ["up.seen"] },
        is: `Find out how they came to hear of ${O}, after all this time, and who’s coming.`,
      },
      {
        when: { all: ["told"] },
        is: `There’s somebody behind that door. Go and be introduced.`,
      },
      { is: `${P} wants to see you about a room, and it isn’t yours.` },
    ],
    turns: [
      { id: "through", when: { any: ["end.won", "end.calm", "end.back"] } },
      {
        id: "trail",
        when: { some: [2, ["asked.round", "one.heard", "bar.heard", "offer.heard", "list.seen"]] },
        note: on({
          tenant: `Put together: ${lodger.first}, who has a room on the next floor down, sold ${O} for a month’s money.`,
          self: `Put together: it was ${O}. ${o.He} rang them up ${o.self}. ${o.He} has had enough of being behind that door.`,
          guess: `Put together: nobody told anybody. They haven’t an idea that ${O}’s there. They’re doing every building in the street, and this one’s next.`,
        }),
      },
      { id: "lost.hurt", when: { all: ["end.hurt", "through"] } },
      { id: "one.lost", when: { any: ["one.dead", "lost.hurt", "back.bad"] } },
    ],
    people: [
      asThemselves(
        pal,
        `for that door to stay shut, and for somebody to tell ${pal.him} whether it ought to`,
        [
          {
            when: { all: ["through", ...lost] },
            is: `${pal.He} has sat down on the stairs, and people keep having to step round ${pal.him}.`,
          },
          {
            when: { all: ["through"] },
            is: `${pal.He} is walking about picking things up. ${pal.He} keeps looking at that door, which is open, as if there were a draft.`,
          },
          {
            when: { any: ["owns"] },
            is: `${pal.He} has told it now. ${pal.He} looks smaller. ${pal.He} can’t look up at the ceiling.`,
          },
          {
            when: { all: ["up.seen"] },
            is: `${pal.He} is talking too much, and all of it is about the building.`,
          },
          {
            is: `${pal.He} is going to come to the point. ${pal.He} has said so. First ${pal.he} would like the player to know that nobody has ever been put out of here for no reason.`,
          },
        ],
        "landlord",
      ),
      {
        id: "one",
        name: one.name,
        card: "Behind the door",
        is: one.is,
        voice: one.voice,
        wants: on({
          tenant: `to stay where ${o.he} is, and not to be the reason that anybody gets hurt`,
          self: `for it to be over, whichever way, and for ${P} not to find out who rang`,
          guess: `to sit very still, the way that ${o.he} always has, till they’ve gone by`,
        }),
        front: [
          {
            when: { all: ["through"] },
            is: `${o.He} is standing in the doorway with the toes of ${o.his} shoes just over the edge.`,
          },
          {
            when: { any: ["one.knows"] },
            is: `${o.He} has been told. ${o.He} is being extremely polite to ${P}, and it’s terrible to watch.`,
          },
          {
            when: { any: ["one.heard"] },
            is: on({
              tenant: `${o.He} says that ${o.he} would have sold ${o.self}, for a month’s money. It’s a good price.`,
              self: `${o.He} looks as if ${o.he} had slept. ${o.He} asks what the weather’s like, and really wants to hear.`,
              guess: `${o.He} has turned out the light, and taken ${o.his} shoes off, and is showing the player which boards not to step on.`,
            }),
          },
          {
            is: on({
              tenant: `${o.He} wants to know which of the neighbors the player is. ${o.He} knows all of them by their feet.`,
              self: `${o.He} asks what time it is, and then, a bit later, asks again.`,
              guess: `${o.He} has a bag packed. It’s been packed for years. There’s nothing in it that’d still fit.`,
            }),
          },
        ],
        look: one.look,
        kind: "fists",
        resist: { stat: 5, level: 5 },
        where: [
          {
            when: { all: ["up.seen"], not: lost },
            spot: "home",
            as: `In ${shut.name.replace(/^The/, "the")}, out of sight of the stairs`,
          },
        ],
      },
      lodger.plays({
        card: `Lives on the next floor down`,
        is: `one of ${P}’s tenants, who’s behind with everything`,
        wants: on({
          tenant: `for nobody to ask about the new coat`,
          self: `to know what’s going on, and whether the rent’s still due`,
          guess: `to know what’s going on, and whether the rent’s still due`,
        }),
        front: [
          {
            when: { any: ["asked.round"] },
            is: on({
              tenant: `${lodger.He} can’t stop explaining. It was only a question. It was only a yes or no.`,
              self: `${lodger.He} is standing on the landing with a chair leg, looking pleased to be asked.`,
              guess: `${lodger.He} is standing on the landing with a chair leg, looking pleased to be asked.`,
            }),
          },
          {
            is: on({
              tenant: `${lodger.He} says that ${lodger.he} never hears a thing, before anybody’s asked.`,
              self: `${lodger.He} says that it’s been a funny sort of week for footsteps.`,
              guess: `${lodger.He} says that the whole street’s been having visitors.`,
            }),
          },
        ],
        nerve: "soft",
        where: [
          { when: { any: ["up.seen"] }, spot: "home", as: "On the stairs, sitting, in the way" },
        ],
      }),
      man.plays({
        card: "Would like to look at a room",
        is: `a pleasant young ${man.man} with a folder, who does the asking for ${crew.name}`,
        wants: `to have the door opened by somebody who’s got a key`,
        front: [
          {
            when: { any: ["end"] },
            is: `${man.He} says that ${man.he} only does the folder.`,
          },
          {
            is: `${man.He} says that nobody’s in any trouble. ${man.He} has said it so often that it’s come loose from what it means.`,
          },
        ],
        nerve: "hard",
        where: [{ spot: "office", as: "At a desk that somebody has lent out by the hour" }],
      }),
      driver.plays({
        card: "Is leaving in the morning anyway",
        is: `someone who drives people out of this city, and has never asked one of them why`,
        wants: `to be gone by first light, and not to be told anything`,
        front: [
          {
            when: { any: ["ride"] },
            is: `${driver.He} has the back seat cleared, and has put a blanket on it.`,
          },
          { is: `${driver.He} is checking the tires, and has room for one, and doesn’t say so.` },
        ],
        where: [{ spot: "yard" }],
      }),
      ...crew.people(
        [
          { when: { any: ["stand", "run"], not: ["through"] }, spot: "home" },
          { when: { not: ["stand", "run"] }, spot: "bar", as: "Eating, in no hurry" },
        ],
        `what’s behind that door, and to have it look easy`,
        `${crew.boss.He} knocks on the wall with one knuckle, here and there, and listens.`,
      ),
      ...more
        .people(
          [{ when: { any: ["one.heard"], not: ["knock"] }, spot: "home" }],
          `to count the doors`,
          `Is counting doors.`,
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
          is(own.home.is, { not: ["through"] }),
          is(`${shut.name} is in this building. ${shut.why} ${P} hasn’t brought it up yet.`, {
            not: ["told"],
          }),
          is(`${shut.name} is in this building, and ${O} is in it. ${shut.is}`, {
            all: ["told"],
            not: ["through"],
          }),
          is(`${N} is about. That’s ${near.who}.`),
          is(`Every door on the stairs is open, and there are people standing in all of them.`, {
            any: ["through"],
          }),
        ],
      },
      {
        id: "bar",
        name: `Where ${crew.name} are eating`,
        placeKey: bar,
        open: { all: ["told"] },
        why: `They’re having a proper meal first. They’re in no hurry, and it’s at the end of ${P}’s street.`,
        now: [
          is(
            `There’s a drawing of the building on the back of a menu. Somebody’s put a cross through most of the windows.`,
          ),
        ],
      },
      {
        id: "office",
        name: "An office by the hour",
        placeKey: office,
        open: { all: ["told"] },
        why: `Somebody has put a card through ${P}’s door. It’s got a desk number on it, and says to ask for ${man.first}.`,
        now: [
          is(
            `There’s a list on the wall, of every building for a mile, with the landlords’ names against them. ${on(
              {
                tenant: `There’s only one of them with a ring round it.`,
                self: `There’s only one of them with a ring round it, and the ring’s this week’s.`,
                guess: `They’ve been crossing them off from the top.`,
              },
            )}`,
          ),
        ],
      },
      {
        id: "yard",
        name: `${driver.first}’s yard`,
        placeKey: yard,
        open: { all: ["up.seen"] },
        why: `If ${O} is to be got away then ${driver.first} is the one to do it, and is leaving by first light.`,
        now: [is(`There’s an engine running. There’s a flask on the hood with two cups.`)],
      },
    ],
    steps: [
      {
        id: "told",
        what: `ask ${P} what there is about the building that you don’t know`,
        at: "home",
        with: "pal",
        says: `${own.door} The player says so. “Yes,” says ${P}. “Well. That isn’t what it is.” ${pal.He} feels in a pocket, and it’s a key, by itself, on a piece of string.`,
        note: own.doorNote,
      },
      {
        id: "up.seen",
        what: `go up with ${P} and be introduced`,
        at: "home",
        needs: { all: ["told"], ...before },
        says: `Two knocks, and one, and then the key. ${shut.is} ${O} looks at the player, and then at ${P}, and nobody has got anything ready to say. It’s the first new face in there for years. ${own.why}`,
        note: own.whyNote,
        hint: `${P} has given you a key, or as good as. Nobody’s used it yet.`,
      },
      {
        id: "one.heard",
        what: `sit down with ${O}, and ask how ${o.he} thinks they found out`,
        at: "home",
        with: "one",
        needs: { all: ["up.seen"], ...before },
        roll: { dv: 13 },
        says: on({
          tenant: `${O} knows the building by ear. There’s somebody on the next floor down who’s stopped walking about when ${o.he} does. For a week now, whenever ${o.he} crosses the room, there’s been somebody under it, standing still. “That’s a person who’s counting,” says ${O}. “I used to do it.”`,
          self: `“They’ve been told,” says ${O}. ${o.He} doesn’t say by whom, and then ${o.he} does. There’s a phone in the wall behind the bed. It had been cut off for years, and ${o.he} had mended it, for something to do. “I just wanted to hear it ring,” says ${O}. “And then somebody picked up. And I thought, well. Say who you are.” ${o.He} says that it was lovely. ${o.He} hadn’t said ${o.his} name out loud for such a long time.`,
          guess: `“They haven’t,” says ${O}. ${o.He} is quite sure. ${o.He} has had years to think how they’d do it. If they knew then they’d have come at four in the morning, by the roof. They’ve put a card through the door. You don’t send a card to somebody that you’ve found. “You do it to everybody,” says ${O}, “and then you watch who runs.”`,
        }),
        note: on({
          tenant: `Somebody on the next floor down has been listening to ${O} walk about.`,
          self: `${O} rang them ${o.self}. ${o.He} hasn’t told ${P}.`,
          guess: `${O} doesn’t think that they know a thing. They’ve sent everybody the same card.`,
        }),
        hint: `${O} has had years to think about how it would happen.`,
      },
      {
        id: "asked.round",
        what: `ask up and down the stairs who’s been talking, and to whom`,
        at: "home",
        needs: { all: ["up.seen"], ...before },
        roll: { dv: 13 },
        says: on({
          tenant: `Everybody’s got a theory, and it’s ${N} who’s got the right one. ${lodger.first}’s got a new coat. ${lodger.first} has paid what was owing, too, all of it, in one go, in notes. ${lodger.He} opens the door with the coat on. “They only asked if anybody ever walked about up there,” says ${lodger.first}. “I didn’t say who. I don’t know who. Who is it?”`,
          self: `Nobody has said a word, and they’re quite hurt to be asked. They’ve always known. All of them. The whole building’s known for years. There’s a sort of a rota for making noise when somebody comes round. “We thought that ${pal.he} would tell us when ${pal.he} was ready,” says ${lodger.first}.`,
          guess: `Nobody has said a word, and they’re quite hurt to be asked. They’ve always known, all of them. And it isn’t only here. There’s been a card through every door in the street. The people two doors along had theirs on Monday, and had their floors up by the Tuesday.`,
        }),
        note: on({
          tenant: `${lodger.name} told somebody that there was a person walking about up there, and got a coat out of it.`,
          self: `The whole building has always known, and none of them has ever said a word.`,
          guess: `The whole building has always known. Every other building in the street has had the same card.`,
        }),
        hint: `There’s a building full of people who listen to each other through the walls. Nobody has asked them anything.`,
      },
      {
        id: "list.seen",
        gain: "evidence",
        what: `get a look at what’s in the folder`,
        at: "office",
        needs: { all: ["told"], ...before },
        roll: { dv: 15 },
        miss: {
          says: `${man.first} comes back for a pen. ${man.He} is very nice about it. ${man.He} asks how you spell your name.`,
          sets: ["seen.asking"],
        },
        says: `It’s all in order. There’s a photograph of ${O}, years younger. There’s a fee. ${on({
          tenant: `There’s a receipt for one coat, and a floor plan, in biro, with an arrow. It’s ${lodger.first}’s handwriting. ${lodger.He} dots the i’s with little circles.`,
          self: `There’s a transcript. It’s four lines long. The first line’s “Hello?” and the second is ${O}’s whole name. They had thought that it was a joke, and somebody’s written so in the margin, and somebody else has crossed that out.`,
          guess: `There’s a list of two hundred buildings, and there’s nothing at all against this one. They’ve got to it because it comes after the one before.`,
        })} At the back is a drawing of the way in, with a little car on it, round by the bins.`,
        note: `They mean to come in by the front, with somebody waiting round by the bins. ${on({
          tenant: `There’s a floor plan, and ${lodger.first} drew it.`,
          self: `They have ${O}’s own voice, giving ${o.his} own name.`,
          guess: `They’ve nothing on this building at all.`,
        })}`,
        sets: ["way.known"],
        hint: `Somebody has left a card, with a desk on it. There’ll be a folder on the desk.`,
      },
      {
        id: "bar.heard",
        what: `eat at the next table, and listen`,
        at: "bar",
        needs: { all: ["told"], ...before },
        roll: { dv: 15 },
        miss: {
          says: `The one with the menu folds it up, and says that it’s rude to read over people, and pulls out a chair.`,
          sets: ["seen.asking"],
        },
        says: `They’re doing it like a removal. There’s one for the stairs, and one to talk, and one for the lights. ${on(
          {
            tenant: `They know which door. They’ve got somebody who’ll leave the bottom one on the latch, and they’re laughing about what it cost.`,
            self: `They know which door. They don’t like it. Nobody rings up and gives you their own address. One of them thinks that it’s a trap, and has put on a second vest.`,
            guess: `They’ve no idea which door. They’re going to take every one of them off its hinges, and start with whoever looks at the stairs.`,
          },
        )} They’ve been told that the landlord’s soft.`,
        note: `${Crew} are coming tonight, three of them and somebody for the lights. They’ve been told that ${P}’s soft.`,
        hint: `Whoever’s coming has stopped for something to eat first, at the end of the street.`,
      },
      {
        id: "offer.heard",
        what: `ask ${man.first} what it would take for them to go away`,
        at: "office",
        with: "man",
        needs: { all: ["told"], ...before },
        says: `“Oh, but nobody’s got to go away,” says ${man.first}. “It’s one room. It isn’t even on the plans. We take what’s in it, and there’s no doors broken, and everybody’s in bed by ten.” ${man.He} squares up the folder. “There’s ${fee} for whoever has the key. I’d thought of the landlord. But then ${pal.he} would have to know, wouldn’t ${pal.he}? It would be so much kinder if it was you.”`,
        note: `${man.name} would give you ${fee}eb for the key to ${shut.name.replace(/^The/, "the")}.`,
        hint: `The card through the door says that there’s somebody that you can talk to.`,
      },
      {
        id: "keeps",
        what: `ask ${P} about what’s by that door`,
        at: "home",
        with: "pal",
        needs: { all: ["up.seen"], ...before },
        says: `${own.keeps} The player asks about it. “It’s nothing,” says ${P}. “It’s only that nobody’s ever come to fetch it.”`,
        note: own.keepsNote,
        hint: `There’s something outside ${O}’s door that isn’t ${O}’s doing.`,
      },
      {
        id: "owns",
        what: `ask ${P} what ${O} doesn’t know`,
        at: "home",
        with: "pal",
        needs: { all: ["keeps", "trail"], ...before },
        says: `${pal.He} takes the player down a flight first, and round the corner, and shuts a door. ${own.did} “I’m a good landlord,” says ${P}. ${pal.He} seems to be asking.`,
        note: own.didNote,
        hint: `${P} goes quiet whenever ${O} asks about outside.`,
      },
      {
        id: "one.knows",
        what: `make ${P} go back up there and tell ${O}`,
        at: "home",
        with: "pal",
        needs: { all: ["owns"], ...before },
        final: true,
        says: `It takes ${pal.him} two flights and about a year. The player waits on the stairs. You can’t hear what’s said. You can hear when it stops. When the player goes up, ${O} is by the window, and ${P} is by the door, and they’re both looking at the floor in between. “I’d like to be asked, next time,” says ${O}. After a while ${o.he} says, “There’s tea.”`,
        note: `${P} has told ${O}. ${o.He} hasn’t gone. ${o.He} has made some tea.`,
        hint: `${P} has told you, and it’s the wrong person.`,
      },
      {
        id: "roused",
        what: `go round every door in the building and ask them to come when it starts`,
        at: "home",
        needs: { all: ["up.seen"], any: ["asked.round", "one.knows"], ...before },
        roll: { dv: 13 },
        says: `It takes an hour. They’re in the middle of supper, and they’re in the bath. The player says who’s coming, and what for. Nobody asks who’s up there. There’s only the one who says anything, and it’s to ask what they ought to bring. ${N} has started a list.`,
        note: `You’ve been to every door in the building. They’ll come.`,
        hint: `${P} has never asked the building for anything but the rent. It might be worth somebody’s while to.`,
      },
      {
        id: "ride",
        what: `pay ${driver.first} for a seat`,
        at: "yard",
        with: "driver",
        needs: { all: ["up.seen"], not: ["run", "stand", ...before.not] },
        costs: ride,
        says: `${driver.first} counts it, and gives a bit of it back. “That’s for something to eat on the way,” says ${driver.first}. “They never think of it.” ${driver.He} will be round by the bins with the lights off. ${driver.He} will wait for as long as it takes to smoke one. ${driver.He} doesn’t smoke.`,
        note: `${driver.name} will be waiting round by the bins, to take ${O} out of the city.`,
        hint: `There’s somebody who’s leaving by first light, and who has room for one.`,
      },
      {
        id: "stand",
        what: `settle on staying put, and keeping them out of the building`,
        at: "home",
        needs: { all: ["trail", "up.seen"], not: ["run", "pal.dead", ...before.not] },
        final: true,
        says: `“Right,” says ${P}, and goes and puts the bolt on. It’s a small bolt. ${O} has moved the bed up against the door from the inside, and can be heard moving it again. ${on(
          {
            tenant: `Down on the next floor ${lodger.first} has opened up, and is holding the coat out to the player, by the collar, like something dead. ${lodger.He} wants to know what ${lodger.he} can do.`,
            self: `“You don’t have to,” says ${O}, through the wood. “I’d said that I’d be ready.” “Well, I’m not,” says ${P}.`,
            guess: `There’s a light going from window to window in the building next door. Then it goes out, and it’s your turn.`,
          },
        )}`,
        note: `You’re going to keep them out.`,
        hint: `Somebody has to say whether ${O} is staying.`,
      },
      {
        id: "run",
        what: `settle on getting ${O} out, past them, to where ${driver.first} is waiting`,
        at: "home",
        needs: { all: ["trail", "ride"], not: ["stand", "pal.dead", ...before.not] },
        final: true,
        says: `${O} gets as far as the door, and stops there. ${o.He} says that it’s funny, there used to be a step. ${P} is holding ${o.his} coat for ${o.him}. ${o.He} puts the wrong arm in, twice. ${on(
          {
            tenant: `On the next floor ${lodger.first}’s door opens a crack, and somebody says sorry through it.`,
            self: `“I’d sort of thought that I’d just go down and wait for them,” says ${O}. “Oh, you did, did you?” says ${P}, and does up the top button.`,
            guess: `“They’d have gone right past,” says ${O}. “They might have,” says ${P}. “I’d have had to go on wondering.”`,
          },
        )} And then somebody down in the hall wipes their feet, very thoroughly.`,
        note: `You’re going to get ${O} out, past them.`,
        hint: `${driver.first}’s waiting. It’s only four flights and a yard, with all of them on it.`,
      },
      {
        id: "end.back",
        what: `go after them, and get ${O} back before ${o.he}’s handed over`,
        at: "bar",
        needs: { any: ["end.lost", "end.left"], not: ["through"] },
        roll: { dv: 15 },
        miss: {
          gets: true,
          sets: ["back.bad"],
          says: `They’d let ${o.him} sit by the window. ${o.He} had asked to. There’s a cup in front of ${o.him} with both of ${o.his} hands round it, and it’s stopped steaming, and there’s hardly any blood. ${o.He} had been looking at the street.`,
        },
        says: `They’ve gone back to finish their pudding. ${O} is at the table with them, with a menu. ${o.He} hasn’t seen a menu for so long that nobody’s had the heart to hurry ${o.him}. “I can’t decide,” ${o.he} says, very loudly, when ${o.he} sees the player come in. And everybody looks down at the menu.`,
        note: `You went and got ${O} back.`,
        hint: `They’ve gone back to the end of the street, to finish what they’d ordered.`,
      },
      {
        id: "say.stay",
        what: `leave the door open, and let ${O} find ${o.his} own way down to a room with a number on it`,
        at: "home",
        needs: { all: ["through"], not: [...lost, "pal.out"] },
        final: true,
        says: `It’s quite a long way down, if you’ve not done it for a time. ${o.He} touches everything. People have come out to look, and they’re pretending that they haven’t. ${N} says good evening. ${O} says it back. ${P} walks behind, with ${pal.his} hands out a bit from ${pal.his} sides, as you would for a child on a wall. At the bottom somebody has written ${o.his} name on a mailbox. It’s spelled wrong. ${o.He} says that it’s perfect.`,
        ends: "stayed",
      },
      {
        id: "say.go",
        what: `walk ${O} out to the street, and let ${o.him} go wherever ${o.he} likes`,
        at: "home",
        needs: { all: ["through"], any: ["ride", "one.knows"], not: [...lost, "pal.out"] },
        final: true,
        says: `It’s raining. Nobody had thought of that. ${O} stands on the step with ${o.his} face turned up and ${o.his} mouth open. “You’ll catch your death,” says ${P}. “I know,” says ${O}. ${P} has got something to say, and has had years to get it ready, and in the end it’s that there’s always a room. ${O} goes as far as the corner. ${o.He} looks both ways, and it’s only a road. Then ${o.he} looks back, and waves, like anybody.`,
        ends: "walked",
      },
      {
        id: "say.ill",
        what: `go and tell ${P} in ${pal.his} hospital bed that the door’s open`,
        at: "home",
        needs: { all: ["through", "pal.out"], not: [...lost, "pal.dead"] },
        final: true,
        says: `${O} comes too. It’s eleven streets, and ${o.he} holds on to the player’s sleeve for all of them. ${P} is sitting up, asking a nurse who does their plumbing. ${pal.He} sees who it is and stops. “Who’s minding the building?” says ${P}. “Everybody,” says ${O}. ${o.He} pulls up a chair. ${o.He} has never been the one who visited.`,
        ends: "stayed",
      },
      {
        id: "sit.stairs",
        what: `go and sit on the stairs`,
        at: "home",
        needs: { all: ["through", ...lost], not: ["pal.dead"] },
        final: true,
        says: `${on({
          tenant: `${lodger.first} has hung the coat on the end of the banister, and gone in, and shut the door. It’s still there in the morning.`,
          self: `There’s a phone off its hook, up behind the bed. The player puts it back. ${P} says that ${pal.he} had thought that it was the pipes.`,
          guess: `They’d have gone by. They hadn’t known. The player doesn’t say it, and ${P} doesn’t either.`,
        })} People come and sit. They bring things to eat, and there’s nowhere to put them all. Nobody had ever met ${O}. They’ve each of them got something to tell about ${o.him}: what ${o.he} used to hum, and which board it was that creaked. ${P} listens to it with ${pal.his} mouth open. “You all knew?” says ${P}.`,
        ends: "lost",
      },
      {
        id: "give.key",
        what: `hand ${man.first} the key, and keep ${P} talking downstairs`,
        at: "office",
        with: "man",
        needs: {
          all: ["offer.heard", "up.seen"],
          not: ["stand", "run", "pal.out", "pal.dead", ...before.not],
        },
        final: true,
        says: `It’s still on its bit of string. ${man.first} says thank you, and puts it in an envelope, and writes on the envelope what it is. They’re very good. There isn’t a sound. ${P} is telling the player about the time that the roof came off, and is getting to the best part, when ${pal.he} stops and looks up. “That’s funny,” says ${P}. “I can’t hear ${o.him}.” ${pal.He} feels in the pocket where ${pal.he} always has the key.`,
        ends: "gave",
      },
      {
        id: "hold.keys",
        what: `tell the building`,
        at: "home",
        needs: { all: ["pal.dead"] },
        final: true,
        says: `It doesn’t need telling. They’re all out on the stairs, from the top to the bottom, sitting down. Somebody has got the keys. They’ve been going from hand to hand, up one side and down the other, and nobody wants to be the one who’s holding them. In the end they get to the player. They’re heavier than you’d think. Every one of them has got a label, and it isn’t the number of the room, it’s who’s in it.`,
        ends: "alone",
      },
    ] satisfies StoryStep[],
    events: [
      {
        id: "knock",
        at: "home",
        when: { all: ["one.heard"], not: ["stand", "run", "end", "through", "pal.dead"] },
        is: `Two of ${crew.name} are on the stairs. They’ve come to count the doors. One of them does it out loud. ${on(
          {
            tenant: `“There’s one more windows than there’s doors,” says the one who’s counting, and grins at ${P}. “Isn’t that nice?”`,
            self: `“Somebody in here’s been on the phone,” says the one who’s counting. “We thought that we’d come and say hello back.”`,
            guess: `“Don’t mind us,” says the one who’s counting. “It’s the whole street.” Then somebody upstairs drops something, and they both look up.`,
          },
        )} They’d like the player to stand aside.`,
        note: `Two of ${crew.name} came to count the doors.`,
        threat: { who: "w.2", over: `a door that isn’t on the plans` },
      },
      {
        id: "end",
        at: "home",
        when: { any: ["stand", "run"], not: ["through", "end.back", "pal.out"] },
        is: `${crew.how} They’ve wiped their feet. ${boss} looks up the middle of the stairs, all the way to the top, and whistles. ${on(
          {
            tenant: `“We’re only here for the one,” says ${boss}. “The one that’s not on the plans. You’ve been very naughty,” ${crew.boss.he} says to ${P}. “I hope that you’ve been declaring that.”`,
            self: `“We’ve come to pick somebody up,” says ${boss}. “It’s all right. We’re expected.”`,
            guess: `“It’s nothing personal,” says ${boss}. “We’re doing everybody. If there’s nobody here then we’ll be gone in an hour, and you can have your doors back.”`,
          },
        )} ${P} says that there’s nothing to let.`,
        threat: { who: "crew.1", over: `whoever it is that’s up there` },
        fight: "end",
      },
      {
        id: "end.solo",
        at: "home",
        when: {
          any: ["stand", "run"],
          all: ["pal.out"],
          not: ["end", "through", "end.back"],
        },
        sets: ["end"],
        is: `${crew.how} They’ve wiped their feet. ${boss} looks up the middle of the stairs, all the way to the top, and whistles. “Where’s the landlord?” says ${boss}. There’s nobody on the desk. There’s only the player. “I’ll need somebody to sign for the doors,” says ${boss}.`,
        threat: { who: "crew.1", over: `whoever it is that’s up there` },
        fight: "end",
      },
    ],
    fights: [
      {
        id: "knock",
        who: [{ who: "w.2" }, { who: "w.3" }],
        wants: "beat",
        crowd: "few",
        at: "home",
      },
      {
        id: "end",
        who: [
          { who: "crew.1" },
          { who: "crew.2" },
          { who: "crew.3" },
          { who: "w.3", when: { any: ["seen.asking"], not: ["way.known"] } },
        ],
        wants: "kill",
        crowd: "few",
        at: "home",
        beside: [{ who: "one", when: { any: ["run"] } }],
        plan: {
          as: { one: "minded" },
          goal: [
            {
              when: { all: ["run", "way.known"] },
              kind: "out",
              rounds: 9,
              guard: "one",
              says: `Get ${O} down and out of the back. You know where theirs is parked`,
              met: `You went by the one door that they’d left for themselves. ${driver.first} had the engine running. ${O} had one foot in the car, and then ${o.he} took it out again. “They’re leaving,” said ${O}. They were. They’d got nobody to come for.`,
              missed: `There was nobody by the bins by then. ${driver.first} had waited for as long as it takes to smoke three.`,
              hurt: `${O} was hit on the stairs. ${o.He} had stopped, to read what was written on a door.`,
            },
            {
              when: { all: ["run"] },
              kind: "out",
              rounds: 7,
              guard: "one",
              says: `Get ${O} down and out of the building before they shut the back`,
              met: `${driver.first} had the engine running. ${O} had one foot in the car, and then ${o.he} took it out again. “They’re leaving,” said ${O}. They were. They’d got nobody to come for.`,
              missed: `There was nobody by the bins by then. ${driver.first} had waited for as long as it takes to smoke three.`,
              hurt: `${O} was hit on the stairs. ${o.He} had stopped, to read what was written on a door.`,
            },
            {
              when: { all: ["roused"] },
              kind: "hold",
              rounds: 4,
              says: `Hold the stairs until the building comes`,
              met: `${own.rises} And after that they left.`,
              missed: `The building came. It came a minute after it could have been any use.`,
            },
            {
              kind: "catch",
              who: "crew.2",
              says: `One of them’s got the picture and the address. Don’t let them out of the door with it`,
              met: `It was one photograph, and a drawing on the back of a menu. There wasn’t another. ${P} put it in the stove, and watched until it’d gone.`,
              missed: `It went out of the door inside somebody’s jacket. They’ll be back, or somebody will, and they’ll know which window.`,
            } satisfies PlannedGoal,
          ],
        },
      },
    ],
    endings: [
      {
        id: "stayed",
        call: "I’m hanging a proper number on the door. Can you hold the ladder?",
        title: "A Name on the Mailbox",
        over: `${O} lives in ${P}’s building, and it’s on the plans.`,
        after: [
          is(own.after.stayed),
          is(
            on({
              tenant: `${lodger.first} leaves things outside ${O}’s door: a lamp, half of a cake. ${O} knows who it is. ${o.He} can tell by the feet.`,
              self: `They took the phone out of the wall, and ${P} gave ${o.him} a proper one. ${o.He} rings everybody. ${o.He} always says who it is.`,
              guess: `They did the building next door, and the one after that, and never found anybody. Somebody’s had to write a report.`,
            }),
          ),
          is(
            `${O} hasn’t quite forgiven ${P}. ${o.He} has said that ${o.he}’ll let ${pal.him} know.`,
            {
              all: ["one.knows"],
            },
          ),
          is(`There’s one thing that ${P} still hasn’t told ${O}. You know what it is.`, {
            all: ["owns"],
            not: ["one.knows"],
          }),
          is(
            `${P} ran the building from a bed for two weeks. ${pal.He} says that nobody noticed, and that it has hurt ${pal.his} feelings.`,
            { any: ["pal.out"] },
          ),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [
          {
            who: "one",
            by: 3,
            is: `Lives in ${P}’s building, with the door open, because of you.`,
          },
        ],
        news: [
          {
            when: { all: ["roused", "end.done"] },
            headline: "Tenants’ meeting well attended",
            deck: "Three persons seeking a fourth were asked to leave a residential building by everybody in it. No complaint has been made by the persons, who are said to be resting.",
          },
        ],
      },
      {
        id: "walked",
        call: "I keep a spare umbrella in the lobby now. Come by and I’ll show you why.",
        title: "Only a Road",
        over: `${O} went out of the front door, and it was raining.`,
        after: [
          is(own.after.walked),
          is(
            on({
              tenant: `${lodger.first} carried ${o.his} bag to the corner. ${o.He} let ${lodger.him}.`,
              self: `It was all that ${o.he} had wanted. ${o.He} just hadn’t known that you could do it without anybody coming to get you.`,
              guess: `There are two hundred buildings on that list. ${O} is the only one who’s ever been found by going round and knocking, and it was you who knocked.`,
            }),
          ),
          is(
            `${P} hasn’t let the room. ${pal.He} goes and sits in it, now and then. ${pal.He} leaves the door open.`,
          ),
        ],
        pay: nobody,
        there: true,
        broker: 3,
        keeps: [
          { who: "one", by: 3, is: `You walked ${o.him} out into the rain. ${o.He} writes.` },
        ],
      },
      {
        id: "lost",
        call: "The tenants want to put up a little plaque. Could you look at the wording?",
        title: "What They Used to Hum",
        over: `${O} is dead, and the whole building knew ${o.him}.`,
        after: [
          is(
            `There was a proper funeral. It had ${o.his} right name on it. ${P} hadn’t ordered enough chairs.`,
          ),
          is(`${P} had told ${o.him}, by then. ${pal.He} says that it’s the only thing.`, {
            all: ["one.knows"],
          }),
          is(
            `${P} never did tell ${o.him}. ${pal.He} told it to you, and ${pal.he} hasn’t said it again.`,
            { all: ["owns"], not: ["one.knows"] },
          ),
          is(`The room’s been let. It’s got a number now. ${P} let the building choose it.`),
        ],
        pay: nobody,
        there: true,
        broker: 1,
      },
      {
        id: "alone",
        title: "Who’s in It",
        over: `${P} is dead.`,
        after: [
          is(
            `There’s a committee. It’s ${N}, and whoever turns up. Nobody’s put the rent up. Nobody knows how.`,
          ),
          is(`${O} has the keys. ${o.He} goes round every night and tries all of the doors.`, {
            all: ["through"],
            not: lost,
          }),
          is(`They found that room in the end. There was a cup in it, still warm.`, {
            not: ["through"],
          }),
        ],
        pay: [{ share: 0, says: "There was nobody to pay for it." }],
        there: true,
        broker: 0,
      },
      {
        id: "gave",
        title: "A Key on a String",
        over: `You gave them the key.`,
        after: [
          is(own.after.gave),
          is(
            on({
              tenant: `It was ${lodger.first} that ${P} blamed. ${lodger.He} was out by the weekend. ${lodger.He} hadn’t said anything about you. ${lodger.He} thought that ${P} knew.`,
              self: `${O} had gone quite quietly, they said. ${o.He}’d had ${o.his} shoes on.`,
              guess: `They’d never have looked twice, says ${man.first}. ${man.He} thought that you’d like to know.`,
            }),
          ),
          is(`${P} has had the locks changed. ${pal.He} hasn’t given you the new one.`),
        ],
        pay: [
          { flat: fee, says: `${man.first} had it in an envelope, and you had to sign for it.` },
        ],
        broker: -6,
        leaves: [
          {
            key: "theirs-key",
            title: `${P} knows who had the key`,
            summary: `You gave ${O} up for ${fee}eb. There was only one other person who’d ever been given that key.`,
            who: "pal",
            days: 12,
          },
        ],
      },
      {
        id: "late",
        title: "Every Door in the Street",
        over: `They came, and you weren’t there.`,
        after: [
          is(`There was nobody on the desk to stop them.`, { any: ["pal.dead"] }),
          is(
            `${P} was in a hospital bed. ${pal.He} got up. They found ${pal.him} two streets off, in a gown, with ${pal.his} keys.`,
            { all: ["pal.out"], not: ["pal.dead", "through"] },
          ),
          is(
            `${P} had stood in front of that door by ${pal.self}. They went round ${pal.him}. ${pal.He} says that it was like being furniture.`,
            { not: ["pal.out", "pal.dead", "through"] },
          ),
          is(
            `Nobody ever came to say what should happen to ${O}. ${P} shut the door again, for now. It’s what ${pal.he} had said the last time.`,
            { all: ["through"], not: ["pal.dead", ...lost] },
          ),
          is(`${P} sat on the stairs by ${pal.self}.`, {
            all: ["through", ...lost],
            not: ["pal.dead"],
          }),
        ],
        pay: nothing,
        broker: -2,
      },
      {
        id: "quit",
        title: "Nothing to Let",
        over: `You told ${P} that it wasn’t your building.`,
        after: [
          is(
            `“No,” said ${P}. “No, that’s right. You only pay the rent.” Then ${pal.he} said that ${pal.he}’d see to that thing that you had asked about, and rang off.`,
          ),
        ],
        pay: nothing,
        broker: -2,
      },
    ],
  };
}
