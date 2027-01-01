import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readPersonLook } from "@/engine/personLook";
import { STORIES } from "@/engine/stories";
import { jobFace, jobFaceKey } from "../jobFace";

it("ships a separate WebP for every distinct fixed appearance", () => {
  const files = new Map<string, string>();
  for (const story of STORIES) {
    for (const { id, name, look } of story.people) {
      const key = jobFaceKey(id, name, look);
      const path = jobFace(key)!;
      const saved = readPersonLook(Object.fromEntries(Object.entries(look).reverse()))!;
      expect(jobFace(jobFaceKey(id, name, saved))).toBe(path);
      expect(path).toMatch(/^\/images\/people\/stories\/[a-z0-9]+\.webp$/);
      expect(files.get(path) ?? key).toBe(key);
      files.set(path, key);
      const image = readFileSync("public" + path);
      expect(image.toString("ascii", 8, 12)).toBe("WEBP");
      expect(image.length).toBeGreaterThan(1000);
    }
  }
});

it("uses a new drawing when only an id or a name matches", () => {
  const { id, name, look } = STORIES[0]!.people[0]!;
  expect(jobFace(jobFaceKey("different", name, look))).toBeNull();
  expect(jobFace(jobFaceKey(id, "different", look))).toBeNull();
  expect(
    jobFace(
      jobFaceKey(id, name, { ...look, gender: look.gender === "female" ? "male" : "female" }),
    ),
  ).toBeNull();
});
