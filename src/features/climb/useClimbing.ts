/** Where somebody stands on the way up, bound to React. What it does is `campaign/climbing.ts`. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CLIMB_ROWS, type CardId } from "@/engine";
import { loadClimbing, takeCard } from "@/features/campaign/climbing";
import type { CampaignEvent } from "@/lib/backend";

/** `events` is what the screen has loaded of the ledger: the next cards change with how somebody
 * plays, so it is asked again when there is something new in there that counts. */
export function useClimbing(campaignId: string, events: readonly CampaignEvent[]) {
  const client = useQueryClient();
  const seen = Math.max(0, ...events.filter((e) => CLIMB_ROWS.includes(e.type)).map((e) => e.seq));
  const everythingElse = () => {
    for (const key of [["life", campaignId], ["play", campaignId], ["character"]])
      void client.invalidateQueries({ queryKey: key });
  };
  const query = useQuery({
    queryKey: ["climb", campaignId, seen],
    queryFn: async () => {
      const climbing = await loadClimbing(campaignId);
      if (climbing.changed) everythingElse();
      return climbing;
    },
    placeholderData: keepPreviousData,
  });
  const take = useMutation({
    mutationFn: ({ rank, card }: { rank: number; card: CardId }) =>
      takeCard(campaignId, rank, card),
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ["climb", campaignId] });
      everythingElse();
    },
  });
  return {
    climbing: query.data ?? null,
    error: (query.error ?? take.error) as Error | null,
    retry: () => void query.refetch(),
    take: (rank: number, card: CardId) => take.mutate({ rank, card }),
    busy: take.isPending,
  };
}
export type ClimbingNow = ReturnType<typeof useClimbing>;
