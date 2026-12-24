// Local rendering fixture. Only the capture runner resolves game reads to this module.
import {
  AGENT_CALL_ENDED,
  ROOM_KINDS,
  agentCallEventData,
  gmNotesEventData,
  type AgentCall,
} from "@/engine";
import { currentAgentCall } from "@/features/life/lifeAgentCall";
import type { Json } from "@/lib/backend";
import type { CheckRoll, PendingCheck } from "@/features/play/checkPrompt";
import { opposedCheckEvent, skillCheckEvent } from "@/features/campaign/skillCheckLog";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";

const params = new URLSearchParams(location.search);
const apartment = params.get("place") === "p4";
const atlantis = params.get("place") === "g6";
const afterlife = params.get("place") === "b1";
const coop = params.get("place") === "f11";
const studio = params.get("place") === "p5";
const dock = params.get("place") === "j1";
const shortCircuit = params.get("place") === "a11";
const waveFiveMarket = params.get("place") === "wave-five-market";
const waveSix = params.get("wave6");
const outdoorArt = params.get("outdoorArt");
const refreshArt = params.get("refreshArt");
const refreshRoom = ROOM_KINDS.find((kind) => kind === refreshArt);
const refreshTrips: Record<string, { from: string; to: string }> = {
  "mainland-cab-day-2": { from: "o3", to: "p4" },
  "southside-cab-day-1": { from: "g6", to: "x3" },
  "southside-cab-day-3": { from: "o3", to: "x3" },
};
const refreshTrip = refreshArt ? refreshTrips[refreshArt] : undefined;
const refreshAt =
  refreshTrip?.to ??
  (refreshRoom ? "p4" : refreshArt === "little-europe-street-day" ? "a1" : undefined);
const courtyard = outdoorArt?.startsWith("palms-");
const outdoorsAt = outdoorArt ? (courtyard ? "t9" : "a1") : undefined;
const fixtureMinute = outdoorArt?.endsWith("-night")
  ? 1320
  : refreshArt || outdoorArt || waveSix === "day" || waveSix === "street"
    ? 660
    : 1092;
const rollFixture = params.get("roll");
const callFixture = params.get("call");
const db = freshDb({
  location:
    refreshAt ??
    outdoorsAt ??
    (waveSix
      ? "a1"
      : apartment
        ? "p4"
        : atlantis
          ? "g6"
          : afterlife
            ? "b1"
            : coop
              ? "f11"
              : studio
                ? "p5"
                : dock
                  ? "j1"
                  : shortCircuit
                    ? "a11"
                    : "o3"),
  day: coop || dock || waveFiveMarket ? 2 : 1,
});
Object.assign(db.campaign, {
  name: "Fixer in Night City",
  home_place_key: "p4",
  minute: fixtureMinute,
  known_places: ["o3", "p4", "h8", "g6", "b1", "f11", "p5", "j1", "a11", "a1"],
});
Object.assign(db.character.character, {
  name: "Ren",
  handle: "",
  role: rollFixture ? "solo" : "tech",
  portrait_path: "fixture/ren",
});
Object.assign(db.character.roleAbility!, { ability_id: "maker" });
db.character.skills.push({
  ...db.character.skills[0]!,
  skill_id: "basic_tech",
  level: rollFixture ? 6 : 5,
});
if (rollFixture) {
  db.character.stats.tech = 6;
  db.character.stats.cool = 6;
  db.character.skills.find((skill) => skill.skill_id === "persuasion")!.level = 6;
  db.vitals.luck_current = rollFixture === "empty" ? 0 : 5;
}
const clock = {
  day: coop || dock || waveFiveMarket ? 2 : 1,
  minute: callFixture ? 1194 : fixtureMinute,
};
const walkOns = apartment
  ? [{ subject: "motel-desk-clerk", gender: "female" }]
  : [{ subject: "noodle-bar-cook", gender: "male", face: "noodle-bar-cook-male-older" }];
