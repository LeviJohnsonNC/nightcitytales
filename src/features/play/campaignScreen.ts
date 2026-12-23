/** Combat temporarily owns the screen; it does not become a campaign phase. */
export function campaignScreen(input: {
  phase: string;
  status: string;
  opening: boolean;
  combat: boolean;
  /** Whether the job they are on is one Life's own Game Master runs. */
  openJob?: boolean;
}): "play" | "opening" | "life" {
  if (input.status === "lost" || input.combat) return "play";
  if (input.opening) return "opening";
  if (input.phase === "job") return input.openJob ? "life" : "play";
  return input.phase === "aftermath" ? "play" : "life";
}
