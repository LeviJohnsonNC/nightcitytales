import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { LIFE_FIGHT, battlefieldResultText, type Beat } from "@/engine";
import { AdventureBrief, AdventureReport } from "./AdventureReport";
import { enterSceneCombat, loadCurrentScene } from "./sceneOps";

/** Only the active beat can resume its scene. Life can revisit the last result here. */
export function SceneContact({
  campaignId,
  location,
  phase,
  job,
}: {
  campaignId: string;
  location: string | null;
  phase: string;
  job?: { missionId: string; beat: Beat; busy: boolean };
}) {
  const client = useQueryClient();
  const scene = useQuery({
    queryKey: ["scene", campaignId, location, phase],
    queryFn: () => loadCurrentScene(campaignId),
  });
  const start = useMutation({
    mutationFn: async () => {
      if (!scene.data) throw new Error("Scene is not loaded.");
      await enterSceneCombat(campaignId, scene.data.id, scene.data.revision);
    },
    onSettled: async () => {
      await Promise.all(
        ["scene", "campaign-phase", "play", "life"].map((key) =>
          client.invalidateQueries({ queryKey: [key, campaignId] }),
        ),
      );
    },
  });
  if (scene.isPending) return null;
  if (scene.error)
    return (
      <div className="mx-auto max-w-3xl p-3 text-sm text-destructive">
        Scene controls could not load. <button onClick={() => void scene.refetch()}>Retry</button>
      </div>
    );
  const saved = scene.data;
  const sameBeat =
    phase === "job" &&
    job &&
    saved?.scene.anchor ===
      `adventure-v1:${JSON.stringify([campaignId, job.missionId, job.beat.id])}`;
  if (phase === "job" && job?.beat.scene && !sameBeat)
    return <AdventureBrief facts={job.beat.scene} />;
  if (!saved || saved.scene.locationKey !== location) return null;
  // The GM tells how a fight in Life came out, in the scene itself.
  if (saved.scene.template === LIFE_FIGHT) return null;
  if (saved.scene.template === "adventure-composition" && saved.scene.context) {
    if (saved.status === "resolved")
      return sameBeat || phase === "life" ? <AdventureReport saved={saved} /> : null;
    if (!sameBeat || saved.status !== "ready") return null;
    return (
      <section aria-label="Staged encounter" className="space-y-2">
        <AdventureBrief facts={saved.scene.context.facts} />
        <Button onClick={() => start.mutate()} disabled={job.busy || start.isPending}>
          {start.isPending ? "Entering combat…" : "Resume combat entry"}
        </Button>
        {start.error && <p role="alert">{start.error.message}</p>}
      </section>
    );
  }
  if (saved.status === "resolved") {
    if (phase !== "life" || !saved.warehouseOutcome) return null;
    const aftermath = battlefieldResultText({
      battlefield: saved.scene.layout.arena.label,
      manifest: { outcome: saved.warehouseOutcome },
      actors: [],
      objects: [],
    });
    return (
      <section
        aria-label="Warehouse Manifest aftermath"
        className="rounded border border-border p-3"
      >
        <h2 className="text-sm font-semibold">Warehouse Manifest aftermath</h2>
        <p className="text-sm text-muted-foreground">{aftermath}</p>
      </section>
    );
  }
  // Objective Jobs have their own entry controls and prerequisites.
  if (saved.scene.template === "adventure-composition") return null;
  return (
    <section
      aria-label="Scene actions"
      className="flex flex-wrap items-center justify-between gap-3 rounded border border-accent/40 bg-background p-3"
    >
      <div>
        <p className="text-xs text-muted-foreground">
          Name your target with “shoot …”, or type “open fire” to choose on the battlefield.
          Initiative determines who acts first.
        </p>
      </div>
      {saved.status === "ready" && (
        <Button onClick={() => start.mutate()} disabled={start.isPending}>
          {start.isPending ? "Entering combat…" : "Enter combat"}
        </Button>
      )}
      {start.error && (
        <p className="w-full text-sm text-destructive">{(start.error as Error).message}</p>
      )}
    </section>
  );
}
