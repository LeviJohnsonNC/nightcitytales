import { describe, expect, it } from "vitest";
import { decoyIntent } from "../evacuationIntent";
import { composeEvacuation } from "../evacuationScene";
import { LAST_CALL_SITES } from "../missions/lastCall";
import { signalIntent } from "../evacuation";

describe.each(LAST_CALL_SITES)("$name", (site) => {
  const layout = composeEvacuation("intercept", "north_heywood", site).context!.evacuation!;
  const [first, second] = site.exits;

  it("works with either exit and a station in the saved scene", () => {
    expect(decoyIntent(layout, "I fake a " + first + " call over the P.A.")).toEqual({
      target: "primary",
      skillId: "acting",
    });
    expect(
      decoyIntent(layout, "Loop the pickup chime for " + second + " at the " + site.station),
    ).toEqual({
      target: "secondary",
      skillId: "basic_tech",
    });
    expect(
      decoyIntent(
        layout,
        "Use the " + site.station + " to trick the lookout into going to " + first,
      ),
    ).toEqual({
      target: "primary",
      clarification: expect.any(String),
    });
  });

  it("understands the public channel and the sound described on its own controls", () => {
    expect(
      decoyIntent(layout, "Announce a fake pickup at " + first + " over the " + site.channel),
    ).toEqual({
      target: "primary",
      skillId: "acting",
    });
    expect(decoyIntent(layout, site.playback)).toEqual({
      skillId: "basic_tech",
      clarification: expect.any(String),
    });
    expect(decoyIntent(layout, site.playback + " Make it sound like " + second)).toEqual({
      target: "secondary",
      skillId: "basic_tech",
    });
  });

  it("asks for the missing pieces instead of guessing the player's intent", () => {
    for (const plan of ["Send a false lead to ", "I lure the enforcer to "]) {
      expect(decoyIntent(layout, plan + second)).toEqual({
        target: "secondary",
        clarification: expect.any(String),
      });
    }
    for (const plan of [
      "Broadcast a distraction from the other pickup",
      "I announce a false pickup over the PA for " + first + " or " + second,
      "Loop the chime for the roof",
      "I fake a call for " + first + " and then shoot the lookout",
      "Loop the " + second + " pickup chime and end my turn",
      "I move to the relay and fake a " + first + " call.",
      "I use the relay to lure the enforcer to " + first + " while I send the crew to " + second,
    ]) {
      expect(decoyIntent(layout, plan), plan).toMatchObject({ clarification: expect.any(String) });
      expect(decoyIntent(layout, plan)).not.toHaveProperty("target");
    }
  });

  it("leaves real orders, questions, negations and unrelated actions alone", () => {
    const real = "Send the crew to " + first;
    expect(signalIntent(layout, real)).toBe("primary");
    for (const input of [
      real,
      "Split the crew",
      "How do I fake a call over the intercom?",
      "Can I fake a pickup call at " + first,
      "I won’t announce the false pickup at " + first,
      "Don't lure the lookout to " + second,
      "If they move I lure the enforcer to " + second,
      "Walk to the " + site.station,
      "Shoot the speaker above " + first,
      "Examine the chime above " + first,
      "I lie down behind the lookout.",
      "Tell the crew to go to " + second,
      "I page Kit over the intercom to meet me at " + second,
      "I use the radio to call for Backup",
      "I pretend I'm looking for my keys",
      "I fake a limp walking through " + first,
    ])
      expect(decoyIntent(layout, input), input).toBeNull();
  });
});

it.each([
  [
    0,
    "I grab the DJ’s microphone and announce that the club owner wants everyone at the front entrance immediately. I want the lookout to believe we’re evacuating that way.",
    "primary",
    "acting",
  ],
  [0, "Pretend I'm the driver and say the van is out back!", "secondary", "acting"],
  [
    1,
    "I splice the pickup call into the PA. Make it sound like the van's at the docks.",
    "secondary",
    "basic_tech",
  ],
  [
    1,
    "I get on the dispatch desk mic and pose as a supervisor. Everyone to Receiving!",
    "primary",
    "acting",
  ],
  [
    2,
    "Page the crew over the shop bench intercom as a decoy. Meet me in the lobby.",
    "primary",
    "acting",
  ],
  [2, "I spoof a call for the vehicle-bay on the workbench speakers.", "secondary", "basic_tech"],
  [
    3,
    "Let's loop the sound of the westbound pickup through the vendor relay",
    "primary",
    "basic_tech",
  ],
  [3, "Use the market PA to impersonate the driver of the eastern van.", "secondary", "acting"],
] as const)("interprets an improvised plan in venue %s — %s", (i, input, target, skillId) => {
  const layout = composeEvacuation("afterhours", "north_heywood", LAST_CALL_SITES[i]).context!
    .evacuation!;
  expect(decoyIntent(layout, input)).toEqual({ target, skillId });
});

it("never maps a different venue's relay or exit to the local pickups", () => {
  const garage = composeEvacuation("late", "north_heywood", LAST_CALL_SITES[2]).context!
    .evacuation!;
  expect(decoyIntent(garage, "Fake a call for the front door")).toEqual({
    skillId: "acting",
    clarification: expect.any(String),
  });
  expect(decoyIntent(garage, "I fake a call for Reception using the DJ booth")).toEqual({
    clarification: expect.stringContaining(garage.station),
  });
});
