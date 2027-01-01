import { describe, expect, it } from "vitest";
import { venueProfile } from "@/engine/venueProfile";
import { getPlace, resolveDestination, travelMinutes } from "@/engine";
import { plannedSceneAreas, savedPilotArea } from "../../sceneArea";
import { ONE_GM } from "../prompt";
import { answerGm, gmPacket, type Reply } from "../answer.server";
import { askSchema, type GmAsk, type GmTurn } from "../schema";

const ask = (over: Partial<GmAsk> = {}): GmAsk => ({
  location: "g6",
  place: { name: "Club Atlantis", district: "Downtown, City Center", visits: 1 },
  staff: [],
  sellers: [],
  around: { nearest: [], districts: [], alsoClose: [] },
  you: { name: "Vin", role: "solo", cash: 200, skills: { persuasion: 4 }, carrying: [] },
  time: "Day 1, MONDAY · 9:00 PM",
  contacts: [],
  lyingHere: [],
  feelings: {},
  remembered: {},
  tonight: [],
  player: "Hey Gio",
  ...over,
});
const turn = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "a chat",
  scene: "Gio nods.",
  roll: null,
  earn: null,
  go: null,
  does: [],
  buys: [],
  pays: [],
  hands: [],
  call: "",
  offer: "none",
  job: null,
  story: null,
  time: "moments",
  where: "the bar",
  met: [],
  remember: [],
  settled: [],
  numbers: [],
  warmer: [],
  room: null,
  faces: [],
  noticed: [],
  threat: null,
  fight: null,
  ...over,
});
const roll = {
  skill: "stealth",
  against: "",
  dv: 12,
  win: "In.",
  lose: "Seen.",
  cash: "none" as const,
  bet: 0,
  item: "",
  past: [],
  learns: false,
  step: "",
};
const answer = (over: Partial<GmTurn>, asked: Partial<GmAsk> = {}) =>
  answerGm(ask(asked), "m", async () => ({ turn: turn(over), servedModel: "served" }));

