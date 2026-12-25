/** The paperwork on either side of it. Somebody at a desk ordered this. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Crosshair } from "lucide-react";
import {
  characterOf,
  CHARACTERS,
  gunOf,
  roleMoveOf,
  SHELF,
  standing,
  youIn,
  type CharacterId,
  type GunId,
  type SetupId,
  type Skirmish,
} from "@/engine/skirmish";
import { Portrait } from "./figures/portrait";
import { CAST, faceOf } from "./skirmishCast";
import { CHROME, GUN, INJURY, ROLE, roleWords } from "./skirmishGear";
import { CHROME_ICON, ROLE_ICON } from "./skirmishIcons";
import { fightsAt, fightWords, FLOORS, floorOf, PLACES, placeOf } from "./skirmishPlaces";

/** Whoever has been picked, alive, in the photograph on their file. */
function Photograph({ who }: { who: CharacterId }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const portrait = useRef<Portrait | null>(null);
  const [bare, setBare] = useState(false);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const { width, height } = node.getBoundingClientRect();
    const sharp = Math.min(2, devicePixelRatio || 1);
    [node.width, node.height] = [Math.round(width * sharp), Math.round(height * sharp)];
    try {
      portrait.current = new Portrait(node, matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      setBare(true);
    }
    return () => {
      portrait.current?.dispose();
      portrait.current = null;
    };
  }, []);
  useEffect(() => {
    portrait.current?.show(who).catch(() => setBare(true));
  }, [who]);
  return (
    <div className="sk-photo" aria-hidden>
      {bare ? <img src={faceOf(who)} alt="" /> : <canvas ref={canvas} />}
    </div>
  );
}
function Carries({
  Icon,
  name,
  children,
}: {
  Icon: LucideIcon;
  name: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Icon aria-hidden />
      <p>
        <strong>{name}</strong> {children}
      </p>
    </li>
  );
}

