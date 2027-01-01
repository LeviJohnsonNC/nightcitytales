import { test, expect, type Page } from "@playwright/test";
import rules from "../src/data/rules/roles.json" with { type: "json" };
import { adventureRows, savedRows } from "./savedCharacter";
import { openSheet, checkPanel } from "./sheetBrowser";

test.describe.configure({ timeout: 120_000 });
test.use({ contextOptions: { reducedMotion: "reduce" } });

const labels = {
  netrunner: "Cyberdeck",
  nomad: "Garage",
  solo: "Armory",
  medtech: "Medkit",
  tech: "Workshop",
  rockerboy: "Gigs",
  fixer: "Network",
  exec: "Team",
  media: "Stories",
  lawman: "Service",
} satisfies Record<keyof typeof rules.roles, string>;
type Role = keyof typeof labels;

// Everything goes through the signed-in character route and the same offline
// backend as the living sheet. Put older role records outside the recent rows.
function roleRows(role: Role) {
  const live = adventureRows();
  const events: unknown[] = [...live.campaign_events];
  const npcs: unknown[] = [];
  const state: Record<string, unknown> = {};
  Object.assign(live.campaigns[0]!, { role_state: state });
  function event(seq: number, type: string, data: object) {
    events.push({ id: "old" + seq, seq, type, data });
  }
  switch (role) {
    case "nomad":
      state["moto"] = { vehicleId: "high_performance_groundcar" };
      break;
    case "exec":
      state["teamwork"] = {
        members: [
          { id: "a", name: "Bishop", memberClass: "Bodyguard", loyalty: 5, statRoll: 3 },
          { id: "b", name: "Kite", memberClass: "Technician", loyalty: 7, statRoll: 4 },
        ],
      };
      break;
    case "medtech":
      state["medicine"] = {
        doses: { speedheal: 2 },
        specialties: { pharmaceuticals: 3, surgery: 1 },
      };
      break;
    case "tech":
      state["maker"] = { materials: ["gear:grapple_gun"] };
      event(1, "fabrication", {
        kind: "gear",
        itemId: "grapple_gun",
        built: false,
        dv: 17,
        total: 15,
      });
      break;
    case "solo":
      event(1, "attack", {
        player_attack: true,
        attacker: "Zero",
        target: "Paper tiger",
        weapon: "Very Heavy Pistol",
        hit: true,
        through_armor: 4,
      });
      event(2, "attack", { player_target: true, attacker: "Other", target: "Zero", hit: true });
      break;
    case "media":
      event(1, "story_published", {
        factionId: "arasaka",
        believed: false,
        day: 20,
        evidencePieces: 3,
      });
      break;
    case "lawman":
      event(1, "life_fight_settled", { day: 7, marks: { at: "d4", quiet: true } });
      break;
    case "rockerboy":
      for (const [i, at] of ["g6", "d4"].entries()) {
        const seq = i * 2 + 1;
        const income = {
          source: "house",
          key: "house:" + at,
          at,
          day: 13 + i,
          minute: 1100,
          minutes: 120,
          fee: 75,
          requestId: "gig-" + i,
        };
        event(seq, "check_prompt", {
          at_stake: { income, cash: "none", win: "Paid", lose: "No pay", bet: 0, item: "" },
        });
        event(seq + 1, "skill_check", {
          skill_id: "play_instrument",
          prompt_event_id: "old" + seq,
          success: i === 0,
        });
      }
      break;
    case "fixer": {
      npcs.push(
        {
          id: "p1",
          npc_id: "contact",
          name: "Ilsa Bräun",
          status: "active",
          data: { role: "fixer" },
          disposition: 0,
        },
        {
          id: "p2",
          npc_id: "lost",
          name: "Meiling Zhou",
          status: "dead",
          data: { role: "ripperdoc" },
          disposition: 0,
        },
        {
          id: "p3",
          npc_id: "found",
          name: "Ghost",
          status: "active",
          data: { met: { is: "The usher", was: { who: "usher", at: "d4" }, day: 12 } },
        },
      );
      event(1, "people_remember", {
        people: {
          memories: [
            {
              id: "m1",
              who: "contact",
              name: "Ilsa Bräun",
              kind: "owes_you",
              fact: "a backstage pass",
              at: "d4",
              day: 15,
            },
            {
              id: "m2",
              who: "lost",
              name: "Meiling Zhou",
              kind: "you_owe",
              fact: "a cab ride",
              at: "d4",
              day: 10,
            },
            {
              id: "m3",
              who: "usher",
              name: "Ghost",
              kind: "promise",
              fact: "bring a camera",
              day: 16,
              at: "d4",
            },
          ],
        },
      });
      event(2, "shop_seen", { vendorId: "street", day: 26 });
      break;
    }
  }
  return {
    ...live,
    campaign_npcs: npcs,
    campaign_events: events,
    campaign_truths: [{ discovered_day: 20 }, { discovered_day: 21 }],
  };
}

