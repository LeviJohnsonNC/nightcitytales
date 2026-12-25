/** What floats over people's heads: how they are, and what they are about to do. */
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  ArrowBigDownDash,
  Bomb,
  BriefcaseMedical,
  Cpu,
  Crosshair,
  DoorOpen,
  Drill,
  FireExtinguisher,
  Flame,
  Footprints,
  HeartPulse,
  Hourglass,
  LocateFixed,
  Pin,
  Redo2,
  ScanEye,
  Search,
  Shield,
  Sparkle,
  Swords,
  ThermometerSnowflake,
  Wrench,
} from "lucide-react";
import type { Plan } from "@/engine/skirmish";
import { nameOf } from "./skirmishCast";
import { ailing, intentOf } from "./skirmishWords";
import type { Controller } from "./useSkirmish";

export const INTENT_ICON = {
  strike: Swords,
  close: Footprints,
  shoot: Crosshair,
  pin: Pin,
  flank: Redo2,
  circle: Redo2,
  reel: Sparkle,
  fetch: Wrench,
  wait: Hourglass,
  mark: ScanEye,
  snipe: LocateFixed,
  bash: Shield,
  chew: Drill,
  cool: ThermometerSnowflake,
  breach: Cpu,
  raise: HeartPulse,
  mend: BriefcaseMedical,
  flee: DoorOpen,
  wreck: Flame,
  topple: ArrowBigDownDash,
  clear: Footprints,
  douse: FireExtinguisher,
  torch: Flame,
  lob: Bomb,
  search: Search,
} satisfies Record<Plan["kind"], unknown>;
/** What nobody would guess from a picture of it. */
const SAID: ReadonlySet<Plan["kind"]> = new Set([
  "mark",
  "cool",
  "breach",
  "raise",
  "mend",
  "flee",
  "wreck",
  "topple",
  "clear",
  "douse",
  "torch",
  "lob",
  "search",
]);

