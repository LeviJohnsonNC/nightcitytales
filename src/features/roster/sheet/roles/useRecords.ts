import { useQuery } from "@tanstack/react-query";
import type { SheetFile } from "../living";
import { readHistory } from "../readAdventure";

/** Fetch only the open Role's receipts. Avoid delaying Overview or reading
 * campaign history into the filed character. */
export function useRecords(file: SheetFile, ...types: string[]) {
  const campaign = file.live?.campaign;
  return useQuery({
    queryKey: ["character", file.data.character.id, "role-records", campaign?.id, types],
    enabled: !!campaign,
    queryFn: () => (campaign ? readHistory(campaign.id, types) : []),
    retry: false,
  });
}
