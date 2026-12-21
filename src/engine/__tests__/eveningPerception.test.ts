import { describe, expect, it } from "vitest";
import data from "@/data/atlas/evenings.json";
import { eveningVenue, readEveningVenue, type EveningVenue } from "../eveningVenue";
import { observeEvening, eveningCues, type EveningObservation } from "../eveningPerception";

const request = (overrides: Partial<EveningObservation>): EveningObservation => ({
  area: "",
  person: "",
  focus: "",
  sense: "any",
  ...overrides,
});

describe("Checking the room before acting", () => {
  it("hears a bell through the screen without seeing how it was played", () => {
    const v = eveningVenue("t9")!;
    const music = request({ focus: "bell_tune", person: "harlan", sense: "sound" });
    expect(observeEvening(v, "bodega", music)).toMatchObject({
      ok: true,
      line: expect.stringContaining("two quick taps"),
    });
    const hands = request({ focus: "bell_motion", person: "harlan", sense: "sight" });
    const failed = observeEvening(v, "bodega", hands);
    expect(failed.ok).toBe(false);
    expect(failed.line).not.toMatch(/chrome|brass|striker/);
    expect(observeEvening(v, "stoop", hands).line).toContain("thumb");
    expect(observeEvening(v, "stoop", { ...hands, sense: "sound" }).ok).toBe(false);
    expect(observeEvening(v, "stoop", { ...music, sense: "sight" }).ok).toBe(false);
    expect(observeEvening(v, "stoop", { ...music, person: "inez" }).ok).toBe(false);
  });

  it("gives the reader only reachable handles and no answers", () => {
    const v = eveningVenue("t10")!;
    const handles = eveningCues(v, "booth");
    expect(handles.map((c) => c.id)).toContain("bend");
    expect(handles.map((c) => c.id)).not.toContain("rink_lead");
    expect(JSON.stringify(handles)).not.toMatch(/evidence|stride|sampler|Cakewalk/);
    expect(observeEvening(v, "booth", request({ focus: "bend" })).line).toContain("stride");
    expect(observeEvening(v, "rail", request({ focus: "rink_lead" })).line).toContain("palm");
  });

  it("does not fill a failed observation with an unrelated fact", () => {
    const v = eveningVenue("g6")!;
    const blocked = observeEvening(v, "bar", request({ focus: "never_seen", sense: "sound" }));
    expect(blocked.ok).toBe(false);
    expect(blocked.line).not.toMatch(/mirror|garnish/);
    expect(
      observeEvening(v, "bar", request({ focus: "deal_talk", sense: "sound" })).line,
    ).toContain("ice crusher");
    expect(observeEvening(v, "bar", request({ focus: "deal_talk", area: "floor" })).ok).toBe(false);
  });

  it("checks who could overhear a call without entering, speaking or naming them", () => {
    const v = structuredClone(eveningVenue("g6")!);
    const before = structuredClone(v);
    const phone = request({ sense: "privacy", area: "alcove" });
    const check = observeEvening(v, "bar", phone);
    expect(check.ok).toBe(true);
    expect(check.line).toContain("could hear");
    expect(check.line).not.toContain("Lenora");
    expect(observeEvening(v, "bar", { ...phone, person: "lenora" }).line).toContain("two of you");
    expect(v).toEqual(before);
    const resident = v.people.find((p) => p.id === "lenora")!;
    resident.hearsQuiet = false;
    expect(observeEvening(v, "bar", phone).line).toContain("quiet call");
    delete resident.hearsQuiet;
    resident.canHear = false;
    expect(observeEvening(v, "bar", phone).line).toContain("quiet call");
    expect(observeEvening(v, "bar", { ...phone, person: "lenora" }).line).toContain("can’t hear");
    delete resident.canHear;
    resident.area = "floor";
    expect(observeEvening(v, "bar", phone).line).toContain("nobody");
    v.areas.find((r) => r.id === "alcove")!.cues = [];
    const hidden = observeEvening(v, "bar", phone);
    expect(hidden.ok).toBe(false);
    expect(hidden.line).not.toMatch(/nobody|Lenora/);
  });

  it("recomputes which performer is present", () => {
    const v = structuredClone(eveningVenue("g6")!);
    const focus = request({ focus: "dance_steps" });
    expect(observeEvening(v, "floor", focus).ok).toBe(true);
    v.people.find((p) => p.id === "tavi")!.area = "bar";
    expect(observeEvening(v, "floor", focus).ok).toBe(false);
    expect(eveningCues(v, "floor").map((c) => c.id)).not.toContain("dance_steps");
  });

  it("resolves a new location from the permitted view, independently of access", () => {
    const depot: EveningVenue = {
      location: "test",
      name: "Depot",
      start: "gate",
      opening: "At the gate.",
      menu: [],
      people: [],
      areas: [
        {
          id: "gate",
          name: "Gate",
          description: "An iron gate.",
          private: false,
          exits: ["yard"],
          details: [],
        },
        {
          id: "yard",
          name: "Yard",
          description: "Rows of crates.",
          private: false,
          exits: ["gate"],
          details: [],
          cues: [
            {
              id: "light",
              sense: "sight",
              subject: "Yard signal",
              evidence: "A red flash.",
              from: ["gate"],
            },
            { id: "alarm", sense: "sound", subject: "Alarm", evidence: "A harsh rattle." },
          ],
        },
      ],
    };
    const look = request({ focus: "light", sense: "sight", area: "yard" });
    expect(observeEvening(depot, "gate", look)).toEqual({ ok: true, line: "A red flash." });
    expect(observeEvening(depot, "gate", { ...look, focus: "alarm", sense: "sound" }).ok).toBe(
      false,
    );
    depot.areas[1]!.cues![0]!.from = [];
    expect(observeEvening(depot, "gate", look).ok).toBe(false);
  });

  it("keeps authored invitations, speech boundaries and whole portions separate", () => {
    const base = data.venues.find((v) => v.location === "g6")!;
    const profile = {
      ...base,
      areas: base.areas.map((a) => ({
        ...a,
        containers: a.id === "bar" ? [{ id: "cart", name: "Cart", open: false }] : [],
      })),
      people: base.people.map((p) => ({ ...p, canHear: false, canSee: true, hearsQuiet: false })),
      menu: base.menu.map((item) => ({ ...item, units: 3 })),
    };
    const venue = readEveningVenue(profile);
    expect(venue.areas[0]?.containers?.[0]).toMatchObject({ id: "cart", open: false });
    expect(venue.people.find((p) => p.id === "tavi")).toMatchObject({
      joining: expect.stringContaining("heel"),
      canHear: false,
      canSee: true,
      hearsQuiet: false,
    });
    expect(venue.people.find((p) => p.id === "gio")?.joining).toBeUndefined();
    expect(venue.menu[0]?.units).toBe(3);
    profile.menu[0]!.units = 0;
    expect(() => readEveningVenue(profile)).toThrow(/pack size/);
    profile.menu[0]!.units = 1.5;
    expect(() => readEveningVenue(profile)).toThrow(/pack size/);
  });

  it("validates source rooms, owners, unique handles and prop kinds", () => {
    const venue = structuredClone(data.venues[0]!);
    const bar = venue.areas[0]!;
    const cue = bar.cues[0]!;
    const prop = bar.props![0]!;
    type Area = Parameters<typeof readEveningVenue>[0]["areas"][number];
    const change = (overrides: Partial<Area>) =>
      readEveningVenue({ ...venue, areas: [{ ...bar, ...overrides }, ...venue.areas.slice(1)] });
    expect(() => change({ cues: [{ ...cue, from: ["missing"] }] })).toThrow(/cue/);
    expect(() => change({ cues: [{ ...cue, sense: "mind" }] })).toThrow(/cue/);
    expect(() =>
      change({ cues: [{ ...cue, report: { topic: "sight", excerpt: "missing detail" } }] }),
    ).toThrow(/cue/);
    expect(() => change({ props: [{ ...prop, owner: "zuzu" }] })).toThrow(/prop/);
    expect(() => change({ props: [{ ...prop, id: "bar" }] })).toThrow(/duplicate/);
    expect(() => change({ props: [{ ...prop, kind: "weapon" }] })).toThrow(/prop/);
  });
});
