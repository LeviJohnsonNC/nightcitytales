/** What floats over people's heads: how they are, and what they are about to do. */
import { meleeRisk } from "./stage/planning";
import { dockLock } from "./dockWeather";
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
import { ailing, intentOf, turnsLeft } from "./skirmishWords";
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
  const lock = dockLock(told);
  const plates = useRef(new Map<string, HTMLElement>());
  useLayoutEffect(() => {
    // Reserve room for the longer melee warning without a layout read
    // on each frame. Other health bars are about sixty pixels across.
    const blades = new Set(look?.plans.filter(meleeRisk).map((p) => p.id));
    const place = () => {
      const anchors = [];
      for (const [id, node] of plates.current) {
        const over = director.placeOf(id, told.fighters[id]?.role === "turret" ? 1.15 : 2.08);
        if (!over) continue;
        // Somebody out of the picture is still about to do something, so their plate stays in it.
        // At phone scale the figures have a minimum rendered height. Allow
        // the plate the same room even when two metres project to less.
        if (told.fighters[id]?.role !== "turret") over.y -= director.camera.plateLift;
        if (told.fighters[id]?.role === "drone") over.y -= told.fighters[id]?.turned ? 24 : 6;
        const aimed = node.hasAttribute("data-aimed");
        const half = aimed || blades.has(id) ? 48 : 31;
        const p = id === "you" ? over : director.camera.inside(over, Math.max(44, half + 6));
        // A close target can stand in the clear strip between the turn
        // banner and the corner controls. Keep its bar above the face.
        if (aimed && over.x > 212 && director.camera.size.width - over.x > 170)
          p.y = Math.min(p.y, Math.max(32, over.y));
        const away = Math.hypot(p.x - over.x, p.y - over.y) > 30;
        anchors.push({ p, half, away, node, dx: over.x - p.x, dy: over.y - p.y });
      }
      // Give the fighters in view first choice. An edge marker must clear
      // both their plate and the figure underneath it on a narrow screen.
      anchors.sort((a, b) => Number(a.away) - Number(b.away));
      const put: typeof anchors = [];
      for (const anchor of anchors) {
        const { p, away, node, dx, dy } = anchor;
        const near = put.filter(({ p: q, half }) => Math.abs(q.x - p.x) < half + anchor.half);
        if (away && near.length) {
          const { top, bottom } = director.camera.clear;
          const low = top + 26,
            high = director.camera.size.height - bottom;
          // A phone may have less than a full step at either end of the
          // column. Try the ends too. On a taller screen leave the space
          // above a fighter for the damage number as controls return.
          const fit = (x: number, column: typeof near) => {
            const clear = (y: number) =>
              column.every(
                ({ p: q, away: edge }) =>
                  y <= q.y - (edge || high - low < 180 ? 38 : 72) ||
                  y >= q.y + (edge ? 38 : 38 + Math.max(50, 2.08 * director.camera.seen)),
              );
            for (let step = 0; step < high - low + 38; step += 38) {
              const above = Math.max(low, p.y - step);
              const below = Math.min(high, p.y + step);
              const y = clear(above) ? above : clear(below) ? below : null;
              if (y !== null) {
                p.x = x;
                p.y = y;
                return true;
              }
            }
            return false;
          };
          if (!fit(p.x, near)) {
            // A full edge gets another column just inside it. Keep the
            // arrow pointing off the board, away from the selected target.
            const width = director.camera.size.width;
            const inward = p.x > width / 2 ? -1 : 1;
            const columns = put
              .map((q) => q.p.x + inward * (q.half + anchor.half + 6))
              .filter(
                (x) =>
                  inward * (x - p.x) > 0 && x >= anchor.half + 6 && x <= width - anchor.half - 6,
              )
              .sort((a, b) => inward * (a - b));
            for (const x of columns) {
              if (
                fit(
                  x,
                  put.filter((t) => Math.abs(t.p.x - x) < t.half + anchor.half),
                )
              )
                break;
            }
          }
        } else {
          for (const { p: q } of near) {
            if (Math.abs(q.y - p.y) >= 38) continue;
            // With the full laser in view, stack the second label above the
            // first instead of over both fighters at the foot of the beam.
            p.y = q.y + (p.y < q.y || (lock && q.y > director.camera.clear.top + 76) ? -38 : 38);
          }
        }
        put.push(anchor);
        const x = Math.round(p.x),
          y = Math.round(p.y);
        const transform = `translate(${x}px, ${y}px)`;
        if (node.style.transform !== transform) {
          node.style.setProperty("--plate-x", x + "px");
          node.style.transform = transform;
        }
        node.toggleAttribute("data-away", away);
        if (away) {
          const direction =
            Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
          if (node.dataset["edge"] !== direction) node.dataset["edge"] = direction;
        } else if (node.dataset["edge"]) delete node.dataset["edge"];
      }
    };
    place();
    return director.onFrame(place);
  }, [director, told, lock, look?.plans]);
  const hold = (id: string) => (node: HTMLElement | null) => {
    if (node) plates.current.set(id, node);
    else plates.current.delete(id);
  };
  const you = told.fighters["you"]!;
  return (
    <div className="sk-plates">
      {!you.down && (
        <div ref={hold("you")} className="sk-plate sk-you" aria-hidden>
          {lock && (
            <span className="sk-marked">
              <Crosshair size={13} />
              Marked
            </span>
          )}
          <Bar hp={you.hp} most={you.hpMax} />
        </div>
      )}
      {told.order.map((id) => {
        const foe = told.fighters[id]!;
        if (foe.down && foe.bleeding && id !== "you")
          return (
            <div
              key={id}
              ref={hold(id)}
              className="sk-plate sk-you sk-bleeds"
              data-last={foe.bleeding === 1 || undefined}
              aria-hidden
            >
              <span className="sk-count">
                <HeartPulse />
                <span>{nameOf(foe)}</span>
                <b>{turnsLeft(foe.bleeding)}</b>
              </span>
            </div>
          );
        if (id === "you" || foe.down || foe.hp <= 0 || foe.side === "nobody") return null;
        if (foe.side === "you")
          return (
            <div
              key={id}
              ref={hold(id)}
              className="sk-plate sk-you"
              data-looked={id === told.mate?.id || id === told.goal?.guard || undefined}
              aria-hidden
            >
              <span className="sk-name">{nameOf(foe)}</span>
              <Bar hp={foe.hp} most={foe.hpMax} />
            </div>
          );
        const plan = busy ? undefined : look?.plans.find((p) => p.id === id);
        const shot = targets.find((t) => t.foe.id === id);
        const aiming = at.mode === "aim" || using?.needs === "person";
        const boxes = foe.boss?.box ?? 0;
        const aimed = aiming && at.person === id;
        const Icon = plan && INTENT_ICON[plan.kind];
        const open = plan?.odds?.shield === "none" && plan.kind !== "strike";
        const wrong = ailing(foe, !aimed && plan?.kind === "cool");
        return (
          <button
            key={id}
            ref={hold(id)}
            type="button"
            className="sk-plate"
            data-id={id}
            data-captured={(foe.turned && foe.role === "drone") || undefined}
            data-aimed={aimed || undefined}
            data-looked={at.person === id || undefined}
            data-dim={(aiming && !aimed) || undefined}
            disabled={busy}
            aria-label={`${nameOf(foe)}, ${foe.marks === "you" ? "Marked you. " : ""}${foe.turned ? "Yours for a turn. " : ""}${foe.hp} of ${foe.hpMax} Hit Points${plan ? `. ${intentOf(plan, told)}${plan.odds ? ` ${plan.odds.tenths * 10} percent` : ""}` : ""}. Aim at them.`}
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
                data-melee={meleeRisk(plan) || undefined}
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
                {meleeRisk(plan) && <b>Melee</b>}
                {plan.odds
                  ? `${plan.odds.tenths * 10}%`
                  : at.person === id || SAID.has(plan.kind)
                    ? intentOf(plan, told)
                    : null}
              </span>
            )}
            {boxes > 0 && !aimed && (
              <span className="sk-box" aria-hidden>
                {Array.from({ length: boxes }, (_, i) => (
                  <i key={i} />
                ))}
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
  useLayoutEffect(() => {
    if (!id) return;
    const place = () => {
      const p = director.placeOf(id, 1.25);
      if (!p || !node.current) return;
      // On the far side of them from whoever is doing it, so that it covers neither.
      const by =
        director.acting && director.acting !== id && director.placeOf(director.acting, 1.25);
      const { width, height } = director.camera.size;
      // The camera can carry the shooter right to the edge of a narrow
      // screen. The 40px face grows 12px on each side as the roll lands.
      const pin = (x: number, y: number, align: number) => {
        const mid = Math.max(34, Math.min(height - 34, y));
        node.current!.style.transform = `translate(clamp(5px, calc(${x}px - ${align}%), calc(${width - 17}px - 100%)), ${mid}px)`;
      };
      // While it is still in their own hands, over their head.
      if (director.acting === id) {
        const high = director.placeOf(id, 2.35);
        if (high) pin(high.x, high.y - director.camera.plateLift - 26, 50);
        return;
      }
      // Give up the preferred side when it would cover the target.
      // Leave room for the widest chip (100%), its burst and the edge.
      const gap = Math.max(26, director.camera.seen * 0.75);
      const room = gap + 96 + 17;
      const fitsLeft = p.x >= room;
      const fitsRight = width - p.x >= room;
      const left = fitsLeft !== fitsRight ? fitsLeft : !!by && by.x > p.x + 4;
      const x = p.x + (left ? -gap : gap);
      // A close pair can leave no room on either side. Put the die
      // under the exchange instead of across the other fighter's face.
      if (
        by &&
        Math.abs(by.x - (x + (left ? -48 : 48))) < gap + 48 &&
        Math.abs(by.y - p.y) < director.camera.seen + 24
      ) {
        pin(
          p.x,
          Math.min(height * 0.84, Math.max(by.y, p.y) + director.camera.seen * 1.55 + 32),
          50,
        );
      } else pin(x, p.y, left ? 100 : 0);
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
