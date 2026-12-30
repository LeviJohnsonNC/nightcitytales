import { expect, test } from "@playwright/test";

test("browsing the roster changes the whole showcase and only plays the chosen character", async ({
  page,
}) => {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    aud: "authenticated",
    email: "test@example.test",
  };
  const entries = [
    {
      name: "Red",
      role: "media",
      portrait_path: "emil-kovac",
      location_key: "f4",
      day: 3,
      recent_events: [
        { type: "travelled", summary: "The lecture hall is empty.", data: {}, seq: 1 },
      ],
    },
    {
      name: "Ren",
      role: "fixer",
      portrait_path: "juno-adeyemi",
      home_key: "g2",
      campaign_id: null,
      campaign_status: null,
    },
    { name: "Chrome", role: "tech", opening_pending: true },
  ].map((row, i) => ({
    character_id: String(i),
    campaign_id: "campaign-" + i,
    campaign_status: "active",
    recent_events: [],
    ...row,
  }));
  const starts: string[] = [];
  await page.addInitScript((user) => {
    localStorage.setItem(
      "sb-vkgunavjsgmwnfiikavd-auth-token",
      JSON.stringify({
        access_token: "fixture-session",
        refresh_token: "fixture-refresh",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user,
      }),
    );
    localStorage.setItem("nct.music", "off");
  }, user);
  await page.route("**/*.supabase.co/**", (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname === "/auth/v1/user") return route.fulfill({ json: user });
    if (pathname.endsWith("/roster_adventures")) return route.fulfill({ json: entries });
    if (pathname.startsWith("/storage/v1/object/sign/")) {
      return route.fulfill({ json: { signedURL: "/local/" + pathname.split("/").at(-1) } });
    }
    if (pathname.startsWith("/storage/v1/local/")) {
      return route.fulfill({ path: `public/images/cast/${pathname.split("/").at(-1)}.webp` });
    }
    if (pathname.endsWith("/campaigns")) {
      starts.push(searchParams.get("character_id") ?? "");
      return route.fulfill({ status: 400, json: { message: "Campaign offline" } });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto("/roster");
  const radios = page.getByRole("radio");
  await expect(radios.first()).toBeChecked();
  await expect(page.getByText("Day 3 · Night City University")).toBeVisible();
  await expect(page.getByText("The lecture hall is empty.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue adventure" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Red portrait full size" })).toBeVisible();
  await radios.first().press("ArrowRight");
  await expect(radios.nth(1)).toBeChecked();
  await expect(page.getByRole("heading", { name: "Ren" })).toBeVisible();
  await expect(page.getByText("The lecture hall is empty.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start adventure" })).toBeVisible();
  await page.getByRole("button", { name: "Open Ren portrait full size" }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toHaveAttribute("src", /juno-adeyemi/);
  await page.keyboard.press("Escape");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByText("Chrome", { exact: true }).click();
  await expect(radios.last()).toBeChecked();
  await expect(page.getByRole("heading", { name: "Chrome" })).toBeVisible();
  await expect(page.locator(".roster-portrait img")).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "More actions for Chrome" }).click();
  await expect(page.getByRole("menuitem", { name: "View character sheet" })).toHaveAttribute(
    "href",
    "/character/2",
  );
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(starts).toEqual([]);
  await page.getByRole("button", { name: "Choose an opening" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Campaign offline" })).toBeVisible();
  expect(starts).toEqual(["eq.2"]);
});
