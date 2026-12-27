import {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { CarFront, CarTaxiFront, Footprints, SkipForward } from "lucide-react";
import { describePosition, modeLabel } from "@/engine/geography";
import { clockDigits } from "@/engine/mapTravel";
import { environmentScene } from "@/features/life/sceneEnvironment";
import { stopName } from "./directory";
import { journeyShot, type Journey } from "./journey";
import { cameraView, MAP_HEIGHT, MAP_WIDTH, type Frame, type View } from "./scene/camera";
import { rideTrail } from "./scene/rideTrail";

type Props = {
  journey: Journey;
  frame: Frame;
  paint: RefObject<(() => View) | null>;
  paper: RefObject<HTMLImageElement | null>;
  onSkip: () => void;
};

/** Share the renderer's tick and camera basis. No React update per frame.
 * The north-up print drives its own clock and never needs a GL context. */
export function TravelFilm({ journey, frame, paint, paper, onSkip }: Props) {
  const {
    leg: { request, arrival },
    district,
  } = journey;
  const [broken, setBroken] = useState(false);
  const shotArt = useMemo(
    () => environmentScene(request.to, arrival.minute),
    [request.to, arrival],
  );
  const art = shotArt.artwork;
  const target = stopName(request.to);
  const Ride = { cab: CarTaxiFront, foot: Footprints, vehicle: CarFront }[request.ride];
  const glass = useRef<HTMLDivElement>(null);
  const route = useRef<HTMLCanvasElement>(null);
  const crossing = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useImperativeHandle(
    paint,
    () => () => {
      const shot = journeyShot(journey, frame, performance.now(), !!art && !broken);
      const view = cameraView(shot.camera, frame, shot.shift);
      if (route.current) rideTrail(route.current, frame, view, journey, shot);
      const print = paper.current;
      if (print) {
        const start = view.project({ x: -MAP_WIDTH / 2, z: -MAP_HEIGHT / 2 });
        const end = view.project({ x: MAP_WIDTH / 2, z: MAP_HEIGHT / 2 });
        print.style.transform =
          "translate(" +
          start.x +
          "px," +
          start.y +
          "px) scale(" +
          (end.x - start.x) / 1024 +
          "," +
          (end.y - start.y) / 1024 +
          ")";
      }
      const stage = shot.arrived ? "arrived" : "moving";
      if (glass.current && glass.current.dataset["stage"] !== stage)
        glass.current.dataset["stage"] = stage;
      const label = shot.crossing ?? "";
      if (crossing.current && crossing.current.textContent !== label)
        crossing.current.textContent = label;
      if (bar.current) bar.current.style.transform = "scaleX(" + shot.progress + ")";
      return view;
    },
    [journey, frame, paper, art, broken],
  );

  useLayoutEffect(() => {
    if (!frame.flat) return;
    let id = 0;
    function tick() {
      paint.current?.();
      id = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(id);
  }, [frame.flat, paint]);
  useLayoutEffect(() => skip.current?.focus({ preventScroll: true }), []);

  return (
    <div className="nc-film" ref={glass} data-ride={request.ride}>
      <canvas aria-hidden ref={route} />
      {art && !broken && (
        <div className="nc-film-pane">
          <img
            {...art}
            alt=""
            className="nc-film-art"
            sizes="100vw"
            style={
              shotArt.focalPoint
                ? { objectPosition: shotArt.focalPoint.join("% ") + "%" }
                : undefined
            }
            onError={() => setBroken(true)}
          />
        </div>
      )}
      <div className="nc-film-matte" aria-hidden />
      <div className="nc-film-top">
        <span>
          <Ride />
          {modeLabel(request.mode)}
          <i />
          {request.minutes} min
        </span>
        <button ref={skip} className="nc-skip" onClick={onSkip} aria-label="Skip travel animation">
          Skip <SkipForward />
        </button>
      </div>
      <div className="nc-film-caption" role="status">
        <div className="nc-film-meta">
          <span className="nc-film-source">{describePosition(request.from)}</span>
          <span className="nc-film-district">
            {target !== district.name ? district.name : "Night City"}
          </span>
          <span className="nc-film-bridge" ref={crossing} aria-hidden />
        </div>
        <h3 data-long={target.length > 24 || undefined}>{target}</h3>
        <div className="nc-film-meter" aria-hidden>
          <div ref={bar} />
        </div>
        <div className="nc-film-times">
          <span>{clockDigits(request.depart)}</span>
          <span>
            Day {arrival.day} · {clockDigits(arrival)}
          </span>
        </div>
      </div>
    </div>
  );
}
