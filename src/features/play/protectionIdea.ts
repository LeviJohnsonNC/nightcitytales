import { battlefieldFor } from "@/engine";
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
    return protectionIntent(text, roster, true, suggestion);
  } catch {
    return {
      ...draft,
      note: "Couldn’t check the wording. Choose a position or method yourself. Nothing spent.",
    };
  }
}
