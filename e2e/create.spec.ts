/**
 * Character creation for keeps, with an account behind it. The account, its pictures and the
 * painter are all this file: nothing here reaches a real server or costs anything.
 *
 * What these hold is what somebody would be angry to lose: their answers, their picture, the
 * money a picture costs, and a character filed twice or not at all.
 */
import { expect, test, type Page } from "@playwright/test";
import { at, go, sitForIt, throughActOne, throughTheNight, throwAndGo } from "./creator";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [userId, begunId, characterId, campaignId] = [id(1), id(2), id(3), id(4)] as const;
const user = { id: userId, aud: "authenticated", email: "solo@example.test" };
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
type Json = Record<string, unknown>;

/** Whoever was filed, as the tables would hand them back. */
function rowsOf(filed: Json, table: string): Json[] {
  const list = (key: string) => filed[key] as Json[];
  const row = (key: string) => [filed[key] as Json];
  switch (table) {
    case "characters":
      return [{ id: characterId, updated_at: new Date().toISOString(), ...row("character")[0] }];
    case "character_stats":
      return row("stats");
    case "character_skills":
      return list("skills");
    case "character_role_ability":
      return row("role_ability");
    case "character_gear":
      return list("gear").map((g, i) => ({ id: `gear-${i}`, ...g }));
    case "character_cyberware":
      return list("cyberware").map((c) => ({
        ...c,
        id: c["key"],
        foundational_for: c["foundation_key"],
      }));
    case "character_lifepath":
      return row("lifepath");
    case "character_finance":
      return row("finance");
    default:
      return [];
  }
}

/** Signs somebody in to an account that is only here, and back to whoever they had begun. */
async function signIn(page: Page, begun: Json | null = null) {
  const account = {
    /** Everybody begun and not finished, by the id of their draft. */
    drafts: new Map<string, Json>(begun ? [[begunId, begun]] : []),
    /** Whoever was written down last. */
    get draft(): Json | null {
      return [...account.drafts.values()].at(-1) ?? null;
    },
    painted: [] as Json[],
    uploads: [] as string[],
    filed: [] as Json[],
    started: [] as Json[],
    /** What the account is refusing to do, and what the painter says instead of painting. */
    refuse: new Set<"read" | "write" | "file">(),
    painter: null as string | null,
    thrown: [] as string[],
  };
  page.on("pageerror", (e) => account.thrown.push(e.message));
  const no = { status: 400, json: { message: "No line." } };
  await page.route("**/*.supabase.co/**", async (route) => {
    const request = route.request();
    const { pathname: path, searchParams } = new URL(request.url());
    const get = request.method() === "GET";
    if (path === "/auth/v1/user") return route.fulfill({ json: user });
    if (path === "/rest/v1/chargen_drafts") {
      if (account.refuse.has(get ? "read" : "write")) return route.fulfill(no);
      const asked = searchParams.get("id")?.replace("eq.", "");
      if (get) {
        const rows = [...account.drafts].map(([id, state]) => ({ id, state })).reverse();
        return route.fulfill({ json: rows.filter((r) => !asked || r.id === asked) });
      }
      if (request.method() === "DELETE") {
        account.drafts.delete(asked!);
        return route.fulfill({ json: [] });
      }
      // The account gives a name to whatever comes without one.
      const { id: written = id(5), state } = request.postDataJSON() as { id?: string; state: Json };
      account.drafts.delete(written);
      account.drafts.set(written, state);
      return route.fulfill({ json: { id: written, state } });
    }
    if (path === "/rest/v1/rpc/save_character") {
      if (account.refuse.has("file")) return route.fulfill(no);
      const { payload } = request.postDataJSON() as { payload: Json };
      account.filed.push(payload);
      account.drafts.delete(payload["draft_id"] as string);
      return route.fulfill({ json: characterId });
    }
    if (path === "/rest/v1/rpc/start_campaign") {
      account.started.push(request.postDataJSON().payload);
      return route.fulfill({ json: campaignId });
    }
    if (path.startsWith("/storage/v1/object/portraits/")) {
      if (get) return route.fulfill({ contentType: "image/png", body: Buffer.from(png, "base64") });
      account.uploads.push(path.replace("/storage/v1/object/portraits/", ""));
      return route.fulfill({ json: { Key: path } });
    }
    const table = path.replace("/rest/v1/", "");
    return route.fulfill({ json: account.filed[0] ? rowsOf(account.filed[0], table) : [] });
  });
  await page.route("**/api/generate-portrait", async (route) => {
    account.painted.push(route.request().postDataJSON());
    return account.painter
      ? route.fulfill({ status: 400, contentType: "text/plain", body: account.painter })
      : route.fulfill({ json: { data: [{ b64_json: png }] } });
  });
  await page.addInitScript((user) => {
    const session = {
      access_token: "fixture-session",
      refresh_token: "fixture-refresh",
      token_type: "bearer",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user,
    };
    localStorage.setItem("sb-vkgunavjsgmwnfiikavd-auth-token", JSON.stringify(session));
    localStorage.setItem("nct.music", "off");
  }, user);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(begun ? `/create?draft=${begunId}` : "/create");
  return account;
}
type Account = Awaited<ReturnType<typeof signIn>>;
/** The draft the account has, once it has caught up with this page. */
const keptOn = (account: Account, scene: string) =>
  expect.poll(() => account.draft?.["page"], { timeout: 15_000 }).toBe(scene);

