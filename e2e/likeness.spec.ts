import { test, expect } from "@playwright/test";

// Run the real character sheet and PostgREST adapter against an in-memory
// Lifepath. No session, file, campaign or generation on the hosted project.
test("an older character can save a custom appearance, reopen it and cancel another edit", async ({
  page,
}) => {
  const id = "00000000-0000-4000-8000-000000000002";
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    aud: "authenticated",
    email: "ember@example.test",
  };
  const answers = {
    identity: { sex: "female", age: 31 },
    entries: { hairstyle: { value: "Mohawk" } },
    kept: "intact",
  };
  let general = answers;
  let portraits = 0;
  const writes: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ({ user }) => {
      localStorage.setItem(
        "sb-vkgunavjsgmwnfiikavd-auth-token",
        JSON.stringify({
          access_token: "fixture-session",
          refresh_token: "fixture-refresh",
          token_type: "bearer",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        }),
      );
      localStorage.setItem("nct.music", "off");
    },
    { user },
  );
  await page.route("**/api/generate-portrait", (route) => {
    portraits++;
    return route.abort();
  });
  await page.route("**/*.supabase.co/**", async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (pathname === "/auth/v1/user") return route.fulfill({ json: user });
    const table = pathname.split("/").at(-1)!;
    if (request.method() === "PATCH" && table === "character_lifepath") {
      writes.push(pathname);
      expect(searchParams.get("character_id")).toBe("eq." + id);
      expect(searchParams.get("general->likeness->>revision")).toBe("is.null");
      expect(Object.keys(request.postDataJSON())).toEqual(["general"]);
      general = request.postDataJSON().general;
      return route.fulfill({ json: { character_id: id } });
    }
    if (request.method() !== "GET") writes.push(pathname);
    const rows: Record<string, unknown[]> = {
      characters: [
        {
          id,
          user_id: user.id,
          name: "Ember",
          handle: "Em",
          role: "solo",
          creation_method: "complete_package",
          portrait_id: null,
        },
      ],
      character_lifepath: [{ character_id: id, general, role_specific: {} }],
      character_stats: [
        { int: 6, ref: 7, dex: 6, tech: 5, cool: 5, will: 6, luck: 4, move: 6, body: 7, emp: 6 },
      ],
      character_role_ability: [
        { ability_id: "combat_awareness", rank: 4, metadata: { name: "Combat Awareness" } },
      ],
    };
    return route.fulfill({ json: rows[table] ?? [] });
  });
  await page.goto("/character/" + id);
  const edit = page.getByRole("button", { name: "Appearance", exact: true });
  const dialog = page.getByRole("dialog");
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  await edit.click();
  await expect(dialog).toHaveAccessibleName(/Ember.*Appearance/);
  const description = "Dark brown skin, silver braids with cyan tips, 175 cm tall.";
  await dialog.getByLabel("Describe your look").fill(description);
  await button("Match description").click();
  await button("Hair").click();
  await expect(dialog.getByRole("combobox", { name: "Cut", exact: true })).toHaveValue("braids");
  await button("Highlights pink").click();
  await button("Details").click();
  await dialog.getByLabel("First cyberarm").selectOption("right");
  await dialog.getByLabel("First cybereye").selectOption("left");
  await button("Save appearance").click();
  await expect(dialog).toBeHidden();
  expect(general).toMatchObject({
    ...answers,
    likeness: {
      description,
      traits: {
        placement: { arm: "right", eye: "left" },
        hair: "braids",
        skin: "#5c3329",
        color: "#c6cedb",
        accent: "#ff499d",
        height: 175,
      },
    },
  });
  await page.reload();
  await edit.click();
  await expect(dialog.getByLabel("Describe your look")).toHaveValue(description);
  await button("Details").click();
  await expect(dialog.getByLabel("First cyberarm")).toHaveValue("right");
  await expect(dialog.getByLabel("First cybereye")).toHaveValue("left");
  await button("Hair").click();
  await expect(button("Highlights pink")).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("combobox", { name: "Cut", exact: true }).selectOption("bun");
  await button("Cancel").click();
  await expect(dialog).toBeHidden();
  expect(writes).toEqual(["/rest/v1/character_lifepath"]);
  expect(portraits).toBe(0);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
