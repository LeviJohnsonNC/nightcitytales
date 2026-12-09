import { useEffect, useRef, useState } from "react";
import rolesData from "@/data/rules/roles.json";
import { generatePortrait } from "./portraitGeneration";
import { MAX_PORTRAIT_GENERATIONS, MAX_PORTRAIT_TAKES, buildPortraitFacts } from "./portraitPrompt";
import {
  nextStageToDevelop,
  portraitBasis,
  portraitIsStale,
  type PortraitStage,
} from "./portraitStages";
import { chargenResets, useChargenStore, type ChargenState } from "./store";
import { saveDraftNow } from "./useDraftSync";

const ROLE_NAMES = rolesData.roles as unknown as Record<string, { name: string }>;

/**
 * One picture on its way to the file. `key` says which picture it is, not which
 * address it is at: the same image arriving from generation and then from
 * storage has two sources and one key, so showing it twice is not a change.
 */
export type PortraitFrame = { key: string; src: string };

export type DevelopingPortrait = {
  /** The frame arriving right now, before it is stored. */
  preview: PortraitFrame | null;
  /** The picture that has just landed, held until storage can hand back its own URL. */
  latest: (PortraitFrame & { path: string }) | null;
  /** The stage being developed, while it is. */
  developing: PortraitStage | null;
  /** Visible reason the current attempt stopped. Retake starts a fresh request. */
  failed: string | null;
  /** No better picture is coming (it failed, or the budget is spent). */
  stalled: boolean;
  retry: () => void;
};

/**
 * Develops the file's picture when the answers support a better one, or a
 * different person.
 *
 * Starts once per stage and basis. A failed attempt waits for Retake because
 * generation may have succeeded upstream even if the response or upload failed.
 * The spend, stage and basis are written together when the image lands, read from
 * the store at that moment rather than from the render that started it, so a
 * player who kept answering while it drew loses nothing.
 */
export function useDevelopingPortrait(
  state: ChargenState,
  userId: string,
  ready: boolean,
): DevelopingPortrait {
  const patch = useChargenStore((s) => s.patch);
  const [preview, setPreview] = useState<PortraitFrame | null>(null);
  const [latest, setLatest] = useState<DevelopingPortrait["latest"]>(null);
  const [developing, setDeveloping] = useState<PortraitStage | null>(null);
  const previous = state.portraitAttempt;
  const busy = useRef(false);
  const frames = useRef(0);
  // Bumped when a development finishes, so a stage that became ready WHILE the
  // last one was drawing is noticed even though nothing else changed.
  const [finished, setFinished] = useState(0);

  const next = nextStageToDevelop(state);
  const basis = portraitBasis(state);
  const capped = state.portraitGenerations >= MAX_PORTRAIT_GENERATIONS;
  const blocked = previous !== null && previous.stage === next && previous.basis === basis;

  useEffect(() => {
    if (!ready || busy.current || next === null || capped || blocked) return;
    busy.current = true;
    setDeveloping(next);
    const redraw = portraitIsStale(state);
    const roleName = state.roleId ? ROLE_NAMES[state.roleId]?.name : undefined;
    let finalFrame: string | null = null;
    const startedFor = chargenResets();
    const attempt = {
      id: crypto.randomUUID(),
      stage: next,
      basis,
      message: "A portrait was requested for this draft. Choose Retake to try again.",
    };
    const isCurrent = () =>
      startedFor === chargenResets() &&
      useChargenStore.getState().portraitAttempt?.id === attempt.id;

    async function develop() {
      patch({ portraitAttempt: attempt });
      try {
        // Reload may interrupt the response or upload after OpenAI has billed the image.
        const saved = await saveDraftNow();
        if (!isCurrent()) return;
        if (!saved) {
          patch({
            portraitAttempt: {
              ...attempt,
              message: "Could not save this draft. Choose Retake when saving is available.",
            },
          });
          return;
        }
        const path = await generatePortrait(
          buildPortraitFacts(state, roleName),
          userId,
          useChargenStore.getState().draftId,
          (url) => {
            frames.current += 1;
            finalFrame = url;
            setPreview({ key: `frame:${frames.current}`, src: url });
          },
        );
        if (!isCurrent()) return;
        const now = useChargenStore.getState();
        patch({
          portraitPath: path,
          portraitTakes: [...now.portraitTakes.filter((p) => p !== path), path].slice(
            -MAX_PORTRAIT_TAKES,
          ),
          portraitGenerations: now.portraitGenerations + 1,
          portraitStage: redraw ? attempt.stage : Math.max(now.portraitStage, attempt.stage),
          portraitBasis: basis,
          portraitAttempt: null,
        });
        if (finalFrame) setLatest({ key: `path:${path}`, src: finalFrame, path });
      } catch (error) {
        if (!isCurrent()) return;
        patch({
          portraitAttempt: {
            ...attempt,
            message:
              error instanceof Error ? error.message : "The portrait could not be developed.",
          },
        });
      }
      await saveDraftNow();
    }

    void develop().finally(() => {
      busy.current = false;
      setDeveloping(null);
      setPreview(null);
      setFinished((n) => n + 1);
    });
    // The stage is the trigger; the rest is read when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, next, basis, capped, blocked, finished]);

  return {
    preview,
    latest,
    developing,
    failed: ready && blocked && developing === null ? previous.message : null,
    stalled: (blocked && developing === null) || (next !== null && capped),
    retry: () => patch({ portraitAttempt: null }),
  };
}