const title = apartment ? "Back in the Box" : "Ganymede Street Market";
const passage = apartment
  ? "The clerk looks up as you pass the chicken-wire desk. By the time your container door grinds shut, the argument two floors down is just a murmur.\n\nYour workbench is right where you left it."
  : "Steam rolls off the noodle stalls under a tangle of string lights. Past the cook, a hardware counter sits behind wire mesh and scarred plexiglass.\n\nMama Ishii sets down a greasy rag. Her eyes find yours.";
const bundle = {
  ...db,
  clock,
  current: null,
  memories: [],
  dead: [],
  rooms: [],
  job: null,
  wire: null,
  wireMissionId: null,
  phase: "life",
  neighborhood: {},
  places: {},
  cyberware: [],
  pressure: [],
  standings: [],
  sheet: [],
  discoveredTruths: [],
  pinnedGoals: [],
  lastFrame: null,
  hook: null,
  climb: { reputation: { level: 0 }, tier: { tier: { id: "street", name: "Street" } } },
  tally: { jobsFinished: 0 },
  ipAward: { daysUntil: 6 },
};
function event(type: string, summary: string, data: Json, roll: Json | null = null) {
  const seq = bundle.events.length + 1;
  bundle.events.push({
    campaign_id: db.campaign.id,
    beat_id: null,
    roll,
    id: String(seq),
    seq,
    type,
    summary,
    data,
    created_at: new Date().toISOString(),
  });
}
if (refreshTrip) {
  event("travelled", "You arrived by cab.", { ...refreshTrip, minutes: 17, mode: "by cab" });
} else if (refreshAt) {
  const where = refreshRoom ? "The " + refreshRoom : "Street outside Camden Court";
  event("life_narration", "You pause and look around.", {
    at: refreshAt,
    title: where,
    ...gmNotesEventData({
      where,
      view: { at: refreshAt },
      ...(refreshRoom && { room: { kind: refreshRoom, name: where, things: [] } }),
    }),
  });
} else if (outdoorsAt) {
  const viewing = outdoorArt === "lobby";
  event(
    "life_narration",
    courtyard
      ? "You pause beside the tailgate bench in the Palms courtyard."
      : viewing
        ? "You look down at the alley from inside the Camden Court lobby."
        : "You step up to the rooftop parapet.",
    {
      at: outdoorsAt,
      title: courtyard ? "Woodland Park" : "Camden Court",
      ...gmNotesEventData({
        where: courtyard
          ? "the Palms courtyard"
          : viewing
            ? "inside the lobby, by a window overlooking the alley"
            : "on the rooftop",
        view: { at: outdoorsAt },
      }),
    },
  );
} else if (waveSix) {
  if (waveSix === "travel") {
    event("travelled", "Travelled to Camden Court by cab (17 min).", {
      from: "g6",
      to: "a1",
      minutes: 17,
      mode: "by cab",
    });
  }
  if (waveSix === "moment") event("player_input", "I decide to walk away from the job.", {});
  event(
    "life_narration",
    waveSix === "street"
      ? "The street outside Camden Court is busy. A courier slows at the entrance."
      : waveSix === "travel"
        ? "Your cab pulls up at Camden Court. You step out into the night air."
        : waveSix === "moment"
          ? "You leave the offer behind. Whatever was promised on this job is over."
          : "You reach Camden Court. The entrance lights are glowing under the canopy.",
    {
      at: "a1",
      title: "Camden Court",
      ...gmNotesEventData({
        where: waveSix === "street" ? "Street outside Camden Court" : "Camden Court",
        view: { at: "a1" },
      }),
    },
  );
  if (waveSix === "moment")
    event("job_moved", "You abandoned the job.", {
      job: { missionId: "fixture-job", day: 1, ended: "quit" },
    });
} else
  event(
    "life_narration",
    rollFixture
      ? "A scrap alternator lies on the workbench, its copper winding exposed."
      : atlantis
        ? "Blue light shifts over the dance floor. Gio sets a glass on the bar."
        : afterlife
          ? "The Afterlife hums with low conversation."
          : coop
            ? "You arrive at the Co-Op. Tools click against the wall behind the counter."
            : studio
              ? "The lobby of Network 54 hums with production traffic."
              : dock
                ? "The water slaps the side of the dock."
                : shortCircuit
                  ? "People crowd around the tech bar at Short Circuit."
                  : passage,
    atlantis
      ? {
          title: "Club Atlantis",
          at: "g6",
          ...gmNotesEventData({
            where: "Dance floor",
            view: { at: "g6", area: { id: "floor", name: "Dance floor" } },
          }),
        }
      : afterlife
        ? { title: "The Afterlife", at: "b1" }
        : coop
          ? { title: "The Co-Op", at: "f11" }
          : studio
            ? { title: "Network 54 Offices", at: "p5" }
            : dock
              ? { title: "Dock 13", at: "j1" }
              : shortCircuit
                ? { title: "Short Circuit", at: "a11" }
                : { title, walkOns },
  );
