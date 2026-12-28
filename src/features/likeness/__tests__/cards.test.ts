import { describe, expect, it } from "vitest";
import { placeScene } from "@/engine/placeLayout";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { boardOutfit, type BoardOutfit } from "@/features/play/people/boardOutfit";
import { appearances, type WeaponKind } from "@/features/play/people/appearance";
import { PERSON_CELL, type PoseName } from "@/features/play/people/peopleSheet";
import { at, dot } from "@/features/play/people/frames";
import muzzles from "@/features/play/people/muzzles.json";
import { RIGHT, UP } from "@/features/skirmish/figures/studio";
import { turnBy } from "@/features/skirmish/figures/body";
import { CAST } from "@/features/skirmish/skirmishCast";
import { reviewDweller } from "../examples";
import { prepare } from "../models/cards";

describe("the saved campaign board", () => {
  it("matches the original effect coordinates from either direction", () => {
    // Reach in metres, as measured by tools/art/people/figure.ts.
    const reach = {
      pistol: 0.17,
      heavyPistol: 0.22,
      smg: 0.3,
      shotgun: 0.63,
      rifle: 0.67,
      launcher: 0.68,
      knife: 0.25,
      sword: 0.74,
      club: 0.56,
      bow: 0.62,
    } satisfies Record<WeaponKind, number>;
    const { width, foot, metre } = PERSON_CELL;
    for (const kind of Object.keys(reach) as WeaponKind[]) {
      const [pose, coords] = Object.entries(muzzles[kind])[0]!;
      const rig = prepare({ ...CAST.media.look, wear: "casual", build: "m" }, kind);
      const out = [false, true].flatMap((back) => {
        const { heading, bones } = rig.cell({ name: kind, pose: pose as PoseName, back });
        const tip = turnBy(heading)(at(bones.grip, [0, reach[kind], 0.045]));
        return [
          Math.round(width / 2 + dot(RIGHT, tip) * metre),
          Math.round(foot - dot(UP, tip) * metre),
        ];
      });
      expect(out, kind).toEqual(coords);
    }
  });
  it("takes updated traits, current chrome and ablated gear only for the player", () => {
    const live = sceneReviewEncounter(placeScene("d4"));
    const actor = reviewDweller(
      new URLSearchParams(
        "model=ember&guns=assault_rifle,heavy_pistol&body=heavy_armorjack&chrome=cyberarm",
      ),
    )!;
    const player = live.state.combatants["player"]!;
    player.spBody = 3;
    const data = live.data["player"]!;
    const body = actor.rows.find((r) => r.slot === "body")!;
    data.armor = { bodyInventoryId: body.id };
    const kit = {
      character: {
        character: { name: "Test", role: actor.role },
        gear: [],
        lifepath: { general: { likeness: { traits: actor.appearance.likeness } } },
      },
      inventory: actor.rows,
      cyberware: actor.implants,
    } as unknown as BoardOutfit;
    const keep = structuredClone({ live, kit });
    const looks = appearances(live);
    const fitted = boardOutfit(live, "player", looks.get("player")!, kit);
    expect(fitted.likeness).toEqual(actor.appearance.likeness);
    expect(fitted.chrome?.sites.some((l) => l.site === "arm")).toBe(true);
    expect(fitted.kit?.body).toMatchObject({ id: "heavy_armorjack", sp: 3 });
    expect(fitted.kit?.weapons.map((w) => w.kind)).toContain("rifle");
    const rig = prepare(fitted, "rifle");
    for (const [pose, drawn] of [
      ["idle", false],
      ["fireRifle", true],
      ["strike", false],
      ["run1", true],
    ] as const) {
      const guns = rig
        .cell({ name: pose, pose, back: false })
        .parts.filter((p) => p.part === "held-rifle");
      expect(guns, pose).toHaveLength(1);
      expect(!guns[0]!.mount, pose).toBe(drawn);
    }
    for (const [id, look] of looks)
      if (id !== "player") expect(boardOutfit(live, id, look, kit)).toBe(look);
    expect({ live, kit }).toEqual(keep);
  });
});
