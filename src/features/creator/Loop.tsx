import { useEffect, useRef } from "react";

/**
 * A silent picture that moves, over the still it was made from. Its film is cut to go round
 * with no seam, so it never drops back to the still. Nothing under reduced motion.
 */
export function Loop({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const show = () => (video.dataset["playing"] = "true");
    // A browser stops a film it thinks nobody can see. It goes on when they are back.
    const play = () => document.hidden || void video.play().catch(() => {});
    video.addEventListener("playing", show);
    document.addEventListener("visibilitychange", play);
    video.src = src;
    play();
    return () => {
      video.removeEventListener("playing", show);
      document.removeEventListener("visibilitychange", play);
      delete video.dataset["playing"];
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);
  return (
    <video
      ref={ref}
      className="loop"
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      disablePictureInPicture
    />
  );
}
