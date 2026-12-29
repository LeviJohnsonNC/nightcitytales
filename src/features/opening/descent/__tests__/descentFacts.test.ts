import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/engine";
import { HOME_PLANS } from "@/engine/homeRoom";
import { roomPicture } from "@/features/campaign/homeArt";
import { uploadedAsset } from "@/features/chargen/art";
import { buildDescentFacts, factsForHome } from "../descentFacts";

const district = DISTRICTS.find((d) => d.key === "pacifica_playground")!;
const place = district.locations[0]!;

function bundle(over: { sex?: string; age?: number; role?: string; handle?: string | null } = {}) {
  return {
    campaign: { location_key: place.key, minute: 21 * 60 + 30 },
    vitals: {},
    cast: [],
    character: {
      character: {
        name: "Mara Vance",
        handle: over.handle === undefined ? "Sundown" : over.handle,
        role: over.role ?? "Lawman",
        portrait_path: "u/c/p.png",
      },
      finance: { home_place_key: place.key },
      lifepath: {
        general: { identity: { sex: over.sex ?? "female", age: over.age ?? 34 } },
      },
    },
  } as never;
}

describe("what the descent narrows the city by", () => {
  const facts = buildDescentFacts(bundle());

  it("shows the address, handle and role without a demographic profile", () => {
    expect(facts.districtKey).toBe(district.key);
    expect(facts.placeKey).toBe(place.key);
    expect(facts.name).toBe("Sundown");
    expect(facts.role).toBe("Lawman");
    expect(facts.portraitPath).toBe("u/c/p.png");
    expect(facts).toEqual(buildDescentFacts(bundle({ sex: "male", age: 19 })));
    expect(buildDescentFacts(bundle({ role: "netrunner" })).role).toBe("Netrunner");
  });

  it("copes with a character the atlas cannot place, and with no handle", () => {
    const lost = buildDescentFacts({
      ...(bundle({ handle: null }) as object),
      campaign: { location_key: null, minute: 0 },
      character: {
        ...(bundle({ handle: null }) as { character: object }).character,
        finance: null,
      },
    } as never);
    expect(lost.districtKey).toBeNull();
    expect(lost.exterior).toBeNull();
    expect(lost.name).toBe("Mara Vance");
  });

  it("says what time of night it is in words", () => {
    expect(facts.hour).toBe("late evening");
  });
});

it("uses the creator painting when present and has a fallback for every floor plan", () => {
  for (const [id, plan] of Object.entries(HOME_PLANS)) {
    const fallback = `/images/homes/${id}.webp`;
    expect(roomPicture(plan.housing), plan.housing).toBe(uploadedAsset(`door-${id}`) ?? fallback);
    expect(existsSync("public" + fallback), id).toBe(true);
  }
});

it("takes two tenants to the same window, then to their own rooms", () => {
  const address = { key: "u2", name: "", handle: "", shelf: null, role: null };
  const relay = factsForHome({ ...address, kind: "cargo_container" });
  const other = factsForHome({ ...address, kind: "studio_apartment" });
  expect(relay.name).toBe("You");
  expect(relay.exterior?.src).toContain("old-ironworks-building");
  expect(other.exterior).toEqual(relay.exterior);
  expect(other.interior).not.toBe(relay.interior);
  expect(factsForHome({ ...address, kind: "unknown" }).interior).toBeNull();
});
