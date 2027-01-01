/** Only served through Playwright route substitutions. No hosted campaign. */
import { gmNotesEventData, placeChangedEventData, screamsheet } from "@/engine";
import {
  buy,
  firstHome,
  NO_GUESTS,
  cameIn,
  welcome,
  withHousehold,
  sharedWith,
  readGuests,
  moveIn,
  rolePiece,
  squareUp,
  unpack,
  withGiven,
  type Wish,
} from "@/engine/homeRoom";
import { CAMPAIGN_ID, fakeBackend, freshDb } from "@/features/life/__tests__/lifeTurnHarness";

const params = new URLSearchParams(location.search);
const paper = params.get("paper") ?? "mixed";
const screens = params.get("screens") ?? "both";
const doorstep = params.has("doorstep");
const resident = params.get("resident");
const address = doorstep ? "x3" : "p4";
let db = freshDb({ location: address, day: 8 });
db.campaign.housing_id = "studio_apartment";
db.campaign.home_place_key = address;
db.campaign.known_places = [address, "g6", "d4"];
db.campaign.minute = params.has("day") ? 720 : 1320;
db.character.character.handle = "Sable";
const local = fakeBackend(() => db);
if (params.has("company")) {
  void local.saveCampaignNpc(CAMPAIGN_ID, "guest", {
    name: "Fern",
    data: { met: { is: "a neighbour", was: { who: "neighbour", at: "p4" }, day: 2 } },
  });
  void local.setNpcDisposition("npc-guest", 5);
  if (params.has("party")) {
    void local.saveCampaignNpc(CAMPAIGN_ID, "party", {
      name: "Lou",
      data: { met: { is: "a friend", was: { who: "friend", at: "p4" }, day: 3 } },
    });
    void local.setNpcDisposition("npc-party", 5);
  }
}

