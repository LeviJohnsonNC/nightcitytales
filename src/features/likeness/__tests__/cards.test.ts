import { describe, expect, it } from "vitest";
import { placeScene } from "@/engine/placeLayout";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { lifeCast } from "@/features/skirmish/lifeCast";
import { reviewDweller } from "../examples";
import { sitterForCard } from "@/features/skirmish/figures/portrait";
import { design } from "../models/design";
import { personAppearance } from "@/features/play/people/appearance";

describe("the portraits worn in Life, at home and in combat", () => {
  it("keeps each actor's actual head and proportions, including named opponents", () => {
    const from: Look[] = Object.values(CAST)
      .filter((p) => !p.thing)
      .map((p) => p.look);
    from.push(personAppearance({ key: "street_thug_2", name: "Street Thug 2" }));
    for (const look of from) {
      const card = sitterForCard(look);
      expect(card.parts[0]?.look).toBe(look);
      expect(card.size).toBe(look.size);
      expect(card.bones.head.o.every(Number.isFinite)).toBe(true);
      expect(card.parts.some((p) => !p.mount && p.part.startsWith("held-"))).toBe(false);
    }
  });
  it("uses the live player's fitted gear, leaving the other faces and the encounter alone", () => {
    const live = sceneReviewEncounter(placeScene("d4"));
    const { rows, implants, role, look, traits } = reviewDweller(
      new URLSearchParams(
        "model=ember&guns=assault_rifle,heavy_pistol&body=heavy_armorjack&head=light_armorjack&chrome=cyberarm,cybereye",
      ),
    )!;
    const actor = Object.values(live.state.combatants).find((c) => c.isPlayer)!;
    actor.spBody = 3;
    actor.spHead = 8;
    const data = live.data[actor.id]!;
    data.look = look;
    data.armor = { bodyInventoryId: "body", headInventoryId: "head" };
    const kit = {
      rows,
      implants,
      startSp: 3,
      gunRows: rows.filter((r) => r.slot === "weapon").map((r) => r.id),
    };
    const before = structuredClone({ live, kit });
    const cast = lifeCast(live, kit);
    const fitted = cast({ id: "you", as: null, role: "you" }, role).look;
    const card = sitterForCard(fitted);
    const view = card.parts[0]!.look!;
    expect(view.likeness).toEqual(traits);
    expect(view.kit?.body).toMatchObject({ id: "heavy_armorjack", sp: 3 });
    expect(view.kit?.weapons.map((w) => w.kind)).toContain("rifle");
    expect(view.chrome?.sites.some((l) => l.site === "arm")).toBe(true);
    expect(design(view).parts).toContain("ballistic");
    expect(card.parts.filter((p) => p.part === "held-rifle")).toHaveLength(1);
    expect(card.parts.find((p) => p.part === "held-rifle")?.mount).toBeDefined();
    const plain = lifeCast(live);
    for (const id of Object.keys(live.data)) {
      if (id === actor.id) continue;
      const other = { id, role: "guard", as: null } as const;
      expect(cast(other, role).look).toEqual(plain(other, role).look);
    }
    expect({ live, kit }).toEqual(before);
  });
});