export function Brief({
  who,
  setup,
  shelf,
  onShelf,
  onWho,
  onPlace,
  onBegin,
}: {
  who: CharacterId;
  setup: SetupId;
  /** Something they do not own, to see what it is like. */
  shelf: GunId | null;
  onShelf: (gun: GunId | null) => void;
  onWho: (who: CharacterId) => void;
  onPlace: (setup: SetupId) => void;
  onBegin: (setup: SetupId) => void;
}) {
  const { guns: own, chrome, hp } = characterOf(who);
  const guns = shelf ? [shelf, ...own.filter((g) => g !== shelf)].slice(0, 2) : own;
  const here = floorOf(setup);
  return (
    <div className="sk-memo-wrap">
      <article className="sk-memo sk-file">
        <header>
          <p>Asset Recovery</p>
          <p>Work order 77-1140</p>
        </header>
        <p className="sk-file-order">
          <strong>Item:</strong> neural coprocessor, prototype, one. <strong>Location:</strong>{" "}
          behind the left ear of the container shown. <strong>Note:</strong> {PLACES[here].order}
        </p>
        <div className="sk-file-who">
          <Photograph who={who} />
          <div>
            <p className="sk-file-role">
              {ROLE[who]} <span>{hp} HP</span>
            </p>
            <h2>{CAST[who].name}</h2>
            <p>{CAST[who].does}</p>
            <ul className="sk-carries">
              <Carries Icon={ROLE_ICON[who]} name={`${roleMoveOf(who).name}.`}>
                {roleWords(who).does}
              </Carries>
              <Carries Icon={CHROME_ICON[chrome]} name={`${CHROME[chrome].label}.`}>
                {CHROME[chrome].does}
              </Carries>
              {guns.map((id) => (
                <Carries key={id} Icon={Crosshair} name={`${gunOf(id).name}.`}>
                  {GUN[id]}
                </Carries>
              ))}
            </ul>
          </div>
        </div>
        <fieldset className="sk-roster">
          <legend className="sr-only">Who you are</legend>
          {CHARACTERS.map((id) => (
            <label key={id}>
              <input
                type="radio"
                name="who"
                className="sr-only"
                checked={id === who}
                onChange={() => onWho(id)}
              />
              <img src={faceOf(id)} alt="" width={84} height={96} />
              <span>{ROLE[id]}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="sk-places">
          <legend className="sr-only">Where it happens</legend>
          {FLOORS.map((floor) => (
            <label key={floor}>
              <input
                type="radio"
                name="where"
                className="sr-only"
                checked={floor === here}
                onChange={() => onPlace(fightsAt(floor)[0]!)}
              />
              <img src={PLACES[floor].picture} alt="" width={640} height={427} />
              <span>
                <strong>{PLACES[floor].name}</strong> {PLACES[floor].who}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="sk-shelf">
          <span>Try something else</span>
          <select
            value={shelf ?? ""}
            onChange={(e) => onShelf(SHELF.find((g) => g === e.target.value) ?? null)}
          >
            <option value="">Your own guns</option>
            {SHELF.map((id) => (
              <option key={id} value={id}>
                {gunOf(id).name}
              </option>
            ))}
          </select>
          <small>
            {shelf
              ? "With two loads of every round that fits it, and one of every grenade."
              : "Any gun in the city, with every round that fits it and one of every grenade."}
          </small>
        </label>
        <div className="sk-memo-go">
          {fightsAt(here).map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => onBegin(id)}
              data-first={i === 0 || undefined}
            >
              <strong>{fightWords(id).name}</strong>
              <span>{fightWords(id).words}</span>
            </button>
          ))}
        </div>
        <p className="sk-memo-small">
          Two actions a turn: move, shoot, or both. Keep something between you and them, and go
          round whatever is between them and you. A test fight, and nothing in it is saved.
        </p>
      </article>
    </div>
  );
}

export function Report({
  state,
  setup,
  onAgain,
  onFile,
}: {
  state: Skirmish;
  setup: SetupId;
  onAgain: (setup: SetupId) => void;
  onFile: () => void;
}) {
  const won = state.outcome === "won";
  const you = youIn(state);
  const { tally, injury } = state;
  const all = Object.values(state.fighters).filter((f) => f.side === "them");
  const lost = all.length - standing(state, "them").length;
  const paid = all.filter((f) => f.gone).length;
  const talked = all.filter((f) => f.gaveUp).length;
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const here = floorOf(setup);
  const next = FLOORS[(FLOORS.indexOf(here) + 1) % FLOORS.length]!;
  return (
    <div className="sk-memo-wrap sk-memo-late">
      <article className="sk-memo" data-lost={!won || undefined}>
        <header>
          <p>Asset Recovery</p>
          <p>Incident report 77-1140</p>
        </header>
        <h2>{won ? "Item not recovered" : "Item recovered"}</h2>
        <p className="sk-memo-line">
          {won
            ? `Team of ${lost} written off${paid ? `, ${paid === 1 ? "one" : paid} of them to a better offer` : ""}${talked ? `, ${talked === 1 ? "one" : talked} of them on their knees` : ""}. The item is still in use. A second work order has been raised.`
            : `Container discarded on site. ${lost ? `${lost === 1 ? "One operative" : `${lost} operatives`} written off. Within budget.` : "No losses. Well within budget."}`}
        </p>
        <dl className="sk-memo-tally">
          <div>
            <dt>Rounds</dt>
            <dd>{state.round}</dd>
          </div>
          <div>
            <dt>Shots landed</dt>
            <dd>
              {tally.hits} of {tally.fired}
            </dd>
          </div>
          <div>
            <dt>Hardest hit</dt>
            <dd>{tally.best}</dd>
          </div>
          <div>
            <dt>Damage taken</dt>
            <dd>{tally.taken}</dd>
          </div>
          {won && (
            <div>
              <dt>You walked out with</dt>
              <dd>
                {you.hp} of {you.hpMax} HP
              </dd>
            </div>
          )}
        </dl>
        {won && injury && (
          <p className="sk-memo-hurt">
            <strong>{INJURY[injury].name}.</strong> {INJURY[injury].does} In the game this stays
            with you until a ripperdoc sees to it.
          </p>
        )}
        <div className="sk-memo-go">
          <button ref={first} type="button" data-first onClick={() => onAgain(setup)}>
            <strong>Again</strong>
            <span>
              {placeOf(setup).name}. {fightWords(setup).name}.
            </span>
          </button>
          <button type="button" onClick={() => onAgain(fightsAt(next)[0]!)}>
            <strong>{PLACES[next].name}</strong>
            <span>{PLACES[next].who}</span>
          </button>
        </div>
        <button type="button" className="sk-memo-other" onClick={onFile}>
          Be somebody else, or go somewhere else
        </button>
      </article>
    </div>
  );
}
