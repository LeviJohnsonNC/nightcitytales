import { useState, useEffect, useRef } from "react";
import { SceneMixer } from "@/lib/sceneMixer";
import type { Entry } from "./directory";
import { type Journey, REVEAL_MS } from "./journey";
import { mapClip, mapSpace, type MapBed, type MapCue } from "./mapSound";
import type { MapSettings } from "./mapSettings";

export function useMapSound(
  open: boolean,
  options: MapSettings,
  entry: Entry | undefined,
  minute: number,
  layers: string,
  journey: Journey | null,
) {
  const [visible, setVisible] = useState(() => !document.hidden);
  const mixer = useRef<SceneMixer<MapBed, MapCue> | null>(null);
  const active = open && visible && options.sound && options.volume > 0;
  const { bed, muffled } = mapSpace(entry, minute);
  const [arrived, setArrived] = useState<Journey | null>(null);
  const inTransit = !!journey && arrived !== journey;

  useEffect(() => {
    if (!open) return;
    const visibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [open]);

  useEffect(() => {
    if (!active) return;
    const owner = new SceneMixer<MapBed, MapCue>(mapClip);
    mixer.current = owner;
    window.addEventListener("pointerdown", owner.unlock);
    window.addEventListener("keydown", owner.unlock);
    return () => {
      window.removeEventListener("pointerdown", owner.unlock);
      window.removeEventListener("keydown", owner.unlock);
      owner.close();
      mixer.current = null;
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const owner = mixer.current!;
    owner.update(
      { bed, muffled: inTransit || !!muffled },
      { enabled: true, ambience: options.volume, effects: options.volume },
    );
    owner.unlock();
  }, [active, options.volume, bed, muffled, inTransit]);

  const previous = useRef<{ key: string | undefined; layers: string } | null>(null);
  useEffect(() => {
    if (!active) {
      previous.current = null;
      return;
    }
    const owner = mixer.current!;
    const last = previous.current;
    previous.current = { key: entry?.key, layers };
    if (journey) {
      // Only the paid receipt can start a ride. Loading, skipping or
      // backgrounding never queues a late cue for a later destination.
      const delay = journey.started + journey.duration - REVEAL_MS - performance.now();
      if (delay <= 0) return;
      void owner.cue(journey.leg.request.ride === "vehicle" ? "motor" : journey.leg.request.ride);
      const id = window.setTimeout(() => {
        setArrived(journey);
        void owner.cue("arrive");
      }, delay);
      return () => clearTimeout(id);
    }
    if (!last) {
      const id = window.setTimeout(() => void owner.cue("lens"), 100);
      return () => clearTimeout(id);
    }
    if (last.key !== entry?.key || last.layers !== layers) void owner.cue("tap");
    return;
  }, [active, journey, entry?.key, layers]);
}