/** The last four scenes by dice, as far as the way out. */
async function throughTheStreet(page: Page) {
  await throwAndGo(page);
  await at(page, "carry");
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  await expect(page.locator(".tray")).toHaveCount(0, { timeout: 10_000 });
  await sitForIt(page);
  await at(page, "home");
  await throwAndGo(page);
  await at(page, "file");
}

test("somebody made is filed once, picture and all, and walks into the city", async ({ page }) => {
  test.slow();
  const account = await signIn(page);
  await at(page, "meet");
  const chair = new URL(page.url()).searchParams.get("draft");
  await throughActOne(page);
  await throughTheNight(page);
  await throughTheStreet(page);
  // Three pictures were pressed for, and three were painted.
  await expect.poll(() => account.painted.length).toBe(3);
  expect(account.painted.map((p) => p["moment"])).toEqual(["door", "morning", "file"]);
  await expect(page.locator(".photo-shot[data-wet]")).toHaveCount(0);
  await expect(go(page)).toHaveText("Enter Night City");
  const handle = await page.locator(".filed h2").innerText();

  account.refuse.add("file");
  await go(page).click();
  await expect(page.locator(".filed [role=alert]")).toContainText("No line.");
  await at(page, "file");
  account.refuse.delete("file");
  await go(page).click();
  await expect(page).toHaveURL(new RegExp(`/play/${campaignId}`), { timeout: 20_000 });

  expect(account.filed).toHaveLength(1);
  const [saved] = account.filed as [{ draft_id: string; character: Json; finance: Json }];
  expect(saved.draft_id).toBe(chair);
  expect(saved.character).toMatchObject({ name: handle, handle });
  // The painting they saw on the file, not the shot it was painted from.
  expect(saved.character["portrait_path"]).toBe(account.uploads.at(-1));
  expect(account.started).toHaveLength(1);
  // The draft went with them, and nothing wrote it back.
  await page.waitForTimeout(2500);
  expect(account.draft).toBeNull();
  expect(account.painted).toHaveLength(3);
});

test("they can be put away for another night, and made over later", async ({ page }) => {
  test.slow();
  const account = await signIn(page);
  await throughActOne(page);
  await throughTheNight(page);
  await throughTheStreet(page);
  await page.getByRole("button", { name: "Save for later" }).click();
  await expect(page).toHaveURL(new RegExp(`/character/${characterId}`), { timeout: 20_000 });
  expect(account.filed).toHaveLength(1);
  expect(account.started).toHaveLength(0);

  // Their own page, and back into the chair as the same person with nothing left to answer.
  const { handle } = account.filed[0]!["character"] as { handle: string };
  await expect(page.getByText(handle).first()).toBeVisible();
  await page.getByRole("button", { name: "Make them over" }).click();
  await expect(page).toHaveURL(/\/create\?draft=/, { timeout: 20_000 });
  await at(page, "file");
  await expect(page.locator(".filed h2")).toHaveText(handle);
  await expect(go(page)).toHaveText("Enter Night City");
  expect(account.painted).toHaveLength(3);
  expect(account.thrown).toEqual([]);
});

test("coming back is the same chair, the same face and nothing more to pay", async ({ page }) => {
  test.slow();
  const account = await signIn(page);
  await throughActOne(page);
  await keptOn(account, "from");
  await expect.poll(() => account.draft?.["sitting"]).toMatchObject({ painted: true });
  const { handle, roleId, portraitPath, castPlan } = account.draft!;
  const chair = page.url();
  await page.reload();
  await at(page, "from");
  await page.waitForTimeout(2500);
  expect(page.url()).toBe(chair);
  expect(account.draft).toMatchObject({ handle, roleId, portraitPath, castPlan });
  await expect(page.locator(".photo-shot").first()).toHaveAttribute("src", /^(blob|data):/);
  expect(account.painted).toHaveLength(1);
  expect(account.thrown).toEqual([]);
});

