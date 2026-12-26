import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { besideNow } from "@/engine";
import { standoffCheck, standoffOwn } from "@/features/life/gm/standoffOps";
import {
  commitJobStandoffRoll,
  endJobStandoff,
  jobView,
  readJobStandoffIdea,
  settleJobStandoff,
  startJobFight,
} from "./jobStandoffOps";
import { pendingJobFight } from "./jobFightRows";
import type { PlayBundle } from "./playBundleOps";

type Rolled = Parameters<typeof commitJobStandoffRoll>[1];
type Ended = Parameters<typeof endJobStandoff>[1];

/** A fight a job has come to and not started, and everything there is to do about it. */
export function useJobStandoff(
  campaignId: string,
  bundle: PlayBundle | undefined,
  invalidate: () => Promise<unknown>,
) {
  const pending =
    bundle?.campaign.phase === "job" && bundle.campaign.status === "active" && !bundle.encounter
      ? pendingJobFight(bundle.events)
      : null;
  const facing = pending?.stage === "start" ? pending : null;

  const start = useMutation({
    mutationFn: () => startJobFight(campaignId),
    onSettled: invalidate,
  });
  const move = useMutation({
    mutationFn: (did: { roll: Rolled } | { end: Ended }) =>
      "roll" in did
        ? commitJobStandoffRoll(campaignId, did.roll)
        : endJobStandoff(campaignId, did.end),
    onSettled: invalidate,
  });
  const idea = useMutation({
    mutationFn: ({ id, words }: { id: string; words: string }) =>
      readJobStandoffIdea(campaignId, id, words),
  });
  const settle = useMutation({
    mutationFn: () => settleJobStandoff(campaignId),
    onSettled: invalidate,
  });
  const busy = start.isPending || move.isPending || idea.isPending || settle.isPending;

  // One that was got out of and never told, because the page went away or the call failed, is
  // told on the way back in. Once: after that it waits for the player to ask.
  const told = useRef<string | null>(null);
  const over = pending && !facing ? (bundle?.events.at(-1)?.id ?? null) : null;
  const { mutate: settleNow } = settle;
  useEffect(() => {
    if (!over || busy || told.current === over) return;
    told.current = over;
    settleNow();
  }, [over, busy, settleNow]);

  if (!bundle || !pending) return { pending: null, busy, error: null, facing: null };
  const view = jobView(bundle);
  return {
    pending,
    facing,
    busy,
    error: (start.error ?? move.error ?? idea.error ?? settle.error) as Error | null,
    beside: facing ? besideNow(facing.fight, facing.standoff, {}).map((p) => p.name) : [],
    own: facing ? standoffOwn(view, facing) : [],
    check: (
      ...[what, thought, own]: [
        Parameters<typeof standoffCheck>[2],
        Parameters<typeof standoffCheck>[3]?,
        Parameters<typeof standoffCheck>[4]?,
      ]
    ) => (facing ? standoffCheck(view, facing, what, thought, own) : null),
    roll: (rolled: Omit<Rolled, "fight" | "n">) =>
      facing &&
      move.mutate({
        roll: { fight: facing.id, n: facing.standoff.tries.length, ...rolled },
      }),
    unsaved: move.isError && !!move.variables && "roll" in move.variables,
    again: () => move.variables && move.mutate(move.variables),
    end: (ending: Ended extends infer E ? (E extends unknown ? Omit<E, "fight"> : never) : never) =>
      facing && move.mutate({ end: { fight: facing.id, ...ending } as Ended }),
    idea: (words: string) => {
      move.reset();
      return facing
        ? idea.mutateAsync({ id: facing.id, words }).catch(() => null)
        : Promise.resolve(null);
    },
    fight: () => start.mutate(),
    settle: () => settle.mutate(),
  };
}
