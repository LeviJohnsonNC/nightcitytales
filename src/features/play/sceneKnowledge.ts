import { battlefieldFor, crewStatus, playerCombatant } from "@/engine";
import { tileOf } from "@/engine/grid";
import { shotObstacles } from "@/engine/cover";
import { paperworkHidden } from "@/engine/dispatch";
import { dispatchOfficeState } from "./dispatchCombat";
import { LAST_CALL_SITES } from "@/engine/missions/lastCall";
import { tellText } from "@/engine/socialAttempt";
import { nerveTell } from "@/engine/readNerve";
import type { ScenePlan } from "@/engine/scenePlan";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { crewRoute, crewOpposition } from "./crewRoute";
import { activeWatch } from "./heldAction";

// A group can benefit from a delay or be the subject of a projection.
// A subset, an unknown name or a qualification must never select everyone.
export function crewGroup(name: string) {
  return /^(?:(?:all|the|my|our|three|whole|entire) )*(?:crew|workers|mechanics|employees|shift|team)$|^(?:my|our|(?:the )?(?:same |all )?three) people$|^(?:each|every) (?:worker|mechanic|employee|crew member)$/i.test(
    name,
  );
}

// Only recognize complete, affirmative lists of unique crew names.
// A disjunction, a qualification or a mixed list requires clarification.
function namedCrew(subject: string, crew: ReturnType<typeof crewStatus>) {
  const parts = subject.toLowerCase().split(/\s*(?:,\s*(?:and\s+)?|&|\band\b)\s*/);
  const selected = new Set<string>();
  for (const part of parts) {
    const matches = crew.filter(
      ({ name }) => name.toLowerCase() === part || name.split(" ")[0]!.toLowerCase() === part,
    );
    if (matches.length !== 1) return [];
    selected.add(matches[0]!.id);
  }
  return crew.filter((p) => selected.has(p.id));
}

// A civilian can be the subject of a question without participating
// in the special rules for couriers or rescue missions.
export function sceneRoster(live: LiveEncounter) {
  const active = live.state.order
    .map((id) => live.state.combatants[id]!)
    .filter((c) => !c.defeated && c.hp > 0);
  return {
    active,
    people: active.filter((c) => c.side === "neutral"),
    opponents: active.filter((c) => c.side === "hostile"),
  };
}

// These are things the player can already establish from the scene, the job
// brief or a previous roll. Never imply that a conversation took place.
export function sceneKnowledge(live: LiveEncounter, plan: ScenePlan, roster = sceneRoster(live)) {
  const facts = live.sceneContext?.facts;
  const layout = live.sceneContext?.evacuation;
  const player = playerCombatant(live.state)!;
  const site =
    layout &&
    LAST_CALL_SITES.find((s) => s.recipe === facts?.locationType && s.station === layout.station);
  const answers: { source: string; text: string; observation?: true }[] = [];
  const add = (source: string, text: string) => answers.push({ source, text });
  const { active, people: civilians } = roster;
  const name = plan.participant?.name;
  const person = name && civilians.find((c) => c.name === name);
  if (["leadership", "compare", "question", "terms", "pause", "stall"].includes(plan.aim)) {
    const watch = activeWatch(live);
    const order = crewOpposition(live);
    const read = live.data[player.id]?.nerve;
    const observed = live.data[player.id]?.observation;
    if (observed?.success) {
      for (const actor of active) {
        if (plan.listener && plan.listener !== actor.name) continue;
        if (person && person.id !== actor.id) continue;
        const finding = tellText(observed, actor.id);
        if (finding)
          answers.push({
            source: actor.name,
            text: "Social read · Round " + observed.round + " · " + finding,
            observation: true,
          });
      }
    }
    if (watch) add("Watch", watch.actor.name + " is watching " + watch.label + ".");
    if (order && order.phase !== "spent" && order.phase !== "queued")
      add(
        "Interception",
        live.state.combatants[order.enforcerId]!.name + " · " + order.label + " · " + order.phase,
      );
    for (const insight of read?.insights ?? []) {
      const seen = active.find((c) => c.id === insight.id);
      if (seen) add(seen.name, nerveTell(insight));
    }
  }
  if (
    facts &&
    ["routine", "leadership", "records", "question", "compare", "access"].includes(plan.aim)
  ) {
    for (const relation of facts.relationships) {
      if (relation.relation === "near") continue;
      const actor = active.find((a) => live.data[a.id]?.key === relation.entity);
      if (
        !actor ||
        (person && actor.id !== person.id) ||
        (plan.listener && actor.name !== plan.listener)
      )
        continue;
      const target = [...facts.objects, ...facts.entrances].find(
        (item) => item.id === relation.target,
      );
      if (target)
        add(
          "Assignment",
          actor.name +
            (relation.relation === "guards" ? " was posted to guard " : " works at ") +
            target.label +
            ".",
        );
    }
    if (plan.aim === "routine" && site) add("Shift routine", site.routine);
    if (plan.aim === "access" && site && "access" in site) add("Job brief", site.access);
    if (plan.aim === "records" && facts.objects.length)
      add("On site", facts.objects.map((o) => o.label).join(" · "));
    if ((plan.aim === "access" || plan.aim === "routine") && facts.entrances.length)
      add("Known entrances", facts.entrances.map((e) => e.label).join(" · "));
  }
  if (plan.aim === "terms" && site) add("Job brief", site.call);
  if (["welfare", "routine", "terms", "access", "escapeRoute"].includes(plan.aim)) {
    if (layout) {
      const activeSignal = live.data[player.id]?.evacuationSignal;
      add(
        "Crew channel",
        activeSignal
          ? "Current order · " +
              (activeSignal === "split"
                ? "Split routes"
                : layout.exits[activeSignal === "primary" ? 0 : 1]!.label)
          : "Awaiting your signal. Split routes require the " + layout.station + ".",
      );
    }
    for (const c of civilians) {
      if (plan.aim === "access" && person && c.id !== person.id) continue;
      const condition = c.woundState === "none" ? "Unwounded" : c.woundState.replaceAll("_", " ");
      if (!layout) {
        if (plan.aim === "welfare") add(c.name, condition);
        continue;
      }
      const route = crewRoute(live, c.id, layout, "split");
      const detail = !route
        ? "No open path to either pickup"
        : route.label +
          " · " +
          route.cost +
          " sq · " +
          (route.arrives ? "within one Move" : "needs more than one Move") +
          (route.race
            ? " · " + route.race
            : route.lookoutRisk
              ? " · lookout can report"
              : route.exposed
                ? " · exposed stop"
                : " · screened stop");
      add(c.name, condition + " · " + detail);
    }
  }
  return answers;
}

