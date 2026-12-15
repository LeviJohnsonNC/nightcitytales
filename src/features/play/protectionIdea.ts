import { battlefieldFor } from "@/engine";
import { LAST_CALL_CREW } from "@/engine/missions/lastCall";
import { protectedPeople } from "@/engine/intervention";
import { reviseProtection, protectionIntent, type ProtectionIdea } from "@/engine/protectionIntent";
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
  previous?: Pick<ProtectionIdea, "personId" | "targetId" | "method">,
): Promise<ProtectionIdea | undefined> {
  const roster = protectionRoster(live);
  const edited = previous && reviseProtection(text, roster, previous);
  if (edited) return edited;
  const draft = protectionIntent(text, roster, explicit);
  if (!draft || draft.goal !== "options" || draft.note || !text.trim()) return draft;
  const focus =
    previous && (previous.personId || previous.targetId)
      ? {
          listener: roster.opponents.find((o) => o.id === previous.targetId)?.name ?? null,
          beneficiary: roster.people.find((p) => p.id === previous.personId)?.name ?? null,
          method: previous.method ?? null,
        }
      : undefined;
  try {
    const suggestion = await protectionIdeaFn({
      data: {
        input: text,
        ...(focus && { draft: focus }),
        people: roster.people.map((p) => p.name),
        opponents: roster.opponents.map((o) => o.name),
      },
    });
    if (previous && suggestion.edit && suggestion.edit !== "fresh") {
      const revised = reviseProtection(text, roster, previous, suggestion);
      return revised
        ? { ...revised, via: "model" }
        : {
            ...draft,
            via: "fallback",
            note: "I couldn’t verify that change. Check the people before continuing.",
          };
    }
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
