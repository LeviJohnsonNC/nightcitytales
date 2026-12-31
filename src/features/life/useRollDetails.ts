import { useState } from "react";

export type RollDetails = { expanded: boolean; toggle: () => void };

/** Keep a disclosure open when a pending roll becomes a receipt. A new check
 * starts closed even if the same skill comes up twice in a row. */
export function useRollDetails() {
  const [open, setOpen] = useState<string | null>(null);
  return (id: string): RollDetails => ({
    expanded: open === id,
    toggle: () => setOpen((current) => (current === id ? null : id)),
  });
}