let room = { ...firstHome("studio", "p4", []), eurobucks: 12000 };
function place(good: string, x: number, y: number, turn: Wish["turn"] = 0) {
  const bought = buy(room, squareUp(room, { good, x, y, turn }));
  if (!bought.ok) throw new Error(good + " · " + bought.reason);
  room = bought.home;
}
place("sideboard", 4.5, 5.75);
place("plant_big", 3.25, 5.5);
place("desk", 0.5, 1, 1);
place("sofa", 4.35, 2.35, 2);
place("rug_persian", 4.35, 3.9);
place("coffee", 4.4, 3.9);
place("bottles", 4.45, 3.8);
place("sign_ramen", 0, 4.5, 1);
place("floorlamp", 2.25, 5.45);
place("arcade", 0.5, 3.35, 1);
place("poster_city", 0.9, 6);
if (screens !== "none" && screens !== "crt") place("wallscreen", 4.5, 6);
if (screens === "both" || screens === "crt") place("tv", 0.45, 1, 1);
for (const it of room.items) {
  if (it.good === "bulb" && it.x < 4) it.on = false;
  if (screens === "off" && it.good === "wallscreen") it.on = false;
}
if (doorstep) {
  db.character.character.name = db.character.character.handle = "Zero";
  db.character.character.role = "netrunner";
  db.vitals.eurobucks = 170;
  db.campaign.minute = 1095;
  db.campaign.housing_id = "cargo_container";
  const home = withGiven(moveIn("container", { look: 1 }), [rolePiece("netrunner", 4)!]);
  const chair = unpack(home, home.boxes[0]!.id, { x: 0.875, y: 1.75, turn: 1 });
  if (!chair.ok) throw new Error(chair.reason);
  room = { ...chair.home, mess: [] };
  place("sign_cat", 1.75, 5);
  place("lava", 2.25, 4.5);
  place("tubes", 0.25, 0.5, 1);
  if (params.has("together")) {
    room = { ...room, eurobucks: 12000 };
    place("table", 4.5, 4.5);
    place("coffee_maker", 4.25, 4.5);
    place("sofa", 4.25, 1.25, 2);
    place("cooker", 6, 4.5);
  }
  for (const [key, name, role] of [
    ["sal_ozturk", "Sal Ozturk", "landlord"],
    ["yuri_pastrana", "Yuri Pastrana", "fixer"],
  ] as const) {
    void local.saveCampaignNpc(CAMPAIGN_ID, key, {
      name,
      data: {
        role,
        dossier: { wants: "fixture", fear: "fixture", secret: "fixture", breakingPoint: "fixture" },
      },
    });
  }
}
if (params.has("evening")) {
  if (params.has("screen-at-home")) {
    place("wallscreen", 3.5, 5);
    room.items.find((it) => it.good === "wallscreen")!.on = false;
  }
  void local.setNpcDisposition("npc-yuri_pastrana", 3);
  room.items.find((it) => it.good === "sign_cat")!.on = true;
}
if (resident) {
  const yuri = {
    key: "yuri_pastrana",
    name: "Yuri Pastrana",
    who: "yuri_pastrana",
    role: "fixer",
    trusted: true,
    disposition: 3,
  };
  void local.setNpcDisposition("npc-yuri_pastrana", 3);
  const first = { day: 3, minute: 1140, seed: CAMPAIGN_ID, visit: 0 };
  const start = welcome(cameIn(NO_GUESTS, yuri, first), yuri, first, "key");
  const then = { ...first, day: 4 };
  const lives = welcome(withHousehold(start, then, [yuri]), yuri, then, "move");
  if (!lives.spare?.lives) throw Error("fixture move");
  const once = sharedWith(lives, yuri.key, "coffee", undefined, { day: 6, minute: 490 });
  const usual = sharedWith(once, yuri.key, "coffee", undefined, { day: 7, minute: 490 });
  const guests = params.has("usual") ? usual : params.has("once") ? once : lives;
  void local.setCampaignFlag(CAMPAIGN_ID, "home_guests", JSON.parse(JSON.stringify(guests)));
  db.campaign.minute =
    resident === "shower"
      ? 345
      : resident === "dinner"
        ? 1100
        : resident === "tv"
          ? 1260
          : resident === "late"
            ? 595
            : 480;
  if (resident === "shower") place("shower", 7.25, 4.5);
  if (resident === "tv") {
    place("wallscreen", 3.5, 5);
    room.items.find((it) => it.good === "wallscreen")!.on = false;
  }
}
const kept = params.has("keep") && sessionStorage.getItem("test-broadcast-room");
void local.setCampaignFlag(
  CAMPAIGN_ID,
  "home_room",
  kept
    ? JSON.parse(kept)
    : ({
        v: 1,
        rev: 1,
        by: "fixture",
        charge: 0,
        tab: 0,
        bill: null,
        room,
      } as never),
);

const row = (type: string, data: unknown) =>
  local.appendCampaignEvent({ campaign_id: db.campaign.id, type, data });
const job = (marks: string[], extra: Record<string, unknown> = {}) =>
  row("job_settled", {
    day: 8,
    placeKey: "g6",
    findings: marks.map((observation) => ({ observation, count: 1, because: "private reason" })),
    payment: { agreed: 500, paid: 500 },
    ...extra,
  });
if (paper === "mixed" || paper === "undated")
  void row("place_changed", placeChangedEventData({ placeKey: "a2", flag: "shut", set: true }));
if (paper === "mixed" || paper === "old")
  void row(
    "place_changed",
    placeChangedEventData({ placeKey: "a1", flag: "raided", day: 2, set: true }),
  );
if (paper === "mixed" || paper === "fight")
  void row("life_fight_settled", { day: 7, marks: { at: "d4", loud: true, seen: true } });
if (paper === "mixed" || paper === "named") void job(["loud", "named"]);
// A story's own front page: it says what happened and never who did it.
if (paper === "story")
  void job(["clean"], {
    placeKey: null,
    story: {
      id: "test",
      title: "Unprinted",
      news: {
        headline: "Signed record ties a clinic's landlord to a disappearance in Little Europe",
        deck: "The file turned up on three desks this morning. Nobody has said who sent it.",
      },
    },
  });
