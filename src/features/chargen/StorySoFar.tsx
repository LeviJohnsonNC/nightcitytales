import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { type LifepathChapterId } from "./interview";
import {
  enemySentences,
  friendSentence,
  languageSentence,
  loveSentence,
  roleLifepathSentences,
  sentenceFor,
} from "./lifepathNarrative";
import { readGeneralLifepath } from "./lifepathState";
import { readRoleLifepath } from "./roleLifepathState";
import type { ChargenState } from "./store";

/**
 * What the answers add up to, said back while they are being given.
 *
 * The same sentences the finished sheet prints, so nothing here is a second
 * account of the character. It stands beside the questions where the page has
 * the width for it, and a chapter's name in it goes back to that chapter.
 */
export function StorySoFar({
  state,
  chapters,
  current,
  onOpen,
  className,
}: {
  state: ChargenState;
  chapters: { id: LifepathChapterId; title: string; ids: string[] }[];
  current: LifepathChapterId;
  onOpen: (id: LifepathChapterId) => void;
  className?: string;
}) {
  const general = readGeneralLifepath(state.lifepath.general);
  const role = readRoleLifepath(state.lifepath.roleSpecific, state.roleId);

  const told = chapters
    .map((chapter) => {
      const lines = chapter.ids
        .map((id) => general.entries[id])
        .filter((entry) => entry !== undefined)
        .map(sentenceFor);
      if (chapter.id === "origin" && general.language)
        lines.push(languageSentence(general.language));
      if (chapter.id === "people") {
        lines.push(
          ...general.friends.map(friendSentence),
          ...general.tragicLove.map(loveSentence),
          ...general.enemies.flatMap(enemySentences),
        );
      }
      if (chapter.id === "work" && state.roleId) {
        lines.push(...roleLifepathSentences(state.roleId, role.entries));
      }
      return { ...chapter, lines };
    })
    .filter((chapter) => chapter.lines.length > 0);

  // The panel scrolls inside itself, so it turns to the chapter being asked about,
  // again as each answer lands in it. The first one told keeps the heading above it.
  const panel = useRef<HTMLElement>(null);
  const here = useRef<HTMLElement>(null);
  const linesHere = told.find((chapter) => chapter.id === current)?.lines.length ?? 0;
  useEffect(() => {
    const at = here.current;
    if (!at || linesHere === 0) return;
    panel.current?.scrollTo({ top: at.previousElementSibling ? at.offsetTop - 20 : 0 });
  }, [current, linesHere]);

  return (
    <aside
      ref={panel}
      aria-label="Your story so far"
      className={cn(
        // Under the top bar and the progress strip, both of which stay put, and no
        // taller than what is left below them, or it would be the one thing
        // making a chapter scroll.
        "sticky top-[calc(var(--creator-bar,4rem)+5rem)] max-h-[max(22rem,calc(100vh-31rem))] overflow-y-auto border border-hairline bg-surface/60 p-5",
        className,
      )}
    >
      <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-text-dim">
        Your story so far
      </h2>
      {told.length === 0 ? (
        <p className="mt-3 text-sm italic text-text-dim">
          Nothing on paper yet. Answer a question and it lands here.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {told.map((chapter) => (
            <section key={chapter.id} ref={chapter.id === current ? here : undefined}>
              <h3>
                <button
                  type="button"
                  onClick={() => onOpen(chapter.id)}
                  className={cn(
                    "text-left text-sm font-bold hover:text-ember",
                    chapter.id === current ? "text-ember" : "text-text",
                  )}
                >
                  {chapter.title}
                </button>
              </h3>
              <ul className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-text-muted">
                {chapter.lines.map((line, i) => (
                  <li key={`${i}-${line}`} className="cg-say">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </aside>
  );
}
