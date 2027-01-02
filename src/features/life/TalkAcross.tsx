/** The story's own text box, on a screen that has taken the scene's place: the shop, or home. */
import { useEffect, useId, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useReplyKeys } from "./useReplyKeys";
import { cn } from "@/lib/utils";

/** What a screen over the scene needs to let the player say something without leaving it. */
export type Talk = {
  /** At home both views edit the same unsent turn. */
  draft?: { value: string; change: (text: string) => void };
  /** Send what they said as an ordinary turn. False keeps the text in the box. */
  onSay: (text: string, replyTo?: string) => Promise<boolean>;
  busy: boolean;
  limit?: (text: string) => string | null;
  error?: string;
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
  counter = false,
}: {
  talk: Talk;
  /** What the empty box says. */
  ask: string;
  label: string;
  /** Somebody they have just gone up to. A new one each time they do. */
  to?: { name: string } | null;
  /** Lead with the answer at the counter and expand it in place. */
  counter?: boolean;
}) {
  const [local, change] = useState("");
  const text = talk.draft?.value ?? local;
  const setText = talk.draft?.change ?? change;
  const [opened, setOpened] = useState<string | null>(null);
  const expanded = !!opened && opened === talk.last;
  // A question is usually at the end of the passage. Leave enough room
  // to see the person asking it, including on a narrow screen.
  const last = talk.last?.trim() ?? "";
  const paragraph = last.split(/\n\s*\n/).at(-1)!;
  const excerpt =
    paragraph.length <= 180 ? paragraph : "…" + paragraph.slice(-175).replace(/^\S*\s/, "");
  const counterExcerpt =
    last.length <= 300 ? last : last.slice(0, 150).replace(/\s+\S*$/, "") + "…";
  const preview = counter ? counterExcerpt : excerpt;
  const more = counter || talk.draft ? preview !== last : last.length > 320;
  const box = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);
  const unavailable = talk.limit?.(text);
  const note = useId();
  const reply = useId();
  useEffect(() => {
    if (to) box.current?.focus();
  }, [to]);
  const send = async () => {
    const said = text.trim();
    if (!said || talk.busy || unavailable || sending.current) return;
    sending.current = true;
    try {
      if (await talk.onSay(said)) setText("");
    } finally {
      sending.current = false;
    }
  };
  const keys = useReplyKeys(() => void send());
  return (
    <section className="space-y-2 border border-hairline bg-surface/60 p-3">
      {talk.last && (
        <div>
          <p
            id={reply}
            className={cn(
              "whitespace-pre-wrap text-sm leading-relaxed text-text",
              !counter && !expanded && !talk.draft && "line-clamp-4",
              !counter &&
                expanded &&
                talk.draft &&
                "max-h-[32svh] overflow-y-auto overscroll-contain",
            )}
          >
            {(counter || talk.draft) && !expanded ? preview : talk.last}
          </p>
          {more && (
            <button
              type="button"
              className={cn(
                "mt-1 font-mono uppercase tracking-[0.14em] text-text-muted hover:text-foreground",
                counter ? "min-h-11 text-xs" : "text-[10px]",
              )}
              aria-expanded={expanded}
              aria-controls={reply}
              onClick={() => setOpened(expanded ? null : talk.last)}
            >
              {counter
                ? expanded
                  ? "Collapse reply"
                  : "Read full reply"
                : expanded
                  ? "Less"
                  : "More"}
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
      {talk.error && (
        <p role="alert" className="text-sm text-amber">
          {talk.error}
        </p>
      )}
      {!talk.waitingOnRoll && unavailable && (
        <p role="status" id={note} className="text-sm text-amber">
          {unavailable}
        </p>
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
            aria-describedby={unavailable ? note : undefined}
            {...keys}
            placeholder={to ? `Say something to ${to.name}…` : ask}
            aria-label={label}
            rows={1}
            className="min-h-9 flex-1 resize-none"
            disabled={talk.busy}
          />
          <Button onClick={() => void send()} disabled={talk.busy || !!unavailable || !text.trim()}>
            {talk.busy ? "…" : "Say"}
          </Button>
        </div>
      )}
    </section>
  );
}
