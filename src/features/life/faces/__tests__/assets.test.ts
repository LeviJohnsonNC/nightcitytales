import { readdirSync, statSync } from "node:fs";
import { expect, it } from "vitest";
import flavor from "@/data/cast/flavor-art.json";
import { stableKey } from "@/engine/mission";
import { NPC_DIRECTORY } from "@/features/cast/npcDirectory";
import { sceneArt } from "../../sceneArt";
import { pilotPerson } from "../../scenePilot";
import {
  portraitOfCastName,
  portraitOfFace,
  portraitOfKeeper,
  type ScenePortrait,
} from "../../scenePortrait";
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
    const { name } = person;
    const days = new Set<string | null>();
    for (const day of [1, 2, 3]) {
      const portrait = portraitOfCastName(name, day, stableKey(name))!;
      days.add(visit("g6", portrait, day, 1315));
    }
    if (person.role === "Fixer" || person.role === "Ripperdoc") {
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

it("uses the face crop only on its own walk-on painting and keeps both variants still", () => {
  const scene = sceneArt("g6");
  for (const { id, subject, gender, face } of flavor.entries) {
    if (gender !== "male" && gender !== "female") throw new Error(id);
    for (const day of [1, 2]) {
      const portrait = portraitOfFace(
        {
          kind: "walkon",
          key: id,
          face: id,
          gender,
          label: "Here",
          subject,
        },
        true,
        day,
      )!;
      const shot = conversationShot(portrait, "g6", { day, minute: 1315 }, scene, scene);
      expect(shot.take, id).toBeNull();
      if (portrait.artwork.src === "/images/flavor/" + id + ".webp") {
        expect(shot.centre, id).toEqual((face.x + face.size / 2) / 1024);
        expect(shot.framing, id).toMatch(/^walk/);
      } else {
        expect(day).toBe(2);
        expect(shot.centre, id).toBeUndefined();
      }
    }
  }
});

it("keeps Torrell and Chiang together through the shop portrait rotation", () => {
  const scene = sceneArt("a13");
  for (const day of [1, 2, 3]) {
    const portrait = portraitOfKeeper("armorer@a13", "Torrell and Chiang", day)!;
    expect(conversationShot(portrait, "a13", { day, minute: 704 }, scene, scene)).toMatchObject({
      framing: "pair",
      take: null,
    });
  }
});
