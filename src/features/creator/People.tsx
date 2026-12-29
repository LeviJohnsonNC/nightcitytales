import { DANGERS, dangerOf, enemyOf, friendOf, PINS, type Pin } from "@/engine";
import { useChargenStore, type ChargenState } from "@/features/chargen/store";
import { Deal } from "./Deal";
import { Scrawl } from "./Name";
import { facesFor, lootOf, peopleNow, pinUp, shortName } from "./past";
import { Photo } from "./Photo";
import { payerFace, personFace, supplierFace, type PinPortrait } from "./pictures";
import { sentence } from "./readback";
import { PIN_SAYS } from "./scenes";
import { useSeat } from "./seat";

/** Somebody who could be behind a pin, with everything the card says about them. */
type Face = {
  id: string;
  name: string;
  portrait: PinPortrait;
  line?: string;
  gain: string;
  price: string;
  danger?: number;
  /** Nobody at all, which is an answer too. */
  slim?: boolean;
};

const gained = (loot: string) =>
  loot === "the money" ? `You have ${dangerOf(1).cash}eb of theirs` : `You have ${loot}`;

function faces(pin: Pin, state: ChargenState): Face[] {
  const all = facesFor(state);
  switch (pin) {
    case "friend":
      return all.friend.map((name) => {
        const { calls, gain, price } = friendOf(name)!;
        return { id: name, name: calls, portrait: personFace(name), gain, price };
      });
    case "enemy":
      return all.enemy.map((enemy) => ({
        id: enemy.name,
        name: sentence(shortName(enemy.name)),
        portrait: personFace(enemy.name),
        line: enemyOf(enemy.name)!.line,
        gain: gained(lootOf(enemy)),
        price: dangerOf(enemy.danger).says,
        danger: enemy.danger,
      }));
    case "payer":
      return all.payer.map((payer) => ({
        ...payer,
        name: shortName(payer.name),
        portrait: payerFace(payer),
      }));
    case "supplier":
      return all.supplier.map((shop) => ({
        ...shop,
        portrait: supplierFace(shop),
        slim: !shop.shop,
      }));
  }
}

/** Who is behind a pin now, by the same id their card has. */
export function behind(pin: Pin, state: ChargenState): Face | null {
  const now = peopleNow(state);
  const id = {
    friend: now.friend,
    enemy: now.enemy?.name,
    payer: now.payer?.id,
    supplier: now.supplier?.id,
  }[pin];
  return faces(pin, state).find((f) => f.id === id) ?? null;
}

const Danger = ({ level }: { level: number }) => (
  <i className="danger" role="img" aria-label={dangerOf(level).name}>
    {DANGERS.map((d) => (
      <i key={d.level} data-on={d.level <= level || undefined} />
    ))}
  </i>
);

/** Scene 7. Four pins on a board, and the faces that could go behind each. */
export function People() {
  const pin = useSeat((s) => s.pin);
  return pin ? <Faces key={pin} pin={pin} /> : <Board />;
}

function Faces({ pin }: { pin: Pin }) {
  const state = useChargenStore();
  const on = behind(pin, state);
  return (
    <div className="faces">
      <div className="faces-top">
        <h2>{PIN_SAYS[pin].ask}</h2>
        <div className="pins" role="group" aria-label="Your people">
          {PINS.map((other) => {
            const who = behind(other, state);
            return (
              <button
                key={other}
                type="button"
                data-stay
                aria-pressed={other === pin}
                aria-label={`${PIN_SAYS[other].name}: ${who?.name ?? "nobody yet"}`}
                onClick={() => useSeat.setState({ pin: other })}
              >
                {who && <img {...who.portrait} sizes="58px" alt="" />}
              </button>
            );
          })}
        </div>
      </div>
      <div
        className="faces-list"
        role="group"
        aria-label={PIN_SAYS[pin].ask}
        data-missing={!on || undefined}
      >
        {faces(pin, state).map((face) => (
          <button
            key={face.id}
            type="button"
            className="card face"
            aria-pressed={on?.id === face.id}
            data-slim={face.slim || undefined}
            onClick={() => state.patch(pinUp(state, pin, face.id))}
          >
            <img
              {...face.portrait}
              sizes={
                pin === "supplier"
                  ? "(min-width: 1000px) and (orientation: landscape) 26vw, 50vw"
                  : "(min-width: 1000px) 26vw, 34vw"
              }
              alt=""
            />
            <span className="card-words">
              <b>
                {face.name}
                {face.danger && <Danger level={face.danger} />}
              </b>
              {face.line && <span>{face.line}</span>}
              <Deal gain={face.gain} price={face.price} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** All four of them round one picture, with the string between. */
function Board() {
  const state = useChargenStore();
  return (
    <div className="board" role="group" aria-label="Your people">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {[
          [24, 20],
          [76, 20],
          [24, 74],
          [76, 74],
        ].map(([x, y]) => (
          <line key={`${x}${y}`} x1="50" y1="48" x2={x} y2={y} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {PINS.map((pin) => {
        const who = behind(pin, state);
        return (
          <button
            key={pin}
            type="button"
            className="pinned"
            data-pin={pin}
            aria-label={`${PIN_SAYS[pin].name}: ${who?.name}. Change`}
            onClick={() => useSeat.setState({ pin })}
          >
            <span className="snap">
              {who && (
                <>
                  <img {...who.portrait} sizes="(min-width: 1000px) 260px, 42vw" alt="" />
                  <Scrawl>{who.name}</Scrawl>
                </>
              )}
            </span>
            <small>{PIN_SAYS[pin].name}</small>
          </button>
        );
      })}
      <span className="board-you" aria-hidden>
        <Photo />
      </span>
    </div>
  );
}
