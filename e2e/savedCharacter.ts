import type { Page } from "@playwright/test";
import { BASE_FACE } from "../src/engine/likeness";

function gear(item_id: string, slot: string | null = null, quantity = 1) {
  return {
    id: item_id + "-" + slot,
    item_id,
    slot,
    quantity,
    current_sp: slot ? 11 : null,
    notes: null,
  };
}

function chrome(item_id: string, loss: number, parent: string | null = null) {
  return {
    id: item_id + "-id",
    item_id,
    install_location: loss ? "Clinic" : "Mall",
    humanity_loss_rolled: loss,
    foundational_for: parent,
  };
}

const user = {
  id: "00000000-0000-4000-8000-000000000001",
  aud: "authenticated",
  email: "test@example.test",
};
export function savedRows() {
  return {
    characters: [
      {
        id: "zero",
        user_id: user.id,
        name: "Zero",
        handle: "Zero",
        creation_method: "complete_package",
        role: "netrunner",
        portrait_id: null,
        portrait_path: "lark-ferreira" as string | null,
      },
    ],
    character_stats: [
      {
        int: 6,
        ref: 6,
        dex: 7,
        tech: 7,
        cool: 6,
        will: 4,
        luck: 7,
        move: 6,
        body: 7,
        emp: 4,
        emp_max: 6,
        hp_current: 40,
        hp_max: 40,
        humanity_current: 46,
        humanity_max: 60,
        seriously_wounded_threshold: 20,
        death_save: 7,
      },
    ],
    character_skills: Object.entries({
      stealth: 6,
      evasion: 6,
      basic_tech: 6,
      electronics_security_tech: 6,
      perception: 6,
      first_aid: 5,
      handgun: 2,
      cryptography: 6,
      athletics: 3,
      library_search: 6,
      education: 3,
      persuasion: 3,
      brawling: 3,
      human_perception: 5,
      conversation: 5,
    }).map(([skill_id, level]) => ({ skill_id, level, specialization: null })),
    character_role_ability: [{ ability_id: "interface", rank: 4, metadata: { name: "Interface" } }],
    character_gear: [
      gear("very_heavy_pistol"),
      gear("light_armorjack", "body"),
      gear("light_armorjack", "head"),
      gear("basic_ammo", null, 30),
      gear("flashbang_ammo"),
      ...["Jacket", "Top", "Bottoms", "Footwear"].map((part) =>
        gear("fashion:leisurewear:" + part),
      ),
    ],
    character_cyberware: [
      chrome("neural_link", 7),
      chrome("sandevistan", 7, "neural_link-id"),
      chrome("skinwatch", 0),
      chrome("techhair", 0),
    ],
    character_lifepath: [
      {
        general: {
          likeness: {
            traits: { ...BASE_FACE, build: "athletic", hair: "mohawk" },
            description:
              "A shock of pink hair. A secondhand jacket with the old crew’s patch torn off.",
          },
        },
        role_specific: {},
      },
    ],
    character_finance: [
      {
        eurobucks: 370,
        improvement_points: 0,
        housing: "Rented Cargo Container, Overcrowded Suburbs",
        lifestyle: "Kibble",
        rent: 1000,
      },
    ],
  };
}

/** Exercise the real saved-character route without contacting a hosted project. */
export async function savedCharacter(page: Page, rows = savedRows()) {
  const requests: string[] = [];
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
    const { pathname } = new URL(route.request().url());
    if (pathname === "/auth/v1/user") return route.fulfill({ json: user });
    if (pathname.startsWith("/storage/v1/object/sign/")) {
      return route.fulfill({ json: { signedURL: "/local/" + pathname.split("/").at(-1) } });
    }
    if (
      pathname.startsWith("/storage/v1/local/") ||
      pathname.startsWith("/storage/v1/object/portraits/")
    ) {
      return route.fulfill({ path: "public/images/cast/lark-ferreira.webp" });
    }
    const table = pathname.split("/").at(-1)!;
    if (route.request().method() === "GET" && Object.hasOwn(rows, table)) {
      return route.fulfill({ json: rows[table as keyof typeof rows] });
    }
    requests.push(route.request().method() + " " + pathname);
    return route.fulfill({ status: 400, json: { message: "Offline" } });
  });
  return requests;
}
