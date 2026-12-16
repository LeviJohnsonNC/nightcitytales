import { bindEvidence, composeAdventureScene, getBeat, generateJob } from "@/engine";

// Same disposable scene for the browser, live evaluations and regression tests.
export function reviewOffice() {
  const job = generateJob(37587);
  const scene = composeAdventureScene({
    identity: "dispatch",
    locationKey: "reclamation_zone",
    name: "Inquiry",
    facts: getBeat(job, "climax").scene,
    enemies: job.force!.members.map(({ key, name, profile }) => ({
      key,
      name,
      profile: profile.key,
    })),
  })!;
  scene.context!.evidence = bindEvidence(scene.layout.arena, scene.context!);
  return scene;
}
