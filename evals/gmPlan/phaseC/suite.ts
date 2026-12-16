import type { Path } from "./readers";
type Job = { id: string; rep: number; path: Path; words: [string, string] };
export function schedule(smoke = false) {
  const jobs: Job[] = [];
  const arms: Path[] = ["repair", "planner"];
  if (smoke) {
    for (const path of arms)
      jobs.push({
        id: "Gsmoke",
        path,
        rep: 0,
        words: [
          "Without talking I watch Val to gauge her composure.",
          "Switch to Ren and keep quiet.",
        ],
      });
    return jobs;
  }
  throw Error("Not yet frozen");
}