describe("reading the GM's reply", () => {
  it.each(["interface", "pathfinder", "perception"])(
    "refuses a simulated NET scan proposed with %s",
    async (skill) => {
      const result = await answer(
        {
          scene: "There's a cable by the turnstiles.",
          roll: { ...roll, skill, win: "See what is inside the NET Architecture", dv: 13 },
          does: [{ what: "sleep", with: "", much: 8 }],
          offer: "made",
        },
        { player: "I probe that port." },
      );
      expect(result).toMatchObject({
        check: null,
        job: null,
        story: null,
        offer: "none",
        does: [],
        minutes: 0,
        reader: true,
      });
      expect(result.scene).toContain("No reachable NET");
    },
  );
  it("refuses an invented link without a roll but preserves physical inspection", async () => {
    expect((await answer({ scene: "You Jack In. Your deck confirms the link." })).scene).toContain(
      "No reachable NET",
    );
    expect((await answer({ scene: "Your Interface wakes up around you." })).scene).toContain(
      "No reachable NET",
    );
    const actual = await answer({
      scene: "A reader for the NET Architecture sits on the wall.",
      roll: { ...roll, skill: "perception", win: "Find a loose wire on the reader." },
    });
    expect(actual.check?.skillId).toBe("perception");
  });
  it("records a known area and local speaker, without adopting an invented id", async () => {
    const local = await answer({
      where: "Dance floor, by the rail",
      speaker: "gio",
      scene: "Gio asks, “Dance?”",
    });
    expect(local.notes.view).toEqual({
      at: "g6",
      area: { id: "floor", name: "Dance floor" },
      speaker: { id: "gio", kind: "person" },
    });
    const remote = { id: "friend", name: "Friend", feelsAboutThem: 0 };
    expect(
      (await answer({ speaker: "friend", scene: "“Hello.”" }, { contacts: [remote] })).notes.view
        ?.speaker,
    ).toBeUndefined();
    expect(
      (
        await answer(
          { speaker: "friend", scene: "“Hello.”" },
          { contacts: [{ ...remote, hereTonight: "yes" }] },
        )
      ).notes.view?.speaker,
    ).toEqual({ id: "friend", kind: "contact" });
    expect(
      (
        await answer(
          { speaker: "friend", scene: "“Hello.”", call: "friend" },
          { contacts: [{ ...remote, hereTonight: "yes" }] },
        )
      ).notes.view?.speaker,
    ).toBeUndefined();
  });

  it("recognizes every authored area when whereabouts include the venue name", async () => {
    for (const location of ["g6", "t10", "t9"]) {
      const name = getPlace(location)!.name;
      const profile = venueProfile(location)!;
      const context = { location, place: { name, district: "Night City", visits: 1 } };
      for (const { id, name: areaName } of profile.areas) {
        const where = `${name}, ${areaName}`;
        expect((await answer({ where }, context)).notes.view?.area).toEqual({ id, name: areaName });
        expect(savedPilotArea(location, name, where)).toEqual({ id, name: areaName });
      }
      const rooms = gmPacket(ask(context)).place.rooms;
      expect(rooms).toEqual(
        expect.arrayContaining(
          profile.areas.map(({ id, name }) => expect.objectContaining({ id, name })),
        ),
      );
    }
  });

  it("uses the extra floor plan only when casing the job site", async () => {
    const place = { name: getPlace("h4")!.name, district: "Old Japantown", visits: 1 };
    const here = { location: "h4", place };
    const turn = { where: "inside the stockroom", area: "reception" };
    expect((await answer(turn, here)).notes.view?.area).toBeUndefined();
    const job = {
      here: true as const,
      after: "a recording",
      the: "the drive",
      from: place.name,
      broker: "Kit",
      brokerId: "kit",
      pays: "500eb",
    };
    expect((await answer(turn, { ...here, job })).notes.view?.area).toEqual({
      id: "service",
      name: "the stockroom",
    });
    for (const where of [
      "outside the building",
      "at the stockroom door",
      "the entrance to the stockroom",
      "by the stockroom door",
      "in front of the stockroom",
      "just outside the stockroom",
      "approaching the stockroom",
    ]) {
      expect(
        (await answer({ where, area: "service" }, { ...here, job })).notes.view?.area,
      ).toBeUndefined();
    }
    const clinic = { location: "s5", place: { ...place, name: getPlace("s5")!.name }, job };
    for (const where of ["at the front door", "at the front of the building"]) {
      expect((await answer({ where, area: "reception" }, clinic)).notes.view?.area).toBeUndefined();
    }
    expect((await answer({ where: "at the front desk" }, clinic)).notes.view?.area?.id).toBe(
      "reception",
    );
  });

  it("offers and recognizes all 34 additional rooms only while casing the right site", async () => {
    let count = 0;
    for (const location of ["e4", "g14", "h4", "n9", "r5", "s1", "s3", "s5"]) {
      const place = { name: getPlace(location)!.name, district: "Night City", visits: 1 };
      const job = {
        here: true as const,
        after: "a recording",
        the: "the drive",
        from: place.name,
        broker: "Kit",
        brokerId: "kit",
        pays: "500eb",
      };
      const site = { location, place, job };
      const rooms = gmPacket(ask(site)).place.rooms;
      expect(gmPacket(ask({ location, place })).place.rooms).toBeUndefined();
      for (const area of plannedSceneAreas(location, true)) {
        expect(rooms, location).toContainEqual(expect.objectContaining(area));
        const reply = { where: "Inside " + area.name, area: area.id };
        expect((await answer(reply, site)).notes.view?.area).toEqual(area);
        expect((await answer(reply, { location, place })).notes.view?.area).toBeUndefined();
        count++;
      }
    }
    expect(count).toBe(34);
  });

  it("exposes and validates real floor-plan areas at expanded venues", async () => {
    const context = {
      location: "b1",
      place: { name: "The Afterlife", district: "Watson", visits: 1 },
    };
    expect(gmPacket(ask(context)).place.rooms).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "snug" })]),
    );
    expect(
      (await answer({ where: "By the booth", area: "snug" }, context)).notes.view?.area?.id,
    ).toBe("snug");
    expect(
      (await answer({ where: "Outside", area: "snug" }, context)).notes.view?.area,
    ).toBeUndefined();
    expect(
      (await answer({ where: "By the booth", area: "made-up" }, context)).notes.view?.area,
    ).toBeUndefined();
  });

  it("validates the declared area ID and accepts a confirmed area written with a locative", async () => {
    const alcove = { id: "alcove", name: "Velvet alcove" };
    expect(
      (
        await answer({
          where: "Club Atlantis, Velvet alcove",
          speaker: "lenora",
          scene: "Lenora says, “Quiet table rules.”",
        })
      ).notes.view,
    ).toEqual({
      at: "g6",
      area: alcove,
      speaker: { id: "lenora", kind: "person" },
    });
    expect((await answer({ where: "Inside the Velvet alcove" })).notes.view?.area).toEqual(alcove);
    expect((await answer({ where: "By the window", area: "alcove" })).notes.view?.area).toEqual(
      alcove,
    );
    expect(
      (await answer({ where: "By the window overlooking the alley", area: "alcove" })).notes.view
        ?.area,
    ).toEqual(alcove);
    expect(
      (await answer({ where: "On the street outside Club Atlantis", area: "alcove" })).notes.view
        ?.area,
    ).toBeUndefined();
    expect(
      (await answer({ where: "Club Atlantis, near the velvet alcove" })).notes.view?.area,
    ).toBeUndefined();
    expect(
      (await answer({ where: "Outside the club", area: "alcove" })).notes.view?.area,
    ).toBeUndefined();
    expect(
      (await answer({ where: "By the window", area: "invented" })).notes.view?.area,
    ).toBeUndefined();
    expect((await answer({ where: "Dance floor", area: "alcove" })).notes.view?.area).toEqual({
      id: "floor",
      name: "Dance floor",
    });
  });

  it("recognizes visual anchors only at their own confirmed location", async () => {
    const staff = [{ id: "street@o3", name: "Mama Ishii", role: "Shopkeeper" }];
    const market = await answer(
      { where: "Mama’s stall, behind the glass" },
      {
        location: "o3",
        place: { name: "Ganymede Street Market", district: "Kabuki", visits: 1 },
        staff,
      },
    );
    expect(market.notes.view?.area).toEqual({ id: "mamas-stall", name: "Mama’s stall" });
    expect((await answer({ where: "Mama’s stall" })).notes.view?.area).toBeUndefined();
    expect(
      (
        await answer(
          { where: "Landing" },
          {
            location: "p4",
            place: { name: "Evergreen Apartments", district: "Kabuki", visits: 1 },
          },
        )
      ).notes.view?.area,
    ).toEqual({ id: "landing", name: "Evergreen landing" });
  });

  it("prices only what is on the menu", async () => {
    const { costs } = await answer({
      buys: [
        { item: "beer", quantity: 2 },
        { item: "a yacht", quantity: 1 },
        // It writes the name as often as the id, and a named beer is not a free one.
        { item: "Sesame dumplings", quantity: 1 },
      ],
    });
    const beer = venueProfile("g6")!.menu.find((i) => i.id === "beer")!;
    const food = venueProfile("g6")!.menu.find((i) => i.name === "Sesame dumplings")!;
    expect(costs).toEqual([
      { what: `2 × ${beer.name}`, amount: beer.price * 2 },
      { what: food.name, amount: food.price },
    ]);
  });

  it("puts a difficulty back on the printed ladder, and a made-up Skill on a real one", async () => {
    expect((await answer({ roll })).check).toMatchObject({ skillId: "stealth", dv: 13 });
    const invented = await answer({ roll: { ...roll, skill: "charisma" } });
    expect(invented.check).toMatchObject({ skillId: "perception" });
  });

  it("has a stranger resist as an ordinary person", async () => {
    const { check } = await answer({ roll: { ...roll, against: "the man at the rail" } });
    expect(check).toMatchObject({
      opposition: { npcName: "the man at the rail", skillId: "perception", statValue: 5 },
    });
    expect(check).not.toHaveProperty("dv");
  });

  it("knows the thing in their pocket by its name there", async () => {
    const carrying = ["Sunglasses", "Agent", "Glow Paint (3)"];
    const gave = async (item: string) =>
      (
        await answer(
          { hands: [{ item, way: "gave", who: "gio" }] },
          { you: { ...ask().you, carrying } },
        )
      ).hands[0]!.item;
    expect(await gave("the mirrored sunglasses")).toBe("Sunglasses");
    expect(await gave("a can of glow paint")).toBe("Glow Paint");
    expect(await gave("gold watch")).toBe("gold watch");
  });

  it("asks for nothing more once the dice have settled it", async () => {
    const after = await answer(
      { roll, offer: "made", pays: [{ amount: 5, to: "gio" }] },
      { sofar: "You lean in.", rolled: { skill: "Stealth", worked: true, win: "In." } },
    );
    expect(after).toMatchObject({ check: null, offer: "none", costs: [], hands: [] });
  });
});

