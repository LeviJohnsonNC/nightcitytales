import { ArrowRight } from "lucide-react";
import { useRef, type ReactNode } from "react";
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
}: Props) {
  const composing = useRef(false);
  const heading = (
    <div className="life-composer-heading">
      <label htmlFor="life-intent" className={first ? "sr-only" : undefined}>
        {onHangUp ? "What do you say?" : "What do you do?"}
      </label>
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
        if (!busy && draft.trim()) onAct();
      }}
    >
      {!first && heading}
      {!onHangUp && suggestions}
      <div className="life-entry">
        <Textarea
          id="life-intent"
          rows={first ? 1 : 2}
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
          <button type="submit" className="life-act" disabled={busy || !draft.trim()}>
            <span className={first ? "sr-only" : undefined}>{onHangUp ? "Reply" : "Act"}</span>{" "}
            <ArrowRight size={18} aria-hidden="true" className="life-act-arrow" />
          </button>
          {onHangUp && (
            <button
              type="button"
              className="life-link life-hang-up"
              onClick={(event) => onHangUp(event.detail === 0)}
              disabled={busy}
            >
              Hang up
            </button>
          )}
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