export function Plates({ game }: { game: Controller }) {
  const { director, told, look, targets, at, busy, engage, shoot, using, go, point } = game;
  const plates = useRef(new Map<string, HTMLElement>());
  useLayoutEffect(() => {
    const place = () => {
      const put: { x: number; y: number }[] = [];
      for (const [id, node] of plates.current) {
        const over = director.placeOf(id, told.fighters[id]?.role === "turret" ? 1.15 : 2.08);
        if (!over) continue;
        // Somebody out of the picture is still about to do something, so their plate stays in it.
        // At phone scale the figures have a minimum rendered height. Allow
        // the plate the same room even when two metres project to less.
        if (told.fighters[id]?.role !== "turret")
          over.y -= Math.max(0, 46 - 2.08 * director.camera.seen);
        const p = id === "you" ? over : director.camera.inside(over, 44);
        const away = Math.hypot(p.x - over.x, p.y - over.y) > 30;
        // Two people close together never share a label.
        for (const q of put)
          if (Math.abs(q.x - p.x) < 62 && Math.abs(q.y - p.y) < 38)
            p.y = q.y + (p.y < q.y ? -38 : 38);
        put.push(p);
        node.toggleAttribute("data-away", away);
        node.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
      }
    };
    place();
    return director.onFrame(place);
  }, [director, told]);
  const hold = (id: string) => (node: HTMLElement | null) => {
    if (node) plates.current.set(id, node);
    else plates.current.delete(id);
  };
  const you = told.fighters["you"]!;
  return (
    <div className="sk-plates">
      {!you.down && (
        <div ref={hold("you")} className="sk-plate sk-you" aria-hidden>
          <Bar hp={you.hp} most={you.hpMax} />
        </div>
      )}
      {told.order.map((id) => {
        const foe = told.fighters[id]!;
        if (id === "you" || foe.down || foe.hp <= 0 || foe.side === "nobody") return null;
        if (foe.side === "you")
          return (
            <div key={id} ref={hold(id)} className="sk-plate sk-you" aria-hidden>
              <span className="sk-name">{nameOf(foe)}</span>
              <Bar hp={foe.hp} most={foe.hpMax} />
            </div>
          );
        const plan = busy ? undefined : look?.plans.find((p) => p.id === id);
        const shot = targets.find((t) => t.foe.id === id);
        const aiming = at.mode === "aim" || using?.needs === "person";
        const aimed = aiming && at.person === id;
        const Icon = plan && INTENT_ICON[plan.kind];
        const open = plan?.odds?.shield === "none" && plan.kind !== "strike";
        const wrong = ailing(foe);
        return (
          <button
            key={id}
            ref={hold(id)}
            type="button"
            className="sk-plate"
            data-id={id}
            data-aimed={aimed || undefined}
            data-looked={at.person === id || undefined}
            data-dim={(aiming && !aimed) || undefined}
            disabled={busy}
            aria-label={`${nameOf(foe)}, ${foe.hp} of ${foe.hpMax} Hit Points${plan ? `. ${intentOf(plan, told)}${plan.odds ? ` ${plan.odds.tenths * 10} percent` : ""}` : ""}. Aim at them.`}
            onClick={() =>
              using && using.needs !== "nothing"
                ? aimed
                  ? go()
                  : point({ person: id })
                : aimed
                  ? shoot(id)
                  : engage(id)
            }
          >
            <span className="sk-name">{nameOf(foe)}</span>
            <Bar
              hp={foe.hp}
              most={foe.hpMax}
              loses={aimed && !using && shot?.odds ? shot.damage : look?.rig?.harm[id]}
            />
            {plan && Icon && !aimed && (
              <span
                className="sk-intent"
                data-open={open || undefined}
                data-off={
                  plan.kind === "reel" ||
                  plan.kind === "flee" ||
                  plan.kind === "clear" ||
                  plan.kind === "douse" ||
                  plan.targetId !== "you" ||
                  undefined
                }
                data-worst={["snipe", "wreck", "topple"].includes(plan.kind) || undefined}
              >
                <Icon aria-hidden />
                {plan.odds
                  ? `${plan.odds.tenths * 10}%`
                  : at.person === id || SAID.has(plan.kind)
                    ? intentOf(plan, told)
                    : null}
              </span>
            )}
            {wrong.length > 0 && <span className="sk-ails">{wrong.join(", ")}</span>}
          </button>
        );
      })}
    </div>
  );
}
/** Hit Points, with what a shot would take off them already marked. */
function Bar({
  hp,
  most,
  loses,
}: {
  hp: number;
  most: number;
  loses?: readonly [number, number] | undefined;
}) {
  const part = (n: number) => `${Math.max(0, Math.min(1, n / most)) * 100}%`;
  return (
    <span className="sk-bar" style={{ "--cells": most / 5 } as React.CSSProperties}>
      <i className="sk-bar-late" style={{ width: part(hp) }} />
      <i className="sk-bar-now" style={{ width: part(hp) }} />
      {loses && (
        <>
          <i
            className="sk-bar-may"
            style={{ left: part(hp - loses[1]), width: part(Math.min(hp, loses[1])) }}
          />
          <i
            className="sk-bar-will"
            style={{ left: part(hp - loses[0]), width: part(Math.min(hp, loses[0])) }}
          />
        </>
      )}
    </span>
  );
}

/** The chance, and the die that settles it, over whoever it is about. */
export function DieChip({ game: { director, die } }: { game: Controller }) {
  const node = useRef<HTMLDivElement>(null);
  const id = die?.id;
  useEffect(() => {
    if (!id) return;
    const place = () => {
      const p = director.placeOf(id, 1.25);
      if (!p || !node.current) return;
      // On the far side of them from whoever is doing it, so that it covers neither.
      const by =
        director.acting && director.acting !== id && director.placeOf(director.acting, 1.25);
      const left = !!by && by.x > p.x + 4;
      // While it is still in their own hands, over their head.
      if (director.acting === id) {
        const high = director.placeOf(id, 2.35);
        if (high)
          node.current.style.transform = `translate(${high.x}px, ${high.y - 26}px) translateX(-50%)`;
        return;
      }
      const off = director.camera.scale * 0.75 * (left ? -1 : 1);
      node.current.style.transform = `translate(${p.x + off}px, ${p.y}px) translateX(${left ? -100 : 0}%)`;
    };
    place();
    return director.onFrame(place);
  }, [director, id]);
  if (!die) return null;
  return (
    <div ref={node} className="sk-die" aria-hidden data-mine={die.mine || undefined}>
      <span className="sk-die-chance">{die.tenths * 10}%</span>
      {die.roll === null ? (
        <Rolling />
      ) : (
        <span className="sk-die-face" data-grade={die.grade} key={`${die.roll}`}>
          {die.roll}
        </span>
      )}
    </div>
  );
}
function Rolling() {
  const face = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let n = 0;
    const turn = setInterval(() => {
      if (face.current) face.current.textContent = `${1 + ((n++ * 7) % 10)}`;
    }, 55);
    return () => clearInterval(turn);
  }, []);
  return (
    <span ref={face} className="sk-die-face" data-rolling>
      ?
    </span>
  );
}
