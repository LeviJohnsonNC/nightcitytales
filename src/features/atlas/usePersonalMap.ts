import { useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { mapHistoryPage, saveFavorite } from "@/features/campaign/mapRecord";
import type { MapSession } from "./campaignAtlas";
import type { PersonalSelection, PersonalTab } from "./mapLayers";
import { personalHistory, type MemoryKind } from "./personalMap";

/** Bookmarks live in the campaign's existing flags. The two turn caches
 * can outlive this dialog, including a switch from the apartment to Life. */
export function usePersonalMap(session: MapSession, active: boolean, readOnly = false) {
  const { campaignId, records, knowledge } = session;
  const client = useQueryClient();
  const [tab, setTab] = useState<PersonalTab>("stops");
  const [topic, setTopic] = useState<MemoryKind | null>(null);
  // A new bundle supersedes any local acknowledgement, including when
  // a second device has since removed a bookmark.
  const [updated, setUpdated] = useState<{ from: string[]; keys: Set<string> } | null>(null);
  const favorites = useMemo(
    () => (updated?.from === session.favorites ? updated.keys : new Set(session.favorites)),
    [session.favorites, updated],
  );

  const star = useMutation({
    mutationFn: ({ key, value }: { key: string; value: boolean }) =>
      saveFavorite(campaignId, key, value),
    onSuccess: (_, { key, value }) => {
      const keys = new Set(favorites);
      if (value) keys.add(key);
      else keys.delete(key);
      setUpdated({ from: session.favorites, keys });
      for (const screen of ["life", "play"]) {
        client.setQueryData<{ favoritePlaces?: string[] }>([screen, campaignId], (old) => {
          if (!old) return old;
          const keys = new Set(old.favoritePlaces);
          if (value) keys.add(key);
          else keys.delete(key);
          return { ...old, favoritePlaces: [...keys] };
        });
      }
    },
  });
  const archive = useInfiniteQuery({
    queryKey: ["map-history", campaignId],
    enabled: active && tab === "history",
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => mapHistoryPage(campaignId, pageParam),
    getNextPageParam: (last) => last.before,
    retry: 1,
    staleTime: 60_000,
  });
  const history = useMemo(
    () => personalHistory([...(archive.data?.pages.flatMap((p) => p.rows) ?? []), ...records]),
    [archive.data, records],
  );
  const selection = useMemo<PersonalSelection>(
    () => ({ tab, topic, history, knowledge, favorites }),
    [tab, topic, history, knowledge, favorites],
  );
  return {
    selection,
    archive,
    setTab(t: PersonalTab) {
      setTab(t);
      setTopic(null);
    },
    setTopic,
    readOnly,
    saving: star.isPending,
    failed: star.isError ? star.variables.key : null,
    toggleFavorite(key: string) {
      if (!readOnly && !star.isPending) star.mutate({ key, value: !favorites.has(key) });
    },
  };
}
export type PersonalMap = ReturnType<typeof usePersonalMap>;
