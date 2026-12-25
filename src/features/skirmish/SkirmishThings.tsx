/** Everything standing about that would do something: a tag over what is worth using from
 * here, one over whatever is about to go up, and what clicking on it would come to. */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ArrowBigDownDash,
  Ban,
  Bomb,
  CarFront,
  Flame,
  Timer,
  Undo2,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { grenadeOf, returnRefusal } from "@/engine/skirmish";
import { nameOf } from "./skirmishCast";
import {
  burningDown,
  catches,
  RIG,
  RIG_DOES,
  thingName,
  whoIsIn,
  worthIt,
  type Rig,
} from "./roomModel";
import type { Controller } from "./useSkirmish";

const ICON = { blows: Bomb, cooks: CarFront, burns: Flame, sparks: Zap } as const;
export const iconFor = (rig: Rig): LucideIcon =>
  rig.how === "topple" ? ArrowBigDownDash : ICON[rig.danger.kind!];
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
/** No more of these than anybody could take in. */
const TAGS = 4;

export function Things({ game }: { game: Controller }) {
  const { state, busy, at, look, things } = game;
  if (busy) return null;
  const pointed = look?.rig ?? null;
  const fuses = burningDown(state);
  const worthy =
    at.mode === "move" || at.mode === "thing"
      ? things.filter((r) => worthIt(state, r) && r.id !== pointed?.id).slice(0, TAGS)
      : [];
  return (
    <>
      {fuses.map(({ id, now }) => (
        <Over key={id} game={game} id={id}>
          <span className="sk-tag" data-fuse={now ? "now" : "later"}>
            <Timer aria-hidden />
            {now ? "Blows after your turn" : "Blows next turn"}
          </span>
        </Over>
      ))}
      {(state.lobs ?? []).map(({ id, kind }) => (
        <Over key={id} game={game} id={id}>
          {returnRefusal(state, id) ? (
            <span className="sk-tag" data-fuse="now">
              <Timer aria-hidden />
              {grenadeOf(kind).name}, after your turn
            </span>
          ) : (
            <button
              type="button"
              className="sk-tag"
              data-fuse="now"
              onClick={() => void game.act({ kind: "return", lob: id })}
            >
              <Undo2 aria-hidden />
              Throw it back
            </button>
          )}
        </Over>
      ))}
      {worthy.map((r) => {
        const Icon = iconFor(r);
        const them = catches(state, r.people, "them").length;
        return (
          <Over key={r.id} game={game} id={r.id}>
            <button
              type="button"
              className="sk-tag"
              data-thing={r.id}
              onClick={() => game.workIt(r.id)}
              aria-label={`${capital(thingName(state, r.id))}. ${RIG[r.how].verb}. ${whoIsIn(state, r)}.`}
            >
              <Icon aria-hidden />
              {them > 1 && them}
            </button>
          </Over>
        );
      })}
      {pointed && <Pointed game={game} rig={pointed} />}
    </>
  );
}
/** Something kept over the top of a thing. */
function Over({ game, id, children }: { game: Controller; id: string; children: ReactNode }) {
  const { director } = game;
  const node = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const box = director.boxOfThing(id);
      if (!box || !node.current) return;
      const x = Math.round(box.x + box.width / 2);
      node.current.style.transform = `translate(${x}px, ${Math.round(box.y)}px)`;
    };
    place();
    return director.onFrame(place);
  }, [director, id]);
  return (
    <div ref={node} className="sk-tagged">
      {children}
    </div>
  );
}
/** Brackets round it, and what it would do. */
function Pointed({ game, rig }: { game: Controller; rig: Rig }) {
  const { director, state, at, look } = game;
  const node = useRef<HTMLDivElement>(null);
  const { id } = rig;
  useLayoutEffect(() => {
    const place = () => {
      const box = director.boxOfThing(id);
      if (!box || !node.current) return;
      const { style } = node.current;
      style.transform = `translate(${box.x}px, ${box.y}px)`;
      style.width = `${box.width}px`;
      style.height = `${box.height}px`;
      node.current.toggleAttribute("data-flip", box.x + box.width + 230 > innerWidth);
    };
    place();
    return director.onFrame(place);
  }, [director, id]);
  const Icon = rig.why ? Ban : iconFor(rig);
  const other = look?.rigs.find((r) => r.how !== rig.how && !r.why);
  return (
    <div
      ref={node}
      key={id}
      className="sk-mark"
      data-does={rig.why ? "nothing" : "shoot"}
      aria-hidden
    >
      <i />
      <i />
      <i />
      <i />
      {at.mode !== "thing" && (
        <div className="sk-offer">
          <strong>
            <Icon />
            {rig.why ? capital(thingName(state, id)) : RIG[rig.how].verb}
          </strong>
          <span>
            {rig.why ??
              `${rig.how === "topple" ? "Falls over" : RIG_DOES[rig.danger.kind!]}. ${whoIsIn(state, rig)}`}
          </span>
          {rig.why ? (
            <span>
              {rig.how === "topple" ? "Could be pushed over" : RIG_DOES[rig.danger.kind!]}
            </span>
          ) : (
            other && <span>Or {RIG[other.how].verb.toLowerCase()}</span>
          )}
        </div>
      )}
    </div>
  );
}

/** Something picked out, and what to do with it. */
export function Rigging({ game }: { game: Controller }) {
  const { at, look, state, things, nextThing, setRig, act } = game;
  const rig = look?.rig;
  if (!rig || !at.thing) return null;
  const others = things.some((r) => r.id !== rig.id);
  const foes = catches(state, rig.people, "them");
  const [first] = foes;
  return (
    <section className="sk-target" aria-label={capital(thingName(state, rig.id))}>
      {others && (
        <button className="sk-side" onClick={() => nextThing(-1)} aria-label="Previous thing">
          ‹
        </button>
      )}
      <div className="sk-who">
        <h2>{capital(thingName(state, rig.id))}</h2>
        <p>{RIG[rig.how].does(rig.danger)}</p>
        <p className="sk-cover" data-open={foes.length > 0 || undefined}>
          {rig.people.includes("you") ? (
            <em className="sk-self">{whoIsIn(state, rig)}</em>
          ) : foes.length === 1 && rig.people.length === 1 ? (
            `Catches ${nameOf(state.fighters[first!]!)}`
          ) : (
            whoIsIn(state, rig)
          )}
          {rig.late && foes.length > 0 && ", if they stay"}
        </p>
      </div>
      {look!.rigs.length > 1 && (
        <div className="sk-ways" role="group" aria-label="What to do with it">
          {look!.rigs.map((r) => (
            <button
              key={r.how}
              type="button"
              aria-pressed={r === rig}
              disabled={!!r.why}
              title={r.why ?? undefined}
              onClick={() => setRig(r.how)}
            >
              <span>{RIG[r.how].verb}</span>
            </button>
          ))}
        </div>
      )}
      {first && rig.harm[first] && (
        <dl className="sk-figures">
          <div>
            <dt>Damage</dt>
            <dd
              data-kills={rig.harm[first]![0] >= state.fighters[first]!.hp || undefined}
            >{`${rig.harm[first]![0]}–${rig.harm[first]![1]}`}</dd>
          </div>
        </dl>
      )}
      <button
        className="sk-fire"
        disabled={!!rig.why}
        onClick={() => void act({ kind: rig.how, coverId: rig.id })}
      >
        {RIG[rig.how].verb} <kbd aria-hidden>Enter</kbd>
      </button>
      {others && (
        <button className="sk-side" onClick={() => nextThing(1)} aria-label="Next thing">
          ›
        </button>
      )}
    </section>
  );
}