describe("asking", () => {
  it("shows the GM who is here and what they want, and tries an empty reply again", async () => {
    const seen: unknown[] = [];
    const replies = [turn({ scene: "" }), turn()];
    const askModel = async (packet: unknown): Promise<Reply> => {
      seen.push(packet);
      return { turn: replies.shift()!, servedModel: null };
    };
    expect((await answerGm(ask({ feelings: { gio: 2 } }), "m", askModel)).scene).toBe("Gio nods.");
    expect(seen).toHaveLength(2);
    const { people, prices } = seen[0] as {
      people: { id: string; wants?: string; feelsAboutThem?: number }[];
      prices: object[];
    };
    expect(people.find((p) => p.id === "gio")).toMatchObject({
      wants: expect.any(String),
      feelsAboutThem: 2,
    });
    expect(prices.length).toBeGreaterThan(0);
  });

  it("runs an ordinary bar on its own staff and the city's usual prices", async () => {
    let seen: Record<string, unknown> = {};
    const asked = ask({
      location: "b1",
      staff: [{ id: "dive-bar-tender", role: "Bartender", looks: "woman, young" }],
    });
    const got = await answerGm(asked, "m", async (packet) => {
      seen = packet as Record<string, unknown>;
      return {
        turn: turn({
          buys: [{ item: "beer", quantity: 1 }],
          roll: { ...roll, skill: "persuasion", against: "dive-bar-tender" },
          faces: [{ id: "dive-bar-tender", gender: "female", name: "" }],
        }),
        servedModel: null,
      };
    });
    expect(seen["people"]).toEqual(asked.staff);
    expect(got.costs).toEqual([{ what: "Beer", amount: expect.any(Number) }]);
    expect(got.check).toMatchObject({ opposition: { npcKey: "dive-bar-tender" } });
    expect(got.faces).toHaveLength(1);
    // The written places have people the player already pictures.
    expect((await answer({ faces: got.faces })).faces).toEqual([]);
  });

  it("names nobody from the three places in its own instructions", () => {
    // An example that is also in the game is an answer the GM will hand back.
    for (const at of ["t10", "g6", "t9"])
      for (const { name } of venueProfile(at)!.people) {
        if (name.startsWith("Olin")) continue; // the owner's own sample line
        expect(ONE_GM, name).not.toContain(name.split(" ")[0]!);
      }
  });
});

