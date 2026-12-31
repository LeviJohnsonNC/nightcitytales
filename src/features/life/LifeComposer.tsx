import { ArrowRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  draft: string;
  onDraft: (value: string) => void;
  onAct: () => void;
  onSuggest?: () => void;
  onHangUp?: ((keyboard: boolean) => void) | undefined;
  busy: boolean;
  suggestions: ReactNode;
  first?: boolean;
  job?: boolean;
  unavailable?: string | null;
};

export function LifeComposer({
  draft,
  onDraft,
  onAct,
  onSuggest,
  onHangUp,
  busy,
  suggestions,
  first = false,
  job = false,
  unavailable,
}: Props) {
  const composing = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  // The first reply grows in the page. Follow it only while typing, when
  // a line wraps or the keyboard changes how much of the page is visible.
  useEffect(() => {
    const field = input.current;
    if (!(first || job) || !field) return;
    const viewport = window.visualViewport;
    const reveal = () => {
      if (document.activeElement !== field || (viewport && viewport.scale !== 1)) return;
      field.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(reveal) : null;
    observer?.observe(field);
    viewport?.addEventListener("resize", reveal);
    return () => {
      observer?.disconnect();
      viewport?.removeEventListener("resize", reveal);
    };
  }, [first, job]);

  const hangUp = onHangUp && (
    <button
      type="button"
      className="life-link life-hang-up"
      onClick={(event) => onHangUp(event.detail === 0)}
      disabled={busy}
    >
      Hang up
    </button>
  );
  const heading = (
    <div className="life-composer-heading">
      <label htmlFor="life-intent" className={first ? "sr-only" : undefined}>
        {onHangUp ? "What do you say?" : "What do you do?"}
      </label>
      {(first || job) && hangUp}
      {!onHangUp && onSuggest && (
        <button type="button" className="life-link" onClick={onSuggest} disabled={busy}>
          Suggest actions
        </button>
      )}
    </div>
  );
  return (
    <form
      className="life-composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !unavailable && draft.trim()) onAct();
      }}
    >
      {!first && heading}
      {!onHangUp && suggestions}
      {unavailable && (
        <p role="status" id="life-limit" className="mb-2 text-sm text-amber-200">
          {unavailable}
        </p>
      )}
      <div className="life-entry">
        <Textarea
          ref={input}
          id="life-intent"
          aria-describedby={unavailable ? "life-limit" : undefined}
          rows={first || job ? 1 : 2}
          placeholder={first ? (onHangUp ? "What do you say?" : "Say or do anything…") : undefined}
          value={draft}
          readOnly={busy}
          onChange={(e) => onDraft(e.target.value)}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={() => {
            composing.current = false;
          }}
          onKeyDown={(e) => {
            if (
              e.key !== "Enter" ||
              e.shiftKey ||
              composing.current ||
              e.nativeEvent.isComposing ||
              e.nativeEvent.keyCode === 229
            )
              return;
            e.preventDefault();
            if (!e.repeat) e.currentTarget.form?.requestSubmit();
          }}
        />
        <div className="life-entry-actions">
          <button
            type="submit"
            className="life-act"
            disabled={busy || !!unavailable || !draft.trim()}
          >
            <span className={first || job ? "sr-only" : undefined}>
              {onHangUp ? "Reply" : "Act"}
            </span>{" "}
            <ArrowRight size={18} aria-hidden="true" className="life-act-arrow" />
          </button>
          {!first && !job && hangUp}
        </div>
      </div>
      {first && heading}
      <p className="life-composer-keys">
        Enter to {onHangUp ? "reply" : "act"} <span aria-hidden="true">/</span> Shift + Enter for a
        new line
      </p>
    </form>
  );
}