function roleFile(role: Role, live = true) {
  const data = live ? roleRows(role) : savedRows();
  data.characters[0]!.role = role;
  const ability = rules.roles[role].roleAbility;
  Object.assign(data.character_role_ability[0]!, {
    ability_id: ability.id,
    metadata: { name: ability.name },
    rank: role === "exec" ? 7 : role === "nomad" ? 6 : 4,
  });
  return data;
}

async function openRole(page: Page, role: Role, live = true) {
  const { requests, errors } = await openSheet(page, roleFile(role, live));
  const tab = page.getByRole("tab").nth(1);
  await expect(tab).toHaveText(labels[role]);
  await tab.click();
  const panel = page.getByRole("tabpanel");
  await expect(panel.locator(".rs-head")).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => null));
  await checkPanel(page);
  const button = (name: string | RegExp) =>
    panel.getByRole("button", { name, exact: typeof name === "string" });
  const click = async (name: string | RegExp) => button(name).click();
  async function inspect(name: string | RegExp, content: string | RegExp) {
    await click(name);
    const modal = page.getByRole("dialog", { name });
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(content);
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(button(name)).toBeFocused();
  }
  async function finish() {
    await page.getByRole("tab", { name: "Overview" }).click();
    await expect(page.locator(".rs-head")).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  }
  return { panel, click, button, inspect, finish };
}

test("empty deck stays empty after trying all three practice programs", async ({ page }) => {
  const { panel, click, button, inspect, finish } = await openRole(page, "netrunner", false);
  await inspect("Key 204", /Your first place/);
  await expect(panel).toContainText("Practice chips only");
  for (const chip of ["Sword", "Worm", "Armor"]) {
    await click(new RegExp("Slot .*, " + chip));
    await button("Test program").press("Enter");
    await expect(button("Back to deck")).toBeFocused();
    await expect(panel.getByRole("slider")).toHaveValue("100");
    const result = await panel.locator(".rs-readout").textContent();
    await click("Replay");
    expect(await panel.locator(".rs-readout").textContent()).toBe(result);
    await click("Roll again");
    await button("Back to deck").press("Enter");
    await expect(button("Test program")).toBeFocused();
  }
  await click("My loadout");
  await expect(button("Test program")).toHaveCount(0);
  await expect(panel).toContainText("No program in this slot.");
  await finish();
});

test("garage can inspect the family fleet and the photograph without calling for a ride", async ({
  page,
}) => {
  const { panel, click, button, inspect, finish } = await openRole(page, "nomad");
  await expect(panel).toContainText("In use");
  await click("Get inside");
  await inspect("Ma & me", /./);
  await click("Back to garage");
  await expect(button("Get inside")).toBeFocused();
  await click("Cabin");
  await click("Garage");
  await expect(button("Cabin")).toBeFocused();
  await panel.getByRole("combobox").selectOption("av_9");
  await expect(panel).toContainText("Preview");
  await expect(panel).toContainText("Checked out · High Performance Groundcar");
  await click("Find No. 17");
  await expect(panel.getByRole("combobox")).toHaveValue("high_performance_groundcar");
  await finish();
});

test("practice does not empty the Solo's magazine or put hits in the service record", async ({
  page,
}) => {
  const { panel, click, button, finish } = await openRole(page, "solo");
  await click("Test range");
  await click("25 m");
  await click("Fire");
  await expect(panel).toContainText("DV 20");
  await click("Back to bench");
  await expect(button("Test range")).toBeFocused();
  await expect(panel).toContainText("3 of 8 rounds");
  await click("Service record");
  await expect(panel.locator(".rs-ledger li")).toHaveCount(1);
  await expect(panel).toContainText("Paper tiger");
  await click("Combat Awareness");
  await expect(panel).toContainText("Precision Attack");
  await finish();
});

test("the trauma case shows owned doses and the Medtech's specialty levels", async ({ page }) => {
  const { panel, click, inspect, finish } = await openRole(page, "medtech");
  await expect(panel).toContainText("2 doses");
  await inspect(/Speedheal .* Field notes/, /2 on hand/);
  await click("Surgery");
  await expect(panel).toContainText("Medical Tech 3");
  await click("Synthesis");
  await expect(panel).toContainText("Formula unlocked");
  await click("Pharmaceuticals");
  await expect(panel).toContainText("2 doses");
  await finish();
});

test("workshop can explode the illustration and recover the exact failed build", async ({
  page,
}) => {
  const { panel, click, inspect, finish } = await openRole(page, "tech");
  const slider = panel.getByRole("slider");
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await expect(panel.getByText("CABLE SPOOL")).toHaveCount(0);
  await slider.press("End");
  await expect(panel.getByText("CABLE SPOOL")).toBeVisible();
  await expect(panel).toContainText("15 vs. DV 17");
  await inspect(/Grapple Gun .* View plans/, "On hand");
  await click("Techscanner");
  await expect(slider).toHaveCount(0);
  await finish();
});

test("real performances replace the studio without hiding an unpaid set", async ({ page }) => {
  const { panel, click, inspect, finish } = await openRole(page, "rockerboy");
  await expect(panel).toContainText("Totentanz");
  await expect(panel).toContainText("No pay");
  await click("Previous gig");
  await expect(panel).toContainText("75 eb");
  await inspect("View poster", "Day 13");
  await click("Next gig");
  await expect(panel).toContainText("No pay");
  await finish();
});

