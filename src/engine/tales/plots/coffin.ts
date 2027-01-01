/** Taking somebody home. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "empty" | "gold" | "metal";

export const COFFIN: Plot = {
  id: "coffin",
  truths: ["empty", "gold", "metal"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const kin = d.who("kin", { as: d.pick(["nomad", "worker"] as const) });
    const dead = d.who("dead", { as: "solo", hair: "short" });
    const digger = d.who("digger", { as: "robe", old: true });
    const mate = d.who("mate", { as: "chromer" });
    const crew = d.crew(
      on({
        empty: ["tygers", "valentinos", "maelstrom"],
        gold: ["sixth", "tygers", "scavs"],
        metal: ["militech", "saka", "kestrel"],
      } as const),
    );
    const parlor = d.place("clinic");
    const wake = d.place("meet");
    const garage = d.place("stores");
    const grave = d.place("village");
    const road = d.pick([
      "the old aqueduct road",
      "the pylons",
      "the long bridge",
      "the salt road",
    ]);
    return {
      title: d.pick(["The Long Way Home", "Six Handles", "Dead Weight"]),
      crew,
      mid: ["lid.lifted", "digger.asked", "mate.asked", "car.seen", "bolts.counted"],
      main: ["end", "end.back"],
      left: `The box never got there. ${kin.first} waited by the hole until it filled with rain, and then sent everybody home, and stayed.`,
      gift: {
        asks: "Before you get behind the wheel, can I tell you something about that funeral?",
        says: on({
          empty: `They saw ${dead.first} on Tuesday. On Tuesday, at a bus station, in a hat. They thought that it was somebody else, since ${dead.first} had been dead since Sunday.`,
          gold: `They used to run with ${dead.first}. There was a job, the last one, and it paid, and nobody has ever seen any of it.`,
          metal: `They know what a spine like ${dead.first}’s costs. It was never ${dead.first}’s. It was on loan, and there is a clause about death.`,
        }),
        note: on({
          empty: `Somebody saw ${dead.first} alive two days after ${dead.he} died.`,
          gold: `${dead.first}’s last job paid well, and nobody has ever seen the money.`,
          metal: `${dead.first}’s chrome was on loan from the makers.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a funeral that needs a driver",
        client: kin,
        org: "family of the deceased",
        pitch: `“This one’s sad, so don’t be clever. ${dead.name} died on Sunday. Ran with half the city, owed the other half. ${kin.name} is family, up from the country, and wants to take ${dead.him} home to be buried. It’s one box, one car, one road. Only two drivers have said yes and then thought about it, and there’s been somebody parked outside the undertaker’s since Monday. ${d.pays}. ${kin.He} counted it out on my table in fives.”`,
        ask: `Take ${dead.name} home, and see ${dead.him} buried`,
        risk: `Somebody does not want that box to get where it is going. ${capital(crew.name)}, by the look of the car.`,
        spot: "parlor",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `The road is clear, and the box is at the graveside. See it done, one way or another.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            empty: `${dead.first} is not in there. Whatever you do about it, everybody is waiting at the grave. Take the box home.`,
            gold: `There is a good deal more than ${dead.first} in there. Take the box home.`,
            metal: `It is not the box that they want, it is what ${dead.first} is made of. Take the box home.`,
          }),
        },
        {
          when: { all: ["kin.meet"] },
          is: `Find out why anybody would follow a hearse, and then take ${dead.first} home.`,
        },
        { is: `${kin.name} is at the undertaker’s, sitting by the box.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              [
                "lid.lifted",
                "digger.asked",
                "mate.asked",
                "car.seen",
                "bolts.counted",
                "knows.friend",
              ],
            ],
          },
          note: on({
            empty: `Put together: there is sand in the box. ${dead.first} paid ${digger.first} to be dead, and ${crew.name} are following because they are not quite sure that they believe it.`,
            gold: `Put together: the take from ${dead.first}’s last job is under the lining. ${mate.first} put it there, for the family, and ${crew.name} have done the sum.`,
            metal: `Put together: ${dead.first}’s spine is on loan, and is due back. ${capital(crew.name)} have been told to fetch it, and not to be seen doing it.`,
          }),
        },
      ],
      people: [
        kin.plays({
          card: `Taking ${dead.first} home`,
          is: `${dead.first}’s cousin from the country: big hands, borrowed black jacket, has never been in the city before and has been polite to every single person in it`,
          wants: "to do this one thing properly",
          front: [
            { when: { all: ["got"] }, is: `${kin.He} has a spade, and is standing very straight.` },
            {
              is: `${kin.He} talks to the box a little, when ${kin.he} thinks that nobody is near. ${kin.He} has brought sandwiches for whoever is driving.`,
            },
          ],
          where: [
            { when: { any: ["set.off"] }, spot: "grave", as: "By an open grave, with a spade" },
            { spot: "parlor", as: "On a hard chair beside the box" },
          ],
          phone: { all: ["kin.meet"] },
        }),
        digger.plays({
          card: "The undertaker",
          is: `an undertaker who does the poor at cost: a dry voice, dry hands, never hurries, and keeps the radio on for them at night`,
          wants: on({
            empty: "for the lid to stay on",
            gold: "for the family to have it and say nothing",
            metal: "for nobody to be cut up on the premises",
          }),
          front: [
            {
              is: on({
                empty: `${digger.He} would strongly advise against opening it. ${digger.He} says that it was the face. ${digger.He} has said so to four people, in the same words.`,
                gold: `${digger.He} is having trouble with the weight. ${digger.He} has added two more handles, and does not say why.`,
                metal: `${digger.He} has put the box behind two locked doors, and sat up in front of them with a spade across ${digger.his} knees.`,
              }),
            },
          ],
          where: [{ spot: "parlor" }],
          phone: { any: ["digger.asked"] },
        }),
        mate.plays({
          card: `Ran with ${dead.first}`,
          is: `${dead.first}’s partner in nine jobs, one of the two people who came to the wake sober, and the only one who has not left`,
          wants: on({
            empty: `to be told where ${dead.first} has gone, or not to be`,
            gold: `the family to be looked after`,
            metal: `to be let keep one thing of ${dead.first}’s`,
          }),
          front: [
            {
              is: on({
                empty: `${mate.He} is not sad. ${mate.He} is absolutely furious, and will not say what about.`,
                gold: `${mate.He} asks how the car drives, and whether the back is low on its springs. ${mate.He} asks twice.`,
                metal: `${mate.He} keeps putting a hand to the back of ${mate.his} own neck. ${mate.He} has had a letter too.`,
              }),
            },
          ],
          where: [{ spot: "wake", as: "Under a paper flower, with two glasses" }],
          phone: { any: ["mate.asked"] },
        }),
        ...crew.people(
          [
            { when: { any: ["end"], not: ["got"] }, spot: "grave" },
            {
              when: { all: ["kin.meet"], not: ["got"] },
              spot: "garage",
              as: "Around a long dark car",
            },
          ],
          on({
            empty: `to see ${dead.first}’s face`,
            gold: "what is under the lining",
            metal: `what is under the skin`,
          }),
          on({
            empty: `${crew.boss.He} says that ${dead.first} owed them, and that they came to pay their respects, and would like to pay them in person.`,
            gold: `${crew.boss.He} has brought a crowbar and a wreath, and gives the wreath to somebody else to hold.`,
            metal: `${crew.boss.He} has a form, a cool bag and a small saw, and is very sorry for everybody’s loss.`,
          }),
        ),
      ],
      spots: [
        {
          id: "parlor",
          name: "The undertaker’s",
          placeKey: parlor,
          room: d.room("the undertaker’s back room", "chapel", [
            "bench",
            "shrine",
            "plants",
            "cabinets",
          ]),
          why: `${dead.name} is here, in a box, and ${kin.name} is sitting beside it.`,
          now: [
            is(
              `A long cool room at the back, with a radio on low. There is one box in the middle, plain, with six handles. ${kin.first} has put a flower on it, out of a jar, still dripping.`,
              { not: ["set.off"] },
            ),
            is(`The radio is still on. There is a clean space on the floor, the shape of a box.`, {
              any: ["set.off"],
            }),
          ],
        },
        {
          id: "wake",
          name: "The end of the wake",
          placeKey: wake,
          open: { all: ["kin.meet"] },
          why: `They have been drinking to ${dead.name} here since Sunday, and ${mate.name} has not gone home.`,
          now: [
            is(
              `Paper flowers, a banner with one end down, and a photograph of ${dead.first} laughing, with a cigarette stuck in the corner of it. Most people have gone. Somebody is asleep on the cake.`,
            ),
          ],
        },
        {
          id: "garage",
          name: "Where the long car goes at night",
          placeKey: garage,
          open: { all: ["kin.meet"] },
          why: `The car that has been outside the undertaker’s goes back here, and ${crew.name} with it.`,
          now: [
            is(
              `A long dark car with its hood up, a map of ${road} pinned to a door, and a pin in the map.`,
            ),
          ],
        },
        {
          id: "grave",
          name: `${dead.first}’s village`,
          placeKey: grave,
          open: { all: ["kin.meet"] },
          why: `It is where ${dead.name} comes from, and there is a hole dug.`,
          now: [
            is(
              `A dozen houses and a field with stones in it. They have all been standing there since the morning, in their good shoes, looking down the road.`,
              { not: ["got"] },
            ),
            is(
              `Everybody is round the hole, with their hats off. The box is on two ropes. They are waiting for somebody to say something.`,
              { all: ["got"] },
            ),
          ],
        },
      ],
      steps: [
        {
          id: "kin.meet",
          what: `sit down with ${kin.first} and the box`,
          at: "parlor",
          with: "kin",
          says: `They grew up in one bed, says ${kin.first}, with their feet in each other’s faces. ${dead.first} went off to the city at sixteen and sent money every month for eleven years, and never came back, and always said that ${dead.he} would. There is a place dug, next to the grandmother. ${digger.name} has been very good. There is somebody called ${mate.name}, a friend, still at the wake. And there is a long dark car. It was there on Monday, and it is there now. ${kin.first} took them out some tea. They did not drink it.`,
          note: `${dead.name} is to be buried at home, next to the grandmother. ${digger.name} did the work, ${mate.name} was the partner, and a long dark car has been waiting outside since Monday.`,
        },
        {
          id: "lid.lifted",
          what: `have a quiet look under the lid`,
          at: "parlor",
          needs: { all: ["kin.meet"], not: ["set.off"] },
          roll: { dv: 13 },
          says: on({
            empty: `Sand. Four bags of it, laid out with some care, with a coat over them and a hat at the top. There is a note pinned to the coat, for whoever opens it. It says: “Please don’t.” It has a little drawing of a face, saying please.`,
            gold: `${dead.first} looks well, all things considered, and rather pleased. ${dead.He} is lying about four inches higher than ${dead.he} should be. Under the white satin there are bars, small ones, packed like fish. There is a card tucked in at the edge. It says: “Every month, for eleven years.”`,
            metal: `${dead.first} is lying on ${dead.his} side. Somebody has had to do it that way. All down ${dead.his} back, neck to tail, there is a ridge under the shirt, and it is warm. It is still running. On the third bone, very small, it says PROPERTY OF, and RETURN IF FOUND.`,
          }),
          note: on({
            empty: `There is nobody in the box. There is sand in it, and a coat, and a note that says “Please don’t.”`,
            gold: `The box is lined with gold.`,
            metal: `${dead.first}’s spine is still running, and has PROPERTY OF on it.`,
          }),
          hint: `Everybody has told ${kin.first} not to open the box. Nobody has told you.`,
        },
        {
          id: "bolts.counted",
          gain: "evidence",
          what: `help to try the weight of the box`,
          at: "parlor",
          needs: { all: ["kin.meet"], not: ["set.off"] },
          says: on({
            empty: `It goes up easily enough, on six handles. Then somebody stumbles, and it tips, and there is a long soft hiss inside, from one end to the other. People do not hiss. ${digger.first} coughs. ${kin.first} says that ${dead.he} always was restless.`,
            gold: `Nobody can shift it. It takes nine people, and a door. ${dead.first} was not a big ${dead.man}. ${kin.first} says that it is the good wood. When they put it down a floor tile cracks right across.`,
            metal: `It goes up well enough. Then all the lights in the room dip, and the radio goes to one long note, and somebody’s own arm gives a jump. It stops when they put it down. ${digger.first} says that it does that. It has been doing it since Sunday, every hour, like something calling.`,
          }),
          note: on({
            empty: `Something runs from end to end in the box when it is tipped.`,
            gold: `The box takes nine people to lift. ${dead.first} was not big.`,
            metal: `Something in the box sends out a signal every hour.`,
          }),
          hint: `Nobody has tried yet whether that box will go in the car.`,
        },
        {
          id: "digger.asked",
          what: `ask ${digger.first} what ${digger.he} is not telling ${kin.first}`,
          at: "parlor",
          with: "digger",
          roll: { resists: true },
          says: on({
            empty: `${digger.He} turns the radio up. “I have done four hundred and six,” says ${digger.first}. “I have only ever done two who came in by themselves and paid.” ${dead.first} owed ${crew.name} more than ${dead.he} could ever make. Dead people do not owe. It was all to be done quietly. Nobody had thought about there being a family. ${dead.first} always said that they had forgotten about ${dead.him}.`,
            gold: `It is not ${digger.his} business, ${digger.he} says, what people are buried with. ${digger.He} was asked to put in a false floor. ${digger.He} was asked by somebody who cried so hard that ${digger.he} did it at cost. Then somebody else came by on Monday, and asked how much a box like that ought to weigh.`,
            metal: `Somebody rang within the hour, ${digger.first} says. They had a very sympathetic voice. They wanted twenty minutes alone with ${dead.him}, and offered to pay for a nicer box. “They wanted me to call it a collection,” ${digger.he} says. ${digger.He} has not left the room since.`,
          }),
          note: on({
            empty: `${dead.first} paid ${digger.first} to bury some sand, so as not to owe ${crew.name} anything.`,
            gold: `There is a false floor in the box, and somebody has been asking what it weighs.`,
            metal: `Somebody wants twenty minutes alone with ${dead.first}, and calls it a collection.`,
          }),
          hint: `${digger.name} has shut the lid ${digger.self}, and has a good deal to say about not lifting it.`,
        },
        {
          id: "mate.asked",
          what: `drink to ${dead.first} with ${mate.first}`,
          at: "wake",
          with: "mate",
          says: on({
            empty: `“To ${dead.first},” says ${mate.first}, “the absolute worst.” ${mate.He} drinks it. Nine jobs. ${mate.He} had to hear it from a barman. And then last night the phone rang, and nobody spoke, and there was a loudspeaker behind it, giving out buses. ${mate.first} holds up ${dead.first}’s photograph. “You never could keep your mouth shut when you were sorry,” ${mate.he} tells it.`,
            gold: `There was a share for each of them. ${dead.first} never got to spend ${dead.his}. ${mate.first} thought about it for all of one night. Then ${mate.he} bought some white satin. “${dead.He} sent it home every month,” says ${mate.first}. “I’m only sending the rest.” ${mate.He} was careful. But ${mate.he} did have to ask somebody to help ${mate.him} carry it.`,
            metal: `${mate.first} turns round, and lifts ${mate.his} hair. There is the top of a ridge there, just the same. They got them together, on a plan, so much a month. Nobody reads the end of a thing like that. ${mate.first} has read it now. It says that in the event of death the equipment is to be returned in working order, within seven days, at the family’s expense.`,
          }),
          note: on({
            empty: `Somebody rang ${mate.first} last night from a bus station, and did not speak. ${mate.He} is sure that it was ${dead.first}.`,
            gold: `${mate.first} hid ${dead.first}’s share of their last job in the box, for the family.`,
            metal: `${dead.first} and ${mate.first} got their spines on a plan. They have to go back within seven days of a death.`,
          }),
          hint: `${mate.name} did nine jobs with ${dead.first}, and is still at the wake.`,
        },
        {
          id: "car.seen",
          what: `see what ${crew.name} are up to with that map`,
          at: "garage",
          roll: { dv: 15 },
          sets: ["car.known"],
          says:
            on({
              empty: `They have a bet on. It is about whether ${dead.first} is in there. ${crew.boss.first} is holding the money. Half of them went to the wake and cried, and feel stupid about it. They mean to open it in front of everybody, at the grave, and see who looks surprised.`,
              gold: `Somebody is doing a sum on the back of a door. What a box weighs. What ${dead.first} weighed. What is left, by what gold goes for. ${crew.boss.first} goes over it with a finger, and then goes over it again, and sits down.`,
              metal: `They have a little screen with a dot on it. The dot is at the undertaker’s, and it winks. They have been told to wait for the country, where there is nobody to be upset by it. One of them is sharpening something, and asks if it has to be done before the hymn or after.`,
            }) +
            ` They all go in for noodles, and leave the hood up. A car like that has a great many wires.`,
          note:
            on({
              empty: `${crew.Name} are going to open the box at the graveside, to see if ${dead.first} is in it.`,
              gold: `${crew.Name} have worked out from the weight that there is gold in the box.`,
              metal: `${crew.Name} can follow ${dead.first}’s spine on a screen, and mean to take it in the country.`,
            }) + ` Half of them will be coming on foot now.`,
          hint: `The long dark car goes back to a garage at night, and so does everybody in it.`,
        },
        {
          id: "set.off",
          what: `put the box in the car, and take ${dead.first} home`,
          at: "parlor",
          needs: { all: ["trail"], not: ["end"] },
          says: `It is a long drive by ${road}. ${kin.first} sits in front with the sandwiches on ${kin.his} knees and points things out to the box over ${kin.his} shoulder: that was the school, that was where you fell in. Behind them, a good way back, there is a pair of lights that does not come any nearer.`,
          note: `You have brought the box as far as the village. Everybody is waiting at the grave.`,
          hint: `Whatever is in that box, it is still a long drive by ${road}. It can start whenever you are ready.`,
        },
        ...on<StoryStep[]>({
          empty: [
            {
              id: "dead.rung",
              what: `have ${mate.first} ring that bus station back`,
              at: "wake",
              with: "mate",
              needs: { all: ["mate.asked"], not: ["end"] },
              roll: { dv: 15 },
              says: `It rings for a long time. A cleaner picks it up. Yes, there is somebody, in a hat. There is a noise of somebody trying to get out of a door quietly. “Eleven years,” ${mate.first} shouts, so that the cleaner has to hold it away. “They’ve dug you a place next to your gran!” There is a silence. Then somebody says, very small: “They kept it?”`,
              note: `${dead.first} is alive, and knows now that the family is waiting.`,
            },
          ],
          gold: [],
          metal: [
            {
              id: "spine.quiet",
              what: `have ${mate.first} show you how to shut the thing up`,
              at: "wake",
              with: "mate",
              needs: { any: ["mate.asked"], all: ["kin.meet"], not: ["end"] },
              roll: { dv: 15 },
              sets: ["car.known"],
              says: `There is a place just under the skull, about the size of a button. They found it by accident, says ${mate.first}, on a dance floor. You press it, and count to ten, and it thinks that it is in a drawer. ${mate.He} comes along to the parlor to do it ${mate.self}. ${mate.He} says something in ${dead.first}’s ear while ${mate.he} is there.`,
              note: `The spine has stopped calling. Some of ${crew.name} will be looking for it in the wrong place.`,
            },
          ],
        }),
        {
          id: "end.back",
          what: `go back down the road on foot, in the dark, and bring the box home`,
          at: "garage",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It is a bad night’s work. They are seen, and chased, and the box goes down a bank on its own with all of them running after it. But it gets there.`,
          },
          says: `It is in the garage, on two trestles, and they have not made up their minds who is going to do it. Everybody has gone outside to argue. ${kin.first} takes one end by ${kin.self}. The rest of the village has walked eleven miles, in good shoes, to take the other.`,
          note: `You got the box back, and took it to the village.`,
          hint: `They will have taken the box back to where they keep the car.`,
        },
        {
          id: "bury.true",
          what: on({
            empty: `tell ${kin.first} what is in the box`,
            gold: `show ${kin.first} what is under the lining`,
            metal: `bury ${dead.first} whole, spine and all`,
          }),
          at: "grave",
          with: "kin",
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            empty: `${kin.first} looks at the box, and at the player. ${kin.He} takes the lid off, there, in front of them all. ${kin.He} looks at the hat for some time. Then ${kin.he} starts to laugh, and cannot stop, and it goes right round the grave from one to the next, until the priest has to sit down.`,
            gold: `${kin.first} does not understand it at first. Then ${kin.he} reads the card. ${kin.He} puts the satin back, and smooths it. They have never needed very much, ${kin.he} says. They would rather have had a visit.`,
            metal: `They let ${dead.him} down slowly, on ${dead.his} side, the way that ${dead.he} used to sleep. Everybody puts in a handful. For a while you can feel it through your boots, very faint, once an hour. Then they put the stone on.`,
          }),
          ends: "true",
        },
        {
          id: "bury.shut",
          what: on({
            empty: `let them bury the sand`,
            gold: `take the gold out before anybody sees it`,
            metal: `give the makers their spine, and bury the rest`,
          }),
          at: "grave",
          needs: { all: ["got"] },
          final: true,
          says: on({
            empty: `They sing. Somebody reads a letter that ${dead.first} wrote home when ${dead.he} was seventeen, about how tall the buildings are. ${kin.first} throws in the first handful. It lands on the lid, and there is a small dry hiss, like somebody trying not to laugh.`,
            gold: `It takes one night and a great many trips. In the morning it goes up on six handles as light as you like. ${kin.first} says that the country air must be good for ${dead.him}.`,
            metal: `Somebody comes for it with a cool bag, and is as quick as they can be. ${kin.first} is told that it was a formality. ${dead.first} lies flat now. ${dead.He} looks, somehow, as if ${dead.he} were trying to sit up.`,
          }),
          ends: "shut",
        },
      ],
      events: [
        {
          id: "end",
          at: "grave",
          when: { all: ["set.off"], not: ["end.back"] },
          is:
            `They have got as far as the ropes when the long dark car comes over the hill. ${crew.how} ${crew.boss.name} takes off ${crew.boss.his} hat to the priest. ` +
            on({
              empty: `“We’d just like to see ${dead.him},” ${crew.boss.he} says. “One last time. If it’s all the same to you.” ${kin.first} has stepped up on to the lid, spade and all.`,
              gold: `“Lovely box,” ${crew.boss.he} says. “Heavy, is it?” Behind ${crew.boss.him} somebody has put down a wreath, and there was a crowbar in it.`,
              metal: `“This won’t take twenty minutes,” ${crew.boss.he} says, and opens the bag. “If the family would like to go and have a sandwich.” Nobody moves. ${kin.first} says that there is a child here.`,
            }),
          threat: { who: "crew.1", over: `keeping them from the box` },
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
              .map((w) => ({ ...w, when: { not: ["car.known"] } })),
          ],
          wants: truth === "metal" ? "rob" : "kill",
          crowd: "few",
          at: "grave",
          beside: [{ who: "kin" }],
          plan: {
            as: { kin: "bruiser" },
            goal: [
              on<PlannedGoal>({
                empty: {
                  kind: "hold",
                  rounds: 5,
                  says: "Keep them off the box until they give it up",
                  met: `It was the grandmothers, in the end. There were eleven of them, and they had brought their sticks. Nobody ever did get to see what was in it.`,
                },
                gold: {
                  kind: "catch",
                  who: "crew.1",
                  says: `Do not let ${crew.boss.first} get back to the car with what ${crew.boss.he} has got`,
                  met: `${crew.boss.first} had got one bar out, and would not let go of it, and that was what slowed ${crew.boss.him} down.`,
                  missed: `${crew.boss.first} got away with one bar, and will be telling people about the others.`,
                },
                metal: {
                  kind: "hold",
                  rounds: 5,
                  says: `Keep them off ${dead.first}`,
                  met: `They had come a long way from anybody who would have backed them up. They looked at the spades, and at the field, and at how much room there was in it.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "true",
          title: on({
            empty: "Please Don’t",
            gold: "They would rather have had a visit",
            metal: "Once an hour",
          }),
          over: on({
            empty: `They know that there is nobody in it.`,
            gold: `The family has all of it.`,
            metal: `${dead.first} is buried, and in one piece.`,
          }),
          after: on({
            empty: [
              is(`They filled in the grave anyway. It has a stone on it: ${dead.name}, BACK SOON.`),
              is(
                `Somebody in a hat got off the last bus on the Thursday, and stood at the end of the road for an hour. ${kin.first} went down with a sandwich.`,
                { all: ["dead.rung"] },
              ),
            ],
            gold: [
              is(
                `They have a school now, with a bus. It has ${dead.first}’s name on it, and a very small picture of a fish.`,
              ),
              is(
                `${mate.first} went up for the opening, and has not come back. ${mate.He} teaches sums.`,
              ),
            ],
            metal: [
              is(
                `The makers wrote to say that the equipment was overdue. ${kin.first} wrote back. ${kin.He} said that they could come and ask ${dead.him} for it.`,
              ),
              is(
                `${mate.first} has moved up there. ${mate.He} says that ${mate.he} would like it to be a long way to come, when it is ${mate.his} turn.`,
              ),
            ],
          }),
          pay: share(1, `${kin.first} paid all of it, in fives, and put a sandwich in with them.`),
          broker: 2,
          keeps: [
            { who: "kin", by: 5, is: `Took ${dead.first} home with you.` },
            {
              when: { all: ["mate.asked"] },
              who: "mate",
              by: 3,
              is: `Ran with ${dead.first}. You drank to it.`,
            },
            {
              when: { all: ["digger.asked"] },
              who: "digger",
              by: 1,
              is: "Undertaker. Keeps the radio on.",
            },
          ],
          news: on({
            empty: [
              {
                headline: "Funeral held for four bags of sand",
                deck: "Mourners in a village outside the city are said to have been in tears, and to have needed a lie down.",
              },
            ],
            gold: [
              {
                headline: "Village gets school, and will not say how",
                deck: "“A cousin sent it,” says a spokesperson with a spade.",
              },
            ],
            metal: [
              {
                headline: "“Come and ask for it”",
                deck: "A maker of chrome has given up its claim to a spine in a field. Others on the same plan have begun to read to the end.",
              },
            ],
          }),
        },
        {
          id: "shut",
          title: on({
            empty: "How tall the buildings are",
            gold: "The country air",
            metal: "A formality",
          }),
          over: on({
            empty: `They buried a box of sand, and it was a lovely service.`,
            gold: `You have the gold, and they have ${dead.first}.`,
            metal: `The makers have the spine.`,
          }),
          after: on({
            empty: [
              is(
                `Somebody puts flowers on it every month, by post, with no name. They come in a different hat every time, says ${kin.first}, and laughs, and does not know why.`,
              ),
            ],
            gold: [
              is(
                `${mate.first} rang the village to ask if the school was nice. They did not know what ${mate.he} meant. ${mate.He} is very quiet now, and has been asking what you drive.`,
              ),
            ],
            metal: [
              is(
                `It is in somebody else’s back by now, on a plan, so much a month. ${kin.first} still writes to say thank you.`,
              ),
            ],
          }),
          pay: on({
            empty: share(
              1,
              `${kin.first} paid all of it, in fives, and put a sandwich in with them.`,
            ),
            gold: share(2.5, `${kin.first} paid all of it, in fives. The rest you know about.`),
            metal: share(
              1.75,
              `${kin.first} paid, in fives, and so did the makers, for the inconvenience.`,
            ),
          }),
          broker: on({ empty: 1, gold: 0, metal: 0 }),
          keeps: [
            { who: "kin", by: 3, is: `Took ${dead.first} home with you.` },
            ...those(
              truth === "gold" && {
                who: "mate",
                by: -5,
                is: "It weighed less when they buried it.",
              },
            ),
          ],
        },
        {
          id: "late",
          title: "Filled with rain",
          over: `Nobody ever came.`,
          after: [
            is(
              `They buried a photograph in the end, and a pair of boots. ${digger.first} still has a box in the back that nobody has asked for. The radio is on.`,
            ),
          ],
          pay: nothing,
          broker: -2,
          keeps: [{ who: "kin", by: -3, is: "We all stood there." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
