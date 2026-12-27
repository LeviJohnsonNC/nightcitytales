import { readdirSync, statSync } from "node:fs";
import { expect, it } from "vitest";
import { stableKey } from "@/engine/mission";
import { NPC_DIRECTORY } from "@/features/cast/npcDirectory";
import { sceneArt } from "../../sceneArt";
import { pilotPerson } from "../../scenePilot";
import { portraitOfCastName, type ScenePortrait } from "../../scenePortrait";
import { venuePeople } from "../identity";
import { conversationShot } from "../shot";

it("ships a file for every selected performance and no unreferenced takes", () => {
  const selected = new Set<string>();
  function visit(at: string, person: ScenePortrait, day: number, minute: number) {
    const stage = sceneArt(at);
    const { take } = conversationShot(person, at, { day, minute }, stage, stage);
    if (take) selected.add(take);
    return take;
  }
  for (const { at, id } of venuePeople) {
    const days = new Set<string | null>();
    for (const day of [1, 2]) {
      const person = pilotPerson(at, id, day)!;
      for (const minute of [704, 1315]) days.add(visit(at, person, day, minute));
    }
    expect(days.has(null), id).toBe(false);
    expect(days.size, id).toBe(id === "harlan" || id === "ayu" ? 4 : 2);
  }
  for (const person of NPC_DIRECTORY.filter((entry) => entry.kind === "cast")) {
    const { name, id } = person;
    const days = new Set<string | null>();
    for (const day of [1, 2, 3]) {
      const portrait = portraitOfCastName(name, day, stableKey(name))!;
      days.add(visit("g6", portrait, day, 1315));
    }
    if (id === "kit-mwangi" || id === "ilsa-braun") {
      expect(days.has(null), name).toBe(false);
      expect(days.size, name).toBe(3);
    } else expect([...days], name).toEqual([null]);
  }
  const path = "/images/faces-of-night-city/";
  const files = readdirSync("public" + path)
    .filter((f) => f.endsWith(".webm"))
    .map((f) => path + f);
  expect([...selected].sort()).toEqual(files.sort());
  for (const file of files) expect(statSync("public" + file).size, file).toBeGreaterThan(0);
});
