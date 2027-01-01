/** An answer in ordinary Life. The preceding scene supplies real people,
 * including somebody still on the doorstep. An uninvited speaker never
 * becomes an invited visitor simply by appearing at dinner. */
import {
  leaveTable,
  occasions,
  rememberEvening,
  seatedNow,
  withHousehold,
  type HomeSequence,
  type KeptGuests,
  type Table,
} from "@/engine/homeRoom";
import { type GmNotes } from "@/engine/ledger";
import { homeOf } from "@/features/campaign/home";
import { keyOf } from "@/features/campaign/people";
import { activityName, occasionName, type CompanyMember } from "@/features/home/eveningChoices";
import { shortName } from "@/features/home/guestWords";
import type { LifeBundle } from "./lifeBundleOps";
import { currentAgentCall } from "./lifeAgentCall";
import { homeScene, positions } from "./homeScene";
import { lastSceneWhereabouts, ownInterior, reportedWhereabouts } from "./sceneWhereabouts";
import { sequenceFor } from "./homeSequence";
import { householdNow } from "./housemate";
import { canShow } from "@/features/home/homeActivity";
import { homeAction } from "./homeAction";

function atHome(bundle: LifeBundle) {
  const { campaign, homeRoom, events, phase, job, story, character } = bundle;
  const at = campaign.location_key;
  if (
    !at ||
    !homeRoom ||
    !homeOf(bundle).here ||
    phase !== "life" ||
    job ||
    story ||
    currentAgentCall(events)
  )
    return;
  const owners = [character.character.name, character.character.handle ?? ""];
  if (!ownInterior(lastSceneWhereabouts(events, at, true), owners)) return;
  return { at, homeRoom, owners };
}

export function eveningTurn(
  bundle: LifeBundle,
  input: string,
  reply: string,
  notes?: GmNotes,
): { sequence?: HomeSequence; kept: KeptGuests } | undefined {
  const home = atHome(bundle);
  if (
    !home ||
    notes?.fight ||
    notes?.threat ||
    (notes?.view && notes.view.at !== home.at) ||
    !ownInterior(reportedWhereabouts(home.at, notes, true), home.owners)
  )
    return;
  const { guests, clock, homeVisit: visit, events, closer, npcs } = bundle;
  const when = { ...clock, visit };
  const address = home.homeRoom.at;
  const room = home.homeRoom.room;
  const prior = [...events].reverse().find((e) => e.type === "life_narration");
  const before = homeScene(bundle, home.at, home.owners, prior, []);
  const trusted = (key: string) =>
    closer.some((c) => c.key === key && !c.cold && c.step !== "know");
  const present: CompanyMember[] = guests.here.map(({ key, name }) => ({
    key,
    name,
    visitor: true,
    disposition: npcs.find((n) => keyOf(n) === key)?.disposition ?? 0,
    trusted: trusted(key),
  }));
  for (const p of before?.people ?? []) {
    present.push({
      key: p.key,
      name: p.name,
      disposition: p.disposition,
      trusted: trusted(p.key),
      ...(p.by === "door" && { door: true }),
    });
  }
  const { left } = positions(reply);
  let kept = withHousehold(guests.kept, when, guests.here);
  const people = present.filter((p) => {
    const gone = left.some((n) =>
      [p.name, shortName(p.name)].some((s) => s.toLowerCase() === n.toLowerCase()),
    );
    if (gone) kept = leaveTable(kept, p.key);
    return !gone;
  });
  const table = seatedNow(kept, when, address);
  const routine = householdNow(bundle)?.routine;
  const sequence = sequenceFor(
    input,
    reply,
    {
      room,
      people,
      table,
      routine,
      pets: bundle.pets.here,
      occasions: occasions(events),
    },
    visit,
  );
  if (sequence) return { sequence, kept: rememberEvening(kept, sequence, when, address) };
  // Retain the old paired animation, including the handoff, but let
  // ordinary follow-up dialogue restore the seats from the same flag.
  const action = homeAction(
    input,
    reply,
    people.map((p) => ({ ...p, ...(p.door && { by: "door" }) })),
  );
  const peer = action?.with && people.find((p) => p.key === action.with);
  if (
    peer &&
    action &&
    canShow(room, action.activity) &&
    (action.activity === "coffee" ||
      action.activity === "dinner" ||
      action.activity === "sit" ||
      action.activity === "watch" ||
      action.activity === "talk") &&
    !((routine?.kind === "shower" || routine?.kind === "doze") && routine.key === peer.key)
  ) {
    const { key, name, visitor } = peer;
    const pair: HomeSequence = {
      visit,
      cast: [{ key, name, ...(visitor && { visitor }) }],
      steps: [{ kind: action.activity, keys: [key], ...(action.seat && { seat: action.seat }) }],
    };
    return { kept: rememberEvening(kept, pair, when, address) };
  }
  if (table && action) kept = leaveTable(kept);
  return kept === guests.kept ? undefined : { kept };
}

export function atTableLine(table: Table) {
  const what = table.paused ? "TV paused" : activityName[table.kind];
  return what + " with " + table.people.map((p) => shortName(p.name)).join(" and ");
}
export function eveningLine(bundle: LifeBundle) {
  const evening = bundle.guests.kept.evening;
  if (!evening || !bundle.homeRoom || evening.address !== bundle.homeRoom.at || !atHome(bundle))
    return "";
  const { last, left } = evening;
  const active = seatedNow(
    bundle.guests.kept,
    { ...bundle.clock, visit: bundle.homeVisit },
    evening.address,
  );
  const details: string[] = [];
  if (active) details.push(atTableLine(active));
  if (last && (!active || active.kind !== last.kind || last.occasion))
    details.push(
      "Most recently at home on day " +
        last.day +
        ", " +
        (last.occasion
          ? "a toast to " + occasionName[last.occasion].toLowerCase()
          : activityName[last.kind].toLowerCase()) +
        (last.names.length ? " with " + last.names.map(shortName).join(" and ") : ""),
    );
  const out = [
    left?.cups && "mugs",
    left?.bowls && "dishes",
    left?.cards && "an unfinished card game",
  ].filter(Boolean);
  if (out.length) details.push("Still out: " + out.join(", "));
  return details.length ? ". " + details.join(". ") : "";
}
