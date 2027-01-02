import { useState } from "react";
import type { StockedItem } from "@/features/campaign/shopping";
import { stockItemKey } from "@/engine/shopStock";

type Pin = { id: string; name: string };
function loadPins(key: string): Pin[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved))
      return saved.filter((row) => typeof row?.id === "string" && typeof row?.name === "string");
  } catch {
    /* This browser may not allow storage. */
  }
  return [];
}

/** Like sheet pins, bookmarks only describe interest on this device. Resolve every
 * click against today's shelf so a bookmark can never grant access to an item. */
export function useSwapPins(campaignId: string, vendorId: string) {
  // Keep the original storage key for the first storefront's bookmarks.
  const key = "nct:swap:pins:" + campaignId + (vendorId === "street@k3" ? "" : `:${vendorId}`);
  const [pins, setPins] = useState(() => loadPins(key));
  const [localOnly, setLocalOnly] = useState(false);
  const write = (next: Pin[]) => {
    setPins(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setLocalOnly(true);
    }
  };
  const remove = (id: string) => write(pins.filter((p) => p.id !== id));
  const has = (item: StockedItem) => pins.some((p) => p.id === stockItemKey(item));
  const toggle = (item: StockedItem) =>
    has(item)
      ? remove(stockItemKey(item))
      : write([...pins, { id: stockItemKey(item), name: item.name }]);
  return { pins, has, toggle, remove, localOnly };
}
export type Pins = ReturnType<typeof useSwapPins>;
