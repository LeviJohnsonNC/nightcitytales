import { describe, it, expect, vi } from "vitest";
import { BASE_FACE } from "@/engine/likeness";
import type { FullCharacter } from "../types";
import { saveCharacterLikeness } from "../characters";

const from = vi.hoisted(() => vi.fn());
vi.mock("../client", () => ({ backendClient: { from } }));

const profile = { description: "My private description", traits: BASE_FACE };
const id = "someone";
const path = "general->likeness->>revision";

function adapter(changed = false) {
  const result = async () => ({ data: changed ? null : { character_id: id }, error: null });
  const query = {
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    maybeSingle: result,
    single: result,
  };
  from.mockReturnValue(query);
  return query;
}
describe("cosmetic roster edits", () => {
  it("keeps every other Lifepath answer and compares only an opaque revision", async () => {
    const query = adapter();
    const general = {
      identity: { age: 43 },
      entries: { clothing_style: { value: "Urban Flash" } },
    };
    const file = {
      character_id: id,
      general,
      role_specific: { partner: "A doctor" },
    } satisfies NonNullable<FullCharacter["lifepath"]>;
    await saveCharacterLikeness(id, file, profile);
    expect(from).toHaveBeenCalledWith("character_lifepath");
    expect(query.update).toHaveBeenCalledWith({
      general: { ...general, likeness: { ...profile, revision: expect.any(String) } },
    });
    expect(query.eq.mock.calls).toEqual([["character_id", id]]);
    expect(query.is).toHaveBeenCalledWith(path, null);
    const next = adapter(true);
    await expect(
      saveCharacterLikeness(
        id,
        { ...file, general: query.update.mock.calls[0]![0].general },
        profile,
      ),
    ).rejects.toThrow("Reload");
    expect(next.eq.mock.calls).toEqual([
      ["character_id", id],
      [path, query.update.mock.calls[0]![0].general.likeness.revision],
    ]);
  });
  it("can add a first Lifepath to an older file", async () => {
    const query = adapter();
    await saveCharacterLikeness(id, null, profile);
    expect(query.insert).toHaveBeenCalledWith({
      character_id: id,
      general: { likeness: { ...profile, revision: expect.any(String) } },
      role_specific: {},
    });
    expect(query.update).not.toHaveBeenCalled();
  });
});
