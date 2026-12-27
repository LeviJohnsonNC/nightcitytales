import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { stableKey } from "@/engine/mission";
import { composeLifeFight, PLACE_SHOPS, placeVendorId } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { callersOf } from "@/features/campaign/homeGuests";
import { acquaintanceKey } from "@/features/campaign/people";
import { NPC_DIRECTORY } from "@/features/cast/npcDirectory";
import { dressed } from "@/features/home/friends";
import {
  appearances,
  partsOf,
  playerAppearance,
  personAppearance,
} from "@/features/play/people/appearance";
import { keeperImage } from "../../shop/keeperArt";
import { faceOfContact } from "../../alsoHere";
import type { CampaignNpc } from "@/lib/backend";
import { venuePeople } from "../identity";

// Look up a bystander the same way a Life encounter would. This synthetic
// scene stays in memory and never invites a visitor or writes an event.
function bystander(key: string, name: string) {
  const scene = composeLifeFight({
    id: "fixture",
    locationKey: "g6",
    name: "Club Atlantis",
    where: "Downstairs bar",
    fight: {
      against: [{ id: "stranger", name: "The stranger", kind: "fists" }],
      others: [{ id: key, name }],
      crowd: "packed",
      wants: "beat",
    },
  });
  const live = sceneReviewEncounter(scene);
  const id = Object.keys(live.data).find((id) => live.data[id]!.key === key)!;
  return appearances(live).get(id)!;
}

describe("the drawing belongs to an identity", () => {
  it.each(venuePeople)("keeps $name on file, at home and in a crowd", ({ at, id, name, role }) => {
    const key = acquaintanceKey({ who: id, name });
    const row = {
      npc_id: key,
      name,
      status: "alive",
      disposition: 1,
      data: { met: { was: { at, who: id }, is: role, day: 1 } },
    } as unknown as CampaignNpc;
    const short = { ...row, name: name.split(" ")[0]! };
    const [guest] = dressed(callersOf([row]));
    const [early] = dressed(callersOf([short]));
    expect(guest).toMatchObject({
      key,
      name,
      who: key,
      role: "met",
      face: faceOfContact("local", row),
    });
    expect(guest!.face).toMatch(/-512\.webp$/);
    expect(early).toMatchObject({ name: short.name, face: guest!.face, dweller: guest!.dweller });
    const live = bystander(key, name);
    expect(live).toEqual(guest!.dweller.look);
    expect(personAppearance({ key, name: short.name })).toEqual(live);
    for (const part of partsOf(live, null))
      expect(existsSync("public/images/people/" + part + ".webp")).toBe(true);
  });
  it("keeps each illustrated keeper on the right shop key, with initials when no picture exists", () => {
    for (const shop of PLACE_SHOPS) {
      if (!shop.keeper) continue;
      const person = {
        name: shop.keeper.name,
        key: placeVendorId(shop.vendor, shop.place),
        role: "met" as const,
        disposition: 1,
      };
      const [guest] = dressed([person]);
      expect(guest!.face, person.name).toBe(keeperImage(person.key));
      expect(guest!.dweller.look).toEqual(personAppearance(person));
      const [other, stranger] = dressed([
        { ...person, key: "met_other" },
        { ...person, name: "Pat" },
      ]);
      expect(other!.face).toBeNull();
      expect(stranger!.face).toBeNull();
    }
  });
  it("keeps the apron, braid, rain cape and light shirt on the right people", () => {
    const picture = (key: string) =>
      personAppearance({ key, name: venuePeople.find((p) => p.id === key)!.name });
    expect(picture("gio")).toMatchObject({ wear: "bartender", colors: { top: "#fff8ee" } });
    expect(picture("olin")).toMatchObject({ wear: "punk", colors: { leather: "#e5bd8c" } });
    expect(picture("lenora")).toMatchObject({ wear: "suit", head: "swept" });
    expect(picture("merle")).toMatchObject({ head: "braid", colors: { hair: "#ded7ce" } });
    expect(picture("harlan")).toMatchObject({ wear: "poncho", colors: { metal: "#b5c6cf" } });
    expect(picture("inez")).toMatchObject({
      wear: "cook",
      head: "glasses",
      hat: { metal: "#b276be" },
    });
    expect(picture("ayu")).toMatchObject({ wear: "worker", head: "brim" });
    expect(picture("zuzu")).toMatchObject({ colors: { top: "#e6a83c" } });
    expect(new Set(venuePeople.map((p) => JSON.stringify(picture(p.id)))).size).toBe(
      venuePeople.length,
    );
  });
  it("uses each established drawing for its campaign key", () => {
    const standing = NPC_DIRECTORY.filter((entry) => entry.kind === "cast");
    for (const { name, id } of standing) {
      const key = stableKey(name);
      const [guest] = dressed([{ key, name, role: "friend", disposition: 1 }]);
      const original = personAppearance({ key: id, name });
      expect(guest).toMatchObject({ name, key, who: id, face: "/images/cast/" + id + ".webp" });
      expect(guest!.dweller.look, name).toEqual(original);
      expect(personAppearance({ key, name }), name).toEqual(original);
    }
  });
  it.each([
    ["Kit Mwangi", "kit-mwangi"],
    ["Ilsa Bräun", "ilsa-braun"],
  ])("recognises %s on the saved key without dressing a namesake", (name, id) => {
    const key = stableKey(name);
    const original = personAppearance({ key: id, name });
    const inCrowd = bystander(key, name);
    expect(inCrowd).toMatchObject({
      head: original.head,
      wear: original.wear,
      build: original.build,
      colors: { skin: original.colors.skin, hair: original.colors.hair, top: original.colors.top },
    });
    const other = { key: "met_" + key, name, role: "met" as const, disposition: 1 };
    const [stranger] = dressed([other]);
    expect(stranger!.face).toBeNull();
    expect(stranger!.dweller.look).toEqual(personAppearance(other));
    expect(stranger!.dweller.look).not.toEqual(original);
    expect(personAppearance({ key, name: "Another" })).not.toEqual(original);
  });
  it("leaves strangers, the player and the Last Call hard hat separate", () => {
    const contact = { key: "gio", name: "Pat", role: "met" as const, disposition: 1 };
    const [stranger, other] = dressed([contact, { ...contact, key: "met_gio", name: "Gio Katz" }]);
    expect(stranger!.face).toBeNull();
    expect(other!.face).toBeNull();
    expect(other!.dweller.look).not.toEqual(personAppearance({ key: "gio", name: "Gio Katz" }));
    expect(playerAppearance("Gio Katz", { as: "nurse" }).wear).toBe("nurse");
    const crew = {
      id: "shift",
      state: { combatants: { one: { id: "one", name: "Kit", side: "neutral", isPlayer: false } } },
      sceneContext: { evacuation: true },
      data: { one: { key: "shift_kit" } },
    } as unknown as Parameters<typeof appearances>[0];
    expect(appearances(crew).get("one")).toMatchObject({ head: "hardhat", wear: "hivis" });
  });
});
