export type ObservationChoice = { kind: "observe" | "probe"; ids: string[] };
export type SocialObservation = ObservationChoice & {
  round: number;
  success: boolean;
  tells: { id: string; resolve: number }[];
};
export function readObservation(raw: unknown): SocialObservation | undefined {
  if (!raw || typeof raw !== "object") return;
  const { kind, ids, round, success, tells } = raw as SocialObservation;
  if (
    (kind !== "observe" && kind !== "probe") ||
    !Number.isSafeInteger(round) ||
    round < 1 ||
    typeof success !== "boolean" ||
    !Array.isArray(ids) ||
    !ids.length ||
    !ids.every((id) => typeof id === "string" && id.length > 0) ||
    new Set(ids).size !== ids.length ||
    !Array.isArray(tells) ||
    tells.length !== (success ? ids.length : 0) ||
    !tells.every((t, i) => t && t.id === ids[i] && Number.isSafeInteger(t.resolve))
  )
    return;
  return {
    kind,
    ids: [...ids],
    round,
    success,
    tells: tells.map(({ id, resolve }) => ({ id, resolve })),
  };
}

// Compare composure without manufacturing a chain of command or a reply.
// Equal defenses stay tied, regardless of initiative order.
export function tellText(observation: SocialObservation, id: string) {
  const tell = observation.tells.find((t) => t.id === id);
  if (!tell) return;
  const highest = Math.max(...observation.tells.map((t) => t.resolve));
  const relative =
    observation.tells.length === 1
      ? "Composure"
      : tell.resolve < highest
        ? "More likely to yield under pressure"
        : observation.tells.filter((t) => t.resolve === highest).length > 1
          ? "Equally steady"
          : "Steadiest under pressure";
  return relative + " · Resolve " + tell.resolve;
}
