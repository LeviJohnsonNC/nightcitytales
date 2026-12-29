import { useCallback, useEffect, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OpeningChoice } from "@/engine";
import { loadLife } from "@/features/life/lifeBundleOps";
import { chooseOpening, generateOpening, loadOpeningBundle } from "./openingOps";
import type { Opening } from "./openingResponse";

export function useOpening(campaignId: string, quick = false) {
  const client = useQueryClient();
  const bundle = useQuery({
    queryKey: ["opening-bundle", campaignId],
    queryFn: () => loadOpeningBundle(campaignId),
    staleTime: Infinity,
    retry: false,
  });

  // Generation costs money. Remounting, reconnecting, switching tabs and
  // retrying a save must all be free. Only the explicit retry can rewrite.
  const writing = useQuery({
    queryKey: ["opening", campaignId],
    queryFn: () => generateOpening(bundle.data!),
    enabled: !quick && !!bundle.data && !bundle.data.continued,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const opening = useMemo<Opening | null>(() => {
    const plan = bundle.data?.plan;
    if (!plan || bundle.data?.continued) return null;
    const scene = writing.data;
    if (quick) return { title: "Night one", paragraphs: [], doors: plan.doors };
    return scene
      ? { title: scene.title, paragraphs: scene.paragraphs, scene, doors: plan.doors }
      : null;
  }, [bundle.data, quick, writing.data]);

  // Leave the room and selected door up until Life can paint the first
  // reply. A remount after a broken connection goes directly there, too.
  const arrive = useCallback(async () => {
    await client.fetchQuery({
      queryKey: ["life", campaignId],
      queryFn: () => loadLife(campaignId),
      retry: false,
    });
    await client.invalidateQueries(
      { queryKey: ["campaign-phase", campaignId] },
      { throwOnError: true },
    );
  }, [campaignId, client]);
  const saving = useMutation({
    mutationFn: async (choice: OpeningChoice | null) => {
      if (choice && bundle.data && opening) await chooseOpening(bundle.data, choice, opening.scene);
      await arrive();
    },
    retry: false,
  });
  const { mutate } = saving;
  const started = useRef(false);
  useEffect(() => {
    if (!bundle.data?.continued || started.current) return;
    started.current = true;
    mutate(null);
  }, [bundle.data, mutate]);

  const retry = () => {
    if (saving.error) mutate(saving.variables ?? null);
    else if (bundle.error) void bundle.refetch();
    else if (!quick && writing.error && !writing.isFetching) void writing.refetch();
  };

  return {
    opening,
    writing: bundle.isPending || (!quick && writing.isFetching && !writing.data),
    error: (bundle.error ?? (quick ? null : writing.error)) as Error | null,
    retry,
    choose: (choice: OpeningChoice) => {
      if (started.current || !opening) return;
      started.current = true;
      mutate(choice);
    },
    taken: saving.variables ?? null,
    choosing: saving.isPending || saving.isSuccess,
    chooseError: saving.error as Error | null,
    character: bundle.data?.character ?? null,
    bundle: bundle.data ?? null,
  };
}
