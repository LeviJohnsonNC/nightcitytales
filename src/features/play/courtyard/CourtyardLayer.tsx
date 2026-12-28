import { useEffect, useLayoutEffect, useRef } from "react";
import type { CourtyardModel, CourtyardRenderer } from "./createCourtyard";

type Props = CourtyardModel & {
  onReady: (ready: boolean) => void;
  onFailure: () => void;
  /** Whoever is running the board brings its own people: this is them getting ready. */
  cast?: () => Promise<unknown>;
};

/** Client-only, optional art layer. The accessible SVG above it remains the input surface. */
export function CourtyardLayer({ onReady, onFailure, cast, ...model }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(model);
  const renderer = useRef<CourtyardRenderer | null>(null);
  const bring = useRef(cast);
  useLayoutEffect(() => {
    latest.current = model;
    renderer.current?.sync(model);
  }, [model]);
  useEffect(() => {
    // Keep the browser-only renderer out of the server bundle as well as SSR execution.
    if (import.meta.env.SSR) return;
    let cancelled = false;
    const element = host.current;
    if (!element) return;
    onReady(false);
    // A same-task remount (including React Strict Mode) retires its first
    // effect immediately. Don't count or decode an abandoned set of sheets.
    const board = new AbortController();
    async function startScene(element: HTMLDivElement) {
      await Promise.resolve();
      if (cancelled) return;
      const start = performance.mark("courtyard-start").startTime;
      // Two animation frames give the interactive SVG a paint opportunity.
      if (element.closest(".combat-screen"))
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!cancelled) performance.mark("courtyard-diagram");
          }),
        );
      const { live, playerWeapon, playerOutfit } = latest.current;
      const images = import("./sceneSources")
        .then(({ loadSceneSources }) =>
          cancelled
            ? undefined
            : loadSceneSources(live, playerWeapon, bring.current, playerOutfit, board.signal),
        )
        .then((sources) => {
          if (!cancelled) performance.measure("courtyard-assets", { start });
          return sources;
        });
      const [{ createCourtyard }, sources] = await Promise.all([
        import("./createCourtyard"),
        images,
      ]);
      if (cancelled || !sources) return;
      renderer.current = createCourtyard(
        element,
        latest.current,
        sources,
        () => {
          if (cancelled) return;
          onReady(true);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (!cancelled) performance.measure("courtyard-start-to-display", { start });
            }),
          );
        },
        () => {
          board.abort();
          if (!cancelled) onFailure();
        },
      );
    }
    void startScene(element).catch(() => {
      board.abort();
      if (!cancelled) onFailure();
    });
    return () => {
      cancelled = true;
      board.abort();
      renderer.current?.destroy();
      renderer.current = null;
    };
  }, [onReady, onFailure]);
  return <div ref={host} className="courtyard-canvas" aria-hidden="true" />;
}
