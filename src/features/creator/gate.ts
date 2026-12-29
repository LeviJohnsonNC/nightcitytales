/**
 * Whether somebody can go on file, asked once more at the moment they are saved.
 *
 * Every scene has already asked its own question, and this asks the same ones
 * (`scenes.ts`), then the rules a scene never has to put into words because it only offers
 * what keeps them. Nothing is saved while there is anything in here.
 */
import {
  AGE_MAX,
  AGE_MIN,
  STAT_ORDER,
  statsThrown,
  validAge,
  validateLifestyle,
  validateSkillEntries,
  validateStartingHome,
} from "@/engine";
import { generalLifepathComplete, readGeneralLifepath } from "@/features/chargen/lifepathState";
import type { ChargenState } from "@/features/chargen/store";
import { pointsNow, youOf } from "./answers";
import { askOf, furthest, NOTHING, SCENES, type PageId } from "./scenes";
import { asSaved } from "./street";

export type InTheWay = { page: PageId; why: string };

export function inTheWay(state: ChargenState): InTheWay[] {
  const at = furthest(state, true);
  if (at !== "file") {
    const name = SCENES.find((s) => s.id === at)?.name ?? "Your story";
    return [{ page: at, why: `${name}: ${askOf(at, state, NOTHING).label}` }];
  }
  const { numbers } = youOf(state);
  const roleId = state.roleId!;
  const lifestyle = asSaved(state).lifestyle;
  const theirs = numbers?.by === "dice" ? statsThrown(roleId, numbers.dice!) : pointsNow(state);
  const from = (page: PageId, whys: readonly string[]) => whys.map((why) => ({ page, why }));
  return [
    ...(validAge(state.age) === null
      ? from("who", [`You can be anything from ${AGE_MIN} to ${AGE_MAX}.`])
      : []),
    ...from("from", generalLifepathComplete(readGeneralLifepath(state.lifepath.general))),
    ...(STAT_ORDER.some((stat) => state.stats[stat] !== theirs[stat])
      ? from("numbers", ["Those aren't the numbers you came up with."])
      : []),
    ...from(
      "skills",
      validateSkillEntries({ method: "complete_package", entries: state.skills }).violations,
    ),
    ...from("home", [
      ...validateLifestyle(lifestyle, roleId),
      ...validateStartingHome(lifestyle, roleId),
    ]),
  ];
}
