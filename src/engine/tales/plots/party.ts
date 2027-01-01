/** Something that belongs to somebody else, at somebody else's party. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "liar" | "copy" | "person";

export const PARTY: Plot = {
  id: "party",
  truths: ["liar", "copy", "person"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const client = d.who("client", { as: "rich" });
    const host = d.who("host", { as: "rich", old: true });
    const cook = d.who("cook", { as: "cook" });
    const maker = d.who("maker", { as: "clubber", hair: "long" });
    const guard = d.who("guard", { as: "guard" });
    const crew = d.crew(["kestrel", "militech", "saka", "glass"]);
    const house = d.place("rich");
    const bar = d.place("meet");
    const studio = d.place("shop");
    const kitchen = d.place("market");
    const piece = d.pick([
      "“The Weeping Machine”",
      "“Bride with a Hundred Hands”",
      "“Sleeping Emperor”",
    ]);
    return {
      title: d.pick(["Black Tie", "Admit One", "Please Do Not Touch"]),
      crew,
      mid: ["cook.asked", "maker.asked", "guard.asked", "client.pressed", "house.cased"],
      main: ["end", "end.back"],
      left: `The party went very well. ${piece} was shown at midnight, to applause. ${host.first} has sold the next one already.`,
      gift: {
        asks: "Heard you got an invite. Got a second before you go in?",
        says: on({
          liar: `They used to hang pictures for a living. ${client.first} never owned ${piece} in ${client.his} life. ${client.He} stood in front of it once, for a whole afternoon, and had to be asked to leave.`,
          copy: `They know somebody who drove a crate out of that house in the spring, at night, to the airport. The crate was as tall as a person. The next day ${piece} was still in its place.`,
          person: `They delivered to that house once. There were a dozen crates of that gray stuff, the kind that hospitals feed people through a tube. Nobody in the house was ill.`,
        }),
        note: on({
          liar: `${client.first} has never owned ${piece}.`,
          copy: `A crate the size of ${piece} left the house in the spring.`,
          person: `Somebody in ${host.first}’s house is being fed through a tube.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a collector who has lost something, and an invitation",
        client,
        org: "a private collector",
        pitch: `“${client.name}. Money, or used to be. There’s a statue thing, life-size, half chrome, called ${piece}. It breathes. ${client.He} says that ${host.name} cheated ${client.him} out of it at cards. ${host.first}’s showing it off at a party, black tie, two hundred of the worst people you’ve ever met. ${client.first} wants it back, and has one invitation, and it’s made out to “and guest”. ${d.pays}. I’d borrow a jacket.”`,
        ask: `Get ${piece} out of ${host.name}’s house during the party`,
        risk: `${capital(crew.name)}, in evening dress, on every door.`,
        spot: "bar",
      },
      days: { most: 3, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `You are out, and nobody has stopped you. Decide who gets what you came out with.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            liar: `You know a way in, and that it was never ${client.first}’s. The party is at ${host.first}’s house.`,
            copy: `You know a way in, and that what is on show is not the real one. The party is at ${host.first}’s house.`,
            person: `You know a way in, and what it is that you are fetching. The party is at ${host.first}’s house.`,
          }),
        },
        {
          when: { all: ["client.meet"] },
          is: `Find a way of walking out of ${host.first}’s party with ${piece}.`,
        },
        {
          is: `${client.name} is waiting in a bar that ${client.he} would never normally be seen in.`,
        },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              [
                "cook.asked",
                "maker.asked",
                "guard.asked",
                "client.pressed",
                "house.cased",
                "knows.friend",
              ],
            ],
          },
          note: on({
            liar: `Put together: ${client.first} never owned it. It was made by ${maker.first}, who lent it, and cannot get it back. There is a service lift behind the kitchen.`,
            copy: `Put together: ${host.first} sold the real one in the spring and had another run up. ${host.He} would very much like it to be stolen tonight, for the insurance. There is a service lift behind the kitchen.`,
            person: `Put together: it breathes because it is somebody. ${maker.first}’s model sat for it, and was never let up again. There is a service lift behind the kitchen.`,
          }),
        },
      ],
      people: [
        client.plays({
          card: "Collects things. Hired you",
          is: `a collector in last year’s coat: exquisite, broke, lies as other people hum, and really does love beautiful things`,
          wants: `to stand in a room with ${piece}, and for nobody else to be in it`,
          nerve: "soft",
          front: [
            {
              is: on({
                liar: `${client.He} describes ${piece} perfectly, from the front. ${client.He} does not know what the back is like.`,
                copy: `${client.He} has photographs, with ${client.him} beside it, years ago. The left hand is different.`,
                person: `${client.He} says that it follows you with its eyes. ${client.He} laughs. ${client.He} says that when ${client.he} had it ${client.he} used to put a cloth over it at night.`,
              }),
            },
          ],
          where: [{ spot: "bar", as: "In a corner booth with a very small drink" }],
          phone: { all: ["client.meet"] },
        }),
        host.plays({
          card: "Giving the party",
          is: `the host: white dinner jacket, a stick with a silver head, kisses everybody, and has a little brass plate made for each thing that ${host.he} owns`,
          wants: on({
            liar: "to be envied",
            copy: "for something dreadful to happen at about midnight",
            person: "to be envied",
          }),
          nerve: "hard",
          front: [
            {
              is: on({
                liar: `${host.He} is delighted that the player likes it. ${host.He} forgets the name of whoever made it, and waves a hand.`,
                copy: `${host.He} shows people the alarm. ${host.He} shows them how easy it would be to get round. ${host.He} looks at ${host.his} watch.`,
                person: `${host.He} taps it on the cheek with the head of the stick. ${host.He} says that they last much longer than you would think.`,
              }),
            },
          ],
          where: [{ spot: "house", as: "At the top of the stairs, kissing people" }],
        }),
        cook.plays({
          card: "Doing the food for the party",
          is: `the cook for the party: two hundred covers, four hands, no sleep, and shouts at everybody and feeds them after`,
          wants: "one more pair of hands, and not to be asked to carry anything upstairs",
          front: [
            {
              is: `${cook.He} puts a knife in the player’s hand and a box of onions in front of them before saying hello.`,
            },
          ],
          where: [{ spot: "stall", as: "Buying the whole of a fish stall" }],
          phone: { any: ["cook.asked"] },
        }),
        maker.plays({
          card: "Made it",
          is: `the artist who made ${piece}: famous for one year, paint in ${maker.his} hair, and has not made anything since`,
          wants: on({
            liar: "it back",
            copy: "never to have to talk about the second one",
            person: "to be stopped, or forgiven",
          }),
          front: [
            {
              is: on({
                liar: `${maker.He} has the receipt, ${maker.he} says, it is here somewhere. It was a loan. It says LOAN on it.`,
                copy: `${maker.He} says that ${maker.he} has never repeated ${maker.self}. There is a chrome hand drying on the windowsill behind ${maker.him}.`,
                person: `${maker.He} has turned every canvas in the room to face the wall. ${maker.He} asks if it is still breathing, and does not want to be told.`,
              }),
            },
          ],
          where: [{ spot: "studio" }],
          phone: { any: ["maker.asked"] },
        }),
        guard.plays({
          card: "Stands next to it all night",
          is: `the guard who stands beside ${piece}: twenty-four, rented suit, two jobs, and told on no account to talk to the guests`,
          wants: on({
            liar: "to sit down",
            copy: "to sit down, and to know why the alarm is off",
            person: "somebody to tell them that they are not going mad",
          }),
          nerve: "soft",
          front: [
            {
              is: on({
                liar: `${guard.He} has taken one shoe off behind the pedestal.`,
                copy: `${guard.He} has been told to take ${guard.his} break at five to twelve, exactly, and to go and have it outside.`,
                person: `${guard.He} is standing with ${guard.his} back to it, and has been holding its hand.`,
              }),
            },
          ],
          where: [
            { when: { all: ["trail"] }, spot: "house", as: `On the landing, beside ${piece}` },
            {
              spot: "stall",
              as: `Having a pastry on the way to ${guard.his} second job`,
            },
          ],
        }),
        ...crew.people(
          [{ when: { all: ["trail"], not: ["got"] }, spot: "house" }],
          `nobody to leave with more than they came with`,
          `${crew.boss.He} is in evening dress, and it has been cut to make room for something. ${crew.boss.He} asks to see the player’s invitation again.`,
        ),
      ],
      spots: [
        {
          id: "bar",
          name: "The corner booth",
          placeKey: bar,
          why: `${client.name} is waiting here, with an invitation.`,
          now: [
            is(
              `${client.first} has wiped the seat with a handkerchief. The invitation is on the table, thick as a tile, with a gold edge. Somebody has put a glass down on it.`,
            ),
          ],
        },
        {
          id: "studio",
          name: `${maker.first}’s studio`,
          placeKey: studio,
          open: { all: ["client.meet"] },
          why: `${maker.name}, who made ${piece}, has a studio here.`,
          now: [
            is(
              `Plaster, chrome, good light, and dust on everything. There is a chair in the middle of the floor, on a box, with nobody in it.`,
            ),
          ],
        },
        {
          id: "stall",
          name: "Where the cook is buying",
          placeKey: kitchen,
          open: { all: ["client.meet"] },
          why: `${cook.name}, who is doing the food for the party, buys everything here.`,
          now: [
            is(
              `Crates of ice, and a list as long as an arm. The people who are going to carry the trays tonight are standing about in the wrong shoes, eating pastries.`,
            ),
          ],
        },
        {
          id: "house",
          name: `${host.first}’s house`,
          placeKey: house,
          room: d.room(
            `${host.first}’s long gallery`,
            "hotel",
            ["sculpture", "sculpture", "plants", "sofa"],
            { light: "lamps", walls: "wood", state: "kept" },
          ),
          open: { all: ["client.meet"] },
          why: `The party is here, and so is ${piece}.`,
          now: [
            is(
              `Two hundred people in black, laughing with their heads back. At the end of the long gallery, in a pool of light, there is ${piece}. Its chest goes up, and down.`,
              { all: ["trail"], not: ["got"] },
            ),
            is(
              `A white house behind a wall, with a gravel drive. Vans are bringing chairs, and flowers, and more chairs. There is a long window on the first floor with the blinds half down.`,
              { not: ["trail"] },
            ),
            is(
              `The lights are all on, and there is glass everywhere. There is a little brass plate, and nothing behind it.`,
              { all: ["got"] },
            ),
          ],
        },
      ],
      steps: [
        {
          id: "client.meet",
          what: `let ${client.first} tell it ${client.his} way`,
          at: "bar",
          with: "client",
          says: `It was at cards, and ${host.first} had something up ${host.his} sleeve, literally, on a spring. ${client.first} has not slept since. You have never seen it? Oh, my dear. It is somebody asleep, sitting up, half in chrome, and it breathes. It is by ${maker.name}. There will be two hundred people, and ${crew.name} on the doors. ${client.first} would go ${client.self}, only ${client.he} is not welcome. There will be a cook, there always is, ${cook.name} does all of ${host.first}’s parties. ${client.He} pushes the invitation across with one finger. “Bring it here,” ${client.he} says. “I’ll have a van. I’ll have borrowed a van.”`,
          note: `${piece} is on show at ${host.name}’s party. ${maker.name} made it. ${cook.name} is doing the food. You have an invitation for “and guest”.`,
        },
        {
          id: "cook.asked",
          what: `peel onions for ${cook.first}, and ask about the back of the house`,
          at: "stall",
          with: "cook",
          sets: ["way.kitchen"],
          says:
            `There is a service lift, behind the cold store, that goes all the way up to the gallery. It is for the ice swan. Nobody ever looks at who is pushing the swan. ` +
            on({
              liar: `There was a scene last month, says ${cook.first}. Somebody with paint in their hair got as far as the soup and stood on a chair and shouted “It’s mine, you crook.” It was not ${client.first}. ${cook.He} has never heard of ${client.first}.`,
              copy: `${cook.first} has been told to have everybody out of the kitchen at midnight, and to leave the back door on the latch. “On the latch,” says ${cook.first}. “With the silver out.” ${cook.He} has done nine years of parties, and has never been told that.`,
              person: `${cook.first} does not go up there. ${cook.He} was asked for something every night at six, blended, with no salt in it. ${cook.He} thought that it was for a dog. Then the spoon came back with a bit of lipstick on it, the kind they put on that thing to make it look alive.`,
            }),
          note: on({
            liar: `There is a service lift behind the cold store. Somebody with paint in their hair says that ${piece} is theirs.`,
            copy: `There is a service lift behind the cold store. ${host.first} wants the back door left open at midnight.`,
            person: `There is a service lift behind the cold store. Somebody up there is being fed with a spoon.`,
          }),
          hint: `${cook.name} does the food for all of ${host.first}’s parties, and is short of hands.`,
        },
        {
          id: "maker.asked",
          what: `ask ${maker.first} about ${piece}`,
          at: "studio",
          with: "maker",
          roll: { resists: true },
          says: on({
            liar: `${maker.He} finds the receipt. It is in a boot. LOAN, SIX WEEKS, and ${host.first}’s signature, and a date three years ago. ${maker.He} rings every month. They tell ${maker.him} that it is being cleaned. ${client.first}? Oh, ${maker.he} remembers. The one who came to the opening and cried, and asked what it would cost, and then asked what it would cost to stand there a bit longer.`,
            copy: `It was good money, ${maker.first} says. ${host.He} wanted another, just the same, and quickly, and no fuss. The real one has a scar on the left palm, where ${maker.he} dropped it. The second one does not breathe. It has a motor out of an aquarium. If you put your ear to it you can hear it bubble.`,
            person: `It was only to be for the evening. A living sculpture, everybody was doing them. Ilse sat in the chair, and ${maker.first} put the chrome on, and it was the best thing that ${maker.he} had ever done. And ${host.first} said, what would it cost to have it stay like that? ${maker.He} signed something. ${maker.He} thought that ${host.he} meant a cast. ${maker.He} has gone there twice to say something, and both times ${maker.he} had a drink, and said that it looked wonderful.`,
          }),
          note: on({
            liar: `${piece} belongs to ${maker.first}, who only lent it to ${host.first}. It has nothing to do with ${client.first}.`,
            copy: `${maker.first} made a second one. The real one has a scar on its left palm. The other has a motor out of an aquarium.`,
            person: `There is somebody inside it, called Ilse. She sat for it, and has never been let out.`,
          }),
          hint: `${maker.name} made ${piece}, and has not made anything since.`,
        },
        {
          id: "guard.asked",
          what: `get talking to ${guard.first}, over a pastry`,
          at: "stall",
          with: "guard",
          needs: { all: ["client.meet"], not: ["trail"] },
          says: on({
            liar: `${guard.first} stands next to it for nine hours. Nobody ever looks at it, ${guard.he} says. They look at each other looking at it. There is only the one who comes to the window on Thursdays, from the street, with paint in their hair, and waves. ${guard.first} has started waving back, for it.`,
            copy: `It used to be nice, says ${guard.first}. You could feel it breathing, standing there. In the spring they gave everybody the night off. Since then it has been different. It hums. And tonight ${guard.he} has to have ${guard.his} break at five to twelve, outside, and the alarm is being “tested”.`,
            person: `“Can I ask you something?” says ${guard.first}. “You’ll think that I’m cracked.” Last week ${guard.he} was dead on ${guard.his} feet and said out loud, oh God, is it only ten o’clock? And it blinked. Once. So ${guard.he} said, once for yes? And it blinked. ${guard.first} has not told anybody. ${guard.He} has not finished the pastry.`,
          }),
          note: on({
            liar: `Somebody with paint in their hair comes to look at ${piece} through the window every Thursday.`,
            copy: `${piece} has been different since the spring. Tonight the alarm will be off, and the guard outside, at midnight.`,
            person: `${piece} can blink. Once for yes.`,
          }),
          hint: `One of the people eating pastries by the fish has to stand next to ${piece} all night.`,
        },
        {
          id: "client.pressed",
          what: `ask ${client.first} what the back of it looks like`,
          at: "bar",
          with: "client",
          needs: { all: ["client.meet"], not: ["got"] },
          roll: { resists: true },
          says: on({
            liar: `${client.He} starts, beautifully, and stops. ${client.He} looks at ${client.his} drink. ${client.He} has never been allowed round the back. There was a rope. There were no cards. ${client.He} has nothing left to play cards with. “I only thought,” says ${client.first}, “that nobody there was looking at it.”`,
            copy: `There is a scar, says ${client.first} at once, on the left palm, and ${client.he} used to put ${client.his} thumb in it. ${client.He} shows the player a photograph from last month’s screamsheet, and one from ten years ago, and puts them side by side. ${client.He} looks from one to the other. “Oh,” says ${client.first}. “Oh, the old crook.”`,
            person: `${client.He} talks about the lock on the back, and the little tap. What is the tap for? ${client.first} opens ${client.his} mouth. ${client.He} had it for eleven days, before the cards. They told ${client.him} that it was for the mechanism. It came with a feeding chart. “A maintenance chart,” says ${client.first}. “They said maintenance.” ${client.He} puts down ${client.his} glass, and misses the table.`,
          }),
          note: on({
            liar: `${client.first} never owned ${piece}. ${client.He} is only in love with it.`,
            copy: `The one on show has no scar on its left palm. ${client.first} says that the real one does.`,
            person: `${piece} came with a feeding chart. ${client.first} never let ${client.self} think about why.`,
          }),
          hint: `${client.first} tells a very good story about ${piece}, and it might bear being heard again.`,
        },
        {
          id: "house.cased",
          gain: "evidence",
          what: `walk round the outside of ${host.first}’s house by daylight, looking lost`,
          at: "house",
          needs: { not: ["trail"], all: ["client.meet"] },
          roll: { dv: 15 },
          sets: ["way.garden"],
          says:
            `The gallery has doors on to the garden, and there is a gate in the wall for the gardeners with a lock that a child could do. ` +
            on({
              liar: `Somebody has written on the wall outside, quite small, in good blue paint: THIS IS NOT YOURS. It has been scrubbed off, more than once, and written up again.`,
              copy: `They are packing up in the back rooms. There are pale squares on the walls where there used to be pictures, and what is left is mostly frames. A van from the insurers is in the drive, taking photographs.`,
              person: `There is a nurse’s bicycle by the back door. A nurse comes out, not in uniform, and lights a cigarette with both hands, and stands looking up at the gallery window.`,
            }),
          note: on({
            liar: `There is a gardeners’ gate. Somebody keeps painting THIS IS NOT YOURS on the wall.`,
            copy: `There is a gardeners’ gate. ${host.first} has been selling the pictures, and has just had everything photographed by the insurers.`,
            person: `There is a gardeners’ gate. A nurse comes to the house every day, and nobody there is ill.`,
          }),
          hint: `There must be more than one way in and out of ${host.first}’s house.`,
        },
        {
          id: "go.in",
          what: `be standing beside ${piece} when it strikes midnight, and make your move`,
          at: "house",
          needs: { all: ["trail"], not: ["end", "end.back"] },
          says: `${host.name} kisses the player on both cheeks and calls them by somebody else’s name. There is a tray, and another tray. Somebody very thin explains money. The gallery is up the stairs. The crowd opens, and there is the pool of light, and ${piece} in it, and nobody else within reach. It is a minute to twelve.`,
          note: `You are at the party, beside ${piece}, and it is midnight.`,
          hint: `The party starts when you do. All it takes is a jacket.`,
        },
        ...on<StoryStep[]>({
          liar: [],
          copy: [],
          person: [
            {
              id: "guard.helps",
              what: `ask ${piece}, out loud, if it wants to leave`,
              at: "house",
              needs: { all: ["trail"], not: ["go.in", "end", "end.back"] },
              says: `It is hard to hear anything. The player stands very close, like somebody admiring the finish. Once for yes. The chest goes up and down. Then the eyes shut, tight, and stay shut, and there is a wet line down the chrome. Beside it ${guard.first} takes off ${guard.his} earpiece, and puts it in a plant.`,
              note: `She wants to leave. ${guard.first} is going to help.`,
            },
          ],
        }),
        {
          id: "end.back",
          what: `go back as the people who have come to clear up`,
          at: "house",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `Somebody shouts at the last minute, and there is a chase through a rose garden with a trolley. But the van is moving, and the doors are shut.`,
          },
          says: `At five in the morning a great house belongs to whoever has a mop. ${cook.first} gives them all aprons. They wheel ${piece} out under a tablecloth, behind the ice swan, which is mostly a puddle, and somebody in evening dress holds the door.`,
          note: `You went back at five in the morning, and wheeled it out under a tablecloth.`,
          hint: `Somebody has to clear up after a party like that.`,
        },
        {
          id: "give.right",
          what: on({
            liar: `take it back to ${maker.first}`,
            copy: `take it to the insurers, and show them the motor`,
            person: `take her to ${maker.first}, and have it all taken off`,
          }),
          at: "studio",
          with: "maker",
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            liar: `${maker.first} walks round it twice. ${maker.He} blows the dust off its eyelids. Then ${maker.he} fetches a second chair, and puts it in front, and rings up ${client.first}, and says that ${maker.he} hears that there is somebody who would like to look at it. As long as ${client.he} likes. Round the back, too.`,
            copy: `${maker.first} takes the back off it for them on the studio floor. There is a pump, a bit of weed, and a small plastic diver. The person from the insurers has not laughed for eleven years. They have to go and stand outside.`,
            person: `It takes all night. ${maker.first} does it, with a solvent, and a spoon, and ${maker.his} teeth. ${maker.He} does not ask to be forgiven. Around six there is a hand, and then a face, with the marks still on it. She has not used her voice for two years. She looks at ${maker.first} for a long time. “Water,” says Ilse. Then: “Not from you.”`,
          }),
          ends: "right",
        },
        {
          id: "give.client",
          what: on({
            liar: `hand it over to ${client.first}, as agreed`,
            copy: `hand it over to ${client.first}, and let ${client.him} find out`,
            person: `hand it over to ${client.first}, as agreed`,
          }),
          at: "bar",
          with: "client",
          needs: { all: ["got"] },
          final: true,
          says: on({
            liar: `${client.first} has borrowed a van. ${client.He} does not say anything at all. ${client.He} gets in the back with it, and shuts the doors.`,
            copy: `${client.first} takes its left hand, and feels for the scar with ${client.his} thumb. ${client.He} goes on feeling for it for a good while. “How lovely,” ${client.he} says, in the end, and pays. ${client.He} is a very good liar.`,
            person: `${client.first} has borrowed a van. ${client.He} looks it in the face, once, and then finds something to do with the straps. “It’s only a mechanism,” ${client.he} tells the player. The eyes are open. They blink, and blink, and blink.`,
          }),
          ends: "agreed",
        },
      ],
      events: [
        {
          id: "end",
          at: "house",
          when: { all: ["go.in"], not: ["end.back"] },
          is:
            `Midnight. All the lights go down but one. ` +
            on({
              liar: `${host.first} raises ${host.his} glass to ${piece}, and forgets who made it. The player has a hand on the pedestal, and it has wheels. ${crew.how} ${crew.boss.name} says, very quietly, that guests are asked not to touch.`,
              copy: `Then that one goes too, right on time. In the dark there is a sound like a fish tank. When the lights come up the player is standing beside ${piece}, and so are ${crew.name}, with crowbars, in evening dress. They had been told that it was theirs to steal. ${crew.how} ${crew.boss.name} says that this is awkward.`,
              person: `${host.first} taps it on the cheek with ${host.his} stick, and everybody claps. The player has got the straps off. She weighs nothing. ${crew.how} ${crew.boss.name} has seen the straps. “Put it back,” ${crew.boss.he} says. “It’s not good for it to be moved.”`,
            }),
          threat: { who: "crew.1", over: `wheeling ${piece} toward the door` },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: "beat",
          crowd: "packed",
          at: "house",
          beside: those(truth === "person" && { who: "guard" }),
          plan: {
            as: truth === "person" ? { guard: "officer" as const } : {},
            goal: [
              on<PlannedGoal>({
                liar: {
                  kind: "out",
                  says: `Get ${piece} out of the house`,
                  met: `It went down the great stairs on its own wheels, sitting up, asleep, at about thirty miles an hour. People stood aside for it. Several of them clapped.`,
                },
                copy: {
                  kind: "catch",
                  who: "crew.1",
                  says: `Stop ${crew.boss.first} getting away with ${host.first}’s instructions`,
                  met: `${crew.boss.first} had it in writing, in a breast pocket: what to take, what to break, what time. It was signed with a flourish.`,
                  missed: `${crew.boss.first} went out by a window. But ${piece} is still here, and bubbling, and that will do.`,
                },
                person: {
                  kind: "out",
                  says: `Get her out of the house`,
                  met: `${guard.first} carried her down the back stairs, wrapped in a tablecloth, and talked to her the whole way. ${guard.He} told her what time it was.`,
                },
              }),
            ],
            waves: [
              {
                when: { not: ["way.kitchen", "way.garden"] },
                round: 3,
                warned: 2,
                foes: [{ role: "tough", name: "Somebody from the front door" }],
              },
            ],
          },
        },
      ],
      endings: [
        {
          id: "right",
          title: on({
            liar: "Round the back, too",
            copy: "A small plastic diver",
            person: "What time it was",
          }),
          over: on({
            liar: `${maker.first} has it back.`,
            copy: `Everybody knows about the motor.`,
            person: `She is out of it.`,
          }),
          after: on({
            liar: [
              is(
                `${client.first} goes every afternoon, and sits. ${client.He} has never been so happy. ${client.He} has started bringing the sandwiches.`,
              ),
              is(
                `${maker.first} has begun on something new. ${maker.He} says that it is nobody’s business, and has left the window open.`,
              ),
            ],
            copy: [
              is(
                `${host.first} is helping the insurers, in a very plain room. ${host.He} has had a little brass plate made for the door.`,
              ),
              is(`${maker.first} was offered nine commissions for the diver alone.`),
            ],
            person: [
              is(
                `Ilse walks by the river in the mornings, on two sticks, very slowly. ${guard.first} goes with her, and tells her the time. She likes to know.`,
              ),
              is(
                `${maker.first} has gone away. ${maker.He} left the studio to her. She is having the chair burned.`,
              ),
              is(
                `${host.first} was not at home to the police, or to anybody. All of ${host.his} little brass plates are for sale.`,
              ),
            ],
          }),
          pay: on({
            liar: share(
              0.75,
              `${client.first} had no more money than that, and never did. ${maker.first} drew you, on the back of the receipt.`,
            ),
            copy: share(
              1.25,
              `${client.first} paid nothing, on principle. The insurers have a scale for this kind of thing, and it is a good one.`,
            ),
            person: share(
              1,
              `${client.first} sent all of it, in an envelope, with no note. There was a feeding chart in with it, torn in half.`,
            ),
          }),
          broker: 1,
          keeps: [
            ...those<{ who: string; by: number; is: string }>(
              truth !== "person" && {
                who: "maker",
                by: 4,
                is: `Made ${piece}. You brought it back.`,
              },
              truth === "person" && {
                who: "guard",
                by: 5,
                is: "Carried her down the back stairs with you.",
              },
              truth === "liar" && {
                who: "client",
                by: 2,
                is: "Lies as other people hum. Sits quietly now.",
              },
            ),
            {
              when: { all: ["cook.asked"] },
              who: "cook",
              by: 2,
              is: "Cooks for two hundred. You did the onions.",
            },
          ],
          news: on({
            liar: [
              {
                headline: "Sleeper leaves party early",
                deck: `${piece} went down the stairs by itself, guests say. Its maker says that it wanted to come home.`,
              },
            ],
            copy: [
              {
                headline: "Masterpiece found to contain diver",
                deck: `${host.name} is asked about a motor, a pump and some weed.`,
              },
            ],
            person: [
              {
                headline: "The statue was somebody",
                deck: "Two hundred guests say that they never noticed. One guard did.",
              },
            ],
          }),
        },
        {
          id: "agreed",
          title: on({
            liar: "In the back of a van",
            copy: "How lovely",
            person: "Only a mechanism",
          }),
          over: `${client.first} has what ${client.he} paid for.`,
          after: on({
            liar: [
              is(
                `${client.first} has not been seen since. The van was found by the sea, with two chairs in it. ${maker.first} still rings ${host.first} every month, to ask if it has been cleaned.`,
              ),
            ],
            copy: [
              is(
                `${client.first} shows it to people. ${client.He} keeps some music on, rather loud. ${host.first} has been paid for it twice.`,
              ),
            ],
            person: [
              is(
                `${client.first} has put a cloth over it. ${client.He} takes it off on Sundays, for visitors. ${guard.first} has been going from house to house, asking to see people’s statues.`,
              ),
            ],
          }),
          pay: on({
            liar: share(1, `${client.first} paid all of it. ${client.He} must have sold the coat.`),
            copy: share(1, `${client.first} paid all of it. ${client.He} must have sold the coat.`),
            person: share(
              1.5,
              `${client.first} paid all of it, and more, and asked you not to speak to ${client.him} again.`,
            ),
          }),
          broker: on({ liar: 2, copy: 2, person: 0 }),
          keeps: [
            {
              who: "client",
              by: on({ liar: 3, copy: 1, person: -1 }),
              is: "Collects things. You fetched one.",
            },
            ...those(
              truth === "person" && { who: "guard", by: -5, is: "You knew. It blinked at you." },
            ),
          ],
        },
        {
          id: "late",
          title: "To applause",
          over: `The party came and went.`,
          after: [
            is(
              `${piece} has a new brass plate. ${client.first} was seen across the street that night, in the rain, in last year’s coat, looking up at the window.`,
            ),
          ],
          pay: nothing,
          broker: -1,
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
