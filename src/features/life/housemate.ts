/** A live household, backed by the same guest flag as the apartment.
 * A view switch can play the narration, never write a second memory. */
import { type HomeMoment, type GmNotes } from "@/engine/ledger";
import {
  belongings,
  finishRoutine,
  routineAt,
  rememberEvening,
  withHousehold,
  traditions,
  type When,
} from "@/engine/homeRoom";
import { homeOf } from "@/features/campaign/home";
import { housemateHere, guestsLine } from "@/features/campaign/homeGuests";
import { keyOf } from "@/features/campaign/people";
import { canShow } from "@/features/home/homeActivity";
import { shortName } from "@/features/home/guestWords";
import { personal, routineWords, traditionWords } from "@/features/home/routineWords";
import type { LifeBundle } from "./lifeBundleOps";
import { besideNow } from "./gm/tonight";
import { currentAgentCall } from "./lifeAgentCall";
import { householdAnswer } from "./homeAction";
import { lastSceneWhereabouts, ownInterior, reportedWhereabouts } from "./sceneWhereabouts";

export function householdNow(bundle: LifeBundle) {
  const { guests, clock, homeVisit, homeRoom, campaign, events, character } = bundle;
  if (
    !guests.kept.spare?.lives ||
    !homeRoom ||
    !homeOf(bundle).here ||
    bundle.phase !== "life" ||
    bundle.job ||
    bundle.story ||
    currentAgentCall(events)
  )
    return;
  const key = housemateHere(guests);
  const resident = guests.here.find((g) => g.key === key);
  const at = campaign.location_key;
  if (!resident || !at) return;
  const owners = [character.character.name, character.character.handle ?? ""];
  if (!ownInterior(lastSceneWhereabouts(events, at, true), owners)) return;
  const when: When = { ...clock, seed: campaign.id, visit: homeVisit };
  // On arrival the resident may have let themselves in without the stage ever opening.
  const kept = withHousehold(guests.kept, when, guests.here);
  const routine = routineAt(homeRoom.room, kept, when);
  return { resident, kept, when, routine, owners, at, room: homeRoom.room };
}

export function householdLine(bundle: LifeBundle, brief = false) {
  const visitors = guestsLine(
    brief
      ? {
          ...bundle.guests,
          here: bundle.guests.here.map((g) => ({ ...g, name: shortName(g.name) })),
        }
      : bundle.guests,
    bundle.clock.day,
  );
  const home = householdNow(bundle);
  if (!home) return visitors;
  const { routine, resident, kept, when } = home;
  const name = shortName(resident.name);
  const details = [visitors];
  if (routine) {
    const { doing, line } = routineWords(routine);
    details.push(`${name} ${doing}` + (line ? ` and asks “${line}”` : ""));
  }
  if (brief) return details.join(". ");
  const usual = traditions(kept.people[resident.key]);
  if (usual.length)
    details.push(
      "Their traditions include " + usual.map((k) => traditionWords[k].toLowerCase()).join(", "),
    );
  const things = belongings(kept, when.day);
  if (things.length)
    details.push(
      `${name} keeps these here: ` + things.map((k) => personal[k].name.toLowerCase()).join(", "),
    );
  return details.join(". ");
}

export function householdTurn(
  bundle: LifeBundle,
  input: string,
  narration: string,
  notes?: GmNotes,
) {
  const home = householdNow(bundle);
  if (!home || notes?.fight || notes?.threat) return;
  const { resident, kept, routine, owners, at, room, when } = home;
  if (
    (notes?.view && notes.view.at !== at) ||
    !ownInterior(reportedWhereabouts(at, notes, true), owners)
  )
    return;
  const other = new Set([...besideNow(bundle.events, at, when.day), ...(notes?.with ?? [])]);
  const people = [
    ...kept.here,
    ...bundle.npcs.flatMap((n) => {
      const key = keyOf(n);
      return other.has(key) && !kept.here.some((g) => g.key === key) ? [{ key, name: n.name }] : [];
    }),
  ];
  const answer = householdAnswer(input, narration, resident, people, routine);
  if (!answer) return;
  const { key } = resident;
  const moment: HomeMoment = { key, visit: when.visit, ...answer };
  if (answer.activity === "pass") return { moment, kept: finishRoutine(kept, key, when) };
  if (!canShow(room, answer.activity)) return;
  return {
    moment,
    kept: rememberEvening(
      kept,
      {
        visit: when.visit,
        cast: [{ key, name: resident.name, visitor: true }],
        steps: [{ kind: answer.activity, keys: [key], ...(answer.seat && { seat: answer.seat }) }],
      },
      when,
      bundle.homeRoom!.at,
    ),
  };
}
