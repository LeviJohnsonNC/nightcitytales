import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Inspect, Readout } from "./Stage";
import { artwork } from "./stageModel";

// A clipping and the dispatch behind it. These belong to the props on the
// two desks, separate from the player's bylines, evidence and case history.
const words =
  "Check the east pier. Orange medical case, lot sixty-one. Dispatch just got a second delivery receipt. Same crate. Same minute. Other side of town.";

export function Dispatch() {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [position, setPosition] = useState(0);
  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, []);
  function toggle() {
    const audio = player.current;
    if (!audio) return;
    setStarted(true);
    if (!audio.paused) audio.pause();
    else
      void audio.play().catch((error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
  }
  return (
    <>
      <div className="rs-row rs-with-action">
        <Readout title="Port of Night City" tag="City archive">
          <p>Lot 61 / Missing medical shipment</p>
        </Readout>
        {!failed && (
          <button type="button" className="rs-go" onClick={toggle}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? "Pause call" : started ? "Resume call" : "Play call"}
          </button>
        )}
      </div>
      <audio
        ref={player}
        src="/audio/sheet/lot-61.mp3"
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const audio = e.currentTarget;
          if (audio.duration) setPosition(audio.currentTime / audio.duration);
        }}
        onEnded={() => {
          setStarted(false);
          setPlaying(false);
        }}
      />
      {started && !failed && <progress aria-label="Call playback" max="1" value={position} />}
      {failed && <p role="status">Audio unavailable. Read the radio transcript below.</p>}
      <details className="rs-transcript" open={started || failed}>
        <summary>Radio transcript</summary>
        <p>{words}</p>
      </details>
    </>
  );
}

export function Clipping() {
  return (
    <div className="rs-row rs-with-action">
      <Readout title="Where did the meds go?" tag="City archive">
        <p>Port of Night City / Lot 61</p>
      </Readout>
      <Inspect title="Read story" trigger="Read story" className="rs-go">
        <article className="rs-news">
          <b>Screamsheet</b>
          <h3>Where did the meds go?</h3>
          <div>City archive / East pier / Night edition</div>
          <div className="rs-news-photo">
            <img
              src={artwork("press")}
              alt="A red grease pencil circles an empty orange case at the port"
            />
          </div>
          <p>
            The night nurse at the docks signed for a box of medicine at 02:14. Across town, a
            second nurse signed for the same box at the same minute.
          </p>
          <p>Both women kept the receipt. Neither got the medicine.</p>
          <p>
            Look closely at the photograph. The case is empty, but the packing foam is dry. By the
            time the rain started, someone already had what they came for.
          </p>
        </article>
      </Inspect>
    </div>
  );
}