test("a new character is nobody you left, and nobody you left is lost", async ({ page }) => {
  const account = await signIn(page);
  await page.locator(".meet .card").first().click();
  await at(page, "meet");
  await go(page).click();
  await at(page, "who");
  await page.getByLabel("What they call you").fill("Left Behind");
  await expect.poll(() => account.draft?.["handle"], { timeout: 15_000 }).toBe("Left Behind");
  const [left] = [...account.drafts.keys()];

  await page.goto("/roster");
  await expect(page.getByText("Left Behind")).toBeVisible();
  await page.goto("/create");
  await at(page, "meet");
  await expect(page.locator(".meet [aria-pressed=true]")).toHaveCount(0);
  await page.locator(".meet .card").first().click();
  await at(page, "meet");
  await go(page).click();
  await expect(page.getByLabel("What they call you")).toHaveValue("");
  await page.getByLabel("What they call you").fill("Somebody New");
  await expect.poll(() => account.drafts.size, { timeout: 15_000 }).toBe(2);
  expect(account.drafts.get(left!)).toMatchObject({ handle: "Left Behind" });

  // Both are on the roster: one is thrown away, and the other sits back down.
  await page.goto("/roster");
  await page.getByRole("button", { name: "Throw away Somebody New" }).click();
  await page.getByRole("button", { name: "Throw away", exact: true }).click();
  await expect(page.getByText("Somebody New")).toHaveCount(0);
  expect([...account.drafts.keys()]).toEqual([left]);
  await page.getByRole("link", { name: "Finish Left Behind" }).click();
  await at(page, "who");
  await expect(page.getByLabel("What they call you")).toHaveValue("Left Behind");
  expect(account.thrown).toEqual([]);
});

test("a picture that will not come is only asked for again by a press", async ({ page }) => {
  const account = await signIn(page);
  account.painter = "This app cannot reach its painter. Reference: req_portrait";
  await throughActOne(page);
  // Said beside the picture on a desktop, and on the picture itself on a phone.
  const said = page
    .getByText("Reference: req_portrait")
    .or(page.getByRole("button", { name: /Reference: req_portrait/ }));
  await expect(said.first()).toBeVisible();
  await page.waitForTimeout(4000);
  expect(account.painted).toHaveLength(1);
  await keptOn(account, "from");
  // Their outline is on the file, so nothing is missing.
  await expect.poll(() => account.uploads.length).toBe(1);
  expect(account.draft).toMatchObject({ portraitPath: account.uploads[0] });

  await page.reload();
  await at(page, "from");
  await page.waitForTimeout(2500);
  expect(account.painted).toHaveLength(1);
  account.painter = null;
  // On a phone the file is behind its picture.
  const file = page.getByRole("button", { name: /^Your file/ });
  if (await file.isVisible()) await file.click();
  await page.getByRole("button", { name: /Have it painted/ }).click();
  await expect.poll(() => account.painted.length).toBe(2);
  await expect.poll(() => account.uploads.length).toBe(3);
  await expect(said).toHaveCount(0);
});

test("a draft from the creator before keeps its numbers and asks what it never did", async ({
  page,
}) => {
  const stats = { int: 7, ref: 6, dex: 7, tech: 3, cool: 4, will: 7, luck: 6, move: 5, body: 7 };
  const account = await signIn(page, {
    roleId: "solo",
    method: "streetrat",
    pronouns: "she/her",
    age: 30,
    name: "Vic Salas",
    handle: "Static",
    stats: { ...stats, emp: 5 },
    statRolls: { row: 3, rows: {} },
    skills: [],
    step: "skills",
    castPlan: { seed: 1234, picks: { fixer: "Kit Mwangi" } },
    lifepath: { general: { entries: {} }, roleSpecific: {} },
  });
  await at(page, "way");
  await throwAndGo(page);
  await at(page, "look");
  await keptOn(account, "look");
  expect(account.draft).toMatchObject({ handle: "Static", roleId: "solo", sex: "female" });
  expect(account.thrown).toEqual([]);
});

test("an account that cannot be reached says so, and nothing is written over", async ({ page }) => {
  const account = await signIn(page, { handle: "Static", roleId: "solo" });
  await expect(page.locator(".chair")).toBeVisible();
  account.refuse.add("write");
  await page.locator(".meet .card").first().click();
  await expect(page.locator(".unsaved")).toContainText("aren't saving", { timeout: 15_000 });
  account.refuse.delete("write");
  await page.locator(".meet .card").nth(1).click();
  await expect(page.locator(".unsaved")).toHaveCount(0, { timeout: 15_000 });

  account.refuse.add("read");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Nothing on it has been touched");
  const before = account.draft;
  await page.waitForTimeout(2500);
  expect(account.draft).toEqual(before);
  account.refuse.delete("read");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".chair")).toBeVisible();
});