test("the Fixer sees introductions, live obligations and known suppliers", async ({ page }) => {
  const { panel, click, button, inspect, finish } = await openRole(page, "fixer");
  await expect(panel).toContainText("backstage pass");
  await click("Debts");
  await expect(panel).toContainText("backstage pass");
  await expect(panel).not.toContainText("cab ride");
  await click("Favors");
  await expect(panel).toContainText("bring a camera");
  await click("Suppliers");
  await expect(panel).toContainText("Last visit on Day 26");
  await click("Find");
  await page.getByRole("searchbox").fill("ghost");
  await click("Ghost");
  await expect(button("Ghost")).toHaveAttribute("aria-pressed", "true");
  await inspect("Open contact", "Totentanz");
  await click("Clear");
  await click("Meiling Zhou");
  await expect(panel).toContainText("Deceased");
  await inspect(/Ticket 001/, "Rockerboy");
  await finish();
});

test("a missing history never erases a deal and opening Network again retries", async ({
  page,
}) => {
  const { errors, requests } = await openSheet(page, roleFile("fixer"));
  await page.route(
    "**/rest/v1/campaign_events?*",
    (route) => route.fulfill({ status: 400, json: { message: "Offline" } }),
    { times: 1 },
  );
  const network = page.getByRole("tab", { name: "Network" });
  await network.click();
  await expect(page.getByText("Contact history unavailable.")).toBeVisible();
  await page.getByRole("button", { name: "Open contact" }).click();
  const contact = page.getByRole("dialog", { name: "Open contact" });
  await expect(contact).toContainText("Contact history unavailable.");
  await expect(contact).not.toContainText("No dealings on record.");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Overview" }).click();
  await network.click();
  await expect(page.getByRole("tabpanel")).toContainText("backstage pass");
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("the Exec can inspect a hire without changing Loyalty", async ({ page }) => {
  const { panel, click, inspect, finish } = await openRole(page, "exec");
  await click("Kite");
  await expect(panel).toContainText("Loyalty 7");
  await inspect("Open file", "Reports to Zero");
  await click("Benefits");
  await expect(panel).toContainText("Beaverville");
  await click("Loyalty");
  await expect(panel).toContainText("What changes loyalty");
  await click("Team");
  await expect(panel).toContainText("Loyalty 7");
  await inspect(/First ID/, "magnetic stripe");
  await finish();
});

test("the newsroom keeps archive fiction apart from previous bylines and evidence", async ({
  page,
}) => {
  const { panel, click, inspect, finish } = await openRole(page, "media");
  await inspect("Read story", "Both women kept the receipt");
  await click("Published");
  const bylines = panel.getByRole("listitem");
  await expect(bylines).toHaveText([/Arasaka.*Disbelieved/]);
  await expect(bylines).not.toContainText("Lot 61");
  await click("Evidence");
  await expect(panel).toContainText("1 discovery since filing on Day 20");
  await panel.getByRole("combobox").selectOption("militech");
  await expect(panel).toContainText("2 discoveries on record");
  await click("Open radio recording");
  await expect(panel.getByRole("button", { name: "Play call" })).toBeVisible();
  await finish();
});

test("the archived call plays on request and stops on leaving dispatch", async ({ page }) => {
  const { panel, click, finish } = await openRole(page, "lawman");
  const sound = panel.locator("audio");
  expect(await sound.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
  await click("Play call");
  await expect(panel.getByText(/Same crate/)).toBeVisible();
  await expect
    .poll(() => sound.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0);
  const player = await sound.elementHandle();
  await click("Backup");
  await expect.poll(() => player!.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
  await expect(panel).toContainText("Combat base");
  await click("Case notes");
  await expect(panel).toContainText("Resolved without a fight");
  await expect(panel).toContainText("Totentanz");
  await click("Notable deeds");
  await expect(panel).toContainText("Reputation");
  await finish();
});

test("a new Exec can preview specialties without a hire or campaign", async ({ page }) => {
  const { panel, click, finish } = await openRole(page, "exec", false);
  await expect(panel).toContainText("0 / 2 staffed");
  await click("Driver");
  await expect(panel.locator(".rs-staff")).toContainText("Driver");
  await expect(panel).toContainText("Specialty preview");
  await finish();
});

test("day one poster ink previews do not invent gig history", async ({ page }) => {
  const { panel, click, inspect, finish } = await openRole(page, "rockerboy", false);
  await click("Static");
  await expect(panel).toContainText("Date TBA");
  await inspect("View poster", "Preview");
  await finish();
});

test("an unrecognized Role leaves the six common tabs and printed history readable", async ({
  page,
}) => {
  const rows = savedRows();
  rows.characters[0]!.role = "retired_role";
  const { errors, requests } = await openSheet(page, rows);
  await expect(page.getByRole("tab")).toHaveCount(6);
  await page.getByRole("tab", { name: "Overview" }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Skills" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Lifepath" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("secondhand jacket");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".cs-print")).toContainText("secondhand jacket");
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});