describe("what the game does for it", () => {
  const go: NonNullable<GmTurn["go"]> = { to: "", kind: "", heading: "", blocks: 0, how: "" };
  const nix = { id: "nix", name: "Nix", feelsAboutThem: 1 };
  const offered: GmAsk["offered"] = {
    title: "Cold Storage",
    broker: "Nix",
    brokerId: "nix",
    pays: "500eb",
    asks: "Fetch a crate.",
    stillToPush: ["pay"],
  };

  it("reads a trip as a place on the map, home, or the nearest of a kind", async () => {
    const trip = async (over: Partial<typeof go>) =>
      (await answer({ go: { ...go, ...over } })).does;
    expect(await trip({ to: "Xanadu", how: "cab" })).toEqual([
      { kind: "travel", destination: "Xanadu", mode: "cab", minutes: 0 },
    ]);
    expect(await trip({ to: "my place, home, to bed" })).toMatchObject([{ destination: "home" }]);
    expect(await trip({ kind: "bar" })).toMatchObject([{ seek: "bar" }]);
    // A name nobody has heard of still finds what they were after.
    expect(await trip({ to: "somewhere quiet", kind: "bar" })).toMatchObject([{ seek: "bar" }]);
    expect(await trip({ heading: "north", blocks: 4 })).toMatchObject([
      { direction: "north", blocks: 4 },
    ]);
    expect(await trip({})).toEqual([]);
  });

  it("quotes both journey times for a named place and never confirms a place only the model named", async () => {
    const trip = { go: { ...go, to: "Afterlife" }, scene: "You get out of the cab." };
    const place = resolveDestination("Afterlife")!;
    const asked = { offered, player: "How long to the Afterlife?" };
    const info = await answer(trip, asked);
    expect(info).toMatchObject({ minutes: 0, does: [], costs: [], offer: "none" });
    expect(info.scene).toContain(travelMinutes(ask().location, place, "cab") + " min by cab");
    expect(info.scene).toContain(travelMinutes(ask().location, place, "foot") + " min on foot");
    const unrevealed = await answer(trip, {
      offered,
      player: "How long would it take to find the client?",
    });
    expect(unrevealed.does).toEqual([]);
    expect(unrevealed.scene).not.toMatch(/Afterlife|get out of the cab|[0-9]/i);
    const agreed = await answer(
      { ...trip, offer: "yes" },
      { offered, player: "I accept. How far to the Afterlife?" },
    );
    expect(agreed).toMatchObject({ offer: "yes", minutes: 0, does: [] });
    const next = await answer(
      { ...trip, offer: "yes" },
      { offered, player: "I accept. I ask how I get to the Afterlife." },
    );
    expect(next).toMatchObject({ offer: "yes", minutes: 0, does: [] });
    expect(next.scene).toContain(travelMinutes(ask().location, place, "foot") + " min on foot");
    const handoff = await answer(trip, { offered, player: "I ask where I hand it over." });
    expect(handoff).toMatchObject({ minutes: 0, does: [], costs: [], offer: "none" });
    expect(handoff.scene).not.toContain("get out of the cab");
  });

  it.each([
    "Please take me to the Afterlife.",
    "Can you drive us to the Afterlife?",
    "I take a cab to the Afterlife. Who is there?",
    "I head to the Afterlife without calling ahead.",
    "I walk to the Afterlife and say hello.",
    "I ask the driver to take me to the Afterlife.",
    "I check the route, then drive to the Afterlife.",
    "Find me a bar and take me there.",
    "I'm going to the Afterlife on foot.",
    "I take the cab and ask what they know about this neighborhood.",
  ])("keeps a clear instruction to leave · %s", async (player) => {
    expect(
      (await answer({ go: { ...go, to: "Afterlife" } }, { offered, player })).does,
    ).toMatchObject([{ kind: "travel" }]);
  });

  it("keeps them where they are until the dice, or the door, are done with them", async () => {
    const leave = {
      go: { ...go, to: "Xanadu" },
      does: [{ what: "sleep" as const, with: "", much: 8 }],
    };
    expect((await answer({ ...leave, roll })).does).toEqual([]);
    // Sleep waits for them to get there.
    expect((await answer(leave)).does).toMatchObject([{ kind: "travel" }]);
    expect((await answer(leave, { arrived: "From here to there." })).does).toEqual([
      { kind: "rest", hours: 8 },
    ]);
    const settled = await answer(leave, { rolled: { skill: "Stealth", worked: true } });
    expect(settled.does).toMatchObject([{ kind: "travel" }]);
  });

  it("does the chores with what they are carrying", async () => {
    const { does } = await answer({
      does: [
        { what: "sleep", with: "", much: 0 },
        { what: "use", with: "Glow Paint", much: 2 },
        { what: "use", with: "", much: 1 },
        { what: "shop", with: "the armorer", much: 0 },
        { what: "pay_bills", with: "", much: 0 },
      ],
    });
    expect(does).toEqual([
      { kind: "rest", hours: 8 },
      { kind: "use_item", item: "Glow Paint", quantity: 2 },
      { kind: "browse", seller: "the armorer" },
      { kind: "pay_bills" },
    ]);
  });

  it("only answers a job that is really there, and never with dice of its own", async () => {
    const offer = async (over: Partial<GmTurn>, asked: Partial<GmAsk> = {}) => answer(over, asked);
    for (const said of ["made", "yes", "no", "pay"] as const)
      expect((await offer({ offer: said })).offer).toBe("none");
    expect((await offer({ offer: "yes" }, { offered, player: "Yes, I'm in" })).offer).toBe("yes");
    for (const player of [
      "What if I say yes?",
      "I accept for 1,500eb.",
      "I accept for 500k.",
      "I ask the guard to find someone else.",
      "I pass him a drink.",
      "I take this photo.",
      "I don't accept",
      "Is this a good deal?",
      "She says yes.",
      "No more questions",
    ]) {
      expect((await offer({ offer: "yes" }, { offered, player })).offer, player).toBe("none");
      expect((await offer({ offer: "no" }, { offered, player })).offer, player).toBe("none");
    }
    expect((await offer({ offer: "yes", roll }, { offered })).offer).toBe("none");
    for (const player of [
      "Hey Gio",
      "I pay the rent.",
      "I pay 300 eb for rent.",
      "What does this pay?",
      "I don’t want more money.",
    ])
      expect((await offer({ offer: "pay" }, { offered, player })).offer).toBe("none");
    const quote = await offer({ offer: "pay", roll }, { offered, player: "What does this pay?" });
    expect(quote).toMatchObject({ offer: "none", check: null, costs: [], minutes: 0 });
    expect(quote.scene).toContain(offered.pays);
    const push = await offer({ offer: "pay", roll }, { offered, player: "Double it" });
    expect(push).toMatchObject({ offer: "pay", check: null });
    // They already asked who is behind it.
    expect((await offer({ offer: "patron" }, { offered })).offer).toBe("none");
  });

  it("puts through a call only to somebody they know", async () => {
    const got = await answer({ call: "Nix", met: ["nix", "gio", "nobody"] }, { contacts: [nix] });
    expect(got).toMatchObject({ call: "nix", met: ["nix"] });
    expect((await answer({ call: "the mayor" })).call).toBe("");
  });

  it("has somebody stared down answer with nerve and name", async () => {
    const { check } = await answer({ roll: { ...roll, skill: "facedown", against: "a booster" } });
    expect(check).toMatchObject({
      skillId: "facedown",
      opposition: { npcName: "a booster", skillId: "facedown", skillLevel: 1, statValue: 5 },
    });
    expect((await answer({ roll: { ...roll, skill: "facedown" } })).check).toMatchObject({
      skillId: "perception",
    });
  });

  it("tells the city only things the city has a word for", async () => {
    const { noticed } = await answer({
      noticed: [
        { what: "seen", by: "NCPD" },
        { what: "was very charming", by: "" },
      ],
    });
    expect(noticed).toEqual([{ observation: "seen", factionId: "ncpd" }]);
  });

  it("cuts a long note rather than losing the turn", () => {
    const long = askSchema.parse(ask({ onTheirMind: ["x".repeat(2000)] }));
    expect(long.onTheirMind![0]).toHaveLength(500);
  });
});

