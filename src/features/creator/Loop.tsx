import { useEffect, useRef } from "react";

/** A silent picture that moves, over the still it was made from. Nothing under reduced motion. */
export function Loop({ src, rest = 0 }: { src: string; rest?: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let again: ReturnType<typeof setTimeout> | undefined;
    const play = () => void video.play().catch(() => {});
    const show = () => (video.dataset["playing"] = "true");
    // A take that was not cut to loop fades back to its still before it goes again.
    const ended = () => {
      delete video.dataset["playing"];
      again = setTimeout(play, rest);
    };
    video.addEventListener("playing", show);
    video.addEventListener("ended", ended);
    video.loop = rest === 0;
    video.src = src;
    play();
    return () => {
      clearTimeout(again);
      video.removeEventListener("playing", show);
      video.removeEventListener("ended", ended);
      video.removeAttribute("src");
      video.load();
    };
  }, [src, rest]);
  return (
    <video
      ref={ref}
      className="loop"
      muted
      playsInline
      preload="none"
      aria-hidden
      disablePictureInPicture
    />
  );
}
