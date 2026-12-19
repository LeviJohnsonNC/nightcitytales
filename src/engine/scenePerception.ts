/** The caller resolves reach from the venue or actual board. An unobstructed
 * view does not establish hearing, and a sound does not reveal a face. */
export function perceive(input: {
  sense: "sight" | "sound";
  visible: boolean;
  audible: boolean;
  evidence: string;
  obstruction: string;
}) {
  const reached = input.sense === "sight" ? input.visible : input.audible;
  if (!reached || !input.evidence.trim()) return { ok: false, line: input.obstruction };
  return { ok: true, line: input.evidence };
}
