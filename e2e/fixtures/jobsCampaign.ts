// Playwright substitutes only the network boundaries. Reloads read the saved
// ledger. A scripted narrator makes controls and distances reproducible.
import { fakeBackend, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import { dueFight } from "@/features/life/gm/storyAnswer";
import type { GmAnswer, GmAsk } from "@/features/life/gm/schema";

const stored = sessionStorage.getItem("jobs-campaign");
// A Vite hot update can add a timestamp to one import. All instances
// share this tab's campaign, even after changes to the fixture itself.
export const db: Db =
  (window as unknown as { jobsDb?: Db }).jobsDb ??
  (stored ? JSON.parse(stored) : freshDb({ location: "u2", day: 1, eurobucks: 700 }));
db.character.finance!.home_place_key = "u2";
if (new URL(location.href).searchParams.has("media")) {
  db.character.character.role = "media";
  db.character.roleAbility!.ability_id = "credibility";
}
const backend = fakeBackend(
  () => db,
  () => new Date().toISOString(),
);
export const api = {
  ...backend,
  async saveLifeNetAction(p: Parameters<typeof backend.saveLifeNetAction>[0]) {
    const seq = await backend.saveLifeNetAction(p);
    if (sessionStorage.getItem("drop-net-response")) {
      sessionStorage.removeItem("drop-net-response");
      throw new Error("Reply lost after commit.");
    }
    return seq;
  },
  async saveJobAction(p: Parameters<typeof backend.saveJobAction>[0]) {
    if (p.kind === "trip" && sessionStorage.getItem("hold-trip")) {
      const n = Number(sessionStorage.getItem("trip-count"));
      sessionStorage.setItem("trip-count", String(n + 1));
      await new Promise<void>((release) =>
        window.addEventListener("release-trip", () => release(), { once: true }),
      );
    }
    return backend.saveJobAction(p);
  },
};
window.addEventListener("pagehide", () =>
  sessionStorage.setItem("jobs-campaign", JSON.stringify(db)),
);
Object.assign(window, { jobsDb: db });

export const lifeTurnFn = async () => ({
  situation: { title: "Evening", description: "" },
  actions: [
    {
      label: "Study the doorway",
      description: "Watch who comes and goes.",
      timeMinutes: 5,
      skillId: "perception",
      knownCost: 400,
    },
    {
      label: "Take a shift",
      description: "Work the evening.",
      timeMinutes: 240,
      knownCost: null,
      skillId: null,
    },
    {
      label: "Make a call",
      description: "Ask a friend what they know.",
      timeMinutes: 10,
      knownCost: null,
      skillId: null,
    },
  ],
  timeSpent: 0,
  resolution: "",
  proposedActions: [],
  observations: [],
  deltas: [],
  question: null,
  newSituation: null,
});

export const gmLifeTurnFn = async ({ data }: { data: GmAsk }): Promise<GmAnswer> => {
  const { job, player, rolled, story } = data;
  if (rolled && sessionStorage.getItem("drop-next-reply")) {
    sessionStorage.removeItem("drop-next-reply");
    throw new Error("The reply was interrupted.");
  }
  const long = player.includes("full account");
  const introduces = story && !rolled && player.includes("hear the client");
  const check = story?.rolls.find(
    (s) =>
      (s.id === "campus.ask" && /students/.test(player)) ||
      player === "I " + s.what + "." ||
      s.ways?.some((w) => w.words === player),
  );
  const way = check?.ways?.find((w) => w.words === player);
  const calling = !story && player.startsWith("I call Fanta Senait back");
  const fight = /stand up to/i.test(player) && job?.here && job.guards?.length && !rolled;
  const trying = /duck past/i.test(player) && job?.here && !rolled;
  const reach = job?.here && /pick up/i.test(player);
  const deliver = job?.inHand && /hand (it|the)/i.test(player);
  const agreed = /I'm in|take the job/i.test(player);
  // Select only actions the real campaign currently offers the narrator.
  const chosen = introduces
    ? "harrow.meet"
    : player.includes("left behind")
      ? "hall.paper"
      : player.includes("the address")
        ? "end.harrow"
        : player.includes("call back")
          ? "friend.tells"
          : null;
  const free =
    !rolled && story?.simply.find((s) => s.id === chosen || player === "I " + s.what + ".");
  const investigate =
    !rolled && player.includes("boarded doors") && story?.rolls.find((s) => s.id === "carts.watch");
  const incident = story?.happens?.fight === "opera" && !rolled ? dueFight(data) : null;
  function narration() {
    if (story && data.location === "u2" && sessionStorage.getItem("longer-opening")) {
      return (
        story.broker.split(" ")[0] +
        " sends a pin. Night City University. A little bowl of noodles blinks on the map.\n\n“They’re asking for eight hundred worth of quiet. Harrow’s at that cart and he’s been there long enough to order twice. He’s the one you want to talk to about Lucy.”"
      );
    }
    if (calling)
      return "“I’ve got ten minutes on the sheet,” Fanta says. “How many do you remember?”";
    if (long)
      return [
        "A hundred voices on the same wire. You hear her laugh before you hear her name.",
        ...Array.from(
          { length: 5 },
          (_, i) =>
            "She slides another sheet under the glass. This time someone has torn the corner off the list. At the bottom, a scrawl in green pen. A phone number and a date. Page " +
            (i + 1) +
            ".",
        ),
        "One last name. She lets you read it and feeds the list into the shredder.",
      ].join("\n\n");
    if (incident) return story!.happens!.is;
    if (introduces) return "Mr. Harrow says, “Quiet means no police and no reporters.”";
    if (free) return free.gives;
    if (investigate) return "You have a good view from the foot of the steps.";
    if (story?.waiting)
      return "You hear a little breath of relief. “All right. I’ll wait for you.”";
    if (story && new URL(location.href).searchParams.get("pilot") === "personal")
      return "A hand on your elbow. “Thanks for coming.”";
    const visit = new URL(location.href).searchParams.get("pilot");
    if (story && visit === "studio") {
      if (rolled)
        return rolled.worked
          ? "From the other side of the street you hear a whistle."
          : "The lamp rocks. Fanta marks a lost take on the back of her hand.";
      return check
        ? "The whole crew is watching you."
        : "Someone in a rubber mask points you toward Fanta’s chair.";
    }
    if (story && visit === "hotel") {
      if (rolled)
        return rolled.worked
          ? "The engineer stays on the line."
          : "Water shoots up the stairs. You jump back.";
      return check ? "You can hear water moving." : "The clerk opens the register.";
    }
    if (story && rolled)
      return rolled.worked
        ? "Your Agent lights up with a reply."
        : "A student recognizes you from a picture.";
    if (rolled)
      return rolled.worked
        ? "The door clicks shut behind you. Your footsteps are the only sound in the corridor."
        : "The guard turns. You can see your reflection in her glasses.";
    if (trying)
      return "The desk clerk looks down at her screen. One of the guards is still watching the door.";
    if (reach) return "The weight shifts as you lift the crate. Something rattles inside.";
    if (deliver) return "Your contact takes the crate, thumb already on the latch.";
    if (job?.meeting?.here)
      return "Two fingers lift from a corner booth. Your contact has kept you a seat.";
    if (job?.here)
      return "Behind the desk a woman taps the same spot on her monitor twice.\n\n“Got a name for me?”";
    if (job)
      return "Your Agent buzzes. A pin lands on the map.\n\n“Keep the seal on it, all right?”";
    if (!story && !data.offered)
      return "The train clears the crossing. People start to move again.";
    return data.location === "u2"
      ? "A pin lands on your Agent. You hear the rattle of a train on the other end.\n\n“Harrow’s at the noodle cart. Ask him what he means by quiet.”"
      : "Rain ticks against the awning. Steam from the cook’s stockpot drifts across the pavement.\n\nA man in a pressed shirt checks his watch.";
  }
  return {
    scene: narration(),
    after: player,
    minutes: 0,
    costs: [],
    call: calling ? "fanta" : "",
    does: [],
    hands: [],
    faces: [],
    check: investigate
      ? {
          skillId: "perception",
          dv: investigate.dv!,
          stakes: {
            win: investigate.aim ?? "Learn who uses the door.",
            lose: investigate.risk!,
            cash: "none",
            item: "",
            bet: 0,
            step: investigate.id,
          },
        }
      : check && !rolled
        ? {
            skillId: way?.skill ?? (check.id === "campus.ask" ? "persuasion" : "perception"),
            dv: check.dv!,
            stakes: {
              win: check.aim ?? "Get a closer look.",
              lose: way?.risk ?? check.risk!,
              cash: "none",
              item: "",
              bet: 0,
              step: check.id,
              ...(way && { via: way.via }),
            },
          }
        : trying
          ? {
              skillId: "athletics",
              dv: 13,
              stakes: {
                win: "Get through the entrance before the guard turns.",
                lose: "The guard gets a good look at you.",
                item: "",
                cash: "none",
                bet: 0,
                past: ["way", "eyes"],
              },
            }
          : null,
    offer: agreed ? "yes" : "none",
    job:
      reach || deliver
        ? {
            past: reach ? ["hold"] : [],
            thing: reach ? "taken" : "handed_over",
            fixed: false,
            heard: false,
            quits: null,
          }
        : null,
    story: incident
      ? { did: [], seen: story!.happens!.id, met: [], quits: false, costs: 0 }
      : free
        ? { did: [free.id], met: free.who ? [free.who] : [], quits: false, costs: 0 }
        : null,
    unsaid: false,
    notes: incident
      ? { where: data.place.name, fight: incident }
      : introduces
        ? {
            where: data.place.name,
            view: { at: data.location, speaker: { id: "harrow", kind: "story" } },
          }
        : fight
          ? {
              where: "By the front desk",
              fight: {
                against: job!.guards!.map(({ id, name, kind, look }) => ({ id, name, kind, look })),
                others: [],
                crowd: "empty",
                wants: "beat",
              },
            }
          : { where: data.place.name },
    met: [],
    noticed: [],
    people: { remember: [], warmer: [], settled: [], numbers: [] },
    provenance: {
      narrator: "life",
      promptVersion: "jobs-fixture",
      model: "fixture",
      servedModel: "fixture",
    },
  };
};
