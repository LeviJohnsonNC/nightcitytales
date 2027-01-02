import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";

const SHOTS = [
  {
    title: "Wind the key",
    line: "The key catches in the rear socket. Marrow slips it out before setting Rabbit loose.",
    image: "/images/swap/rabbit-wind.webp",
    duration: 1850,
  },
  {
    title: "Draw their eyes",
    line: "Rabbit tears down the counter. For a second, it's all you can look at.",
    image: "/images/swap/rabbit-run.webp",
    duration: 1550,
  },
  {
    title: "Mind the coffee",
    line: "Rabbit clips the mug. Enamel rings against steel. “Still haven’t fixed the steering.”",
    image: "/images/swap/rabbit-impact.webp",
    duration: 0,
  },
];

export function RabbitDemo({ named }: { named: boolean }) {
  const [shot, setShot] = useState(0);
  const [take, setTake] = useState(0);
  const [playing, setPlaying] = useState(true);
  const ending = shot === SHOTS.length - 1;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!playing || ending || preference.matches) return;
    const timer = window.setTimeout(() => setShot(shot + 1), SHOTS[shot]!.duration);
    const stop = () => {
      if (preference.matches) setPlaying(false);
    };
    preference.addEventListener("change", stop);
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener("change", stop);
    };
  }, [shot, take, ending, playing]);

  return (
    <figure className="rabbit-demo">
      <div className="rabbit-cuts" key={take} data-playing={playing || undefined}>
        {SHOTS.map(({ image }, index) => (
          <img
            key={image}
            src={image}
            alt=""
            data-current={shot === index || undefined}
            data-shot={index}
          />
        ))}
      </div>
      <figcaption>
        <div className="rabbit-edit">
          <div aria-label="Demonstration shots" role="group">
            {SHOTS.map(({ title }, index) => (
              <button
                key={title}
                type="button"
                aria-pressed={index === shot}
                onClick={() => {
                  setPlaying(false);
                  setShot(index);
                }}
              >
                {title}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setShot(0);
              setTake((value) => value + 1);
              setPlaying(true);
            }}
          >
            <RotateCcw size={17} /> Replay
          </button>
        </div>
        <p aria-live="polite">
          {ending && !named ? "A coffee mug never stood a chance." : SHOTS[shot]!.line}
        </p>
        <button
          className="rabbit-next"
          data-ending={ending || undefined}
          disabled={ending}
          type="button"
          onClick={() => {
            setPlaying(false);
            setShot(shot + 1);
          }}
        >
          Next shot <ArrowRight size={16} />
        </button>
      </figcaption>
    </figure>
  );
}
