/**
 * The wrap-up after a job, or after a life, bound to React. What it does is in
 * `playSettleOps.ts`, which knows nothing about React.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { luckPoolMax, luckRemaining, type IpPlaystyle } from "@/engine";
import type { IpTally } from "@/features/campaign/ipAward";
import { rollHistory } from "./checkPrompt";
import { loadPlay, type PlayBundle } from "./playBundleOps";
import { statsRecord } from "./playModel";
import { returnToLife, settleIp } from "./playSettleOps";

export function usePlay(campaignId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["play", campaignId], queryFn: () => loadPlay(campaignId) });
  const bundle = query.data;

  const invalidate = () =>
    Promise.all(
      ["play", "campaign-phase", "life"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
      ),
    );
  const loaded = (): PlayBundle => {
    if (!bundle) throw new Error("Still loading.");
    return bundle;
  };

  const ip = useMutation({
    mutationFn: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) =>
      settleIp(loaded(), playstyles),
    onSuccess: invalidate,
  });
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

    /** Tally the session's Improvement Points once the job is over. */
    tallyIp: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) =>
      ip.mutate(playstyles),
    ipTally: (ip.data as IpTally | undefined) ?? null,
    ipBusy: ip.isPending,
    ipError: (ip.error as Error | null) ?? null,
    /** The I.P. this job already paid, if it has been tallied. */
    ipAwarded: bundle?.campaign.ip_awarded ?? null,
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