if (callFixture === "incoming") writeCall("incoming");
if (waveFiveMarket)
  event("people_remember", "You owe the noodle cook 20eb.", {
    people: {
      memories: [
        {
          id: "fixture-debt",
          who: "noodle-bar-cook",
          name: "Kai",
          at: "o3",
          day: 1,
          kind: "you_owe",
          fact: "Pay back 20eb",
        },
      ],
      changes: [],
      warmer: [],
    },
  });

function writeCall(direction: AgentCall["direction"], answer?: string) {
  const call: AgentCall = {
    contactKey: "fixture-fixer",
    name: "Yuri Pastrana",
    role: "Fixer",
    direction,
  };
  event(
    "life_narration",
    answer ??
      (direction === "outgoing"
        ? "Traffic hums over the line. An espresso machine shrieks in the background.\n\n“Copper wire? Ren, you’re calling a fixer to broker raw scrap.”"
        : "Yuri’s voice comes over the Agent. “Ren. The market’s about to close. Still looking for someone to take your scrap?”"),
    { title: "A Line to Yuri", ...agentCallEventData(call) },
  );
}

export async function endAgentCall(_campaignId: string, contactKey: string) {
  const call = currentAgentCall(bundle.events);
  if (call?.contactKey === contactKey) {
    event(AGENT_CALL_ENDED, `Call ended with ${call.name}.`, agentCallEventData(call));
  }
}

if (rollFixture) {
  const opposed = rollFixture.startsWith("opposed");
  const intent = opposed
    ? "Convince Nao to release the parts."
    : "Strip usable copper wire from the scrap alternator.";
  event("check_prompt", intent, {
    skillId: opposed ? "persuasion" : "basic_tech",
    intent,
    ...(opposed
      ? {
          opposition: {
            npcKey: "nao",
            npcName: "Nao",
            skillId: "human_perception",
            statValue: 6,
            skillLevel: 6,
          },
        }
      : { dv: rollFixture === "failure" || rollFixture === "exact" ? 15 : 13 }),
  });
}

