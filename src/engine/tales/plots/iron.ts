/** An old war machine that has taken up residence in a market. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "orders" | "strings" | "home";

export const IRON: Plot = {
  id: "iron",
  truths: ["orders", "strings", "home"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const stall = d.who("stall", { as: "shopkeeper", old: true });
    const vet = d.who("vet", { as: "ragged", old: true });
    const mech = d.who("mech", { as: "tech" });
    const agent = d.who("agent", { as: "suit" });
    const crew = d.crew(
      on({
        orders: ["militech", "saka", "kestrel"],
        strings: ["sixth", "tygers", "maelstrom"],
        home: ["scavs", "ostlers", "militech"],
      } as const),
    );
    const market = d.place("market");
    const under = d.place("rest");
    const shop = d.place("shop");
    const office = d.place("office");
    const it = d.pick(["Auntie", "the Colonel", "Mister Tuesday", "Big Lamb"]);
    const It = capital(it);
    return {
      title: d.pick(["The Thing in Aisle Four", "Stand Easy", "Still on Duty"]),
      crew,
      details: { walker: it },
      mid: ["vet.asked", "plate.read", "mech.asked", "agent.asked"],
      main: ["end", "end.back"],
      left: `They came for ${it} with a crane. It took all morning, and by the end of it there was no market either.`,
      gift: {
        asks: "That old walker in the market. You got a minute before you go near it?",
        says: on({
          orders: `Their mother told them about the evacuation. One machine stayed behind to hold the crossing until the last bus came. Nobody ever told it that there was no last bus.`,
          strings: `They saw somebody on a roof over the market, with a pair of goggles and two little sticks, waving their hands about. And down below ${it} waved too.`,
          home: `They know a scrapper who swears that the thing in the market talks. It said good morning, and called him by his grandfather’s name.`,
        }),
        note: on({
          orders: `In the war, one machine stayed behind to hold a crossing until the last bus.`,
          strings: `Somebody on a roof over the market has been moving ${it} about by hand.`,
          home: `${It} has been heard to talk, and to know people’s grandparents.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a market with a war machine in it",
        client: stall,
        org: "the stallholders",
        pitch: `“So there’s a market, and there’s a thing in it. A walker, from the war, two stories high. It’s stood in the middle for as long as anybody can remember with washing hung on it. They call it “${it}”. Nine days ago it woke up. It’s broken two trucks and an awning, and it won’t let anybody past the noodle stall after dark. Somebody wants to come and take it apart, and take the market with it. ${stall.name} has ${d.pays} for whoever sorts it out. ${stall.He} says to say, sorts out, not breaks.”`,
        ask: `Find out why ${it} has woken up, and make the market safe`,
        risk: `Forty tons of it. And ${crew.name}, who want it, or want it gone.`,
        spot: "market",
      },
      days: { most: 2, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `They have gone, and ${it} is standing there looking at you. Decide what becomes of it.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            orders: `It is still on duty. Be in the market tonight, when they come to take it.`,
            strings: `Somebody else is working it. Be in the market tonight, when they do it again.`,
            home: `There is somebody in there. Be in the market tonight, when they come to cut it open.`,
          }),
        },
        { when: { all: ["stall.meet"] }, is: `Find out what ${it} thinks it is doing.` },
        { is: `${stall.name} is waiting in the market, by the noodle stall, out of its reach.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [2, ["vet.asked", "plate.read", "mech.asked", "agent.asked", "knows.friend"]],
          },
          note: on({
            orders: `Put together: ${it} was told to hold the crossing until the last bus had gone. They took down the old bus stop nine days ago, and it woke up to ask where the bus was.`,
            strings: `Put together: nothing in ${it} has worked for thirty years. Somebody has put a radio in it, and is frightening the market off its own ground.`,
            home: `Put together: they put the pilots’ minds in, at the end, to save them. The one in ${it} is ${vet.first}’s sister. She has been asleep.`,
          }),
        },
      ],
      people: [
        stall.plays({
          card: "Sells noodles in its shadow",
          is: `the oldest stallholder: noodles, one arm, has hung the awning off ${it}’s left foot for thirty years, and still says good night to it`,
          wants: "the market, and the thing in the middle of the market",
          front: [
            {
              is: `${stall.He} will not have it called a machine. ${stall.He} has put a bowl down in front of it, just in case.`,
            },
          ],
          where: [{ spot: "market", as: "Behind a noodle stall with half an awning" }],
          phone: { all: ["stall.meet"] },
        }),
        vet.plays({
          card: "Was in the war",
          is: `an old soldier who sleeps among the graves, sober on Sundays, and still turns out ${vet.his} boots every morning`,
          wants: on({
            orders: "to be told that it is over",
            strings: "to be told that it is over",
            home: "to say sorry to somebody",
          }),
          front: [
            {
              is: on({
                orders: `${vet.He} stands up straight when ${it} is mentioned. ${vet.He} knows its number.`,
                strings: `${vet.He} laughs. ${vet.He} was there when they pulled the core out of that one. ${vet.He} had some of it made into a teapot.`,
                home: `${vet.He} will not go near the market. ${vet.He} asks if it is still facing the river. ${vet.He} asks what it sounds like.`,
              }),
            },
          ],
          where: [{ spot: "graves", as: "On a folding chair, polishing a boot" }],
        }),
        mech.plays({
          card: "Mends anything with legs",
          is: `the best mechanic for a mile round: oily to the elbow, learned it all out of old manuals, and is in love with ${it} in a purely technical way`,
          wants: "ten minutes inside with a lamp",
          front: [
            {
              is: on({
                orders: `${mech.He} has worked out from the wear on its feet that it has been turning, a hair’s breadth a year, to go on facing the crossing.`,
                strings: `${mech.He} is annoyed. ${mech.He} says that it is walking wrong. It walks like somebody who has never been one.`,
                home: `${mech.He} talks in a whisper. ${mech.He} put a hand flat on it, ${mech.he} says, and it leaned.`,
              }),
            },
          ],
          where: [{ spot: "shop" }],
          phone: { any: ["mech.asked"] },
        }),
        agent.plays({
          card: "Would like to help",
          is: `somebody from the company that holds the lease on the market: kind eyes, a tablet, and a drawing of what will be there next spring`,
          wants: "the ground, with nothing standing on it",
          nerve: "hard",
          front: [
            {
              is: on({
                orders: `${agent.He} is in a hurry, and frightened. ${agent.He} only had an old bus stop taken down. ${agent.He} did not know that it was holding anything up.`,
                strings: `${agent.He} is not in a hurry at all. ${agent.He} says that these things tend to happen on Tuesdays and Saturdays, when the market is full.`,
                home: `${agent.He} says that there is a buyer. For the inside. ${agent.He} says it as if ${agent.he} would rather have been asked something else.`,
              }),
            },
          ],
          where: [{ spot: "office" }],
          phone: { any: ["agent.asked"] },
        }),
        ...crew.people(
          [{ when: { any: ["end"], not: ["got"] }, spot: "market" }],
          on({
            orders: `${it} on a truck by morning, in one piece or several`,
            strings: "the market empty by the end of the week",
            home: `what is behind the chest plate`,
          }),
          on({
            orders: `${crew.boss.He} has a crane coming, and a permit, and has never seen one of these standing up.`,
            strings: `${crew.boss.He} has goggles pushed up on ${crew.boss.his} head, and two little sticks in ${crew.boss.his} hands.`,
            home: `${crew.boss.He} has a cutting torch, and a padded case, and says that it will not feel a thing.`,
          }),
        ),
      ],
      spots: [
        {
          id: "market",
          name: "The market",
          placeKey: market,
          ground: {
            at: "market",
            light: "lamps",
            walls: "brick",
            state: "worn",
            things: ["stall", "stall", "scrap", "crates"],
          },
          why: `${It} is standing in the middle of it. So is ${stall.name}, a good deal further back.`,
          now: [
            is(
              `It is as high as a house, on three legs, all rust and pigeon and somebody’s washing. One light has come on, in what might be its face. It turns to follow whoever comes in.`,
              { not: ["got"] },
            ),
            is(
              `${It} is standing in the middle of the broken stalls, with its one light on, quite still.`,
              { all: ["got"] },
            ),
          ],
        },
        {
          id: "graves",
          name: "The old soldiers’ corner",
          placeKey: under,
          open: { all: ["stall.meet"] },
          why: `Somebody who was in the war sleeps here, by a row of small white stones.`,
          now: [
            is(
              `A row of small white stones, very clean. One folding chair. Somebody has put a tin cup in front of every one, and there is rain in all of them.`,
            ),
          ],
        },
        {
          id: "shop",
          name: `${mech.first}’s workshop`,
          placeKey: shop,
          open: { all: ["stall.meet"] },
          why: `${mech.name} mends things here, and has the manual for ${it}.`,
          now: [
            is(
              `Legs. All kinds of them, hung up by size. In the middle there is a manual on a music stand, two feet thick, in a language with a lot of numbers in it.`,
            ),
          ],
        },
        {
          id: "office",
          name: "The company with the lease",
          placeKey: office,
          open: { all: ["stall.meet"] },
          why: `${agent.name}, whose company holds the lease on the market, works here.`,
          now: [
            is(
              `A white model of the market as it is going to be, with little white trees. In the middle, where ${it} stands, there is a fountain.`,
            ),
          ],
        },
      ],
      steps: [
        {
          id: "stall.meet",
          what: `have ${stall.first} say when it started`,
          at: "market",
          with: "stall",
          says: `Nine days ago, in the afternoon. First the light came on. Then it stood up. Thirty years that awning had been on it. It has not hurt anybody, says ${stall.first}, and that is a fact, and nobody will print it. It broke a truck, and put the driver down first. After dark it walks a line, from the noodles to the river stairs and back, and will not let anybody over it. ${vet.name}, who lives up by the graves, was in the war. ${mech.name} has the manual. And there is ${agent.name}, from the people with the lease, who keeps coming to say how sorry they all are.`,
          note: `${It} woke nine days ago, has hurt nobody, and walks a line after dark. ${vet.name} was in the war, ${mech.name} has the manual, and ${agent.name} has the lease.`,
        },
        {
          id: "vet.asked",
          what: `take ${vet.first} a bowl of noodles, and ask about the war`,
          at: "graves",
          with: "vet",
          says: on({
            orders: `“Four-one-one,” says ${vet.first}. It was the crossing. They were getting people out by bus, all night, with the river on fire. Somebody had to stay on the corner. The order was: nobody passes this line until the last bus has gone. ${vet.first} was on the last bus. “It never came to that stop,” ${vet.he} says. “It was full.”`,
            strings: `${vet.first} laughs until ${vet.he} chokes. Woke up? There is nothing in there to wake up. ${vet.He} helped lift the core out with a rope, the summer that it ended. ${vet.He} rummages under the chair. It is a very good teapot. It still says PROPERTY OF on the bottom.`,
            home: `It is a long time before ${vet.he} says anything. They were losing pilots faster than machines, at the end. So they stopped putting them in and out. ${vet.first}’s sister said that ${vet.he} had better go home and look after their mother, and that she would be along. “They said it was like going to sleep,” says ${vet.first}. “They said that she’d be woken up, when it was over. I didn’t know who you had to ask.”`,
          }),
          note: on({
            orders: `${It} was told to let nobody pass until the last bus had gone. The last bus never stopped there.`,
            strings: `There has been nothing inside ${it} since the war. ${vet.first} has the teapot to prove it.`,
            home: `${vet.first}’s sister was put into ${it}, at the end of the war, and nobody ever woke her.`,
          }),
          hint: `${vet.name}, up by the white stones, was in the war, and knows what those things were for.`,
        },
        {
          id: "plate.read",
          gain: "evidence",
          what: `get close enough to ${it} by daylight to read its plate`,
          at: "market",
          needs: { all: ["stall.meet"], not: ["end"] },
          roll: { dv: 13 },
          says: on({
            orders: `It lets the player come, turning its light. Under the rust and the pigeons there is a stenciled square, and somebody has chalked in it: HOLD HERE TILL LAST BUS. Then, in different chalk: SORRY. The light goes to the player’s face, and then over the player’s shoulder, to a square of new concrete where a bus stop used to be.`,
            strings: `It is all rust, except for one little box, tucked up behind the knee where the washing hangs. That is new, and still has its price on it, and an aerial. When the player leans closer ${it} lifts a foot. It is done in a hurry. The other two are not ready for it, and the whole thing very nearly falls over.`,
            home: `There is a plate riveted over the chest, and a name on it that has been polished by somebody’s thumb. It is a person’s name, and it has ${vet.first}’s surname. Something behind the plate goes tick, and tick, about seventy times a minute.`,
          }),
          note: on({
            orders: `${It} has an order chalked on it: HOLD HERE TILL LAST BUS. It keeps looking at where a bus stop used to be.`,
            strings: `There is a new radio box behind ${it}’s knee.`,
            home: `There is a name on ${it}’s chest plate, with ${vet.first}’s surname, and something like a pulse behind it.`,
          }),
          hint: `Nobody has been near ${it} by daylight since it woke up.`,
        },
        {
          id: "mech.asked",
          what: `have ${mech.first} go through the manual`,
          at: "shop",
          with: "mech",
          says: on({
            orders: `Page nine hundred and six. It cannot be switched off, by design, so that nobody on the other side could. It can only be relieved. Somebody has to come and say so, properly, from in front, and there are words. ${mech.first} has them written on the back of a glove. ${mech.He} has never dared.`,
            strings: `It is the feet, says ${mech.first}. A real one always moves the back leg first, it is on every page. This one goes from the front, like a person playing with a toy. It has a range, too, you can hear the motors whine when it gets to the river stairs. Whoever it is, they are about two streets away, and high up.`,
            home: `There are forty pages missing, cut out with a knife. In the back there is an index, and somebody forgot about the index. PILOT, CARE OF. PILOT, DREAMS. PILOT, WAKING, see under NAME. ${mech.first} thinks that you have to say it. Just the name. ${mech.He} thinks that it ought to be somebody she knows.`,
          }),
          note: on({
            orders: `${It} cannot be switched off. It can be relieved, by somebody standing in front of it who knows the words. ${mech.first} has them.`,
            strings: `Somebody is working ${it} by radio, from high up and about two streets away.`,
            home: `The manual says that a pilot is woken by their name, said by somebody that they know.`,
          }),
          hint: `${mech.name} has the only manual for a thing like ${it}, and has read it for pleasure.`,
        },
        {
          id: "agent.asked",
          what: `have ${agent.first} show you the model, and ask what goes where the fountain is`,
          at: "office",
          with: "agent",
          roll: { resists: true },
          says: on({
            orders: `They are only the company with the lease, ${agent.first} says. Nobody told them that there was anything in it. They took up a bus stop, to put in a tree. Now head office has read about it in the screamsheets, and there is a lot of money in a working one. ${capital(crew.name)} are coming with a crane. ${agent.He} asked what happens if it does not want to go. Nobody had thought of that.`,
            strings: `The leases run out when the stalls stand empty for seven days. It is in there somewhere, near the back. Nobody would ever have to be thrown out. They would simply stop coming. ${agent.He} hears what ${agent.he} has just said, and offers the player a mint. ${capital(crew.name)} are on the books as “street entertainers”.`,
            home: `The buyer does not want a war machine. There are plenty of those. They want what is in it, says ${agent.first}. Thirty years on her own in the dark, and still running. They would like to know how it is done. They have something in mind that would want a pilot for a good deal longer than that. ${agent.He} puts the little fountain back. It has come off in ${agent.his} hand.`,
          }),
          note: on({
            orders: `${agent.first}’s company took up the old bus stop. Now ${crew.name} are coming with a crane, since a working machine is worth a lot.`,
            strings: `If the stalls stand empty for seven days the leases are void. ${capital(crew.name)} are being paid as “street entertainers”.`,
            home: `The buyer wants whoever is inside ${it}, to find out how she has lasted.`,
          }),
          hint: `${agent.name}, from the company with the lease, has a model of the market with ${it} missing from it.`,
        },
        {
          id: "wait.night",
          what: `stand beside ${it} as it gets dark, and wait with it`,
          at: "market",
          needs: { all: ["trail"], not: ["end", "end.back"] },
          says:
            `The shutters come down one after another. ${stall.first} leaves a pot on, and goes, looking back. ` +
            on({
              orders: `${It} walks its line to the river stairs and back again. The third time it stops beside the player, and stands there, facing the same way.`,
              strings: `${It} walks up and down, badly, and stamps on an awning. Two streets off, high up on a roof, something catches the light.`,
              home: `${It} walks its line. Under the noise of it there is another one, very faint. It is somebody humming, and always the same eight bars.`,
            }),
          note: `It is dark, and you are in the market with ${it}.`,
          hint: `Whatever happens in the market happens after dark, whenever you are ready for it.`,
        },
        {
          id: "end.back",
          what: on({
            orders: `find the crane before it leaves, and send it for a swim`,
            strings: `find that roof, and take the sticks away`,
            home: `take the padded case back off them, at the company’s own back door`,
          }),
          at: "office",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It is not neat. There is a fountain in the middle of it, somehow, and a night in somebody’s cellar. But it is done.`,
          },
          says: on({
            orders: `A crane is a simple machine. It has one handbrake. The river takes it without a sound, and ${it}, chained up on the truck behind, sits up.`,
            strings: `They have gone to lunch, and left it all on a deck chair. The player picks up the sticks. Two streets away ${it} takes a bow.`,
            home: `The case is lighter than it looks, and warm. There are eight bars of something coming out of it. It is a matter of carrying it four streets and putting it back where it was, and of ${mech.first} holding the lamp.`,
          }),
          note: `You got ${it} back, and it is standing in the market again.`,
          hint: `They will have taken what they wanted to the company with the lease.`,
        },
        {
          id: "do.kind",
          what: on({
            orders: `stand in front of ${it}, and relieve it`,
            strings: `take the radio out, and hang the awning up again`,
            home: `bring ${vet.first} to say her name`,
          }),
          at: "market",
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            orders: `The player says it from the glove. The last bus has gone. Everybody got on. You are relieved. The light looks for a long time at the place where the stop was. Then it bends all three knees, slowly, with a noise like a ship, and sits down. It has not sat down for thirty years.`,
            strings: `It comes out with one twist. ${It} settles by an inch, and is a piece of old iron with washing on it. ${stall.first} gives it a pat all the same. ${stall.He} asks somebody taller to see to the awning.`,
            home: `${vet.first} has turned out ${vet.his} boots. ${vet.He} stands in front of it with ${vet.his} cap in ${vet.his} hands, and says it. Nothing happens. ${vet.He} says it again, the way that you would shout it up the stairs. The light goes out. When it comes on it is a different color. “You got old,” somebody says.`,
          }),
          ends: "kind",
        },
        {
          id: "do.sell",
          what: on({
            orders: `give it a new order, and sell it with the order in it`,
            strings: `keep the sticks, and charge the company to stop`,
            home: `sell the buyer what they came for`,
          }),
          at: "office",
          with: "agent",
          needs: { all: ["got"] },
          final: true,
          says: on({
            orders: `It goes up on to the truck by itself when it is told that the last bus is that way. It looks back once at the corner. ${agent.first} pays in full, and does not quite meet the player’s eye.`,
            strings: `${agent.first} looks at the sticks, and at the player, and at the bill. It is only fair, ${agent.he} supposes. The fountain will have to be a little further along.`,
            home: `They have a very soft-voiced person with them to do it. It takes about an hour. When they lift the case out the humming stops in the middle of the fifth bar.`,
          }),
          ends: "sold",
        },
      ],
      events: [
        {
          id: "end",
          at: "market",
          when: { all: ["wait.night"], not: ["end.back"] },
          is: on({
            orders: `There is a crane at the end of the street, with its lights off. ${crew.how} ${crew.boss.name} steps over the line. ${It}’s light swings round, and it says something, in a voice like a door: “NOT YET.” ${crew.boss.first} gets out something with a very wide barrel.`,
            strings: `They come in by the fish stalls, to see how it is getting on. ${crew.how} ${crew.boss.name} has the goggles on, and the sticks, and ${it} is walking behind ${crew.boss.him} like a dog. “Oh, look,” ${crew.boss.he} says. “A customer.”`,
            home: `They have brought a ladder. ${crew.how} ${crew.boss.name} lights the torch, and it goes from yellow to blue. ${It} has backed up against the noodle stall. It could tread on them all. It keeps lifting a foot, and putting it down again with great care.`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              orders: `standing on the same side of that line as ${it}`,
              strings: "having seen the sticks",
              home: `standing between that ladder and ${it}`,
            }),
          },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: "kill",
          crowd: "empty",
          at: "market",
          plan: {
            goal: [
              on<PlannedGoal>({
                orders: {
                  kind: "hold",
                  rounds: 5,
                  says: `Hold the line with ${it}`,
                  met: `Nobody passed. At the end of it ${it} put one great foot down, quite gently, on the crane. Whoever was left walked home.`,
                },
                strings: {
                  kind: "catch",
                  who: "crew.1",
                  says: `Get the sticks off ${crew.boss.first}`,
                  met: `The sticks went one way and ${crew.boss.first} went the other. ${It} stopped with one foot in the air, and stayed like that, like somebody who has forgotten what they came in for.`,
                  missed: `${crew.boss.first} got clear, but the sticks came apart in the crush. ${It} ran down in the middle of a step.`,
                },
                home: {
                  kind: "hold",
                  rounds: 5,
                  says: `Keep them off that ladder`,
                  met: `The ladder went over in the end. ${It} caught the one who was on it, by the coat, and put them down on the ground, and took the torch away from them like a mother.`,
                },
              }),
            ],
            ...(truth === "orders" &&
              d.tier > 0 && {
                waves: [
                  {
                    round: 3,
                    warned: 2,
                    foes: [{ role: "heavy" as const, name: "The one from the crane" }],
                  },
                ],
              }),
          },
        },
      ],
      endings: [
        {
          id: "kind",
          title: on({ orders: "Relieved", strings: "Washing day", home: "You got old" }),
          over: on({
            orders: `${It} is off duty.`,
            strings: `${It} is a piece of iron again, and the market is a market.`,
            home: `She is awake, and she has been told.`,
          }),
          after: on({
            orders: [
              is(
                `Children slide down it. The awning is up. Somebody has put the bus stop back, beside it, with a bench. No bus has ever stopped there, but ${it} likes to look at it.`,
              ),
              is(
                `${vet.first} came down on the Sunday in clean boots, and saluted, and stayed for noodles.`,
              ),
            ],
            strings: [
              is(
                `The market is so full on Saturdays that the company has written to complain. ${stall.first} has the letter pinned to ${it}’s knee.`,
              ),
              is(
                `${mech.first} has kept the little box. On feast days, if you ask nicely, ${it} waves.`,
              ),
            ],
            home: [
              is(
                `She and ${vet.first} argue all day. You can hear it from the bridge. It is about what really happened to a bicycle.`,
              ),
              is(`${mech.first} oils her on Thursdays. She has asked for a hat.`),
            ],
          }),
          pay: share(1, `The stallholders paid all of it, and you do not pay for noodles.`),
          broker: 2,
          keeps: [
            { who: "stall", by: 4, is: "Noodles, one arm. You do not pay." },
            ...those(
              truth === "home" && {
                who: "vet",
                by: 4,
                is: "Turns out their boots. You told them who to ask.",
              },
            ),
            {
              when: { all: ["mech.asked"] },
              who: "mech",
              by: 2,
              is: "Mends anything with legs, and would like to see yours.",
            },
          ],
          news: on({
            orders: [
              {
                headline: "War over, machine told",
                deck: `“${capital(it)}” has sat down for the first time in thirty years. The market is open.`,
              },
            ],
            strings: [
              {
                headline: "Market monster was on a string",
                deck: "A company with a lease has been asked about its street entertainers.",
              },
            ],
            home: [
              {
                headline: "Machine in market is somebody’s sister",
                deck: "She would like a hat. Suggestions may be left at the noodle stall.",
              },
            ],
          }),
        },
        {
          id: "sold",
          title: on({
            orders: "That way to the bus",
            strings: "Street entertainment",
            home: "The fifth bar",
          }),
          over: on({
            orders: `${It} went up on to the truck by itself.`,
            strings: `The market pays nobody now, and the company pays you.`,
            home: `The buyer has her.`,
          }),
          after: on({
            orders: [
              is(
                `It is on a corner somewhere, a long way south, holding a line for somebody. ${stall.first} has propped the awning up with a pole. It keeps falling down.`,
              ),
            ],
            strings: [
              is(
                `${agent.first} has bought the ground on the other side of the street instead. The fountain is very ugly. ${stall.first} thinks that you drove them off, and you have not said otherwise.`,
              ),
            ],
            home: [
              is(
                `${vet.first} came down on the Sunday, in clean boots, with a bunch of flowers. ${stall.first} did not know how to tell ${vet.him}. ${vet.He} stood there until it got dark.`,
              ),
            ],
          }),
          pay: on({
            orders: share(2, `The company paid for a working one.`),
            strings: share(
              1.75,
              `The stallholders paid, and so did the company, to be left alone.`,
            ),
            home: share(
              2.25,
              `The buyer paid. It came in a plain envelope, with a compliments slip.`,
            ),
          }),
          broker: on({ orders: 0, strings: 1, home: -1 }),
          keeps: [
            {
              who: "stall",
              by: on({ orders: -3, strings: 3, home: -5 }),
              is: on({
                orders: "You were told to sort it out.",
                strings: "Noodles, one arm. You do not pay.",
                home: "You were told to sort it out.",
              }),
            },
          ],
        },
        {
          id: "late",
          title: "With a crane",
          over: `They took ${it} away.`,
          after: [
            is(
              `There is a fence round the market, with a picture on it of little white trees. ${stall.first} has a tray round ${stall.his} neck now, and sells noodles at the lights.`,
            ),
          ],
          pay: nothing,
          broker: -2,
          keeps: [{ who: "stall", by: -2, is: "They came with a crane." }],
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