// A projected stop never sends an order. A clear approach cannot establish
// legibility. These answers use only the current public scene and preview.
export function boardQuestion(live: LiveEncounter, plan: ScenePlan) {
  const t = plan.terms;
  if (t?.result !== "information") return;
  const reply = (explanation: string, knowledge: { source: string; text: string }[] = []) => ({
    title: "Check the board",
    explanation:
      explanation +
      (t.recipient || t.performer || plan.conditions?.some((c) => c.rule === "answer")
        ? " This is a board check only. Nobody was contacted and no reply was obtained."
        : ""),
    knowledge,
  });
  if (t.topic === "document") {
    const room = dispatchOfficeState(live, false, false);
    if (!room) return reply("I can’t verify the document’s physical form or location here.");
    const custody = room.state.handoff?.success
      ? "The paper original has been handed off."
      : room.taken
        ? "You have the paper original."
        : paperworkHidden(room.state)
          ? "The paper original is concealed."
          : "The signed order is a paper original at the desk.";
    const knowledge = [{ source: "Evidence", text: custody }];
    if (!room.taken && !room.state.handoff?.success && !paperworkHidden(room.state)) {
      const clear = room.layout.pickup.some(
        (p) => !shotObstacles(room.arena, room.at, p, room.cover).length,
      );
      knowledge.push({
        source: "From here",
        text: clear
          ? "You have a clear line to at least one approach to the desk."
          : "Your view of the approaches to the desk is blocked.",
      });
    }
    return reply(
      "The board confirms custody. It can’t establish whether you can see the sheet itself or read the text from here.",
      knowledge,
    );
  }
  const layout = live.sceneContext?.evacuation;
  if (t.topic !== "firstStop" && !(t.topic === "route" && t.place && layout)) return;
  if (!layout) return reply("There’s no crew route to project here.");
  const index = layout.exits.findIndex((exit) => exit.label === t.place);
  if (index < 0)
    return reply(
      "Which exit should I check? " +
        layout.exits.map((e) => e.label).join(" or ") +
        ". No signal sent.",
    );
  const crew = crewStatus(layout, Object.values(live.state.combatants), live.data);
  const whole = plan.conditions?.some((c) => c.rule === "wholeGroup");
  const group =
    t.beneficiary &&
    (crewGroup(t.beneficiary) ||
      (whole && /^(?:everyone|everybody|all of them)$/i.test(t.beneficiary)));
  const subject = (group ? null : t.beneficiary) ?? t.recipient;
  if (subject && (whole || group))
    return reply("Should I check that person or the entire crew? No signal sent.");
  const selected = subject ? namedCrew(subject, crew) : crew;
  if (!selected.length) return reply("Which crew members should I check? No signal sent.");
  const arena = battlefieldFor(live);
  const knowledge = selected.map((p) => {
    const route =
      p.actorId && crewRoute(live, p.actorId, layout, index === 0 ? "primary" : "secondary");
    const square = route && tileOf(arena, route.stop);
    const text = p.safe
      ? "Already out via " + p.safe.via
      : !route || !square
        ? "No available route to this exit"
        : (route.exposed ? "Exposed" : "Screened") +
          " at the first stop · column " +
          (square.col + 1) +
          ", row " +
          (square.row + 1) +
          " · " +
          (route.arrives ? "reaches the exit in one Move" : route.cost + " sq to the exit") +
          (route.lookoutRisk ? " · lookout can report" : "");
    return { source: p.name, text };
  });
  return reply(
    "Via " +
      t.place +
      " · First stops on the current board. Exposure is checked only at the stop. Positions can change. No signal sent.",
    knowledge,
  );
}