describe("a room nobody had written down", () => {
  const flat = {
    name: "Ines’s flat",
    kind: "flat" as const,
    light: "dark" as const,
    walls: "plaster" as const,
    color: "green" as const,
    state: "worn" as const,
    things: ["books" as const],
  };
  const known = [{ ...flat, at: "g6" }];
  const inIt = { madeUp: known, inRoom: flat.name };
  const roomOf = async (over: Partial<GmTurn>, asked: Partial<GmAsk> = {}) =>
    (await answer(over, asked)).notes.room;

  it("is kept as it was described, and only off the lists", async () => {
    expect(await roomOf({ where: "Ines’s flat, the kitchen", room: flat })).toEqual(flat);
    expect(await roomOf({})).toBeUndefined();
  });

  it("never replaces the place itself, one of its rooms, or anywhere on the map", async () => {
    const area = venueProfile("g6")!.areas[0]!.name;
    for (const name of ["Club Atlantis", "the club atlantis", area, "The Afterlife", "Kabuki"])
      expect(await roomOf({ room: { ...flat, name } }), name).toBeUndefined();
    // Air has rooms by the plan it is drawn from.
    const air = { location: "g2", place: { ...ask().place, name: "Air" } };
    expect(await roomOf({ room: { ...flat, name: "the bar" } }, air)).toBeUndefined();
  });

  it("stays the way it was the last time, whatever it is called this time", async () => {
    const now = {
      ...flat,
      walls: "brick" as const,
      color: "red" as const,
      light: "lamps" as const,
    };
    const again = { ...flat, light: "lamps", things: ["books", "sofa"] };
    for (const name of ["ines's flat", "Ines’s flat upstairs"])
      expect(
        await roomOf({ room: { ...now, name, things: ["sofa"] } }, { madeUp: known }),
        name,
      ).toEqual(again);
    // Another flat is another flat.
    expect((await roomOf({ room: { ...now, name: "Dov’s flat" } }, { madeUp: known }))!.color).toBe(
      "red",
    );
  });

  it("does not lose them between one line and the next", async () => {
    const still = { ...flat };
    expect(await roomOf({ where: "Ines’s flat, by the window" }, { madeUp: known })).toEqual(still);
    expect(await roomOf({ where: "the kitchen" }, inIt)).toEqual(still);
    expect(await roomOf({ where: "out in the alley" }, inIt)).toBeUndefined();
    expect(await roomOf({ where: "back at a table by the dance floor" }, inIt)).toBeUndefined();
  });

  it("charges what such a room would, and has no counter of its own", async () => {
    const bed = { buys: [{ item: "Bunk for the night", quantity: 1 }] };
    const hostel = { ...flat, name: "The bunkhouse", kind: "hostel" as const };
    const { costs, does } = await answer({
      ...bed,
      room: hostel,
      does: [{ what: "shop", with: "", much: 0 }],
    });
    expect(costs).toEqual([{ what: expect.stringMatching(/bunk/i), amount: expect.any(Number) }]);
    expect(does).toEqual([]);
    // In the club itself, nobody sells one.
    expect((await answer(bed)).costs).toEqual([]);
  });

  it("is a way back from across the city, by the place it is by", async () => {
    const go = { to: "Ines’s flat", kind: "", heading: "", blocks: 0, how: "" as const };
    expect((await answer({ go }, { madeUp: [{ ...flat, at: "b1" }] })).does).toMatchObject([
      { kind: "travel", destination: "b1" },
    ]);
    // Up the stairs is not a trip.
    expect((await answer({ go }, { madeUp: known })).does).toEqual([]);
    // Somebody else's bar called the bar is not where "a bar" is.
    const bar = { ...flat, name: "The bar", kind: "bar" as const, at: "b1" };
    expect((await answer({ go: { ...go, to: "bar" } }, { madeUp: [bar] })).does).not.toMatchObject([
      { destination: "b1" },
    ]);
  });

  it("shows the GM the room they are in, and the rest as a line each", async () => {
    let seen: Record<string, unknown> = {};
    const asked = ask({
      ...inIt,
      madeUp: [...known, { ...flat, name: "Dov’s lock-up", at: "b1" }],
    });
    await answerGm(asked, "m", async (packet) => {
      seen = packet as Record<string, unknown>;
      return { turn: turn(), servedModel: "served" };
    });
    expect(seen["inside"]).toMatchObject({ name: "Ines’s flat" });
    expect((seen["inside"] as { rooms: { name: string }[] }).rooms.map((r) => r.name)).toContain(
      "the kitchen",
    );
    expect(seen["place"]).not.toHaveProperty("rooms");
    expect((seen["place"] as { madeUp: string[] }).madeUp).toEqual([
      expect.stringMatching(/^Ines’s flat: a flat/),
    ]);
    expect((seen["around"] as { madeUp: string[] }).madeUp).toEqual([
      "Dov’s lock-up, by The Afterlife",
    ]);
    for (const key of ["inRoom", "madeUp", "location"]) expect(seen).not.toHaveProperty(key);
  });
});
