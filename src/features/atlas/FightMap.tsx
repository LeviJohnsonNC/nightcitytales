import { useQuery } from "@tanstack/react-query";
import { loadPlay } from "@/features/play/playBundleOps";
import { MapButton } from "./MapButton";

/** A fight loads a small roster. Fetch the rest of the campaign, read only, the first time
 * the map is opened, using a separate key so map reads cannot replace a live combat snapshot. */
export function FightMap({
  campaignId,
  open,
  onOpenChange,
}: {
  campaignId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { data, isError } = useQuery({
    queryKey: ["fight-map", campaignId],
    queryFn: () => loadPlay(campaignId),
    enabled: open,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return (
    <MapButton
      tactical
      compact
      className="sk-map"
      bundle={data}
      open={open}
      onOpenChange={onOpenChange}
      loadFailed={isError}
    />
  );
}
