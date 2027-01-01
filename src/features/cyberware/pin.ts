import { useState } from "react";
import { hasCyberware } from "@/engine/catalog";
import { foundationKindsFor } from "@/engine/cyberwareInstall";
import type { Choice } from "./model";

// Only the intent travels from the sheet to Life on this device. Never cache
// an amount, a roll, or permission to operate. A campaign may use different ids.
const session = new Map<string, Choice | null>();
function read(key: string): Choice | null {
  if (session.has(key)) return session.get(key) ?? null;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Choice> | null;
    if (saved && typeof saved.itemId === "string" && hasCyberware(saved.itemId)) {
      return {
        itemId: saved.itemId,
        ...(typeof saved.foundationKind === "string" &&
          foundationKindsFor(saved.itemId).includes(saved.foundationKind) && {
            foundationKind: saved.foundationKind,
          }),
        ...(typeof saved.foundationId === "string" && { foundationId: saved.foundationId }),
      };
    }
  } catch {
    /* Missing or private storage. */
  }
  return null;
}

export function useClinicPin(user: string, character: string) {
  const key = `nct.clinic.${user}.${character}`;
  const [current, setCurrent] = useState(() => read(key));
  const [temporary, setTemporary] = useState(session.has(key));
  function save(choice: Choice | null) {
    setCurrent(choice);
    try {
      if (choice) localStorage.setItem(key, JSON.stringify(choice));
      else localStorage.removeItem(key);
      session.delete(key);
      setTemporary(false);
    } catch {
      session.set(key, choice);
      setTemporary(true);
    }
  }
  return { current, save, temporary };
}
export type Pin = ReturnType<typeof useClinicPin>;

/** Resolve a preferred side saved before an adventure copied the starting rows. */
export function bookedPart(
  pin: Choice,
  rows: readonly { id: string; source_character_cyberware_id?: string | null }[],
): Choice {
  const base =
    pin.foundationId &&
    rows.find(
      (row) =>
        row.id === pin.foundationId || row.source_character_cyberware_id === pin.foundationId,
    );
  return {
    itemId: pin.itemId,
    ...(pin.foundationKind && { foundationKind: pin.foundationKind }),
    ...(base && { foundationId: base.id }),
  };
}