if (paper === "quiet") void job(["clean"]);
// A sufficiently public deed on a story without its own headline.
if (paper === "fame") void job(["loud", "named"], { story: { id: "test", title: "Unprinted" } });
if (paper === "long")
  void job([], {
    story: {
      id: "test",
      title: "Unprinted",
      news: {
        headline:
          "The last repair shop under the viaduct has a new address and an old sign that still says it will stay open until the next train comes through",
        deck: "The lettering on the door is fresh. The hours are still written on a strip of tape.",
      },
    },
  });
if (paper === "address")
  void row(
    "place_changed",
    placeChangedEventData({ placeKey: "n3", flag: "welcome", day: 8, set: true }),
  );
if (paper === "mixed" || paper === "place")
  void row(
    "place_changed",
    placeChangedEventData({ placeKey: "g6", flag: "locked_down", day: 8, set: true }),
  );
void local.appendCampaignEvent({
  campaign_id: CAMPAIGN_ID,
  type: "life_narration",
  summary: resident
    ? "The door slides shut behind you."
    : doorstep
      ? "You crack the front door. Sal Ozturk stands in the container lane with a tester screwdriver tucked behind one ear. Behind you, Yuri stays planted by the low table, eyes fixed on the open doorway.\n\nSal jerks his chin toward the dark row. “Six containers lost juice at once.”\n\n“You running that thing off your own supply, or did you touch the building line?”"
      : "The lift hums in the hall.",
  data: doorstep
    ? {
        at: address,
        day: 8,
        ...gmNotesEventData({
          where: "Zero’s container",
          room: { name: "Zero’s container", kind: "bedsit", things: [] },
          with: resident ? ["yuri_pastrana"] : ["sal_ozturk", "yuri_pastrana"],
          view: resident
            ? { at: address }
            : { at: address, speaker: { kind: "contact", id: "sal_ozturk" } },
        }),
      }
    : { title: "Home again" },
});

const writes: string[] = [];
const asked: { player: string; home: string; then: string[] }[] = [];
export const api = new Proxy(local, {
  get(target, key: keyof typeof local) {
    const original = target[key];
    if (typeof original !== "function" || /^(get|list|read|find|last)/.test(key)) return original;
    return (...args: unknown[]) => {
      writes.push(key === "setCampaignFlag" ? key + "/" + args[1] : key);
      if (key === "setCampaignFlag" && args[1] === "home_room" && params.has("keep"))
        sessionStorage.setItem("test-broadcast-room", JSON.stringify(args[2]));
      return Reflect.apply(original, target, args);
    };
  },
});
export const fixture = {
  items: () => screamsheet({ events: db.events, handle: db.character.character.handle ?? "" }),
  writes,
  asked,
  clock: () => [db.campaign.day, db.campaign.minute],
  apartment: () =>
    (db.flags.find((f) => f.flag === "home_room")!.value as unknown as { room: typeof room }).room,
  guests: () => readGuests(db.flags.find((f) => f.flag === "home_guests")?.value),
  publish: () => {
    if (doorstep)
      return local.appendCampaignEvent({
        campaign_id: db.campaign.id,
        type: "life_narration",
        summary: "Sal walks out. Yuri waits by the sink. “Did he fix it?”",
        data: {
          at: address,
          day: 8,
          ...gmNotesEventData({
            where: "Zero’s container",
            with: ["yuri_pastrana"],
            view: { at: address, speaker: { kind: "contact", id: "yuri_pastrana" } },
          }),
        },
      });
    return row(
      "place_changed",
      placeChangedEventData({ placeKey: "a2", flag: "shut", set: true, day: 8 }),
    );
  },
  async swap() {
    db = freshDb({ location: "p4", day: 8 });
    db.campaign.id = db.vitals.campaign_id = "camp-2";
    db.campaign.home_place_key = "p4";
    db.campaign.housing_id = "studio_apartment";
    db.character.character.handle = "Indigo";
    await row("life_narration", { title: "Another morning" });
    return db.campaign.id;
  },
};

// The route shim imports the stable URL. An HMR timestamp on a second
// import would give the scene and the backend two independent papers.
Object.assign(window, { broadcastSource: fixture });
