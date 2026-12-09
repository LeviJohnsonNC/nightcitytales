import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatLifeClock, luckRemaining, TIME_COSTS } from "@/engine";
import { type RendezvousOption } from "@/engine/extractionScene";
import { LuckStepper } from "./LuckStepper";
import { commitExtractionPlan, extractionCasingCheck } from "./extractionRendezvous";
import { previewPendingCheck, rollPendingCheck } from "./rollCheck";
import { statsRecord } from "./playModel";
import type { PlayBundle } from "./playBundleOps";

type OpenBriefing = Extract<NonNullable<PlayBundle["extractionBriefing"]>, { confirmed: false }>;

export function ExtractionRendezvous({
  bundle,
  brief,
}: {
  bundle: PlayBundle;
  brief: OpenBriefing;
}) {
  const cache = useQueryClient();
  const [luck, setLuck] = useState(0);
  const commit = useMutation({
    mutationFn: (action: Parameters<typeof commitExtractionPlan>[1]) =>
      commitExtractionPlan(bundle, action),
    onSettled: () => cache.invalidateQueries({ queryKey: ["play", bundle.campaign.id] }),
  });
  const pending = extractionCasingCheck(bundle, brief.startedId);
  const input = pending ? { ...bundle, pending, luckSpend: luck } : null;
  const preview = input && previewPendingCheck(input);
  const options: RendezvousOption[] = [brief.options.work];
  if (brief.casing?.success) options.push(brief.options.service);
  const contact = bundle.mission!.extraction!.contact;
  const { site } = brief;
  return (
    <main className="mx-auto grid min-h-[100dvh] max-w-2xl content-center gap-5 px-6 py-12">
      <p className="font-mono text-xs text-muted-foreground">
        {bundle.mission!.offer?.placeName} · {formatLifeClock(bundle.campaign)}
      </p>
      <h1 className="font-display text-4xl">Where will you meet {contact}?</h1>
      <p>
        {contact} is waiting in {site.work}. You enter through {site.entry}. One guard is inside.
      </p>
      {brief.casing && (
        <div role="status">
          <p className="font-mono text-sm">{brief.casing.summary}</p>
          <p>
            {brief.casing.success
              ? `${contact} can reach ${site.alternate}. Choose where to meet.`
              : `You couldn't confirm a route to ${site.alternate}. ${contact} will wait in ${site.work}.`}
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <section key={option.meeting} className="space-y-2 rounded border border-border p-4">
            <Button disabled={commit.isPending} onClick={() => commit.mutate(option)}>
              {option.meeting === "work" ? `Meet in ${site.work}` : `Meet at ${site.alternate}`}
            </Button>
            <p className="text-sm">
              Reach {contact} from {site.entry} · {option.approach} squares
            </p>
            {option.exitDistances.map(({ label, distance }) => (
              <p key={label} className="text-sm">
                Meeting square to {label} · {distance} squares
              </p>
            ))}
            <p className="text-sm">
              {option.exposed
                ? "Guard can see the meeting square"
                : "Meeting square out of the guard’s sight"}
            </p>
          </section>
        ))}
      </div>
      {!brief.casing && input && preview && (
        <section className="space-y-3 border-t border-border pt-4">
          <p>Case {site.alternate} to arrange a second meeting point.</p>
          <p className="font-mono text-sm">
            Perception · DV {preview.against} · {preview.percent}% chance · {TIME_COSTS.quick} min
          </p>
          <LuckStepper
            value={luck}
            remaining={luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character))}
            onChange={setLuck}
            disabled={commit.isPending}
          />
          <Button
            variant="outline"
            disabled={commit.isPending}
            onClick={() => commit.mutate(rollPendingCheck(input))}
          >
            Roll Perception
          </Button>
        </section>
      )}
      {commit.error && (
        <p role="alert" className="text-destructive">
          {commit.error.message}
        </p>
      )}
    </main>
  );
}
