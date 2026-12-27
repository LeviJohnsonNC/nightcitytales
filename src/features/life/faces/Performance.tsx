import { useEffect, useRef } from "react";

/** A short silent take over a normal, accessible image. No application
 * callbacks. Keeping the video keyed by the exact take isolates pending
 * play/decode events when a second speaker interrupts the first. */
export function Performance({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    const hero = video.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !video.canPlayType('video/webm; codecs="vp9"') ||
      motion.matches ||
      typeof IntersectionObserver === "undefined"
    )
      return;

    let visible = false;
    let parked = false;
    let attempt = 0;
    let finished = false;
    const release = () => {
      video.pause();
      if (video.hasAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
    };
    const observe = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      sync();
    });
    // Radix puts aria-hidden on the covered branch, including for sheets.
    // Watch only our ancestors, never keystrokes in the composer.
    const cover = new MutationObserver(sync);
    function stop() {
      finished = true;
      observe.disconnect();
      cover.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", page);
      window.removeEventListener("pageshow", page);
      video.removeEventListener("playing", show);
      video.removeEventListener("ended", stop);
      video.removeEventListener("error", fallback);
    }
    function fallback() {
      stop();
      motion.removeEventListener("change", fallback);
      delete video.dataset["playing"];
      release();
    }
    function page(event: PageTransitionEvent) {
      // A cover can close during pagehide, before visibilitychange.
      parked = event.type === "pagehide";
      sync();
    }
    function show() {
      video.dataset["playing"] = "true";
    }
    function sync() {
      if (finished) return;
      if (
        !visible ||
        parked ||
        document.hidden ||
        hero.closest('[aria-hidden="true"],[inert]') ||
        document.body.hasAttribute("data-scroll-locked")
      ) {
        // Only our own pause makes a pending play rejection obsolete.
        attempt++;
        video.pause();
        return;
      }
      if (!video.hasAttribute("src")) video.src = src;
      if (video.paused) {
        const ticket = ++attempt;
        void video.play().catch(() => {
          if (!finished && ticket === attempt) fallback();
        });
      }
    }
    observe.observe(hero);
    for (let node: HTMLElement | null = hero; node; node = node.parentElement) {
      cover.observe(node, {
        attributes: true,
        attributeFilter: ["aria-hidden", "inert", "data-scroll-locked"],
      });
    }
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", page);
    window.addEventListener("pageshow", page);
    motion.addEventListener("change", fallback);
    video.addEventListener("playing", show);
    video.addEventListener("ended", stop);
    video.addEventListener("error", fallback);
    return fallback;
  }, [src]);

  return (
    <video
      ref={ref}
      className="faces-take"
      muted
      playsInline
      preload="none"
      aria-hidden="true"
      disablePictureInPicture
      disableRemotePlayback
    />
  );
}
