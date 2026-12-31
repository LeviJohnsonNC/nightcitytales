import {
  applyCyberwareHumanityLoss,
  assembleCharacter,
  ammoFormOf,
  ammoName,
  catalogItem,
  foundations,
  getCyberware,
  getDistrict,
  getPlace,
  hasCyberware,
  IMPROVEMENT_POINTS,
  lineCost,
  resolvePackageCyberware,
  resolvePackageItem,
  roundsInBoxes,
  SKILLS,
  sheetSkillLines,
  type CartLine,
  type SheetSkillLine,
} from "@/engine";
import roles from "@/data/rules/roles.json";
import { roomPicture } from "@/features/campaign/homeArt";
import { buildFromState } from "@/features/chargen/sheetModel";
import { inInstallationOrder, installedParts } from "@/features/likeness/chrome";
import { editorModel } from "@/features/likeness/profile";
import type { CharacterCyberware, FullCharacter } from "@/lib/backend";
import { stateFromCharacter } from "../characterState";

const roleNames: Record<string, { name: string }> = roles.roles;
export const PIN_LIMIT = 5;
export function pinnedSkills(skills: SheetSkillLine[], pinned: string[] | undefined) {
  if (pinned) {
    const byKey = new Map(skills.map((s) => [s.key, s]));
    return [...new Set(pinned)].flatMap((key) => byKey.get(key) ?? []).slice(0, PIN_LIMIT);
  }
  return [...skills]
    .sort((a, b) => (b.base ?? -1) - (a.base ?? -1) || a.name.localeCompare(b.name))
    .slice(0, PIN_LIMIT);
}

/** Older role packages stored printed names and no parent keys. Show the
 * saved rows exactly once, and only infer an attachment if it's unambiguous. */
export function installedChrome(input: CharacterCyberware[]) {
  const unmatched: string[] = [];
  const rows = input.flatMap((row) => {
    const id = hasCyberware(row.item_id) ? row.item_id : resolvePackageCyberware(row.item_id);
    if (!id) {
      unmatched.push(row.item_id);
      return [];
    }
    return [{ ...row, item_id: id, item: getCyberware(id) }];
  });
  const installed = inInstallationOrder(rows).map((row) => {
    const bases = rows.filter(
      (other) => other.item_id === row.item.requires && other.item.foundational,
    );
    const parent = row.foundational_for ?? (bases.length === 1 ? bases[0]!.id : null);
    return {
      ...row,
      foundational_for: parent,
      loss: row.humanity_loss_rolled ?? row.item.humanityLoss,
    };
  });
  return { installed, unmatched };
}

export function scanItems(
  rows: ReturnType<typeof installedChrome>["installed"],
  placement: Parameters<typeof installedParts>[1],
) {
  const parts = installedParts(rows, placement);
  const capacity = foundations({
    packageChoices: {},
    lines: rows.map((r) => ({
      kind: "cyberware",
      lineId: r.id,
      itemId: r.item_id,
      qty: 1,
      budget: "free",
      foundationLineId: r.foundational_for,
    })),
  });
  return rows.map((r, i) => ({
    ...r,
    side: parts.installed[i]?.side,
    capacity: capacity.find((f) => f.line.lineId === r.id),
  }));
}
export type Implant = ReturnType<typeof scanItems>[number];

export type KitLine = {
  key: string;
  id: string;
  kind: CartLine["kind"];
  item: ReturnType<typeof catalogItem> | null;
  name: string;
  location: CartLine["location"];
  currentSp: number | null;
  count: number;
  cost: number | null;
  /** Campaign quantities are individual rounds. A null magazine is untracked. */
  loaded?: number | null;
  worn?: boolean;
  broken?: boolean;
};

export function damaged({ item, currentSp }: KitLine) {
  return !!(item && "sp" in item && item.sp != null && currentSp != null && currentSp < item.sp);
}

function gearOnFile(data: FullCharacter, lines: CartLine[]): KitLine[] {
  return data.gear.map((row) => {
    const line = lines.find((l) => l.lineId === row.id);
    const legacy = !line && row.slot !== "package:outfit" ? resolvePackageItem(row.item_id) : null;
    const kind =
      line?.kind ??
      legacy?.kind ??
      (row.slot === "package:outfit" || row.slot === "fashion" ? "fashion" : "gear");
    const id = legacy?.id ?? row.item_id;
    const item = line || legacy ? catalogItem(kind, id) : null;
    const name =
      kind === "ammunition"
        ? ammoName(id, ammoFormOf({ ...row, item_id: id }))
        : (item?.name ?? row.item_id);
    const variant = kind === "weapon" ? (line?.variant ?? row.notes?.split(" · ")[1]) : null;
    return {
      key: row.id,
      id,
      kind,
      item,
      name: variant ? `${variant} (${name})` : name,
      location: line?.location ?? legacy?.location ?? null,
      currentSp:
        row.current_sp ?? (item && "sp" in item && typeof item.sp === "number" ? item.sp : null),
      count: legacy?.qty ?? (kind === "ammunition" ? roundsInBoxes(row) : null) ?? row.quantity,
      cost: line ? lineCost(line) : null,
    };
  });
}