export async function loadLife() {
  if (rollFixture === "uncertain" && verifications === 1)
    throw new Error("Campaign refresh interrupted.");
  return structuredClone(bundle);
}
export async function liveTurn(
  _bundle: unknown,
  input: string,
  turn: { options?: boolean; minutes?: number; spend?: { amount: number } },
) {
  if (shortCircuit && !turn.options) {
    event("player_input", input, {});
    event(
      "life_narration",
      "The shelves and crates behind Short Circuit are quieter than the bar.",
      {
        title: "Short Circuit",
        at: "a11",
        ...gmNotesEventData({
          where: "Short Circuit, the back room",
          view: { at: "a11", area: { id: "service", name: "the back room" } },
        }),
      },
    );
    return;
  }
  if (waveFiveMarket && !turn.options) {
    event("player_input", input, {});
    const paid = input.includes("repay");
    event(
      "life_narration",
      paid
        ? "Kai checks the payment and settles the account."
        : "Kai looks up from the noodle counter. “Good to see you again.”",
      {
        title,
        at: "o3",
        walkOns: [
          {
            subject: "noodle-bar-cook",
            gender: "male",
            face: "noodle-bar-cook-male-older",
            name: "Kai",
          },
        ],
        ...gmNotesEventData({
          where: "Noodle counter",
          view: { at: "o3", speaker: { id: "noodle-bar-cook", kind: "walkon" } },
        }),
      },
    );
    if (paid)
      event("people_remember", "You settled the debt.", {
        people: {
          memories: [],
          changes: [{ id: "fixture-debt", how: "kept", day: 2 }],
          warmer: [],
        },
      });
    return;
  }
  if (studio && !turn.options) {
    event("player_input", input, {});
    event("life_narration", "You step onto the studio floor as a technician checks a camera.", {
      title: "Network 54 Offices",
      at: "p5",
      ...gmNotesEventData({
        where: "Network 54 Offices, the studio floor",
        view: { at: "p5", area: { id: "studio", name: "the studio floor" } },
      }),
    });
    return;
  }
  if (dock && !turn.options) {
    event("player_input", input, {});
    event(
      "life_narration",
      "Willy Maze puts his hands on the counter. “What are you looking for?”",
      {
        title: "Dock 13",
        at: "j1",
        ...gmNotesEventData({
          where: "the counter",
          view: { at: "j1", speaker: { id: "street@j1", kind: "person" } },
        }),
      },
    );
    return;
  }
  if (apartment && input === "I turn off the lamps in my tidy flat." && !turn.options) {
    event("player_input", input, {});
    event(
      "life_narration",
      "The tidy apartment is quiet. A little light leaks in from the window.",
      {
        title: "Evergreen Apartments",
        at: "p4",
        ...gmNotesEventData({
          where: "My flat",
          room: { name: "My flat", kind: "flat", state: "kept", light: "dark", things: [] },
          view: { at: "p4" },
        }),
      },
    );
    return;
  }
  if (coop && !turn.options) {
    event("player_input", input, {});
    const speaking = input.includes("Theo");
    event(
      "life_narration",
      speaking
        ? "Theo Vance replies, “If it can be repaired, we'll have the parts.”"
        : "You step into the Co-Op's workroom. Theo Vance sets down a tool.",
      {
        title: "The Co-Op",
        at: "f11",
        ...gmNotesEventData({
          where: "The Co-Op, the workroom",
          view: {
            at: "f11",
            area: { id: "workshop", name: "the workroom" },
            ...(speaking && { speaker: { id: "street@f11", kind: "person" as const } }),
          },
        }),
      },
    );
    return;
  }
  if (afterlife && !turn.options) {
    event("player_input", input, {});
    event("life_narration", "You settle into the snug away from the crowd.", {
      title: "The Afterlife",
      at: "b1",
      ...gmNotesEventData({
        where: "The Afterlife, the snug",
        view: { at: "b1", area: { id: "snug", name: "the snug" } },
      }),
    });
    return;
  }
  if (atlantis && !turn.options) {
    event("player_input", input, {});
    if (input === "I step out onto the street.") {
      event("life_narration", "You step out beneath the streetlights.", {
        title: "Club Atlantis",
        at: "g6",
        ...gmNotesEventData({ where: "on the street outside Club Atlantis", view: { at: "g6" } }),
      });
      return;
    }
    const entering = input === "I walk into the velvet alcove.";
    const looking = input === "I look out the window.";
    if (entering || looking || input === "I ask Lenora about the paper fish.") {
      event(
        "life_narration",
        entering
          ? "You step behind the curtain. Lenora Winn looks up."
          : looking
            ? "Seafoam flickers across the street. Lenora Winn says, “It does that every night.”"
            : "Lenora Winn smiles. “They keep the place company.”",
        {
          title: "Club Atlantis",
          at: "g6",
          ...gmNotesEventData({
            where: entering
              ? "Club Atlantis, Velvet alcove"
              : looking
                ? "the crescent seat by the window"
                : "by the crescent seat",
            view: { at: "g6", speaker: { id: "lenora", kind: "person" } },
          }),
        },
      );
      return;
    }
    event("life_narration", "Gio Katz looks up. “Slow until the next set.”", {
      title: "Club Atlantis",
      at: "g6",
      ...gmNotesEventData({
        where: "Downstairs bar",
        view: {
          at: "g6",
          area: { id: "bar", name: "Downstairs bar" },
          speaker: { id: "gio", kind: "person" },
        },
      }),
    });
    return;
  }
  if (callFixture && !turn.options) {
    const connected = currentAgentCall(bundle.events);
    event("player_input", input, {});
    if (connected)
      writeCall(connected.direction, "“Ask at the hardware counter. Tell them I sent you.”");
    else if (input.startsWith("I call")) writeCall("outgoing");
    else
      event("life_narration", "You send Yuri a message on your Agent.", { title: "On the Agent" });
    return;
  }
  if (!turn.options && input === "What is your best price?") {
    event("player_input", input, {});
    event("life_narration", "“Fifty,” she says.", {
      title,
      at: "o3",
      ...gmNotesEventData({
        where: "the counter",
        view: { at: "o3", speaker: { id: "street@o3", kind: "person" } },
      }),
    });
    return;
  }
  if (!turn.options && input === "I take the viewer.") {
    event("player_input", input, { requestId: "viewer" });
    event("life_narration", "She slides the viewer across the counter.", {
      title,
      at: "o3",
      ...gmNotesEventData({ where: "the counter", view: { at: "o3" } }),
    });
    event("inventory_changed", "+1 × Braindance Viewer", {
      request_id: "viewer",
      item_id: "braindance_viewer",
      quantity: 1,
      mode: "take",
    });
    return;
  }
  if (!turn.options && input === "I look at Mama’s stall.") {
    event("player_input", input, {});
    event("life_narration", "A warm light runs across the hardware counter.", {
      title,
      at: "o3",
      ...gmNotesEventData({
        where: "hardware counter",
        view: { at: "o3", area: { id: "mamas-stall", name: "Mama’s stall" } },
      }),
    });
    return;
  }
  if (!turn.options && input === "I enter the tidy workshop.") {
    event("player_input", input, {});
    event("life_narration", "A white light illuminates the clean bench.", {
      title,
      at: "o3",
      ...gmNotesEventData({
        where: "Workshop",
        room: { name: "Workshop", kind: "workshop", state: "kept", light: "white", things: [] },
        view: { at: "o3" },
      }),
    });
    return;
  }
  if (!turn.options && input === "I step into the clean clinic.") {
    event("player_input", input, {});
    event("life_narration", "White task lighting illuminates the exam chair.", {
      title,
      at: "o3",
      ...gmNotesEventData({
        where: "Clinic",
        room: { name: "Clinic", kind: "clinic", state: "kept", light: "white", things: [] },
        view: { at: "o3" },
      }),
    });
    return;
  }
  if (!turn.options && input === "She repays me.") {
    event("player_input", input, {});
    event("life_narration", "She checks the amount and settles her debt.", {
      title,
      at: "o3",
      ...gmNotesEventData({ where: "Workshop", view: { at: "o3" } }),
    });
    event("life_action", "Paid you back 20eb", { repaid: 20 });
    return;
  }
  if (!turn.options && input === "I enter the neon-lit workshop.") {
    event("player_input", input, {});
    event("life_narration", "Neon strips glint off the worn bench.", {
      title,
      at: "o3",
      ...gmNotesEventData({
        where: "Neon-lit workshop",
        room: {
          name: "Neon-lit workshop",
          kind: "workshop",
          state: "worn",
          light: "neon",
          things: [],
        },
        view: { at: "o3" },
      }),
    });
    return;
  }
  if (!turn.options && input === "I step into the back room.") {
    event("player_input", input, {});
    event("life_narration", "The little room smells of rain and solder.", {
      title,
      at: "o3",
      gm_notes: {
        where: "The back room",
        room: { name: "Back room", kind: "workshop", light: "white", state: "ruined", things: [] },
        view: { at: "o3" },
      },
    });
    return;
  }
  if (!turn.options && input.includes("Mama Ishii")) {
    event("player_input", input, {});
    bundle.clock.minute += 5;
    event(
      "life_narration",
      "Mama Ishii replies, “Depends. You buying for yourself or for somebody you hate?”\n\nShe keeps one finger on the cracked glass, right above a braindance viewer.",
      {
        title,
        walkOns: [],
        at: "o3",
        gm_notes: {
          where: "the counter",
          view: { at: "o3", speaker: { id: "street@o3", kind: "person" } },
        },
      },
    );
    return;
  }
  if (turn.options) {
    event("life_options", "", {
      actions: [
        {
          label: "Ask about new stock",
          description: "Ask who brought in the parts.",
          timeMinutes: 5,
          knownCost: null,
          skillId: null,
        },
        {
          label: "Inspect the parts",
          description: "Test the worn connector.",
          timeMinutes: 10,
          knownCost: 5,
          skillId: "basic_tech",
        },
      ],
    });
  } else if (input.includes("Inspect the parts")) {
    event("player_input", input, {});
    bundle.clock.minute += turn.minutes ?? 0;
    bundle.vitals.eurobucks -= turn.spend?.amount ?? 0;
    event("life_narration", "The connector has been filed down. You lean in for a closer look.", {
      title,
      walkOns,
    });
    event("check_prompt", "Inspect the connector", {
      intent: "Inspect the connector",
      skillId: "basic_tech",
      dv: 13,
    });
  } else {
    throw new Error("The capture fixture has no reply for this turn.");
  }
}

