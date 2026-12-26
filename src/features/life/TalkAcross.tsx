/** The story's own text box, on a screen that has taken the scene's place: the shop, or home. */
import { useEffect, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** What a screen over the scene needs to let the player say something without leaving it. */
export type Talk = {
  /** Send what they said as an ordinary turn. False keeps the text in the box. */
  onSay: (text: string) => Promise<boolean>;
  busy: boolean;
  /** The latest narration, which is what they said back. */
  last: string | null;
  /** The turn called for dice, which are rolled in the scene. */
  waitingOnRoll: boolean;
  /** Somebody has offered work, and the terms are in the scene. */
  offered?: boolean;
  onScene: () => void;
};

export function TalkAcross({
  talk,
  ask,
  label,
  to,
}: {
  talk: Talk;
  /** What the empty box says. */
  ask: string;
  label: string;
  /** Somebody they have just gone up to. A new one each time they do. */
  to?: { name: string } | null;
}) {
  const [text, setText] = useState("");
  const [expanded, setExpanded] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (to) box.current?.focus();
  }, [to]);
  const send = async () => {
    const said = text.trim();
    if (!said || talk.busy) return;
    if (await talk.onSay(said)) setText("");
  };
  return (
    <section className="space-y-2 border border-hairline bg-surface/60 p-3">
      {talk.last && (
        <div>
          <p
            className={cn(
              "whitespace-pre-wrap text-sm leading-relaxed text-text",
              !expanded && "line-clamp-4",
            )}
          >
            {talk.last}
          </p>
          {talk.last.length > 320 && (
            <button
              type="button"
              className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted hover:text-foreground"
              onClick={() => setExpanded((e) => !e)}
            >
              {expanded ? "Less" : "More"}
            </button>
          )}
        </div>
      )}
      {talk.offered && (
        <button
          type="button"
          onClick={talk.onScene}
          className="text-sm text-amber underline underline-offset-4"
        >
          There is work on the table. See the terms.
        </button>
      )}
      {talk.waitingOnRoll ? (
        <button
          type="button"
          onClick={talk.onScene}
          className="flex w-full items-center gap-2 border border-amber/50 bg-amber/10 px-3 py-2 text-left text-sm hover:bg-amber/15"
        >
          <MessageSquare aria-hidden className="size-4 text-amber" />
          That calls for a roll. Make it in the scene.
        </button>
      ) : (
        <div className="flex gap-2">
          <Textarea
            ref={box}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={to ? `Say something to ${to.name}…` : ask}
            aria-label={label}
            rows={1}
            className="min-h-9 flex-1 resize-none"
            disabled={talk.busy}
          />
          <Button onClick={() => void send()} disabled={talk.busy || !text.trim()}>
            {talk.busy ? "…" : "Say"}
          </Button>
        </div>
      )}
    </section>
  );
}
