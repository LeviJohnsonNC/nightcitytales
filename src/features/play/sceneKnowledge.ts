import { playerCombatant } from "@/engine";
import { LAST_CALL_SITES } from "@/engine/missions/lastCall";
import { tellText } from "@/engine/socialAttempt";
import { nerveTell } from "@/engine/readNerve";
import type { ScenePlan } from "@/engine/scenePlan";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { crewRoute, crewOpposition } from "./crewRoute";
import { activeWatch } from "./heldAction";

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
