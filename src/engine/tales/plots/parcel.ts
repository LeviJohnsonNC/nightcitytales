/** A courier who set off with something and never arrived. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, type Plot, type Where } from "../tale";

type Truth = "sold" | "opened" | "empty";

export const PARCEL: Plot = {
  id: "parcel",
  truths: ["sold", "opened", "empty"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const owner = d.who("owner", { as: d.pick(["shopkeeper", "suit", "rich"] as const) });
    const rider = d.who("rider", { as: "courier" });
    const desk = d.who("desk", { as: "office" });
    const nurse = d.who("nurse", { as: "nurse" });
    const crew = d.crew(["tygers", "maelstrom", "valentinos", "scavs", "glass"]);
    const meet = d.place("shop");
    const depot = d.place("stores");
    const street = d.place("market");
    const end = d.place(on({ sold: "clinic", opened: "clinic", empty: "village" } as const));
    const inside = on({
      sold: "an old hand-wound watch and eleven letters",
      opened: "a heart, in a cold box, with somebody’s name on it",
      empty: "a brick, wrapped in a good towel",
    });
    return {
      title: d.pick(["Signed For", "Last Mile", "Handle With Care"]),
      crew,
      mid: ["desk.route", "street.saw", "bike.found", "owner.pressed"],
      main: ["end", "end.back"],
      left: `${rider.first}’s number was given to somebody else by the end of the week. The box was never signed for.`,
      gift: {
        asks: "You’re after the courier too? Tell me the client can’t hear us.",
        says: on({
          sold: `They have used that courier office. Twice now a rider of theirs has been robbed on a road that nobody but the desk knew about.`,
          opened: `They know a nurse who says there is somebody on a ward who was promised a thing on Tuesday, and that the thing was stolen on the way, and not the first time either.`,
          empty: `They sold ${owner.first} an insurance policy once, or knew the person who did. It was for a great deal more than the shop is worth.`,
        }),
        note: on({
          sold: `The courier office has lost riders before, always on roads only the desk knew.`,
          opened: `Somebody on a ward has been waiting for a thing that was stolen on the way.`,
          empty: `${owner.first} has a very large insurance policy.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "somebody who has lost a box, and is being very calm about it",
        client: owner,
        org: "a private customer",
        pitch: `“A box went out by courier on Monday. Shoe box, sealed, signed for. The courier is one ${rider.name}, nine years on a bike, never lost so much as a hat. The box didn’t arrive. Neither did ${rider.first}. ${owner.name} wants it back, unopened, and would rather not say what’s in it, and says so twice. ${d.pays}, on delivery.”`,
        ask: `Find ${rider.name}, and bring ${owner.name} the box, unopened`,
        risk: `Whoever stops couriers for a living. Round there that is ${crew.name}.`,
        spot: "meet",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: on({
            sold: `You have the box, and ${rider.first}. Decide who gets what.`,
            opened: `You have the box. ${owner.first} is waiting for it, and so is somebody else.`,
            empty: `You have ${rider.first}, and you know what was in the box. Decide what to do about it.`,
          }),
        },
        { when: { all: ["trail"] }, is: `You know where ${rider.first} ended up. Go there.` },
        {
          when: { all: ["owner.asks"] },
          is: `Find out how far ${rider.first} got on Monday, and who was waiting.`,
        },
        { is: `${owner.name} would like a word about a box.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [2, ["desk.route", "street.saw", "bike.found", "owner.pressed", "knows.friend"]],
          },
          note: on({
            sold: `Put together: ${rider.first} was sold by somebody at the courier office, got away hurt, and is lying up in a clinic under another name.`,
            opened: `Put together: nobody robbed ${rider.first}. ${rider.He} opened the box, turned round, and took it to a clinic.`,
            empty: `Put together: ${crew.name} have ${rider.first}, and are very angry about something. They are keeping ${rider.him} out among the containers.`,
          }),
        },
      ],
      people: [
        owner.plays({
          card: "Lost a box",
          is: `the customer: well off, well mannered, and holding a delivery slip like a winning ticket`,
          wants: "the box, and no conversation about the box",
          nerve: "hard",
          front: [
            {
              when: { any: ["owner.pressed"] },
              is: on({
                sold: `${owner.He} has told somebody at last, and looks ten years younger and very embarrassed.`,
                opened: `${owner.He} has stopped being polite and started being reasonable, which is worse.`,
                empty: `${owner.He} keeps saying that nobody was meant to be hurt.`,
              }),
            },
            {
              is: on({
                sold: `${owner.He} goes red when the box is mentioned, and says it is “only of sentimental value”, and is offering a great deal for it.`,
                opened: `${owner.He} asks how long it has been, in hours, and writes the answer down. ${owner.He} says it has to be kept cold, and then says that it does not matter.`,
                empty: `${owner.He} asks a good deal about the box and nothing about ${rider.first}. The insurance form is already on the desk, filled in, with Monday’s date.`,
              }),
            },
          ],
          where: [{ spot: "meet" }],
          phone: { all: ["owner.asks"] },
        }),
        rider.plays({
          card: "Nine years on a bike",
          is: `the courier: all elbows and calf muscle, a cracked helmet, and very firm views about signatures`,
          wants: on({
            sold: "the box delivered, and then to sleep",
            opened: "it to have been the right thing, and to be told so",
            empty: "to know what was worth it",
          }),
          front: [
            {
              is: on({
                sold: `${rider.He} has the box under the blanket with both arms round it, and wants to see the slip before anything else.`,
                opened: `${rider.He} is sitting outside a door with ${rider.his} hands between ${rider.his} knees, and says straight away that ${rider.he} opened it, and that ${rider.he} would do it again.`,
                empty: `${rider.He} has a black eye and is laughing. It was a brick, ${rider.he} says. Nine years. It was a brick.`,
              }),
            },
          ],
          where: on<Where>({
            sold: [
              {
                when: { all: ["got"] },
                spot: "with",
                as: `Gray in the face, one arm strapped, with a box under the other`,
              },
              {
                when: { all: ["trail"] },
                spot: "end",
                as: "In the last bed, under somebody else’s name",
              },
            ],
            opened: [
              {
                when: { all: ["trail"] },
                spot: "end",
                as: "On a plastic chair outside a door with a light over it",
              },
            ],
            empty: [
              { when: { all: ["got"] }, spot: "with", as: "Limping, and still wearing the helmet" },
              {
                when: { all: ["trail"] },
                spot: "end",
                as: "Tied to a camp chair, wearing a cycle helmet",
              },
            ],
          }),
        }),
        desk.plays({
          card: "Runs the courier office",
          is: `the dispatcher: a headset, six screens, a bowl of hard sweets, and a map with every rider on it as a colored dot`,
          wants: on({
            sold: "this to be nobody’s fault by Friday",
            opened: "to have a rider back, and to be told which side of this to be on",
            empty: "to be paid for the bike",
          }),
          front: [
            {
              is: on({
                sold: `${desk.He} says ${rider.first} always was careless, which nobody else has said. There is a new watch on ${desk.his} wrist, and ${desk.he} keeps a sleeve over it.`,
                opened: `${desk.He} says that ${rider.first} rang in on Monday and asked a strange question, and then says that it was nothing.`,
                empty: `${desk.He} says that this customer has sent four boxes in a year, and that three of them went missing, and that ${desk.he} is only saying.`,
              }),
            },
          ],
          where: [{ spot: "depot" }],
          phone: { any: ["desk.route"] },
        }),
        nurse.plays({
          card: "Saw it, on the way to work",
          is: `a nurse on the way off a night shift, who eats breakfast at the same counter every morning and sees everybody go by`,
          wants: "breakfast, and a straight answer, in that order",
          nerve: "soft",
          front: [
            {
              is: `${nurse.He} stirs, and looks at the player’s hands and shoes and eyes, one after another, as if somebody were going to ask ${nurse.him} later.`,
            },
          ],
          where: [
            { spot: "street", as: "On the end stool, still in uniform, with a bowl of something" },
          ],
        }),
        ...crew.people(
          [
            {
              when: { all: [truth === "empty" ? "trail" : "end"], not: ["got"] },
              spot: "end",
              ...(truth === "empty" && {
                as: "Round a drum fire, with a shoe box on an upturned crate",
              }),
            },
          ],
          on({
            sold: "what they paid the desk for",
            opened: "to bring the box back to the customer who pays them by the month",
            empty: "somebody to explain the brick",
          }),
          on({
            sold: `${crew.boss.He} says that it is only a box, and that nobody in here needs to be woken up.`,
            opened: `${crew.boss.He} says that there is a great deal of money going bad in there, by the minute.`,
            empty: `${crew.boss.He} has the brick in one hand, and wants to know if the player thinks it is funny.`,
          }),
        ),
      ],
      spots: [
        {
          id: "meet",
          name: `${owner.first}’s`,
          placeKey: meet,
          why: `${owner.name} is here, and is paying.`,
          now: [
            is(
              `A back room behind the counter, with a good chair, a bad chair, and the bad one put out for visitors. The delivery slip is on the desk under a paperweight.`,
            ),
          ],
        },
        {
          id: "depot",
          name: "The courier office",
          placeKey: depot,
          room: d.room("the courier office", "office", ["desk", "computers", "bike", "lockers"]),
          open: { all: ["owner.asks"] },
          why: `${rider.first} rode out of here on Monday with the box.`,
          now: [
            is(
              `Bikes on hooks, wet gloves on a pipe, and a wall of lockers with names on them. Somebody has put a paper cup with a flower in it on top of ${rider.first}’s.`,
            ),
          ],
        },
        {
          id: "street",
          name: "Halfway along the route",
          placeKey: street,
          open: { all: ["owner.asks"] },
          why: `${rider.first} went this way every day at the same time.`,
          now: [
            is(
              `Steam, stalls and a hundred people having breakfast. ${rider.first} came through every morning at twenty to eight, ringing a bell. It is what people here set their clocks by, and nobody has got up on time since.`,
            ),
          ],
        },
        {
          id: "end",
          name: on({ sold: "The clinic", opened: "The clinic", empty: "Out among the containers" }),
          placeKey: end,
          ...(truth === "empty" && {
            ground: {
              at: "containers",
              light: "lamps",
              things: ["fire", "crates", "drums", "scrap"],
            },
          }),
          open: { all: ["trail"] },
          why: on({
            sold: `${rider.first} is here, under another name.`,
            opened: `${rider.first} brought the box here instead.`,
            empty: `${crew.Name} have ${rider.first} here.`,
          }),
          now: on({
            sold: [
              is(
                `A ward for six with nine people in it. The bed at the end has a curtain round it and a bicycle helmet hanging off the drip stand.`,
              ),
            ],
            opened: [
              is(
                `A corridor that smells of floor polish. There is a door at the end with a light over it, and the light is on. A shoe box stands open on a chair, with melted ice in it.`,
              ),
            ],
            empty: [
              is(
                `Containers in rows, washing between them, and a drum fire. A bicycle has been hung from a crane hook by its front wheel, high up, where everybody can see it.`,
              ),
            ],
          }),
        },
      ],
      steps: [
        {
          id: "owner.asks",
          what: `hear about the box from ${owner.first}`,
          at: "meet",
          with: "owner",
          says: `It is about so big, sealed with red tape. ${rider.first} signed for it at seven on Monday morning, and ought to have been across the city by half past eight. ${owner.He} has used the same office for years. No, ${owner.he} would rather not say what is in it. It must not be opened. ${owner.He} says that again on the way to the door.`,
          note: `${rider.name} left with the box at seven on Monday from the courier office, and goes through the market at twenty to eight. ${owner.first} will not say what is in it.`,
        },
        {
          id: "desk.route",
          what: `get ${desk.first} to say who knew the route`,
          at: "depot",
          with: "desk",
          roll: { resists: true },
          says: on({
            sold: `Nobody. Only ${rider.first}, and the desk. ${desk.first} hears it as ${desk.he} says it. Then it comes in a rush: ${desk.he} did not think they would hurt anybody, they never have before. They wait at the lights with a rope. The rider is only meant to fall off. ${rider.first} got up again, and rode off with one arm hanging. There is a clinic ${rider.he} uses, because it does not ask.`,
            opened: `${rider.first} rang in at ten to eight. ${rider.He} asked what the office does if a box is ticking. ${desk.first} said, is it ticking? No, ${rider.he} said, it’s dripping. Then ${rider.he} asked whether a contract counts if you have seen what is inside. ${desk.first} has the last dot on the map: it goes round in a circle for a while, and then straight to a clinic as fast as anybody has ever ridden.`,
            empty: `Everybody. ${owner.first} rang up and had it changed, twice, and wanted it said over the open channel, street by street. ${desk.first} has it recorded. ${desk.He} thought at the time that it was a stupid thing to do with a valuable box. Half the city could have been listening. ${crew.Name} always are.`,
          }),
          note: on({
            sold: `${desk.first} has been selling riders’ routes. ${rider.first} got away with a broken arm, to a clinic that does not ask.`,
            opened: `${rider.first} rang to say that the box was dripping. Then ${rider.he} rode straight to a clinic.`,
            empty: `${owner.first} had the route read out over the open channel, street by street. Anybody could have heard it.`,
          }),
          hint: `Somebody at the courier office watched ${rider.first}’s dot on the map on Monday.`,
        },
        {
          id: "street.saw",
          what: `ask who saw ${rider.first} go by on Monday`,
          at: "street",
          with: "nurse",
          roll: { resists: true },
          says: on({
            sold: `“${rider.first}? Came off at the lights,” says ${nurse.first}. A rope, and ${crew.name} standing round looking at the sky. ${rider.He} got up, which surprised them. It was the collarbone, by the way ${rider.he} was riding. ${nurse.He} knows where they take collarbones round here without a card.`,
            opened: `${nurse.first} puts the spoon down. ${rider.He} stopped, right there, and opened a box on the wet curb, and sat back on ${rider.his} heels. ${nurse.first} went over, because of the ice. ${nurse.He} knows what that sort of box is. ${nurse.He} did not say anything. ${nurse.He} only told ${rider.him} which clinic had somebody waiting.`,
            empty: `${crew.Name}, says ${nurse.first}, at the lights, with a rope. They opened it right there on the hood of a car. And then nobody said anything for about a minute. “I’ve seen people get bad news,” ${nurse.first} says. “It was like that.” They took ${rider.first} along with them, out toward the containers, bicycle and all.`,
          }),
          note: on({
            sold: `${crew.Name} had a rope across the road. ${rider.first} got up and rode off, to a clinic that takes people without a card.`,
            opened: `${rider.first} stopped and opened the box ${rider.self}, and ${nurse.name} told ${rider.him} which clinic to take it to.`,
            empty: `${crew.Name} stopped ${rider.first}, opened the box, did not like what they saw, and took ${rider.him} out toward the containers.`,
          }),
          hint: `People at the market set their clocks by ${rider.first}. One of them saw what happened on Monday.`,
        },
        {
          id: "bike.found",
          gain: "evidence",
          what: "go over the road at the lights, a yard at a time",
          at: "street",
          roll: { dv: 13 },
          says: on({
            sold: `There is a groove in the lamp post, at the height of a rider’s chest, where a rope has been tied and pulled tight. It is not the first groove. Under a grating there is a strip of red tape, still stuck down on itself. The box was not opened here.`,
            opened: `No rope marks, no glass, nobody’s blood. Red tape, cut clean with a knife by somebody taking care, and a puddle that did not dry the way water does. A cold pack has rolled under a stall. The label says how many hours it is good for, and somebody has written a blood group on it.`,
            empty: `The tape was torn off here, and by somebody in a hurry. In the gutter there is a good deal of red dust, and a crumb of something baked. It is brick. Whoever packed the box had wrapped it up in a very nice towel, and that is in the gutter too, with ${owner.first}’s own laundry mark on it.`,
          }),
          note: on({
            sold: `A rope has been tied across this road more than once. The box was not opened here.`,
            opened: `Somebody opened the box here, carefully. It had been packed in ice, with a blood group on the label.`,
            empty: `The box was torn open here. There was a brick in it, in one of ${owner.first}’s own towels.`,
          }),
          hint: `Nobody has had a proper look at the road where ${rider.first} was last seen.`,
        },
        {
          id: "owner.pressed",
          what: `make ${owner.first} say what is in the box`,
          with: "owner",
          needs: { any: ["desk.route", "street.saw", "bike.found"] },
          roll: { resists: true },
          says: on({
            sold: `Letters. There are eleven of them, and an old watch, and they are from somebody ${owner.he} was not married to. The person at the other end of the city is that somebody’s daughter, who never knew. ${owner.He} is seventy-one next month, or feels it. ${owner.He} would like ${rider.first} to be all right as well. ${owner.He} ought to have said that first.`,
            opened: `“It was bought and paid for,” says ${owner.first}. There is a list, and people wait on it for years, and there are ways round lists. ${owner.His} own heart is not good. Somebody told ${owner.him} not to ask whose name was on the box. ${owner.He} did not ask. ${owner.He} is telling the player that ${owner.he} did not ask.`,
            empty: `“Nothing,” says ${owner.first} in the end, and sits down in the bad chair. The shop has lost money for six years. The insurance pays on theft, with a witness. All that was needed was somebody to be robbed in front of people. They always let the riders go. They always have before.`,
          }),
          note: on({
            sold: `The box has an old watch and eleven letters in it. They are for somebody’s daughter, who does not know.`,
            opened: `The box has a heart in it, bought from somebody who steals them. It was meant for ${owner.first}.`,
            empty: `There was never anything in the box. ${owner.first} wanted it stolen, for the insurance.`,
          }),
        },
        ...on<StoryStep[]>({
          sold: [
            {
              id: "rider.moves",
              what: `have ${nurse.first} wheel ${rider.first} out with the laundry before anybody comes for ${rider.him}`,
              at: "street",
              with: "nurse",
              needs: { all: ["trail"], not: ["end"] },
              roll: { dv: 15 },
              sets: ["end.back"],
              says: `Under a heap of other people’s sheets, with the box on ${rider.his} chest, past two people in the lobby who are asking the desk about a cyclist. ${rider.He} does not make a sound. ${rider.He} says afterward that it was the best-ridden route of ${rider.his} life.`,
              note: `You took ${rider.first} and the box out under their noses, in a laundry cart.`,
            },
          ],
          opened: [
            {
              id: "child.seen",
              what: "look through the window in the door",
              at: "end",
              says: `There is a woman of twenty or so in there, gray as the sheet, with a book open on her chest, asleep. The name on the end of the bed is the name on the box. Somebody has brought her a balloon. The doctor in the corridor says that they can have it in her in an hour, if somebody would tell them that it is theirs to use.`,
              note: `The name on the box is the name on a bed in there. It was stolen from her.`,
            },
          ],
          empty: [
            {
              id: "rider.bought",
              what: `offer ${crew.boss.first} the truth about the brick, for ${rider.first}`,
              at: "end",
              with: "crew.1",
              needs: {
                all: ["end"],
                any: ["owner.pressed", "desk.route", "bike.found"],
                not: ["got"],
              },
              roll: { resists: true },
              sets: ["end.back"],
              says: `${crew.boss.He} listens to it all with ${crew.boss.his} head on one side. Used, ${crew.boss.he} says. Four times. As somebody’s robbers. Then ${crew.boss.he} starts to laugh, and cannot stop, and cuts the tape off ${rider.first}’s wrists ${crew.boss.self}. The bicycle comes down as well.`,
              note: `${crew.Name} let ${rider.first} go, and know whom to be angry with.`,
            },
          ],
        }),
        {
          id: "end.back",
          what: `go in again after ${rider.first} and the box, when they think it is over`,
          at: "end",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It goes wrong halfway, and somebody’s nose is broken in the dark, and it may well be the player’s. But they come out with what they went in for.`,
          },
          says: `People who have just won something do not look behind them. ${rider.first} and the box are both out before anybody has finished telling the story.`,
          note: `You went back for ${rider.first} and the box, and got them.`,
          hint: `Whoever chased you off thinks that you have gone home.`,
        },
        {
          id: "give.owner",
          what: on({
            sold: `bring ${owner.first} the box, unopened, and ${rider.first} with it`,
            opened: `bring ${owner.first} what ${owner.he} paid for`,
            empty: `bring ${rider.first} back, and let ${owner.first} have the insurance money`,
          }),
          at: "meet",
          with: "owner",
          needs: {
            all: ["got"],
            ...(truth === "empty" && { any: ["owner.pressed", "bike.found", "end"] }),
          },
          final: true,
          says: on({
            sold: `${owner.first} looks at the red tape, all the way round. Then ${owner.he} looks at ${rider.first}’s arm, and gets up, and gives ${rider.him} the good chair.`,
            opened: `${owner.He} does not touch it. ${owner.He} looks at the player, and at the box, and makes a call, and a car comes for ${owner.him} within four minutes.`,
            empty: `${owner.first} pays the player, and then pays ${rider.first}, who counts it, twice, and says that the box still has to be signed for.`,
          }),
          ends: "kept",
        },
        {
          id: "give.other",
          what: on({
            sold: `take the box across the city and finish the route`,
            opened: `tell the doctor that the heart is hers`,
            empty: `give the insurers everything there is on ${owner.first}`,
          }),
          at: on({ sold: "street", opened: "end", empty: "depot" }),
          ...(truth === "sold" && { with: "rider" }),
          needs: { all: ["got"] },
          final: true,
          says: on({
            sold: `${rider.first} insists on carrying it the last hundred yards. A woman of forty answers the door in an apron. ${rider.He} gets out the slip, and a pen on a string. “Sign here,” ${rider.he} says, and only then sits down on the step.`,
            opened: `The doctor says, “Thank you,” and is already running. The light over the door goes off and comes on again another color.`,
            empty: `It turns out that insurers have people who are nicer than anybody and never blink. They would like to hear about the other three boxes too. There is a reward. There is always a reward.`,
          }),
          ends: "right",
        },
      ],
      events: [
        {
          id: "end",
          at: "end",
          when: { all: ["trail"], not: ["end.back"] },
          is: on({
            sold: `The ward goes quiet from the door inward. ${crew.how} ${crew.boss.name} is reading the names off the ends of the beds, politely, one after another. There are three to go. In the last one ${rider.first} pulls the blanket up over the box.`,
            opened: `At the far end of the corridor the lift opens. ${crew.how} ${crew.boss.name} has a cold box under one arm, an empty one. The customer would like the thing back, ${crew.boss.he} says. ${rider.first} stands up, in front of the door with the light over it, and is plainly going to be hit.`,
            empty: `${crew.how} ${crew.boss.name} puts the brick down on the crate, gently, next to a shoe box and a very nice towel. ${crew.boss.He} says that for a week now people have been barking at ${crew.boss.him} in the street, and saying “heavy, was it?” Somebody is going to be paying for that. ${rider.first}, in the chair, says, “It was a really good knot, though.”`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              sold: `getting in the way of the last bed`,
              opened: `standing in front of that door`,
              empty: `laughing, or trying to take ${rider.first} away`,
            }),
          },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: truth === "empty" ? "beat" : "rob",
          crowd: truth === "opened" ? "empty" : "few",
          at: "end",
          beside: [{ who: "rider" }],
          plan: {
            as: { rider: "minded" },
            goal: [
              on<PlannedGoal>({
                sold: {
                  kind: "out",
                  guard: "rider",
                  says: `Get ${rider.first} and the box out of there`,
                  met: `${rider.first} is out in the street with the box under ${rider.his} good arm, and has already checked the tape.`,
                  hurt: `${rider.first} went down over the box, and never let go of it.`,
                },
                opened: {
                  kind: "hold",
                  rounds: 4,
                  guard: "rider",
                  says: "Keep them away from that door",
                  met: `Somebody in green came out, looked at the corridor, and said that security was on its way up and that would everybody please be quiet. They went.`,
                  hurt: `${rider.first} was hurt in front of the door.`,
                },
                empty: {
                  kind: "out",
                  guard: "rider",
                  says: `Get ${rider.first} out of the containers`,
                  met: `${rider.first} went back for the bicycle. There was no stopping it. They got away down the hill together, ringing the bell.`,
                  hurt: `${rider.first} was hurt getting out.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "kept",
          title: on({ sold: "Signed for", opened: "Not to ask", empty: "Theft, with a witness" }),
          over: on({
            sold: `The box is back, unopened.`,
            opened: `${owner.first} has what ${owner.he} paid for.`,
            empty: `${rider.first} is back, and the claim has gone in.`,
          }),
          after: on({
            sold: [
              is(
                `${owner.first} took the box across the city ${owner.self}, in the end, on foot. It took all day. ${owner.He} says that they talked until it got dark.`,
              ),
              is(
                `${desk.first} is looking for work. Somebody told the riders. Nobody tied a rope across anything, but ${desk.he} walks a good deal now, and looks at lamp posts.`,
                { all: ["desk.route"] },
              ),
            ],
            opened: [
              is(
                `${owner.first} is up and about, and looks very well. ${owner.He} sent flowers to a ward once, without a card. There was nobody in the bed.`,
              ),
              is(`${rider.first} handed in ${rider.his} bell.`),
            ],
            empty: [
              is(
                `The shop has new windows. ${owner.first} sends ${owner.his} parcels by a different office.`,
              ),
              is(
                `There is a brick on top of the lockers at the courier office, on a little stand. New riders have to sign for it.`,
              ),
            ],
          }),
          pay: share(
            1,
            `${owner.first} paid all of it${truth === "opened" ? ", at once, from a car" : ""}.`,
          ),
          broker: 1,
          keeps: [
            {
              who: "rider",
              by: on({ sold: 3, opened: -4, empty: 2 }),
              is: on({
                sold: "You came for the box and took me too.",
                opened: "You took it back.",
                empty: "It was a brick.",
              }),
            },
            { who: "owner", by: 2, is: "You got my box back." },
          ],
        },
        {
          id: "right",
          title: on({
            sold: "The last hundred yards",
            opened: "The name on the box",
            empty: "Four boxes",
          }),
          over: on({
            sold: `The box got where it was going.`,
            opened: `It went to the name on the box.`,
            empty: `The insurers know about the brick.`,
          }),
          after: on({
            sold: [
              is(
                `The woman in the apron rang ${owner.first} that night. Neither of them knew what to say, so they talked about the watch, which still goes.`,
              ),
              is(
                `${rider.first} rides one-handed until the spring. The market is getting up on time again.`,
              ),
            ],
            opened: [
              is(
                `She finished the book. She has sent ${rider.first} a drawing of a bicycle with a heart in the basket, and it is on ${rider.his} locker.`,
              ),
              is(`${owner.first} is back on the list, with everybody else, at the bottom of it.`),
            ],
            empty: [
              is(`${owner.first} was asked to come in and explain a towel. The shop is shut.`),
              is(
                `${rider.first} has a new bicycle, from the reward. ${rider.He} calls it the Brick.`,
              ),
            ],
          }),
          pay: on({
            sold: share(1, `${owner.first} paid all of it, and something for the arm.`),
            opened: share(
              0.25,
              `${owner.first} paid nothing. The ward passed a hat round, and would not take no for an answer.`,
            ),
            empty: share(
              1.25,
              `The insurers paid a reward, which came to more than ${owner.first} had offered.`,
            ),
          }),
          broker: on({ sold: 2, opened: -1, empty: -1 }),
          keeps: [
            {
              who: "rider",
              by: 4,
              is: on({
                sold: "You let me finish the route.",
                opened: "You stood in front of the door.",
                empty: "It was a brick.",
              }),
            },
            {
              when: { all: ["street.saw"] },
              who: "nurse",
              by: 1,
              is: "Has breakfast at the end stool.",
            },
          ],
          news: on({
            sold: [
              {
                headline: "Courier completes route in four days",
                deck: "The office calls it a record of a kind. The customer signed.",
              },
            ],
            opened: [
              {
                headline: "Stolen heart reaches the right chest",
                deck: "A clinic will not say who brought it in. It says that they came by bicycle.",
              },
            ],
            empty: [
              {
                headline: "Shopkeeper insured a brick",
                deck: "Four parcels in a year, three of them robbed, and all of them masonry.",
              },
            ],
          }),
        },
        {
          id: "late",
          title: "Return to sender",
          over: "The box never turned up.",
          after: [
            is(
              on({
                sold: `${crew.Name} got to the last bed in the end. ${rider.first} is riding again, for somebody else. There is a watch in a pawnshop window with somebody’s name on the back.`,
                opened: `The box was gone from the ward by morning, and ${owner.first} is looking very well.`,
                empty: `${rider.first} walked home on Thursday, in a cycle helmet, and will not talk about it. The claim was paid.`,
              }),
            ),
          ],
          pay: nothing,
          broker: -1,
        },
      ],
    };
  },
};
