/** A singer who has been told not to go on. House rule.
 * Whoever plays this game should not read on. */
import type { PlannedGoal } from "../../stories/fightPlan";
import type { StoryEnding, StoryStep } from "../../stories/storyTypes";
import { everybody } from "../deal";
import { by, is, nothing, share, those, type Plot, type Where } from "../tale";

type Truth = "song" | "label" | "self";

export const GIG: Plot = {
  id: "gig",
  truths: ["song", "label", "self"],
  tell(d, drawn) {
    const truth = drawn as Truth;
    const on = <T>(all: Record<Truth, T>) => by(truth, all);
    const star = d.who("star", { as: "rocker", hair: "mohawk" });
    const agent = d.who("agent", { as: "suit" });
    const fan = d.who("fan", { as: d.pick(["street", "worker", "courier"] as const) });
    const door = d.who("door", { as: "bouncer" });
    const crew = d.crew(
      on({
        song: ["valentinos", "glass", "tygers"],
        label: ["militech", "saka", "kestrel"],
        self: ["glass", "tygers", "maelstrom"],
      } as const),
    );
    const club = d.place("club");
    const flat = d.place("cubes");
    const office = d.place("office");
    const bar = d.place("meet");
    const song = d.pick([
      "“Low Tide”",
      "“Copper Wire”",
      "“Sleep on the Roof”",
      "“Nobody’s Birthday”",
    ]);
    const band = d.pick(["Static Mothers", "The Late Fees", "Hotel Fire", "Soft Targets"]);
    return {
      title: d.pick(["Third Song In", "Encore", "Dead Air"]),
      crew,
      mid: ["notes.read", "agent.papers", "fan.talks", "door.film", "star.owns"],
      main: ["end", "end.back"],
      left: `${star.first} went on. The third song was ${song}. There is a recording of it, and it stops.`,
      gift: {
        asks: "I hear you’re working the show. Can you talk somewhere quiet?",
        says: on({
          song: `They knew the bass player ${band} had at the start, the one nobody mentions. That was who wrote ${song}. There was a funeral, and ${star.first} did not go.`,
          label: `They play cards with somebody from the label. ${star.first} owes them three records and has not got one. There is a policy on ${star.him}. There is always a policy.`,
          self: `They have seen the handwriting on one of those notes. It is the same as on the set list taped to the stage.`,
        }),
        note: on({
          song: `${song} was written by ${band}’s first bass player, who is dead. ${star.first} has never said so.`,
          label: `${star.first}’s label has insured ${star.him} for a good deal.`,
          self: `The threats and the set lists are in the same handwriting.`,
        }),
        sets: ["knows.friend"],
      },
      offer: {
        line: "a singer who is not frightened, and says so every two minutes",
        client: star,
        org: band,
        pitch: `“${star.name}, out of ${band}. You’ve heard ${song}, everybody has. Somebody’s sending notes. Don’t go on Friday, or you’ll be dead by the third song. Friday’s sold out, and ${star.first} would sooner be shot than cancel, which is the word for word of it. ${star.He} wants somebody with ${star.him} who can tell a fan from a bullet. ${d.pays}, and you’re on the list for life.”`,
        ask: `Find out who is writing to ${star.name}, and get ${star.him} through the show`,
        risk: `Whoever is writing the notes. ${capital(crew.name)} have been asking about the back door.`,
        spot: "club",
      },
      days: { most: 3, ends: "late" },
      goal: [
        {
          when: { all: ["got"] },
          is: `The show is over, and ${star.first} is on ${star.his} feet. Say what ought to be said, or do not.`,
        },
        {
          when: { all: ["trail"] },
          is: `You know who wrote them. The show is at the club, and nothing is stopping ${star.first} going on.`,
        },
        {
          when: { all: ["star.meet"] },
          is: `Find out who is writing the notes before ${star.first} walks out on that stage.`,
        },
        { is: `${star.name} is at the club, not being frightened.` },
      ],
      turns: [
        { id: "got", when: { any: ["end.won", "end.calm", "end.back"] } },
        {
          id: "trail",
          when: {
            some: [
              2,
              ["notes.read", "agent.papers", "fan.talks", "door.film", "star.owns", "knows.friend"],
            ],
          },
          note: on({
            song: `Put together: the notes are about ${song}. ${fan.first}’s sister wrote it, and died, and nobody said her name. ${crew.Name} were her friends too, and are not the kind who write notes.`,
            label: `Put together: the label is writing them. A singer shot on stage sells for thirty years, and ${agent.first} has booked the cameras.`,
            self: `Put together: ${star.first} has been writing them. But ${crew.name} have read about it, and a dare is a dare.`,
          }),
        },
      ],
      people: [
        star.plays({
          card: `Sings for ${band}. Hired you`,
          is: `the singer of ${band}: all cheekbones and appetite, funny, vain, brave in public, and has not slept in a bed since the tour`,
          wants: "to go on. Everything else can be talked about",
          front: [
            {
              when: { all: ["got"] },
              is: `${star.He} is sitting on an amplifier with a towel round ${star.his} neck, shaking, and cannot stop smiling.`,
            },
            {
              is: on({
                song: `${star.He} talks about everything but ${song}. When it comes on somebody’s radio ${star.he} leaves the room.`,
                label: `${star.He} jokes about being worth more dead, and then stops, and says that it was ${agent.first} who said that first.`,
                self: `${star.He} knows the notes by heart, and corrects the player when they get a line wrong.`,
              }),
            },
          ],
          where: [{ spot: "club", as: "On the edge of the stage with bare feet" }],
          phone: { all: ["star.meet"] },
        }),
        agent.plays({
          card: `Looks after ${band} for the label`,
          is: `the label’s person: beautifully turned out, always between two calls, and has never been seen to listen to a song`,
          wants: "Friday to be the most watched Friday there has ever been",
          nerve: "hard",
          front: [
            {
              is: on({
                song: `${agent.He} says that there was some unpleasantness about a credit, years ago, and that it was settled, and names the figure as if it were a very good one.`,
                label: `${agent.He} says, with a hand on ${agent.his} heart, that nobody could ask ${star.first} to go on. ${agent.He} has had posters done in black.`,
                self: `${agent.He} says that you could not buy this kind of attention, and gives the player a rather long look.`,
              }),
            },
          ],
          where: [{ spot: "office" }],
          phone: { any: ["agent.papers"] },
        }),
        fan.plays({
          card: "At the front, every night",
          is: `somebody who has been at the front at every show ${band} have played this year, in the same coat, and never sings along`,
          wants: on({
            song: `one name, said out loud, once, into a microphone`,
            label: `to be believed by somebody`,
            self: `for it all to be true`,
          }),
          nerve: "soft",
          front: [
            {
              when: { any: ["fan.talks"] },
              is: `${fan.He} is easier now that somebody has asked, and keeps thinking of other things to say.`,
            },
            {
              is: on({
                song: `${fan.He} has a photograph of ${band} in the early days, with four people in it. There are three now.`,
                label: `${fan.He} has a wall of bootlegs and says that somebody has been in the lighting rig who was not there for the lights.`,
                self: `${fan.He} has every one of the notes pinned up, in copies, and is thrilled to meet somebody who has seen the real ones.`,
              }),
            },
          ],
          where: [{ spot: "flat" }],
          phone: { any: ["fan.talks"] },
        }),
        door.plays({
          card: "Works the door",
          is: `the door at the club for sixteen years: knows every face, forgets no coat, reads romances between customers`,
          wants: "nobody hurt on the premises, and to finish the chapter",
          kind: "enforcer",
          front: [
            {
              is: `${door.He} keeps one finger in the book while talking, and does not take ${door.his} eyes off the street.`,
            },
          ],
          where: [{ spot: "bar", as: "In the corner with a paperback, on a night off" }],
          phone: { any: ["door.film"] },
        }),
        ...crew.people(
          [{ when: { all: ["end"], not: ["got"] }, spot: "club" }] satisfies Where,
          on({
            song: `${star.first} never to sing it again`,
            label: `one clean shot, third song in, with the lights right`,
            self: `to be the ones who really did it`,
          }),
          on({
            song: `${crew.boss.He} says that this is for a friend. ${crew.boss.He} says her name, and waits to see if ${star.first} knows it.`,
            label: `${crew.boss.He} has a crew pass, a ladder and a long flat case, and is looking at ${crew.boss.his} watch.`,
            self: `${crew.boss.He} is grinning, and has one of the notes pinned to ${crew.boss.his} jacket like a ticket.`,
          }),
        ),
      ],
      spots: [
        {
          id: "club",
          name: "The club",
          placeKey: club,
          why: `${band} are playing here, and ${star.first} has been sleeping in the dressing room.`,
          now: [
            is(
              `Cables, cases, a drum being hit once a second by somebody patient. ${star.first} has a strip of tape on the stage with a cross on it, where ${star.he} stands for the third song.`,
              { not: ["got"] },
            ),
            is(`Four thousand people have gone home hoarse. Somebody is sweeping up glow sticks.`, {
              all: ["got"],
            }),
          ],
        },
        {
          id: "office",
          name: "The label",
          placeKey: office,
          open: { all: ["star.meet"] },
          why: `${agent.name} looks after ${band} from here.`,
          now: [
            is(
              `Gold discs, and a sofa nobody has ever sat on. On the big table, face down, there is a stack of posters.`,
            ),
          ],
        },
        {
          id: "flat",
          name: `${fan.first}’s cube`,
          placeKey: flat,
          open: { all: ["star.meet"] },
          why: `${fan.name} has been at the front of every show this year, and never sings along.`,
          now: [
            is(
              `A cube hotel, second tier, and one door with a ${band} sticker over the number. Inside every inch of the wall is ${band}.`,
            ),
          ],
        },
        {
          id: "bar",
          name: "Where the door drinks",
          placeKey: bar,
          open: { all: ["star.meet"] },
          why: `${door.name} has done the door at the club for sixteen years, and drinks here on nights off.`,
          now: [
            is(
              `A bar with a good lamp in one corner, and ${door.name} under it. People have left a clear space round the book.`,
            ),
          ],
        },
      ],
      steps: [
        {
          id: "star.meet",
          what: `hear about the notes`,
          at: "club",
          with: "star",
          says: `There are six. The first came the week they put the tickets on sale. They come under doors, into pockets, once inside a sandwich. Don’t go on Friday. You know what you did. Dead by the third song. ${star.first} does them in different voices. ${agent.name} at the label says to leave it to the label. There is somebody who is always at the front, in the same coat, and it is starting to get to ${star.him}. ${door.name} would know the name. ${star.He} is going on, whatever they find. They can stop asking.`,
          note: `Six notes: do not go on, or be dead by the third song. ${agent.name} runs things at the label. ${fan.name} is at the front every night. ${door.name} does the door.`,
        },
        {
          id: "notes.read",
          gain: "evidence",
          what: "go over the six notes",
          at: "club",
          needs: { all: ["star.meet"] },
          roll: { dv: 13 },
          says: on({
            song: `“You know what you did” is in all of them, and nobody has asked what. The words are odd, and too good. “I left the light on in the hall for you.” It takes a while to place it. It is the second verse of ${song}, the one that is on the first recording and has been cut from all the others.`,
            label: `They have been written by hand, by six different hands, on six different papers, and every one has the same thin gray line down the left side. That is a printer. Somebody ran them off, handwriting and all. On the back of the fifth, very faint, there is half of a letterhead with a gold disc on it.`,
            self: `The commas are lovely. Whoever is threatening ${star.first} has a sense of rhythm, and crosses things out to get a better word. The fourth note is written on the back of a set list, and the set list is for a show that had not happened yet.`,
          }),
          note: on({
            song: `The notes quote a verse of ${song} that was cut after the first recording.`,
            label: `The notes were all run off on one printer, and one has part of the label’s letterhead on it.`,
            self: `One of the notes is on the back of a set list, from before the show it was for.`,
          }),
          hint: `Everybody has read ${star.first}’s notes. Nobody has looked at them.`,
        },
        {
          id: "agent.papers",
          what: `get a look at what ${agent.first} has planned for Friday`,
          at: "office",
          roll: { dv: 15 },
          says: on({
            song: `There is a file with ${song} on the front of it, and a rubber band round it. Inside there is a letter, two years old, from a sister. She does not want money, she says. She wants Marisol’s name on it, where people can see it. Somebody has written across the top: “Paid. Do not reply.”`,
            label: `The posters are black. They have ${star.first}’s face on them, and two dates. The second one is Friday. There are nine cameras booked, and one of them has been marked “third song”, and there is a policy, signed, for more money than ${band} have ever made alive.`,
            self: `${agent.first} has a bill from a printer for ten thousand T-shirts. I WAS THERE FOR THE THIRD SONG. They were ordered nine days before the first note came. There is a message from ${star.first} clipped to it: “Told you I’d think of something.”`,
          }),
          note: on({
            song: `Somebody called Marisol wrote ${song}. Her sister asked for her name to be put on it, and the label did not reply.`,
            label: `${agent.first} has black posters ready, with Friday’s date on them, and a policy on ${star.first}’s life.`,
            self: `The label ordered shirts about the third song nine days before the first note.`,
          }),
          hint: `${agent.name}, at the label, has everything for Friday laid out on a table.`,
        },
        {
          id: "fan.talks",
          what: `ask ${fan.first} why ${fan.he} never sings`,
          at: "flat",
          with: "fan",
          roll: { resists: true },
          says: on({
            song: `“She used to sing it in the kitchen,” says ${fan.first}. ${fan.His} sister Marisol played bass, and wrote ${song} about the hall light in their mother’s flat. She was sick for a year. ${star.first} did not visit, and did not come to the funeral, and in the interviews ${star.he} says it came to ${star.him} in a dream. ${fan.first} wrote the notes. ${fan.He} would never. But ${fan.he} told some people about it, who loved her, and ${fan.he} cannot get them to answer the phone now.`,
            label: `${fan.first} listens. That is why ${fan.he} never sings. And there has been somebody up in the lights at the last three shows, who does not touch the lights. They look down a tube, at the cross on the stage, and write something in a book. ${fan.first} told the label. The label sent ${fan.him} a free shirt.`,
            self: `${fan.first} has all of them, ${fan.he} says, look. Not the notes. The drafts. ${fan.He} goes through the bins, ${fan.he} is not proud of it. “Dead by the second song” is crossed out, and “fourth”, and there is a doodle of a cat, and it is the cat ${star.first} draws on everything. ${fan.He} thinks that it is the best thing ${star.he} has ever written.`,
          }),
          note: on({
            song: `${fan.first} wrote the notes. ${fan.His} sister Marisol wrote ${song}. ${fan.He} told ${crew.name}, and they mean it.`,
            label: `Somebody has been up in the lights at the last three shows, sighting on the cross on the stage.`,
            self: `${fan.first} has the drafts of the notes, out of ${star.first}’s own bin.`,
          }),
          hint: `${fan.name} is at the front every night and never sings along. There is a reason for that.`,
        },
        {
          id: "door.film",
          what: `ask ${door.first} who has been round the back of the club`,
          at: "bar",
          with: "door",
          says: on({
            song: `Mourners, says ${door.first}, and turns down the corner of the page. ${crew.Name}, but in their good clothes. They had a wreath. They asked which door the band comes out of, and one of them asked if they do the old songs. ${door.He} did not care for how it was asked.`,
            label: `Somebody with a crew pass and clean hands. Sixteen years, says ${door.first}, and ${door.he} has never met a rigger with clean hands. The pass was good. It was signed for by the label.`,
            self: `${star.first}, says ${door.first}. At four in the morning, in a hat, pushing something under ${star.his} own door. ${door.He} took it for a love letter. But there have been others since, ${crew.name}, larking about, daring each other. It was in all the screamsheets by then. They have a pool on it.`,
          }),
          note: on({
            song: `${crew.Name} came round the back with a wreath, and asked if ${band} still do the old songs.`,
            label: `Somebody has a rigger’s pass, signed for by the label, and has never rigged anything.`,
            self: `${star.first} was seen pushing a note under ${star.his} own door. And ${crew.name} have started a pool on who will do it.`,
          }),
          hint: `${door.name} has done the door at the club for sixteen years, and is off tonight.`,
        },
        ...on<StoryStep[]>({
          song: [
            {
              id: "star.owns",
              what: `ask ${star.first} about Marisol`,
              with: "star",
              at: "club",
              needs: { any: ["fan.talks", "agent.papers", "knows.friend"], not: ["end"] },
              roll: { resists: true },
              says: `It goes very quiet. She wrote all of them, ${star.first} says. Everything on the first record. ${star.He} was going to say so. And then it was in a film, and then it had been a year, and there is no good day to start. ${star.He} has not been able to write a line since. ${star.He} asks what her sister is like.`,
              note: `${star.first} admits it. Marisol wrote the whole first record. ${star.He} would like to put it right, and does not know how.`,
            },
          ],
          label: [
            {
              id: "rig.climbed",
              what: "go up into the lights and see to whatever is up there",
              at: "club",
              needs: { any: ["fan.talks", "door.film", "agent.papers"], not: ["end"] },
              roll: { dv: 15 },
              says: `There is a clip on the rail, and a strip of white tape, and it all lines up with the cross on the stage like a finger. The player moves the cross. It is only a yard and a half. Nobody up there will notice until the third song.`,
              note: `There is a place for a rifle in the lights. You moved the cross on the stage a yard and a half.`,
            },
          ],
          self: [
            {
              id: "star.owns",
              what: `tell ${star.first} that you know who wrote them`,
              with: "star",
              at: "club",
              needs: {
                any: ["fan.talks", "door.film", "notes.read", "agent.papers", "knows.friend"],
                not: ["end"],
              },
              says: `“They’re good, though,” says ${star.first}, after a bit. “Aren’t they?” They had sold two hundred tickets. ${star.He} had not written a song in a year, and sat down to try, and what came out was a death threat, and it was the best thing ${star.he} had done in ages. ${star.He} has not heard about the pool. When ${star.he} does ${star.he} looks about nineteen.`,
              note: `${star.first} wrote the notes, to sell the show. ${star.He} did not know that anybody had taken them up on it.`,
            },
          ],
        }),
        {
          id: "show.on",
          what: `take your place beside the stage on the night, when the lights go down`,
          at: "club",
          needs: { all: ["trail"], not: ["end", "end.back"] },
          says: `Somebody hands the player a pass on a string and a pair of foam earplugs. From the side of the stage you can see everything: ${star.first}, the cross on the floor, and four thousand faces.`,
          note: `It is the night of the show, and you are beside the stage.`,
          hint: `The show will go on. The place to be is beside the stage, whenever you are ready for it.`,
        },
        {
          id: "end.back",
          what: `get ${star.first} back from the ones who took ${star.him} off the stage`,
          at: "bar",
          needs: { any: ["end.lost", "end.left"], not: ["got"] },
          roll: { dv: 15 },
          miss: {
            gets: true,
            says: `It costs a night, a favor and a good deal of shouting, and ${star.first} has lost ${star.his} voice for a month. But ${star.he} has ${star.his} throat.`,
          },
          says: `${door.first} finishes the chapter, puts in a bus ticket to mark the place, and stands up. Sixteen years on a door is a great many favors. ${star.first} is on the back step before it gets light, in somebody else’s coat, talking.`,
          note: `${door.first} helped you get ${star.first} back.`,
          hint: `${door.name} knows everybody who has ever been thrown out of anywhere.`,
        },
        {
          id: "say.true",
          what: on({
            song: `have ${star.first} say Marisol’s name, into a microphone`,
            label: `put ${agent.first}’s black posters where everybody can see them`,
            self: `have ${star.first} own up to all of it`,
          }),
          at: "club",
          with: "star",
          needs: { all: ["got", "trail"] },
          final: true,
          says: on({
            song: `${star.He} goes back out with no lights and no band. ${star.He} says who wrote it, and what she was like, and which hall it was. Then ${star.he} plays all of it, with the second verse. At the front, somebody in a coat is singing.`,
            label: `They go up on every wall between the club and the river by morning, with ${agent.first}’s signature blown up to the size of a door. ${star.first} has drawn a mustache on ${star.his} own face, on every single one.`,
            self: `${star.first} does it sitting on the edge of the stage, to the cleaners and forty people who missed the last train. ${star.He} reads them out, all six, in the voices. By the end they are asking for the drafts.`,
          }),
          ends: "true",
        },
        {
          id: "say.none",
          what: `take the money, and leave ${star.first} to ${star.his} encore`,
          at: "club",
          with: "star",
          needs: { all: ["got"] },
          final: true,
          says: on({
            song: `“Somebody out there really hated that song,” ${star.first} tells the cameras. ${star.He} is very good at it. ${star.He} does not look at the front row.`,
            label: `${agent.first} is the first to hug ${star.him}. ${agent.He} has a mark on ${agent.his} cuff, from a black poster, and has not noticed.`,
            self: `${star.first} tells the story four times in an hour, and it is longer each time. By the last one there were nine notes.`,
          }),
          ends: "encore",
        },
      ],
      events: [
        {
          id: "end",
          at: "club",
          when: { all: ["show.on"], not: ["end.back"] },
          is:
            `It is Friday, and the lights go down. ${star.first} walks out into the noise with bare feet, and nobody could have stopped ${star.him}. One song. Two. At the start of the third ` +
            on({
              song: `the first four notes of ${song} go up, and people at the front move apart. ${crew.how} ${crew.boss.name} has a wreath over one arm. ${crew.boss.He} says that ${star.first} can stop there, thank you.`,
              label: `the player looks up. ${crew.how} ${crew.boss.name} is on the gantry, on one knee, with the long flat case open beside ${crew.boss.him}. The others have come on from the wings with crew passes, and they are not looking at the band.`,
              self: `somebody jumps the barrier. ${crew.how} ${crew.boss.name} spreads ${crew.boss.his} arms to the crowd, and gets a cheer, because they think that it is part of the show.`,
            }),
          threat: { who: "crew.1", over: `getting between them and ${star.first}` },
          fight: "end",
        },
      ],
      fights: [
        {
          id: "end",
          who: everybody(crew),
          wants: "kill",
          crowd: "packed",
          at: "club",
          beside: [{ who: "star" }],
          plan: {
            as: { star: "minded", ...(truth === "label" && { "crew.1": "sniper" as const }) },
            goal: [
              on<PlannedGoal>({
                song: {
                  kind: "hold",
                  rounds: 4,
                  guard: "star",
                  says: `Keep ${star.first} alive to the end of the song`,
                  met: `The band never stopped. When the last note went there was a silence, and in it four thousand people worked out what they had been watching.`,
                  hurt: `${star.first} was hurt, and finished the song from the floor.`,
                },
                label: {
                  kind: "out",
                  guard: "star",
                  says: `Get ${star.first} out of the light and off that stage`,
                  met: `${star.first} went out through the kitchen, over ${door.first}’s shoulder, still singing. It is on nine cameras. It is not what they had been booked for.`,
                  hurt: `${star.first} was hit, not badly. ${star.He} has asked to keep the shirt.`,
                },
                self: {
                  kind: "hold",
                  rounds: 4,
                  guard: "star",
                  says: `Keep ${star.first} alive until the crowd catches on`,
                  met: `It took them a minute to see that the blood was real. Then the whole front of the crowd came over the barrier, and it was not to dance.`,
                  hurt: `${star.first} was hurt. ${star.He} kept saying that this was not in it.`,
                },
              }),
            ],
            ...(truth === "label" && {
              waves: [
                {
                  when: { not: ["rig.climbed"] },
                  round: 2,
                  warned: 1,
                  foes: [{ role: "sniper" as const, name: "Somebody else up in the lights" }],
                },
              ],
            }),
          },
        },
      ],
      endings: [
        {
          id: "true",
          title: on({ song: "The second verse", label: "Two dates", self: "The drafts" }),
          over: on({
            song: `Everybody knows who wrote ${song}.`,
            label: `Everybody has seen the posters.`,
            self: `${star.first} told them.`,
          }),
          after: on({
            song: [
              is(
                `It says MARISOL on the record now, over ${star.first}’s name and bigger. ${fan.first} has stopped coming to the shows. ${fan.He} says that ${fan.he} does not need to.`,
              ),
              is(
                `${star.first} wrote a new one, on the train. It is not very good. ${star.He} is delighted.`,
              ),
            ],
            label: [
              is(
                `${agent.first} is helping the insurers. So is everybody else at the label. The building is very quiet, and there are gold-colored squares on the walls.`,
              ),
              is(
                `${band} belong to themselves. They have no money at all, and a queue round the block.`,
              ),
            ],
            self: [
              is(
                `The drafts are in a gallery, behind glass, with the cat. ${fan.first} was asked to choose the frames.`,
              ),
              is(
                `They have sold out the next six. Nobody has sent ${star.first} anything but cats.`,
              ),
            ],
          }),
          pay: share(
            1,
            `${star.first} paid all of it, in door money, and you are on the list for life.`,
          ),
          broker: 2,
          keeps: [
            { who: "star", by: 4, is: `Sings for ${band}. You are on the list for life.` },
            { when: { all: ["fan.talks"] }, who: "fan", by: 3, is: "At the front, every night." },
            {
              when: { any: ["door.film", "end.back"] },
              who: "door",
              by: 1,
              is: "Works a door, and reads.",
            },
          ],
          news: on({
            song: [
              {
                headline: "The song had a sister",
                deck: `${band} stop a show to say who wrote ${song}.`,
              },
            ],
            label: [
              {
                headline: "Label had the posters ready",
                deck: `${star.name}, who is alive, has signed one.`,
              },
            ],
            self: [
              {
                headline: "Singer threatened by singer",
                deck: "The author says that the third note is the strongest, and is working on a fourth.",
              },
            ],
          }),
        },
        {
          id: "encore",
          title: "On the list",
          over: `${star.first} got through the show.`,
          after: on({
            song: [
              is(
                `${song} went back to the top. In the interviews it still came to ${star.him} in a dream. ${fan.first} still goes. ${fan.He} stands at the back now.`,
              ),
            ],
            label: [
              is(
                `${agent.first} sent flowers. There is another show in the spring. The cameras have been booked.`,
              ),
            ],
            self: [
              is(
                `There was a seventh note on Tuesday. The commas are not as good. ${star.first} says that it is not ${star.his}, and nobody believes ${star.him}.`,
              ),
            ],
          }),
          pay: share(
            1,
            `${star.first} paid all of it, in door money, and you are on the list for life.`,
          ),
          broker: 1,
          keeps: [
            { who: "star", by: 2, is: `Sings for ${band}. You are on the list for life.` },
            ...those(truth === "song" && { who: "fan", by: -3, is: "You knew her name." }),
          ],
        },
        {
          id: "fallen",
          when: { all: ["star.dead"] },
          title: "Lights up",
          over: `${star.first} is dead. You were an arm’s length away.`,
          after: [
            is(
              `They leave a microphone at the front of the stage now, wherever ${band} play, switched on. Nobody sings into it.`,
            ),
            is(
              `${fan.first} stood outside until it was light. ${fan.He} said that somebody ought to.`,
            ),
          ],
          pay: share(
            0.3,
            "The band sent some of it. There was no note. They did not know what to put.",
          ),
          broker: -1,
        },
        {
          id: "late",
          title: "It stops",
          over: `${star.first} went on without you.`,
          after: [
            is(
              `They got through two songs. ${band} have not said anything since, and there are candles outside the club. The recording of the third song has been played more than anything else this year.`,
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
