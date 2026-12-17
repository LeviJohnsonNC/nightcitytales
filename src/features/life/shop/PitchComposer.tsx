import { useState, useRef, useLayoutEffect } from "react";
import { Button } from "@/components/ui/button";
import { type HaggleApproach } from "@/engine/vendors";
import { shelfAnswer } from "./shopViewModel";
import { pitchOptions, reviewPitch, type PitchReview } from "@/engine/pitchReview";
import { conditionChanges } from "@/engine/conversation";
import { pitchIdeaFn } from "@/features/gm/pitchIdea.server";
import { reviewIssues } from "@/features/gm/reviewIssue";

type Entry = { words: string; review: PitchReview };

// The composer is mounted for one open seller dialog. A reply is never
// applied to another counter, a closed dialog or a replacement draft.
export function PitchComposer({
  shelf,
  selected,
  seller,
  counter,
  onPick,
  onCancel,
  disabled,
}: {
  shelf: Parameters<typeof shelfAnswer>[0];
  selected: boolean;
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
  const [rejected, setRejected] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const pitches = last && !rejected ? pitchOptions(last.review) : [];
  const stock = last?.review.draft.purpose === "stock" && last.review.draft.item;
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
      setRejected(false);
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
      {!selected && (
        <p className="text-xs text-text-muted">
          Ask about stock or try a pitch with the GM. Only rolling your die uses the attempt. No
          purchase.
        </p>
      )}
      {last && (
        <div role="status" className="space-y-2 border-l-2 border-accent pl-3 text-sm">
          <p className="break-words italic">“{last.words}”</p>
          {last.review.draft.ownWords && last.review.draft.ownWords !== last.words && (
            <p className="break-words">Pitch · “{last.review.draft.ownWords}”</p>
          )}
          {history.length > 1 && (
            <details className="break-words text-xs text-text-muted">
              <summary>Earlier wording</summary>
              {history.slice(0, -1).map((h, index) => (
                <p key={index}>{h.words}</p>
              ))}
            </details>
          )}
          {conditionChanges(
            history.at(-2)?.review.draft.conditions,
            last.review.draft.conditions,
          ).map((change, index) => (
            <p className="break-words text-xs text-text-muted" key={index}>
              {change}
            </p>
          ))}
          {last.review.draft.conditions.map((c) => (
            <p key={c.rule} className="break-words text-xs text-text-muted">
              Keep · {c.quote}
            </p>
          ))}
          {rejected ? (
            <p>Options dismissed. What should change? I’ll keep the rest.</p>
          ) : last.review.reason ? (
            <p>{last.review.reason}</p>
          ) : stock ? (
            <p>
              {seller} · {shelfAnswer(shelf, stock)} No time spent or purchase.
            </p>
          ) : (
            !selected &&
            pitches.length > 1 && (
              <p>
                Which pitch should {seller} hear? Asking about quantity uses ordinary Trading.
                Repeat business can change their response. No purchase is promised.
              </p>
            )
          )}
        </div>
      )}
      {!selected && (
        <>
          <label className="block text-sm">
            {last ? "What would you change?" : "How do you ask for a better deal?"}
            <textarea
              ref={editor}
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
            {pitches.length === 1 && <b className="w-full">{pitches[0]!.label}</b>}
            {pitches.map((pitch) => (
              <Button
                key={pitch.id}
                type="button"
                disabled={locked || !!input.trim() || !!error}
                onClick={() =>
                  onPick(
                    pitches.length === 1 && pitch.id !== "own"
                      ? { ...pitch, line: pitch.label }
                      : pitch,
                  )
                }
              >
                {pitches.length > 1
                  ? pitch.id === "bulk"
                    ? "Suggest my own future business"
                    : pitch.label
                  : pitch.id === "own"
                    ? "Preview Trading with my pitch"
                    : "Use this pitch"}
              </Button>
            ))}
            {pitches.length > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={() => {
                  setRejected(true);
                  editor.current?.focus();
                }}
              >
                {pitches.length > 1 ? "Neither fits" : "That doesn’t fit"}
              </Button>
            )}
            <Button
              type="button"
              variant={pitches.length ? "outline" : "default"}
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
                  setRejected(false);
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
        </>
      )}
    </section>
  );
}
