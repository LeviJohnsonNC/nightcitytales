import { GameBuild } from "@/components/GameBuild";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";

/** Enter can only ask for a review. The separate normal-turn path lets
 * players use typed commands or seek a ruling beyond the board's previews. */
export function CombatComposer({
  review,
  commit,
  busy,
}: {
  review: (text: string) => Promise<"reviewed" | "order" | "blocked">;
  commit: (text: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [text, setText] = useState("");
  const [order, setOrder] = useState("");
  const [problem, setProblem] = useState("");
  const [waiting, setWaiting] = useState(false);
  const sending = useRef(false);
  const locked = busy || waiting;
  const input = text.trim();
  async function send(confirm: boolean) {
    if (locked || sending.current || !input || (confirm && input !== order)) return;
    sending.current = true;
    setWaiting(true);
    setProblem("");
    try {
      if (confirm) {
        if (await commit(order)) {
          setText("");
          setOrder("");
        } else setProblem("Check the current turn before trying again.");
      } else {
        const result = await review(input);
        if (result === "order") setOrder(input);
        if (result === "blocked")
          setProblem("Review unavailable. Nothing spent. Check the current turn.");
      }
    } finally {
      sending.current = false;
      setWaiting(false);
    }
  }
  return (
    <section className="grid gap-2" aria-label="Plan a combat action">
      {order ? (
        <>
          <div className="border-l-2 border-amber-400 bg-amber-500/5 p-3 text-sm">
            <b>Use a normal turn?</b>
            <p className="my-2 whitespace-pre-wrap break-words">“{order}”</p>
            This sends your order as written. It can spend resources, write to the Journal or start
            a required check. Nothing has been sent yet.
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={locked}
              onClick={() => {
                setOrder("");
                setProblem("");
              }}
            >
              Back to editing
            </Button>
            <Button disabled={locked} onClick={() => void send(true)}>
              Confirm normal turn
            </Button>
          </div>
        </>
      ) : (
        <>
          <Textarea
            aria-label="What do you do?"
            value={text}
            rows={3}
            maxLength={MAX_DISPATCH_TEXT}
            disabled={locked}
            placeholder="What do you want to change? Who should it help?"
            onChange={(e) => {
              setText(e.target.value);
              setProblem("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(false);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={locked || !input} onClick={() => void send(false)}>
              Review for free
            </Button>
            <Button
              variant="outline"
              disabled={locked || !input}
              onClick={() => {
                setOrder(input);
                setProblem("");
              }}
            >
              Use normal turn…
            </Button>
          </div>
          <small>
            Reviewing an idea costs nothing. Use a normal turn for a direct order or a GM ruling.
          </small>
        </>
      )}
      <GameBuild />
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
