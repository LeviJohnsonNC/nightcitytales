import { useState, useRef, useLayoutEffect } from "react";
import { Button } from "@/components/ui/button";
import { HAGGLE_APPROACHES, type HaggleApproach } from "@/engine/vendors";
import { reviewPitch, type PitchReview } from "@/engine/pitchReview";
import { pitchIdeaFn } from "@/features/gm/pitchIdea.server";
import { reviewIssues } from "@/features/gm/reviewIssue";

type Entry = { words: string; review: PitchReview };

// The composer is mounted for one open seller dialog. A reply is never
// applied to another counter, a closed dialog or a replacement draft.
export function PitchComposer({
  seller,
  counter,
  onPick,
  onCancel,
  disabled,
}: {
  seller: string;
  counter: string;
  onPick: (pitch: HaggleApproach) => void;
  onCancel: () => void;
  disabled: boolean;
}) {
  const [history, setHistory] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  useLayoutEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const last = history.at(-1);
  const pitch =
    last &&
    !last.review.reason &&
    HAGGLE_APPROACHES.find((a) => a.id === last.review.draft.approach);
  const locked = disabled || pending;
  async function review() {
    const words = input.trim();
    if (!words || locked) return;
    const current = ++request.current;
    setError("");
    setPending(true);
    try {
      const reply = await pitchIdeaFn({
        data: { seller, counter, input: words, ...(last && { previous: last.review.draft }) },
      });
      if (request.current !== current) return;
      if ("failure" in reply) {
        setError(reviewIssues[reply.failure]);
        return;
      }
      const next = reviewPitch(words, reply, last?.review.draft);
      if (!next) {
        setError(reviewIssues.rejected);
        return;
      }
      setHistory([...history.slice(-5), { words, review: next }]);
      setInput("");
    } catch {
      if (request.current === current) setError(reviewIssues.unavailable);
    } finally {
      if (request.current === current) setPending(false);
    }
  }
  return (
    <section className="space-y-3" aria-label="Your pitch">
      <p className="text-xs text-text-muted">
        Try a pitch with the GM. Only rolling your die uses the attempt. No purchase.
      </p>
      {last && (
        <div role="status" className="space-y-2 border-l-2 border-accent pl-3 text-sm">
          <p className="break-words italic">“{last.words}”</p>
          {history
            .at(-2)
            ?.review.draft.conditions.filter(
              (c) => !last.review.draft.conditions.some((now) => now.rule === c.rule),
            )
            .map((c) => (
              <p className="break-words text-xs text-text-muted" key={c.rule}>
                Dropped · {c.quote}
              </p>
            ))}
          {last.review.draft.conditions.map((c) => (
            <p key={c.rule} className="break-words text-xs text-text-muted">
              Keep · {c.quote}
            </p>
          ))}
          {last.review.reason ? (
            <p>{last.review.reason}</p>
          ) : (
            pitch && (
              <>
                <p>
                  <b>{pitch.label}</b> · {seller}
                </p>
                <p>{pitch.line}</p>
              </>
            )
          )}
        </div>
      )}
      <label className="block text-sm">
        {last ? "What would you change?" : "How do you ask for a better deal?"}
        <textarea
          rows={3}
          value={input}
          maxLength={360}
          disabled={locked}
          className="mt-1 block w-full resize-y border border-hairline bg-background p-2 text-base focus:border-accent"
          onChange={(ev) => {
            setInput(ev.target.value);
            setError("");
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}. Nothing rolled. Try again or choose a pitch.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {pitch && (
          <Button
            type="button"
            disabled={locked || !!input.trim() || !!error}
            onClick={() => onPick(pitch)}
          >
            Use this pitch
          </Button>
        )}
        <Button
          type="button"
          variant={pitch ? "outline" : "default"}
          disabled={locked || !input.trim()}
          onClick={review}
        >
          {pending ? "Reviewing…" : last ? "Review change" : "Review pitch"}
        </Button>
        {history.length > 1 && (
          <Button
            type="button"
            variant="outline"
            disabled={locked}
            onClick={() => {
              setHistory(history.slice(0, -1));
              setInput("");
              setError("");
            }}
          >
            Restore
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onCancel}>
          Back to pitches
        </Button>
      </div>
    </section>
  );
}
