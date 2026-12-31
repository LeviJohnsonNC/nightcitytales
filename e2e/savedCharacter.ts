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
    campaigns: [] as Record<string, unknown>[],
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
    const { pathname, searchParams } = new URL(route.request().url());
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
      if (table === "campaign_events" && "campaign_events" in rows) {
        const events = rows.campaign_events as { type: string; seq: number }[];
        const filter = searchParams.get("type");
        const types = filter?.startsWith("eq.")
          ? [filter.slice(3)]
          : filter?.slice(4, -1).split(",");
        const before = searchParams.get("seq")?.split(".")[1];
        const newest = searchParams.get("order") === "seq.desc";
        const page = events
          .filter(
            (row) => (!types || types.includes(row.type)) && (!before || row.seq < Number(before)),
          )
          .sort((a, b) => (newest ? b.seq - a.seq : a.seq - b.seq))
          .slice(0, Number(searchParams.get("limit") ?? events.length));
        return route.fulfill({ json: page });
      }
      return route.fulfill({ json: rows[table as keyof typeof rows] });
    }
    requests.push(route.request().method() + " " + pathname);
    return route.fulfill({ status: 400, json: { message: "Offline" } });
  });
  return requests;
}

/** The same saved character after twenty jobs, with only her adventure's
 * live rows damaged. All network calls stay intercepted by savedCharacter. */
export function adventureRows() {
  const saved = savedRows();
  saved.character_role_ability[0]!.rank = 10;
  saved.character_finance[0]!.improvement_points = 40;
  saved.character_skills.find((s) => s.skill_id === "stealth")!.level = 8;
  saved.character_skills.find((s) => s.skill_id === "perception")!.level = 7;
  const campaign = {
    id: "campaign-1",
    character_id: "zero",
    user_id: user.id,
    day: 63,
    minute: 1200,
    phase: "life",
    name: "Night City",
    status: "active",
    housing_id: "studio_apartment",
    home_place_key: "j2",
    location_key: "j2",
    lifestyle_id: "kibble",
    bills_paid_through_day: 60,
  };
  return {
    ...saved,
    campaigns: [campaign],
    campaign_vitals: [
      {
        campaign_id: campaign.id,
        eurobucks: 3840,
        hp_current: 24,
        hp_max: 40,
        seriously_wounded_threshold: 20,
        humanity_current: 36,
        humanity_max: 60,
        luck_current: 5,
      },
    ],
    campaign_inventory: saved.character_gear.map((row) => ({
      ...row,
      campaign_id: campaign.id,
      kind: "gear",
      equipped: true,
      condition: "ok",
      current_sp: row.slot === "body" ? 7 : row.current_sp,
      ammo_loaded: row.item_id === "very_heavy_pistol" ? 3 : null,
      quantity:
        row.item_id === "basic_ammo" ? 9 : row.item_id === "flashbang_ammo" ? 0 : row.quantity,
    })),
    campaign_cyberware: [
      ...saved.character_cyberware,
      chrome("cybereye", 7),
      chrome("targeting_scope", 3, "cybereye-id"),
    ].map((row, i) => ({
      ...row,
      campaign_id: campaign.id,
      installed_day: i >= 4 ? 58 : 1,
      source_character_cyberware_id: i >= 4 ? null : row.id,
    })),
    campaign_flags: [
      { flag: "campaign_tally", value: { jobsFinished: 20, jobsTaken: 20, bodies: 1 } },
      { flag: "lasting_injury", value: { day: 63, part: "arm" } },
    ],
    campaign_factions: [],
    campaign_npcs: [],
    mission_progress: [],
    campaign_events: [
      {
        type: "ip_awarded",
        id: "award",
        seq: 209,
        data: { day: 63, kind: "job", award: { ip: 40 } },
      },
      {
        type: "role_rank_raised",
        id: "rank",
        seq: 208,
        data: { ability_id: "interface", from_rank: 9, to_rank: 10, cost: 0 },
      },
      {
        type: "skill_raised",
        id: "raise",
        seq: 207,
        data: { skill_id: "stealth", from_level: 7, to_level: 8, cost: 160 },
      },
      {
        type: "skill_raised",
        id: "raise2",
        seq: 206,
        data: { skill_id: "perception", from_level: 6, to_level: 7, cost: 140 },
      },
      {
        type: "skill_raised",
        id: "first-raise",
        seq: 124,
        data: { skill_id: "stealth", from_level: 6, to_level: 7, cost: 140 },
      },
      ...Array.from({ length: 5 }, (_, i) => ({
        type: "role_rank_raised",
        id: "rank-" + i,
        seq: 33 + 30 * i,
        data: { ability_id: "interface", from_rank: 4 + i, to_rank: 5 + i, cost: 0 },
      })),
      {
        type: "moved_house",
        id: "keys",
        seq: 193,
        data: {
          day: 61,
          from_place: null,
          from_housing: "cargo_container",
          from_lifestyle: "kibble",
          to_place: "j2",
          to_housing: "studio_apartment",
          to_lifestyle: "kibble",
          deposit: 0,
          rent: 1500,
          lifestyle_cost: 100,
        },
      },
      ...Array.from({ length: 20 }, (_, i) => ({
        type: "job_settled",
        id: "job-" + i,
        seq: 200 - 10 * i,
        data:
          i === 0
            ? {
                day: 63,
                findings: ["seen", "loud", "witness"].map((observation) => ({
                  observation,
                  count: 1,
                })),
                payment: { agreed: 1500, paid: 1500 },
                mechanical: {
                  hp: { before: 40, after: 24, lost: 16 },
                  armor: [{ before: 11, after: 7, ablated: 4, location: "body" }],
                },
                frame: {
                  title: "The last ferry",
                  peak: { kind: "close_call", headline: "One step from the water." },
                },
              }
            : {
                day: 63 - 3 * i,
                findings: [{ observation: "clean", count: 1 }],
                payment: { agreed: 1000, paid: 500 },
              },
      })),
      ...Array.from({ length: 19 }, (_, i) => ({
        type: "ip_awarded",
        id: "award-" + i,
        seq: 10 * (i + 1) + 1,
        data: { day: 6 + 3 * i, kind: "job", award: { ip: i < 6 ? 30 : 20 } },
      })),
    ],
  };
}
