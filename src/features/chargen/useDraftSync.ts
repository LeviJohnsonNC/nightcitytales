import { useEffect, useState } from "react";
import { getLatestDraft, saveDraft, type Json } from "@/lib/backend";
import { createDraftAutosave, type DraftAutosave } from "./draftAutosave";
import { draftPayload, useChargenStore, type ChargenState } from "./store";

const DEBOUNCE_MS = 2000;

/** The mounted creator's autosave, for the save path to pause. */
let current: DraftAutosave | null = null;

/**
 * Stop autosaving and wait for any save already sent, before the character is
 * filed (see draftAutosave.ts). Call `resumeDraftSync` if filing fails, so the
 * player's edits keep saving.
 */
export async function pauseDraftSync(): Promise<void> {
  await current?.pause();
}

export function resumeDraftSync(): void {
  current?.resume();
}

/** A draft as it was kept: its id, and whatever was in it at the time. */
export type KeptDraft = { id: string; state: unknown };

/**
 * Hands `open` whatever draft there is, or null, and once it is open keeps the store on the
 * account as it changes. A draft that could not be read is never written over: `again` asks
 * for it once more.
 */
export function useDraftSync(userId: string, open: (draft: KeptDraft | null) => Promise<void>) {
  const [opened, setOpened] = useState<"loading" | "failed" | "open">("loading");
  const [unsaved, setUnsaved] = useState(false);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    let here = true;
    setOpened("loading");
    void (async () => {
      try {
        const draft = await getLatestDraft();
        if (here) await open(draft);
        if (here) setOpened("open");
      } catch (error) {
        console.error("[useDraftSync] could not open the draft:", error);
        if (here) setOpened("failed");
      }
    })();
    return () => {
      here = false;
    };
    // The same account opens the same draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, asked]);

  useEffect(() => {
    if (opened !== "open") return;
    let here = true;
    const autosave = createDraftAutosave<ChargenState>({
      read: () => useChargenStore.getState(),
      draftIdOf: (state) => state.draftId,
      write: (state, draftId) => saveDraft(userId, draftPayload(state) as unknown as Json, draftId),
      adopt: (id) => useChargenStore.setState({ draftId: id }),
      report: (saved) => here && setUnsaved(!saved),
      debounceMs: DEBOUNCE_MS,
    });
    current = autosave;
    const unsubscribe = useChargenStore.subscribe(autosave.schedule);
    // A phone may never come back to a page it has put away.
    const away = () => document.hidden && autosave.flush();
    document.addEventListener("visibilitychange", away);
    return () => {
      here = false;
      document.removeEventListener("visibilitychange", away);
      unsubscribe();
      // Leaving with an edit still waiting out its debounce saves it now rather than dropping
      // it (unless the character was just filed).
      autosave.leave();
      if (current === autosave) current = null;
    };
  }, [userId, opened]);

  return {
    opened,
    unsaved,
    again: () => setAsked((n) => n + 1),
    /** Somebody new instead, on a draft of their own. The one that will not open is left alone. */
    anew: () => void open(null).then(() => setOpened("open")),
  };
}