const skillsInCatalog = new Set(SKILLS.map((s) => s.id));

/** A roster sheet shows the saved rows. A creation recipe can supply the
 * same kit a second time, including fixed chrome and its Humanity loss.
 * Keep the draft editor's reconstruction separate from the filed record. */
export function savedSheet(data: FullCharacter) {
  const { installed, unmatched } = installedChrome(data.cyberware);
  const known = {
    ...data,
    skills: data.skills.filter((s) => skillsInCatalog.has(s.skill_id)),
    cyberware: installed.map((row) => ({
      ...row,
      install_location: row.install_location ?? row.item.install,
    })),
  };
  const state = stateFromCharacter(known);
  // The old reader classified any unfamiliar purchase as fashion. Keep its
  // original label in Gear, but never send an invalid id into the rules.
  state.loadout = {
    ...state.loadout,
    lines: state.loadout.lines.filter((line) => {
      if (line.kind !== "fashion") return true;
      try {
        catalogItem(line.kind, line.itemId);
        return true;
      } catch {
        return false;
      }
    }),
  };
  const build = buildFromState(state);
  const sheet = assembleCharacter(build);
  const model = { ...editorModel(state), implants: installed };
  const implants = scanItems(installed, model.traits.placement);
  const stats = data.stats;
  const hpMax = stats?.hp_max ?? sheet.derived?.hpMax;
  const humanityMax = stats?.humanity_max ?? sheet.derived?.humanityMax;
  const toll =
    humanityMax != null
      ? applyCyberwareHumanityLoss(humanityMax, [
          ...installed.map((row) => row.loss),
          ...data.cyberware.flatMap((row) =>
            unmatched.includes(row.item_id) && row.humanity_loss_rolled != null
              ? [row.humanity_loss_rolled]
              : [],
          ),
        ])
      : null;
  const emp = stats?.emp ?? toll?.emp ?? sheet.empCurrent;
  const skills = sheetSkillLines(
    build.skills,
    emp == null ? sheet.stats : { ...sheet.stats, emp },
    build.homeDistrictKey,
  );
  const finance = sheet.finance;
  const cash = data.finance?.eurobucks ?? finance.eurobucks;
  const ip = data.finance?.improvement_points ?? IMPROVEMENT_POINTS.startingValue;
  const district = finance.homeDistrictKey ? getDistrict(finance.homeDistrictKey)?.name : null;
  const place = finance.homePlaceKey ? getPlace(finance.homePlaceKey)?.name : null;
  const home = {
    location: district ?? finance.location ?? place,
    place,
    housing: finance.housing,
    image: finance.plan.housingOption && roomPicture(finance.plan.housingOption.id),
    rent: data.finance?.rent ?? finance.rent,
    lifestyle: data.finance?.lifestyle ?? finance.lifestyle,
  };
  const vitals = {
    hp: stats?.hp_current ?? hpMax,
    hpMax,
    wounded: stats?.seriously_wounded_threshold ?? sheet.derived?.seriouslyWoundedThreshold,
    deathSave: stats?.death_save ?? sheet.derived?.deathSave,
    humanity: stats?.humanity_current ?? toll?.humanitySheet,
    humanityMax,
    emp,
    lost: toll?.humanityLost,
    risk: toll?.cyberpsychosisRisk,
  };
  const gear = gearOnFile(data, build.loadout.lines);
  // Print and JSON use the same EMP, skills, cash and installed rows as the
  // tabs. Only the older, printed package entries still need separate lines.
  sheet.empCurrent = emp;
  sheet.humanity = toll;
  sheet.skills = skills;
  sheet.skillsByCategory = sheet.skillsByCategory.map(({ category }) => ({
    category,
    lines: skills.filter((s) => s.category === category),
  }));
  sheet.finance = { ...finance, eurobucks: cash, rent: home.rent, lifestyle: home.lifestyle };
  const printed = (slot: string) =>
    data.gear
      .filter((row) => row.slot === slot)
      .map((row) => ({ item: row.item_id, qty: row.quantity }));
  sheet.packageWeaponsArmor = printed("package:weaponsArmor");
  sheet.packageOutfit = printed("package:outfit").map((row) => row.item);
  sheet.packageGear = printed("package:gear");
  sheet.packageCyberware = unmatched.map((item) => ({ item, qty: 1 }));
  return {
    state,
    build,
    sheet,
    data: { ...data, skills: known.skills },
    unknownSkills: data.skills.filter((s) => !skillsInCatalog.has(s.skill_id)),
    model,
    skills,
    cash,
    ip,
    home,
    vitals,
    implants,
    unmatched,
    role: roleNames[data.character.role]?.name ?? data.character.role,
    gear,
  };
}
export type SavedSheet = ReturnType<typeof savedSheet>;
