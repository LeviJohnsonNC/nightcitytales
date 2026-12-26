/**
 * Turns the finished wizard state into the single payload the backend writes
 * in one transaction. Derived columns come from the engine helper only.
 */
import { profileOf } from "@/features/likeness/profile";
import {
  CAST_PLAN_KEY,
  FIRST_HOME_KEY,
  IDENTITY_KEY,
  boxedAs,
  getCyberware,
  isChoice,
  resolvePackageCyberware,
  resolvePackageItem,
  slotFor,
  type AssembledCharacter,
  type CharacterBuild,
  type StatBlock,
} from "@/engine";

import { saveCompleteCharacter, type SaveCharacterPayload } from "@/lib/backend";
import type { ChargenState } from "./store";

export function savePayload(
  state: ChargenState,
  build: CharacterBuild,
  sheet: AssembledCharacter,
): SaveCharacterPayload {
  if (!build.roleId || !build.method) throw new Error("Role and method are required to save.");
  const columns = sheet.derivedColumns;
  if (!columns) throw new Error("STATs are incomplete.");

  const stats = build.stats as StatBlock;
  const humanityCurrent = sheet.humanity ? sheet.humanity.humanitySheet : columns.humanity_max;
  const empCurrent = sheet.humanity ? sheet.humanity.emp : stats.emp;

  const gear = [
    ...build.loadout.lines
      .filter((line) => line.kind !== "cyberware")
      .map((line) => ({
        item_id: line.itemId,
        quantity: line.qty,
        equipped: line.kind === "armor" ? Boolean(line.location) : false,
        slot: line.location ?? line.kind,
        current_sp: line.currentSp ?? null,
        notes: line.variant ?? null,
        ...(line.kind === "ammunition" && boxedAs(line)),
      })),
    ...(["weaponsArmor", "gear"] as const).flatMap((field) =>
      (field === "weaponsArmor" ? sheet.packageWeaponsArmor : sheet.packageGear).map(
        (entry, index) => {
          const picked = isChoice(entry)
            ? (build.loadout.packageChoices[`${field}.${index}`] ?? entry.choice[0]!)
            : entry.item;
          const variant = build.loadout.packageVariants?.[`${field}.${index}`];
          const notes = (variant ? `Role package · ${variant}` : "Role package") as string | null;
          const printedQty = isChoice(entry) ? 1 : entry.qty;
          // The package tables print display labels; the engine only knows
          // canonical catalog ids. Resolve here so live play sees a rifle
          // rather than the words "Assault Rifle".
          const resolved = resolvePackageItem(picked);
          if (!resolved) {
            return {
              item_id: picked,
              quantity: printedQty,
              equipped: false,
              slot: `package:${field}`,
              current_sp: null,
              notes,
            };
          }
          return {
            item_id: resolved.id,
            quantity: resolved.qty ?? printedQty,
            equipped: resolved.kind === "armor",
            slot: resolved.location ?? slotFor(resolved.kind, resolved.id),
            current_sp: null,
            notes,
          };
        },
      ),
    ),

    ...sheet.packageOutfit.map((item) => ({
      item_id: item,
      quantity: 1,
      equipped: false,
      slot: "package:outfit",
      current_sp: null,
      notes: "Role package outfit" as string | null,
    })),
  ];

  const cyberware = [
    ...build.loadout.lines
      .filter((line) => line.kind === "cyberware")
      .map((line) => {
        const item = getCyberware(line.itemId);
        return {
          key: line.lineId,
          foundation_key: line.foundationLineId ?? null,
          item_id: line.itemId,
          install_location: item.install,
          humanity_loss_rolled: item.humanityLoss,
        };
      }),
    ...sheet.packageCyberware.map((entry, index) => {
      const label = isChoice(entry)
        ? (build.loadout.packageChoices[`cyberware.${index}`] ?? entry.choice[0]!)
        : entry.item;
      const id = resolvePackageCyberware(label);
      return {
        key: `package.cyberware.${index}`,
        foundation_key: null,
        item_id: id ?? label,
        install_location: id ? getCyberware(id).install : null,
        humanity_loss_rolled: id ? getCyberware(id).humanityLoss : null,
      };
    }),
  ];

  return {
    draft_id: state.draftId,
    character: {
      name: state.name.trim(),
      handle: state.handle.trim() || null,
      role: build.roleId,
      creation_method: build.method,
      portrait_id: build.portraitId,
      portrait_path: build.portraitPath ?? null,
    },
    stats: {
      ...stats,
      ...columns,
      emp: empCurrent,
      emp_max: stats.emp,
      hp_current: columns.hp_max,
      humanity_current: humanityCurrent,
    },
    skills: state.skills.map((entry) => ({
      skill_id: entry.skillId,
      level: entry.level,
      specialization: entry.specialization ?? null,
    })),
    role_ability: build.roleAbility
      ? {
          ability_id: build.roleAbility.id,
          rank: build.roleAbility.rank,
          metadata: { name: build.roleAbility.name },
        }
      : null,
    gear,
    cyberware,
    lifepath: {
      // The cast plan rides in the general Lifepath so the campaign can seed the
      // people the player met here, with no column of its own to migrate.
      general: {
        ...state.lifepath.general,
        likeness: profileOf(state),
        ...(state.castPlan ? { [CAST_PLAN_KEY]: state.castPlan } : {}),
        // Sex and age ride the same way: the campaign reads them off the saved Lifepath.
        ...(state.sex || typeof state.age === "number"
          ? { [IDENTITY_KEY]: { sex: state.sex, age: state.age } }
          : {}),
        // And the kind of place they start in, when it is not the book's own.
        ...(build.housingId ? { [FIRST_HOME_KEY]: build.housingId } : {}),
      },
      role_specific: state.lifepath.roleSpecific,
      narrative: state.background.trim() || null,
    },
    finance: {
      eurobucks: sheet.finance.eurobucks,
      lifestyle: sheet.finance.lifestyle,
      housing: sheet.finance.location
        ? `${sheet.finance.housing}, ${sheet.finance.location}`
        : sheet.finance.housing,
      // Kept as keys as well as prose. `housing` is what the sheet prints; these
      // are what the campaign is started at, and parsing an atlas key back out
      // of a display string is not a thing anybody should have to do.
      home_place_key: sheet.finance.homePlaceKey,
      home_district_key: sheet.finance.homeDistrictKey,
      rent: sheet.finance.rent,
    },
  };
}

export async function saveCharacterFromState(
  state: ChargenState,
  build: CharacterBuild,
  sheet: AssembledCharacter,
): Promise<string> {
  return saveCompleteCharacter(savePayload(state, build, sheet));
}
