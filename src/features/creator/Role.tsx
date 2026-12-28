import { useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import rolesData from "@/data/rules/roles.json";
import { RoleAbilityModal, type ModalRole } from "@/features/chargen/RoleAbilityModal";
import { useChargenStore } from "@/features/chargen/store";
import { Loop } from "./Loop";
import { rolePicture } from "./pictures";
import { roleCard, ROLE_NAME } from "./roleCards";
import { rolesDealt, useSeat } from "./seat";

const ROLES = rolesData.roles as unknown as Record<string, Omit<ModalRole, "id">>;

/** How far a card sits from the middle, going round the shorter way. */
function away(i: number, at: number, n: number): number {
  let d = (i - at) % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

/** Scene 3. Ten Roles, one at a time, each saying why you would want to be it. */
export function Role() {
  const seed = useChargenStore((s) => s.castPlan?.seed ?? 0);
  const front = useSeat((s) => s.front);
  const [more, setMore] = useState(false);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const roles = rolesDealt(seed);
  const n = roles.length;
  const at = Math.max(0, roles.indexOf(front));
  const turnTo = (i: number) => useSeat.setState({ front: roles[(i + n) % n]!, turned: true });
  const card = roleCard(front)!;
  const before = roles[(at - 1 + n) % n]!;
  const after = roles[(at + 1) % n]!;
  return (
    <section
      className="role"
      aria-roledescription="carousel"
      aria-label="Roles"
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!by || more) return;
        e.preventDefault();
        turnTo(at + by);
      }}
    >
      <div
        className="role-deck"
        onPointerDown={(e) => (drag.current = { x: e.clientX, id: e.pointerId })}
        onPointerUp={(e) => {
          const from = drag.current;
          drag.current = null;
          if (!from || from.id !== e.pointerId) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > 40) turnTo(at + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        {roles.map((id, i) => {
          const d = away(i, at, n);
          const far = Math.abs(d);
          if (far > 2) return null;
          const { src, small, focus, film } = rolePicture(id);
          return (
            <div
              key={id}
              className="role-card"
              data-far={far}
              style={{ "--d": d, "--far": far, "--side": Math.sign(d) } as CSSProperties}
              onClick={() => far && turnTo(i)}
            >
              <img
                src={src}
                srcSet={small ? `${small} 800w, ${src} 1600w` : undefined}
                sizes="(min-width: 1000px) 60vw, 130vw"
                alt=""
                draggable={false}
                style={{ objectPosition: focus }}
              />
              {film && far === 0 && <Loop src={film} />}
            </div>
          );
        })}
        <div className="role-words" key={front} aria-live="polite">
          <h2>{card.name}</h2>
          <p>{card.line}</p>
          <ul>
            {card.things.map(({ when, name, does }) => (
              <li key={when}>
                <small>{when}</small>
                <div>
                  <b>{name}.</b> <span>{does}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="role-row">
        <button type="button" className="quiet" onClick={() => turnTo(at - 1)}>
          <ChevronLeft aria-hidden />
          <span className="sr-only">Show the </span>
          {ROLE_NAME[before]}
        </button>
        <button type="button" className="quiet" onClick={() => setMore(true)}>
          Tell me more
        </button>
        <button type="button" className="quiet" onClick={() => turnTo(at + 1)}>
          <span className="sr-only">Show the </span>
          {ROLE_NAME[after]}
          <ChevronRight aria-hidden />
        </button>
      </div>
      <RoleAbilityModal role={{ id: front, ...ROLES[front]! }} open={more} onOpenChange={setMore} />
    </section>
  );
}
