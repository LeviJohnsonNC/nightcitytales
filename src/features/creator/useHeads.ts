import { useEffect, useRef, useState } from "react";
import type { Likeness } from "@/engine/likeness";
import { useChargenStore } from "@/features/chargen/store";
import { mannerNow, outfitNow } from "./answers";
import { dressed } from "./figureLook";

const drawn = new Map<string, string>();

/**
 * Small pictures of the same person with something changed, drawn one after another
 * once somebody looks. Where nothing can be drawn there are none, and the names stand.
 */
export function useHeads(
  wanted: { id: string; face: Likeness }[],
  possible: boolean,
): Record<string, string> {
  const [, redraw] = useState(0);
  const last = useRef<Record<string, string>>({});
  const state = useChargenStore();
  const who = { role: state.roleId, outfit: outfitNow(state), manner: mannerNow(state) };
  const asked = wanted.map(({ id, face }) => {
    // A cut on somebody with another manner is the same picture.
    const key = JSON.stringify([who.role, who.outfit, face]);
    return { id, face, key };
  });
  const all = asked.map((a) => a.key).join();
  useEffect(() => {
    if (!possible || !all) return;
    let on = true;
    // Let a run of colors settle before drawing fourteen heads in each.
    const start = setTimeout(async () => {
      const { card } = await import("@/features/likeness/models/cards");
      for (const { key, face } of asked) {
        if (!on) return;
        if (drawn.has(key)) continue;
        try {
          drawn.set(key, await card(dressed({ ...who, face })));
        } catch {
          return;
        }
        if (on) redraw((n) => n + 1);
        await new Promise((next) => setTimeout(next));
      }
    }, 120);
    return () => {
      on = false;
      clearTimeout(start);
    };
    // `all` names everything in `asked`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, possible]);
  const now: Record<string, string> = {};
  for (const { id, key } of asked) {
    const src = drawn.get(key) ?? last.current[id];
    if (src) now[id] = src;
  }
  useEffect(() => {
    last.current = now;
  });
  return now;
}
