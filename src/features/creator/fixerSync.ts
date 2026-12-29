const HALF_FRAME = 0.5 / 24;
const MAX_CORRECTION = 0.08;

function playing(video: HTMLVideoElement) {
  return !video.paused && !video.seeking && video.readyState >= video.HAVE_FUTURE_DATA;
}

/** The corner keeps playing into the next scene. Only the selected card
 * follows its clock. Either crop can play on its own if the other stalls. */
export function syncFixer(card: HTMLVideoElement, face: HTMLVideoElement) {
  function difference() {
    const period = face.duration;
    if (
      !Number.isFinite(period) ||
      period <= 0 ||
      card.duration !== period ||
      !playing(card) ||
      !playing(face)
    )
      return 0;
    // Just before and just after the cut can be a single frame apart.
    const gap = face.currentTime - card.currentTime;
    return gap - Math.round(gap / period) * period;
  }

  // Join an already running partner before the new view fades in. A
  // returning player can be several seconds into the corner performance.
  function join(event: Event) {
    if (Math.abs(difference()) <= HALF_FRAME) return;
    if (event.currentTarget === card) card.currentTime = face.currentTime;
    else face.currentTime = card.currentTime;
  }

  // After the fade, never seek. Use the browser's occasional time updates
  // to bring the blinks together without a jump or a per-frame timer.
  function follow() {
    const gap = difference();
    const rate =
      Math.abs(gap) <= HALF_FRAME
        ? 1
        : 1 + Math.max(-MAX_CORRECTION, Math.min(MAX_CORRECTION, gap));
    if (Math.abs(rate - card.playbackRate) > 0.01) card.playbackRate = rate;
  }

  if (!face.dataset["playing"]) face.addEventListener("playing", join, { once: true });
  if (!card.dataset["playing"]) card.addEventListener("playing", join, { once: true });
  card.addEventListener("timeupdate", follow);
  return () => {
    face.removeEventListener("playing", join);
    card.removeEventListener("playing", join);
    card.removeEventListener("timeupdate", follow);
    card.playbackRate = 1;
  };
}
