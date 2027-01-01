/** A braindance somebody would pay not to have seen. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot } from "../tale";

type Truth = "fake" | "kin" | "guilty";

export const TAPE: Plot = {
  id: "tape",
  truths: ["fake", "kin", "guilty"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const client = d.who("client", { as: "rich", old: true });
    const dead = d.who("dead", { as: "worker" });
    const sister = d.who("sister", { as: "bartender", gender: "female" });
    const child = d.who("child", { as: "punk", hair: "mohawk" });
    const cutter = d.who("cutter", { as: "clubber" });
    const crew = d.crew(
      on({
        fake: ["maelstrom", "glass", "tygers"],
        kin: ["valentinos", "tygers", "scavs"],
        guilty: ["kestrel", "militech"],
      } as const),
    );
    const office = d.place("office");
    const studio = d.place("shop");
    const bar = d.place("meet");
    const market = d.place("market");
    const end = d.place(on({ fake: "stores", kin: "cubes", guilty: "home" } as const));
    const years = d.pick(["eleven", "fourteen", "nineteen"]);
    return {
      title: d.pick(["Playback", "Left Knee", "The Only Copy"]),
      crew,
      mid: ["tape.felt", "drop.watched", "cutter.asked", "sister.asked", "child.asked"],
      main: ["end", "end.back"],
      left: `It went out on a Sunday, on every screen in the district at once. ${client.name} was at dinner. They say that ${client.he} finished the soup.`,
      gift: {
        asks: "That recording. Before I say a word, who’s listening?",
        says: on({
          fake: `They were sold one like it, once. Starring themselves. They paid for a year before somebody told them to look at the rain.`,
          kin: `They play cards with ${crew.name}, and one of them has been boasting. Somebody owes them more than they could ever pay, and is ${client.first}’s own flesh and blood.`,
          guilty: `They were at ${dead.first}’s funeral, ${years} years back. There was a wreath with no card. It was much too big.`,
        }),
        note: on({
          fake: `Somebody has been selling people braindances of things that they never did. The trick is to look at the rain.`,
          kin: `${client.first}’s child is in debt to ${crew.name}.`,
          guilty: `Somebody sent ${dead.first}’s funeral a wreath that was much too big, with no card.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a very respectable person who would like something not to exist",
        client,
        org: "a foundation for clean water",
        pitch: `“You’ve seen the face: ${client.name}, wells and hospitals, up for the council in a fortnight. Somebody has sent ${client.him} a braindance. It’s of a killing, ${years} years ago, from the inside, from whoever did it. It says that it’s ${client.him}. ${client.He} says that it isn’t. They want more every week. ${client.He} wants whoever has it found, and every copy in a bucket. ${d.pays}, and nobody ever asked you.”`,
        ask: `Find whoever is blackmailing ${client.name}, and bring back the recording`,
        risk: `Whoever is selling it. ${capital(crew.name)} have been seen near the money.`,
        spot: "office",
      },
      days: { most: 3, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `You have the recording, and the only copy. Decide who gets it.`,
        },
        {
          when: { all: ["trail"] },
          is: on({
            fake: `You know where they are made. Go and get the master.`,
            kin: `You know who sent it. Go and see ${child.first}.`,
            guilty: `You know who sent it. Go and see ${sister.first}, at home.`,
          }),
        },
        {
          when: { all: ["client.meet"] },
          is: `Find out who is sending the recording to ${client.first}.`,
        },
        { is: `${client.name} is waiting, with the blinds down.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              [
                "tape.felt",
                "drop.watched",
                "cutter.asked",
                "sister.asked",
                "child.asked",
                "knows.friend",
              ],
            ],
          },
          note: on({
            fake: `Put together: it never happened like that. Somebody builds these out of old police film, a dozen at a time, for a dozen people with something to lose.`,
            kin: `Put together: it is real, and it was not ${client.first}. It was ${client.first}’s late husband, and it was ${client.first} who hid it. ${child.first} found it in the attic, and owes money.`,
            guilty: `Put together: it is real, and it was ${client.first}. It was ${dead.first}’s sister who sent it. She has not spent any of the money.`,
          }),
        },
      ],
      people: [
        client.plays({
          card: "Runs a foundation. Hired you",
          is: `the head of a foundation that digs wells: white hair, a soft voice, a stiff left knee, and known everywhere for remembering the names of waiters`,
          wants: "the recording back, and not to be asked if the player has watched it",
          phone: { all: ["client.meet"] },
          front: [
            {
              is: on({
                fake: `${client.He} is frightened, and has begun to wonder if ${client.he} did it. ${client.He} asks the player what they would remember, after ${years} years.`,
                kin: `${client.He} says that it is not ${client.him}, quite calmly. ${client.He} does not say that it is a fake. When ${client.his} child is mentioned ${client.he} turns the photograph on the desk to the wall.`,
                guilty: `${client.He} is kind, and thorough, and has paid in advance. ${client.He} wants to know the name first. Before the recording, before anything. Just the name.`,
              }),
            },
          ],
          where: [{ spot: "office", as: "At a big desk with the blinds down" }],
        }),
        sister.plays({
          card: `${dead.first}’s sister`,
          is: `${dead.name}’s sister, who runs a bar and has kept a stool free for ${years} years with a little brass plate on it`,
          wants: on({
            fake: "to know what really happened, some day",
            kin: "to know what really happened, some day",
            guilty: "to hear it said",
          }),
          front: [
            {
              is: on({
                fake: `She has been told about recordings before. She has bought two. She shows the player where to sit, and it is not on that stool.`,
                kin: `She talks about ${dead.first} easily, like somebody who has just gone out for ice.`,
                guilty: `She is not surprised to see anybody. She pours two, and pushes one across, and waits.`,
              }),
            },
          ],
          where: [
            ...(truth === "guilty"
              ? [{ when: { all: ["trail"] }, spot: "end", as: "At her own kitchen table" }]
              : []),
            { spot: "bar", as: "Behind the bar, by the empty stool" },
          ],
          phone: { any: ["sister.asked"] },
        }),
        child.plays({
          card: `${client.first}’s grown-up child`,
          is: `${client.first}’s only child, twenty-six, in a band that has never played, and not on speaking terms with the family since the funeral of ${client.first}’s husband`,
          wants: on({
            fake: `somebody to tell ${client.first} that ${child.he} rang`,
            kin: `forty thousand by the end of the week, or a head start`,
            guilty: `to know why there was never any shouting in that house`,
          }),
          nerve: "soft",
          front: [
            {
              is: on({
                fake: `${child.He} thinks that it is very funny, for about a minute. Then ${child.he} asks if ${client.first} is sleeping.`,
                kin: `${child.He} keeps to the wall, away from the window, and has a new lock on the door and a bag packed.`,
                guilty: `${child.He} says that the knee was a skiing accident. ${child.He} says it like something learned by heart, and then hears it.`,
              }),
            },
          ],
          where: [
            ...(truth === "kin"
              ? [{ when: { all: ["trail"] }, spot: "end", as: "On the bunk, with a bag packed" }]
              : []),
            { spot: "market", as: "Selling records off a trestle" },
          ],
          phone: { any: ["child.asked"] },
        }),
        cutter.plays({
          card: "Cuts braindances",
          is: `an editor of braindances: pale, overcaffeinated, a genius, and has seen every terrible thing there is, twice, to get the sound right`,
          wants: "to be paid on time by anybody at all",
          front: [
            {
              is: on({
                fake: `${cutter.He} is very ready to help, and very sure that nobody in this district could have made such a thing. ${cutter.He} mentions the rain before the player does.`,
                kin: `${cutter.He} has headphones round ${cutter.his} neck, and talks about the recording as if it were a wine.`,
                guilty: `${cutter.He} has seen it, ${cutter.he} says. Somebody had ${cutter.him} make one copy. ${cutter.He} has not slept well.`,
              }),
            },
          ],
          where: [{ spot: "studio" }],
          phone: { any: ["cutter.asked"] },
        }),
        ...crew.people(
          [{ when: { all: ["trail"], not: ["got"] }, spot: "end" }],
          on({
            fake: "nobody to touch the machines",
            kin: `${child.first}, the recording, and everything that ${client.first} has got`,
            guilty: `the recording, and the woman who sent it, and no fuss`,
          }),
          on({
            fake: `${crew.boss.He} asks the player their full name, and how they feel about being famous.`,
            kin: `${crew.boss.He} says that the kid belongs to them until Friday, and after Friday too.`,
            guilty: `${crew.boss.He} thanks the player for finding her. ${crew.boss.He} says that ${client.first} was sure they would.`,
          }),
        ),
      ],
      spots: [
        {
          id: "office",
          name: "The foundation",
          placeKey: office,
          why: `${client.name} works here, late.`,
          now: [
            is(
              `Photographs of wells, and of people standing round wells. Every blind is down. There is a braindance wreath on the desk with a napkin over it.`,
            ),
          ],
        },
        {
          id: "studio",
          name: `${cutter.first}’s cutting room`,
          placeKey: studio,
          open: { all: ["client.meet"] },
          why: `${cutter.name} cuts braindances here, and would know one from another.`,
          now: [
            is(
              `The back of a shop, painted black. There is a dentist’s chair with a wreath hanging over it, and a shelf of labels in tiny writing: RAIN, LIGHT. RAIN, HEAVY. CROWD, ANGRY. STAIRS.`,
            ),
          ],
        },
        {
          id: "bar",
          name: `${sister.first}’s bar`,
          placeKey: bar,
          open: { all: ["client.meet"] },
          why: `The one who was killed was ${dead.name}. ${sister.name}, the sister, runs a bar here.`,
          now: [
            is(
              `There is one empty stool at a full bar, with a brass plate on it. New people start toward it, and somebody always shakes their head.`,
            ),
          ],
        },
        {
          id: "market",
          name: "Where the money goes",
          placeKey: market,
          open: { all: ["client.meet"] },
          why: `${client.first} has to leave the money here, in a cake tin, under a trestle.`,
          now: [
            is(
              `Trestles, records, lamps, somebody frying something. Under the third table from the end there is a cake tin with a picture of a windmill on it.`,
            ),
          ],
        },
        {
          id: "end",
          name: on({
            fake: "Where they are made",
            kin: `${child.first}’s cube`,
            guilty: `${sister.first}’s flat`,
          }),
          placeKey: end,
          open: { all: ["trail"] },
          why: on({
            fake: `The recordings are put together here, and the masters are kept here.`,
            kin: `${child.name} is lying low here.`,
            guilty: `${sister.name} lives here, over somebody else’s shop.`,
          }),
          now: on({
            fake: [
              is(
                `Rows of chairs with nobody in them, and rows of wreaths. On the wall there are twelve photographs of respectable people, and a red thread. ${client.first} is the third from the left.`,
              ),
            ],
            kin: [
              is(
                `One cube, one bunk, one guitar with no strings. There is an old tin trunk with ${client.first}’s initials on it, open.`,
              ),
            ],
            guilty: [
              is(
                `Two rooms, very clean. The money is on the kitchen table in a row of cake tins. It has not been touched.`,
              ),
            ],
          }),
        },
      ],
      steps: [
        {
          id: "client.meet",
          what: `hear what ${client.first} will say about it`,
          at: "office",
          with: "client",
          says: `It comes on a chip, every Monday, with a sum on a card. The money goes in a cake tin under a trestle at the market. The one who is killed in it was called ${dead.name}, and worked on the first well. It was never solved. There is a sister, ${sister.name}, with a bar. ${client.first} has a child, ${child.name}, who sells records and does not call. As for whether it could have been made up, there is one person who would know: ${cutter.name}. ${client.first} moves the napkin an inch. “You’ll have to watch it, I suppose,” ${client.he} says.`,
          note: `The one killed in it was ${dead.name}. ${sister.name} is the sister. ${client.first}’s child, ${child.name}, sells records. ${cutter.name} would know if it was made up.`,
        },
        {
          id: "tape.felt",
          gain: "evidence",
          what: `put the wreath on, and sit through it`,
          at: "office",
          needs: { all: ["client.meet"] },
          says: on({
            fake: `A yard, at night, in the rain. ${dead.first} turns round. It is fast, and horrible, and afterward the player can still feel both hands. And something else. All the way across that yard, whoever it was limped on the right. ${client.first} gets up to open the door, and limps on the left.`,
            kin: `A yard, at night, in the rain. ${dead.first} turns round. It is fast, and horrible. Whoever it was ran, after, all the way up the hill, on two good knees, like somebody who had been an athlete. There is a photograph on ${client.first}’s desk with its face to the wall. It is of a man with a medal round his neck.`,
            guilty: `A yard, at night, in the rain. ${dead.first} turns round, and is not surprised, and says something about the money for the well. It is fast, and horrible. And then there is a pain, like a hot wire, as ${dead.first} goes down kicking. It is in the left knee.`,
          }),
          note: on({
            fake: `Whoever the recording was put together from limped on the wrong side for ${client.first}.`,
            kin: `Whoever did it could run. ${client.first} could not have. ${client.first}’s late husband had a medal for it.`,
            guilty: `Whoever did it was kicked in the left knee.`,
          }),
          hint: `Nobody has wanted to say out loud that somebody will have to watch the thing.`,
        },
        {
          id: "drop.watched",
          what: `watch the cake tin and see who comes`,
          at: "market",
          roll: { dv: 13 },
          says: on({
            fake: `A courier comes, and takes the tin, and puts down another one just like it. The courier has eleven more tins in the bag. It is a round, like milk.`,
            kin: `Nobody comes for an hour. Then the one selling records comes round the front of the trestle, ties a shoe that did not need it, and gets up with the tin under a jacket. The records are out in the rain. Across the way two of ${crew.name} put down their noodles and follow.`,
            guilty: `A woman of a certain age, with a shopping bag. She takes the tin as if it were hers. She does not count it. She does not look round, and she smells of beer and floor polish. Behind her, a long way back, there is somebody else who has been watching the tin. They have very good shoes.`,
          }),
          note: on({
            fake: `The one who picks up ${client.first}’s money picks up eleven others on the same round.`,
            kin: `It was ${child.first} who took the money. ${capital(crew.name)} were following.`,
            guilty: `A woman who works in a bar took the money, and did not count it. Somebody else was watching her.`,
          }),
          hint: `${client.first}’s money goes under a trestle at the market, and somebody has to come for it.`,
        },
        {
          id: "cutter.asked",
          what: `have ${cutter.first} say if it is real`,
          at: "studio",
          with: "cutter",
          roll: { resists: true },
          says: on({
            fake: `${cutter.first} gives in quite suddenly. It is the rain. It is RAIN, HEAVY, off that shelf there. ${cutter.He} would know it anywhere, since ${cutter.he} recorded it on a roof with an umbrella. ${cutter.He} makes them. ${crew.Name} bring the photographs. ${cutter.He} has made thirty. ${cutter.He} is extremely good, ${cutter.he} says, and begins to cry.`,
            kin: `It is real. ${cutter.first} is sure of that. It is old, and somebody has loved it: it has been kept in a tin, out of the light, for years. It was recorded off somebody’s own chrome, an athlete’s, one of those medical sets that write everything down. There is a name in the header, and it is not ${client.first}. It is the same surname, though.`,
            guilty: `It is real, says ${cutter.first}, and takes off ${cutter.his} glasses. It came off a medical implant, a good one, for a knee. They write it all down, those things, and nobody ever tells you. A woman found it in a job lot of old hospital drives. She had been buying them for years, one after another, and watching every one.`,
          }),
          note: on({
            fake: `It is a fake. ${cutter.first} made it, for ${crew.name}, along with thirty others.`,
            kin: `It is real, off an athlete’s implant. The surname is ${client.first}’s, and the first name is not.`,
            guilty: `It is real, off an implant for a knee. A woman had been going through old hospital drives for years to find it.`,
          }),
          hint: `${cutter.name} would know if somebody had put it together, and by whom.`,
        },
        {
          id: "sister.asked",
          what: `ask ${sister.first} about ${dead.first}`,
          at: "bar",
          with: "sister",
          says: on({
            fake: `${dead.first} was found in the canal, on a dry night in August, with no mark at all. She has the paper to prove it. There was never any yard. Every few years somebody turns up and sells her a new one. “It’s always raining in them,” says ${sister.first}.`,
            kin: `${dead.first} had been going with a married man, somebody with a medal. She never met him. She saw him at the funeral, though, at the back, crying as if he would break. There was a wife there holding his arm. She had a stick.`,
            guilty: `“${dead.first} found out where the money for the wells went,” says ${sister.first}. “I’ve been saying so for ${years} years.” She has told the police, and two councils. Then she stopped telling people. She wipes the brass plate. “I found a better way of asking,” she says.`,
          }),
          note: on({
            fake: `${dead.first} drowned, on a dry night. There never was a yard.`,
            kin: `${dead.first} had been seeing ${client.first}’s husband.`,
            guilty: `${dead.first} had found out where the money for the wells went. ${sister.first} has “a better way of asking” now.`,
          }),
          hint: `${dead.name}, who dies in it, had a sister. She has a bar.`,
        },
        {
          id: "child.asked",
          what: `buy a record from ${child.first}, and talk about family`,
          at: "market",
          with: "child",
          needs: { all: ["client.meet"], not: ["trail"] },
          roll: { resists: true },
          says: on({
            fake: `It isn’t ${client.first}. ${client.He} faints when ${client.he} cuts ${client.his} finger. And ${child.first} has heard this one: ${child.his} old teacher got a recording, and so did a judge. All last month, all with a windmill on the tin. Somebody bought a lot of cake tins.`,
            kin: `${child.He} keeps looking over the player’s shoulder. It was in a trunk in the attic. ${child.He} was only looking for the medal, to sell it. ${child.He} says that the family can afford it, and that they have been paying for it anyway, the lot of them, for ${years} years. Then ${child.he} says that ${child.he} never said that.`,
            guilty: `There was a night, ${child.first} says. ${child.He} was seven. ${client.first} came home wet through and sat on the edge of the bath with a bag of ice on one knee, and asked ${child.him} what ${child.he} had learned at school. It was the only time ${client.he} ever asked.`,
          }),
          note: on({
            fake: `Other respectable people have been getting recordings, with the same cake tins.`,
            kin: `${child.first} found the recording in a trunk in the family attic.`,
            guilty: `${client.first} came home one night ${years} years ago, wet through, with a hurt knee.`,
          }),
          hint: `${child.name} does not talk to ${client.first}, and sells records a few feet from where the money is left.`,
        },
        {
          id: "end.back",
          what: on({
            fake: `go back with the other eleven, and take the place to pieces`,
            kin: `buy ${child.first} back`,
            guilty: `find where they have taken ${sister.first}, and take her home`,
          }),
          at: on({ fake: "studio", kin: "market", guilty: "bar" }),
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It goes wrong twice, and costs a window, a tooth and a very old bottle of something. But it is done, and the recording is in the player’s hand.`,
          },
          says: on({
            fake: `A judge, a teacher, a bishop, a woman who reads the weather. They have none of them ever broken a window before. By the end of the night the bishop has done six.`,
            kin: `${crew.Name} would rather have money than a musician. Everybody would. They throw in the trunk.`,
            guilty: `Half of the bar comes along, with stools. She is in the back of a parked car, and quite calm. She has bitten one of them. The recording was in her shoe the whole time.`,
          }),
          note: `You went back, and came away with the recording.`,
          hint: on({
            fake: `There are eleven other people who would like those machines broken.`,
            kin: `${crew.Name} do sell things, at the market, and ${child.first} is a thing they have.`,
            guilty: `The people in ${sister.first}’s bar have known her for years, and none of them is doing anything tonight.`,
          }),
        },
        {
          id: "give.back",
          gain: "transfer",
          what: `hand the recording over to ${client.first}, and say nothing`,
          at: "office",
          with: "client",
          needs: { all: ["got"] },
          final: true,
          says: on({
            fake: `${client.first} holds it up to the light. ${client.He} has it burned in a bucket, in the yard, and watches until it is quite gone. ${client.He} still does not look sure.`,
            kin: `${client.first} puts it away in a drawer and locks the drawer. “He was sorry every day,” ${client.he} says. ${client.He} does not ask who had it. ${client.He} turns the photograph the right way round.`,
            guilty: `“And the name?” asks ${client.first}, very gently. The chip goes into the bucket. ${client.He} pays, and counts it out, and gets up to see the player to the door, a little stiffly.`,
          }),
          ends: "burned",
        },
        {
          id: "give.out",
          what: on({
            fake: `give the whole trick to the screamsheets, with ${client.first} telling it`,
            kin: `sit ${client.first} and ${child.first} down in one room with ${sister.first}`,
            guilty: `let ${sister.first} play it, where ${client.first} has to hear it`,
          }),
          at: on({ fake: "office", kin: "bar", guilty: "bar" }),
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            fake: `${client.first} does it with a shaking voice, in front of eleven other people with cake tins on their knees. Then somebody in the third row asks if they might say something about the rain.`,
            kin: `It takes a long time for anybody to speak. Then ${client.first} says his name, the whole of it, and what he did. ${sister.first} fills four glasses. ${client.first} asks where to sit, and ${sister.first} thinks about it, and pulls out the stool.`,
            guilty: `The big screen over the bar is on for the debate. ${client.first} is halfway through a sentence about water when it changes to a yard, at night, in the rain. The whole bar goes quiet. Up there, live, in front of everybody, ${client.first} puts a hand down to ${client.his} knee.`,
          }),
          ends: "aired",
        },
      ],
      events: [
        {
          id: "end",
          at: "end",
          when: { all: ["trail"], not: ["end.back"] },
          is: on({
            fake: `The machines are running. ${crew.how} ${crew.boss.name} has the chair by the door. There is a new photograph on the wall, at the end of the row, still wet, and it is of the player. “We were just talking about you,” ${crew.boss.he} says.`,
            kin: `“You’re from ${client.first},” says ${child.first}, and looks almost glad. Then the new lock comes off the door in one piece. ${crew.how} ${crew.boss.name} says that Friday has been moved up.`,
            guilty: `${sister.first} has poured two. “I don’t want money,” she says. “I want ${client.him} to say it.” Then there are feet on the stairs, and they are in very good shoes. ${crew.how} ${crew.boss.name} nods to the player like a colleague. “Thanks,” ${crew.boss.he} says. “We’ll take it from here.”`,
          }),
          threat: {
            who: "crew.1",
            over: on({
              fake: "touching the machines",
              kin: `standing in front of ${child.first}`,
              guilty: `standing between them and ${sister.first}`,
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
          at: "end",
          beside: those(
            truth === "kin" && { who: "child" },
            truth === "guilty" && { who: "sister" },
          ),
          plan: {
            as: on<Record<string, "trigger" | "minded">>({
              fake: {},
              kin: { child: "minded" },
              guilty: { sister: "trigger" },
            }),
            goal: [
              on<PlannedGoal>({
                fake: {
                  kind: "work",
                  rounds: 6,
                  work: {
                    need: 4,
                    name: "the master machine",
                    breaks: true,
                    near: ["server-rack", "data-term", "terminal", "console", "cabinet"],
                  },
                  says: "Wipe the masters before they are sent out",
                  met: `Thirty people stopped having done something. ${client.first} was the third.`,
                  broke: `It made a noise like a yard full of rain, and stopped.`,
                  missed: `They went out, all thirty of them, to nobody in particular. It will be a noisy week, and then somebody will notice the rain. The masters are in the player’s bag.`,
                },
                kin: {
                  kind: "out",
                  guard: "child",
                  says: `Get ${child.first} out of there`,
                  met: `${child.first} went down the fire escape with the trunk in both arms and would not let go of it.`,
                  hurt: `${child.first} was hurt, and asked somebody to call ${client.first}, and then said not to.`,
                },
                guilty: {
                  kind: "hold",
                  rounds: 5,
                  guard: "sister",
                  says: `Keep ${sister.first} alive`,
                  met: `The whole street was at its windows by then, and one or two were on the stairs with pans. People in good shoes do not care for witnesses.`,
                  hurt: `${sister.first} was hurt. She said that she had waited ${years} years, and could wait for an ambulance.`,
                },
              }),
            ],
          },
        },
      ],
      endings: [
        {
          id: "burned",
          title: "In a bucket",
          over: `${client.first} has it, and nobody else does.`,
          after: on({
            fake: [
              is(
                `${client.first} won, by a little. ${client.He} is a good councillor. ${client.He} has stopped going out in the rain.`,
              ),
              is(
                `${cutter.first} makes films about otters now. People say that they are extraordinarily real.`,
              ),
            ],
            kin: [
              is(
                `${client.first} won. There was a small notice in the back of the paper to say that ${sister.first}’s bar had been left some money, by nobody.`,
              ),
              is(
                `${child.first} came home for a Sunday. Nobody mentioned the trunk. It was very quiet.`,
              ),
            ],
            guilty: [
              is(`${client.first} won, by a lot. There are going to be three more wells.`),
              is(
                `${sister.first}’s bar has changed hands. The stool has gone. Nobody will say where she went, and the ones who know look at the floor.`,
              ),
            ],
          }),
          pay: on({
            fake: share(1, `${client.first} paid all of it, in new notes.`),
            kin: share(1, `${client.first} paid all of it, in new notes.`),
            guilty: share(
              1.75,
              `${client.first} paid all of it, and then the same again, very nearly, for the name.`,
            ),
          }),
          broker: 1,
          keeps: [
            { who: "client", by: 2, is: "On the council, and does not forget a favor." },
            ...those(truth === "guilty" && { who: "child", by: -3, is: "You gave it back." }),
          ],
        },
        {
          id: "aired",
          title: on({ fake: "RAIN, HEAVY", kin: "Four glasses", guilty: "Hearing it said" }),
          over: on({
            fake: `Everybody knows how it was done.`,
            kin: `They know, all three of them, and nobody else has to.`,
            guilty: `Everybody heard it.`,
          }),
          after: on({
            fake: [
              is(
                `Forty-one people have come forward. They have dinner once a month. The bishop brings a different window catch every time, for luck.`,
              ),
              is(
                `${client.first} lost. ${client.He} says that ${client.he} has not slept so well in years.`,
              ),
            ],
            kin: [
              is(`${client.first} stood down, for family reasons, and for once that was why.`),
              is(
                `${child.first}’s band has played at last. It was in ${sister.first}’s bar, and there were nine people, and one of them was ${client.first} with ${client.his} fingers in ${client.his} ears.`,
              ),
            ],
            guilty: [
              is(
                `They came for ${client.first} at the studio door. ${client.He} asked the officer’s name, and used it.`,
              ),
              is(
                `Anybody can sit on the stool now. ${sister.first} has unscrewed the plate, and put it up over the bar.`,
              ),
            ],
          }),
          pay: on({
            fake: share(1, `${client.first} paid all of it, and the other eleven sent a cake tin.`),
            kin: share(1, `${client.first} paid all of it, and thanked you, and meant it.`),
            guilty: share(
              0.75,
              `${client.first} had only paid the first part. ${sister.first} gave you the cake tins. “It was never mine,” she said.`,
            ),
          }),
          broker: on({ fake: 2, kin: 2, guilty: 0 }),
          keeps: [
            ...(truth === "guilty"
              ? []
              : [{ who: "client", by: 3, is: "Digs wells. You did it the hard way." }]),
            ...(truth === "fake"
              ? []
              : [{ who: "sister", by: 4, is: "Has a bar, and a stool in it that is yours." }]),
            ...(truth === "kin"
              ? [{ who: "child", by: 3, is: "Owes you for a trunk, and a Friday." }]
              : []),
          ],
          news: on({
            fake: [
              {
                headline: "It was the rain",
                deck: "Thirty respectable people did not do it. A sound library is helping with inquiries.",
              },
            ],
            guilty: [
              {
                headline: "Candidate’s knee gives way",
                deck: `${client.name} is answering questions about a yard, ${years} years ago.`,
              },
            ],
            kin: [
              {
                headline: "Candidate stands down",
                deck: `${client.name} leaves the race for family reasons.`,
              },
            ],
          }),
        },
        {
          id: "late",
          title: "Sunday",
          over: `It went out.`,
          after: [
            is(
              `It was on every screen in the district by nine. ${client.name} has gone abroad for ${client.his} health. Nobody has ever explained it, and everybody has a theory, and most of them mention the rain.`,
            ),
          ],
          pay: nothing,
          broker: -2,
        },
      ] satisfies StoryEnding[],
    };
  },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
