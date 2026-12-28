// The listeners are fixed at the instant of the appeal, even if either side
// moves afterwards. Each NPC spends its own Morale trigger in initiative.
export type Appeal = { round: number; listeners: string[]; success: boolean };
export function readAppeal(value: unknown): Appeal | undefined {
  if (!value || typeof value !== "object") return;
  const { round, listeners, success } = value as Appeal;
  if (
    !Number.isSafeInteger(round) ||
    round < 1 ||
    typeof success !== "boolean" ||
    !Array.isArray(listeners) ||
    !listeners.length ||
    !listeners.every((id) => typeof id === "string" && id.length) ||
    new Set(listeners).size !== listeners.length
  )
    return;
  return { round, listeners: [...listeners], success };
}
