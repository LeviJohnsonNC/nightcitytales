import { useEffect, useRef } from "react";
import { PAGES } from "./scenes";
import { useChargenStore } from "@/features/chargen/store";
import { Darkroom, Photo, photoSays } from "./Photo";
import { isOf, useSeat } from "./seat";
import { toldSoFar } from "./told";

/** The story as far as it goes. A page's line is written once the page has been left. */
export function useStory() {
  const state = useChargenStore();
  const photo = useSeat((s) => s.photo);
  const page = useSeat((s) => s.page);
  return toldSoFar(state, isOf(photo, state)).filter(
    (told) => PAGES.indexOf(told.page) < PAGES.indexOf(page),
  );
}

export function Story() {
  const story = useStory();
  // The newest line is the one they have just earned, so that is where it is open.
  const end = useRef<HTMLOListElement>(null);
  useEffect(() => {
    end.current?.scrollTo(0, end.current.scrollHeight);
  }, [story.length]);
  return story.length ? (
    <ol ref={end} className="story" tabIndex={0} aria-label="Your story so far">
      {story.map(({ page, line }) => (
        <li key={page + line}>{line}</li>
      ))}
    </ol>
  ) : (
    <p className="story-none">Nothing yet. You only just walked in.</p>
  );
}

/** The photograph and the story under it: beside the scene, or behind the photo on a phone. */
export function File() {
  const state = useChargenStore();
  const photo = useSeat((s) => s.photo);
  const wet = useSeat((s) => s.painting !== null);
  const handle = state.handle.trim();
  return (
    <>
      <div
        role="img"
        aria-label={photoSays(isOf(photo, state), handle, wet)}
        className="file-photo"
      >
        <Photo caption={handle || "Who's this?"} />
      </div>
      <Darkroom />
      <h2>Your story so far</h2>
      <Story />
    </>
  );
}
