/**
 * The wrap-up after a job, or after a life, bound to React. What it does is in
 * `playSettleOps.ts`, which knows nothing about React.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { luckPoolMax, luckRemaining } from "@/engine";
import { rollHistory } from "./checkPrompt";
import { loadPlay, type PlayBundle } from "./playBundleOps";
import { statsRecord } from "./playModel";
import { returnToLife } from "./playSettleOps";

export function usePlay(campaignId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["play", campaignId], queryFn: () => loadPlay(campaignId) });
  const bundle = query.data;

  const invalidate = () =>
    Promise.all(
      ["play", "campaign-phase", "life", "climb"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
      ),
    );
  const loaded = (): PlayBundle => {
    if (!bundle) throw new Error("Still loading.");
    return bundle;
  };

  const street = useMutation({ mutationFn: () => returnToLife(loaded()), onSuccess: invalidate });

  return {
    bundle,
    isPending: query.isPending,
    error: query.error as Error | null,
    /** The Luck Pool as the table sees it: what is left, and what it holds full. */
    luck: {
      remaining: bundle
        ? luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character))
        : 0,
      max: bundle ? luckPoolMax(statsRecord(bundle.character)) : 0,
    },
    rolls: bundle ? rollHistory(bundle.events) : [],

    /** How it is over: the character died, or the job is done. */
    finished: !bundle
      ? null
      : bundle.campaign.status === "lost"
        ? ("died" as const)
        : bundle.campaign.phase === "aftermath"
          ? ("completed" as const)
          : null,
    /** Back to the street, keeping the run's money and wounds. */
    backToLife: () => street.mutate(),
    backToLifeBusy: street.isPending,
    backToLifeError: (street.error as Error | null) ?? null,
  };
}
