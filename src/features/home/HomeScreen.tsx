/** The home on its own, to furnish with play money (`/test-home`). It is kept in this browser. */
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { moveIn, readHome, TEST_JOB_PAY } from "@/engine/homeRoom";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";
import { CAST, faceOf } from "@/features/skirmish/skirmishCast";
import { HomeView } from "./HomeView";
import { HomeStage } from "./stage/stage";

const KEPT = "test-home";
const room = () => {
  try {
    return readHome(JSON.parse(remembered(KEPT) ?? "null")) ?? moveIn();
  } catch {
    return moveIn();
  }
};
const somebody = (): CharacterId =>
  CHARACTERS.find((c) => c === remembered("skirmish-who")) ?? "solo";

function wire(stage: HomeStage) {
  let later = 0;
  stage.kept = (home) => {
    window.clearTimeout(later);
    later = window.setTimeout(() => keep(KEPT, JSON.stringify(home)), 300);
  };
  return () => {};
}

export function HomeScreen() {
  return (
    <HomeView
      make={(canvas, still) => new HomeStage(canvas, room(), CAST[somebody()], "night", still)}
      wire={wire}
      beside={(stage) => (
        <button type="button" className="hm-text" onClick={() => stage.paid()}>
          + a job's pay
          <span className="sr-only"> ({TEST_JOB_PAY}eb of play money)</span>
        </button>
      )}
      tools={(stage, seen) => (
        <>
          <Who stage={stage} />
          <button
            type="button"
            className="hm-icon"
            onClick={() => stage.hour(seen.hour === "night" ? "day" : "night")}
            aria-label={seen.hour === "night" ? "Make it day" : "Make it night"}
            title={seen.hour === "night" ? "Make it day" : "Make it night"}
          >
            {seen.hour === "night" ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
        </>
      )}
      leave={
        <Link to="/" className="hm-icon hm-leave">
          Leave
        </Link>
      }
    />
  );
}

function Who({ stage }: { stage: HomeStage }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(somebody);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", away);
    };
  }, [open]);
  return (
    <div className="hm-who" ref={box}>
      <button
        type="button"
        className="hm-icon"
        aria-expanded={open}
        aria-label={`Who lives here: ${CAST[who].name}`}
        title="Who lives here"
        onClick={() => setOpen(!open)}
      >
        <img src={faceOf(who)} alt="" width={40} height={46} />
      </button>
      {open && (
        <fieldset className="hm-cast">
          <legend>Who lives here</legend>
          {CHARACTERS.map((id) => (
            <label key={id} title={CAST[id].name}>
              <input
                type="radio"
                name="who"
                className="sr-only"
                checked={id === who}
                onChange={() => {
                  keep("skirmish-who", id);
                  setWho(id);
                  void stage.be(CAST[id]);
                }}
              />
              <img src={faceOf(id)} alt={CAST[id].name} width={56} height={64} />
            </label>
          ))}
          <button
            type="button"
            className="hm-text hm-over-again"
            onClick={() => {
              setOpen(false);
              stage.startOver();
            }}
          >
            Start over with a bare room
          </button>
        </fieldset>
      )}
    </div>
  );
}