let requests = 0;
let verifications = 0;
export async function findSavedLifeCheck(_campaignId: string, promptId: string) {
  if (rollFixture === "uncertain" && ++verifications === 1)
    throw new Error("Ledger connection interrupted.");
  return (
    bundle.events.find(
      (row) =>
        row.type === "skill_check" &&
        (row.data as { prompt_event_id?: string })?.prompt_event_id === promptId,
    ) ?? null
  );
}

export async function commitLifeCheck(_bundle: unknown, pending: PendingCheck, roll: CheckRoll) {
  requests++;
  document.documentElement.dataset.rollRequests = String(requests);
  if (rollFixture === "unsaved" && requests === 1)
    throw new Error("The connection dropped before saving.");
  const context = {
    promptEventId: pending.eventId,
    skillName: pending.skillName,
    skillId: pending.skillId,
    luckSpent: roll.luckSpent,
  };
  const row =
    roll.kind === "opposed"
      ? opposedCheckEvent(db.campaign.id, roll.result, context)
      : skillCheckEvent(db.campaign.id, roll.result, context);
  event(row.type, row.summary ?? "", row.data ?? {}, row.roll ?? null);
  bundle.vitals.luck_current = (bundle.vitals.luck_current ?? 5) - roll.luckSpent;
  if (rollFixture === "saved" || rollFixture === "uncertain")
    throw new Error("The narrator did not answer.");
  if (rollFixture === "slow") {
    await new Promise<void>((resolve) =>
      window.addEventListener("fixture-finish-roll", () => resolve(), { once: true }),
    );
  }
  event(
    "life_narration",
    roll.result.success
      ? "The winding comes free in one piece. You set the usable copper aside."
      : "The winding snaps inside the housing. You set the ruined alternator down.",
    { title, walkOns, resolvedCheckId: pending.eventId },
  );
}
