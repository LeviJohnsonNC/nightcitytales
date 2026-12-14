import { battlefieldFor } from "@/engine";
import { LAST_CALL_CREW } from "@/engine/missions/lastCall";
import { protectedPeople } from "@/engine/intervention";
import { protectionIntent, type ProtectionIdea } from "@/engine/protectionIntent";
import { protectionIdeaFn } from "@/features/gm/protectionIdea.server";
import type { LiveEncounter } from "@/features/campaign/encounterState";

export function protectionRoster(live: LiveEncounter) {
  const people = protectedPeople({ ...live, arena: battlefieldFor(live) });
  const opponents = live.state.order.flatMap((id) => {
    const actor = live.state.combatants[id];
    return actor?.side === "hostile" && !actor.defeated && actor.hp > 0 ? [actor] : [];
  });
  return {
    people,
    ...(live.sceneContext?.evacuation && {
      absent: LAST_CALL_CREW.filter((p) => !people.some((person) => person.name === p.name)),
    }),
    opponents,
    courier: people.find((p) => live.data[p.id]?.key === "dispatcher")?.id,
  };
}

export async function interpretProtection(
  live: LiveEncounter,
  text: string,
  explicit = false,
): Promise<ProtectionIdea | undefined> {
  const roster = protectionRoster(live);
  const draft = protectionIntent(text, roster, explicit);
  if (!draft || draft.goal !== "options" || draft.note || !text.trim()) return draft;
  try {
    const suggestion = await protectionIdeaFn({
      data: {
        input: text,
        people: roster.people.map((p) => p.name),
        opponents: roster.opponents.map((o) => o.name),
      },
    });
    const result = protectionIntent(text, roster, true, suggestion);
    return result && { ...result, via: "model" };
  } catch {
    return {
      ...draft,
      via: "fallback",
      note: "Couldn’t check the wording. Choose a position or method yourself. Nothing spent.",
    };
  }
}
