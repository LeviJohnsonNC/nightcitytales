/** What is picked: what can be done with it, or to it. */
import { useId } from "react";
import { ChevronsUp, Clock3, Copy, Move, Package, Power, RotateCw, X } from "lucide-react";
import { formatDuration } from "@/engine";
import {
  goodOf,
  offersPreparation,
  READY_MINUTES,
  readyAt,
  worthOf,
  type Good,
  type Item,
  type Use,
} from "@/engine/homeRoom";
import type { HomeDoes } from "./HomeReady";
import { colorName, readyDoes, USE } from "./homeWords";
import { switches, type HomeStage, type Seen, type Tinted } from "./stage/stage";

type CardProps = { stage: HomeStage; seen: Seen; does: HomeDoes | undefined };

export function HomeCard({ stage, seen, does }: CardProps) {
  const it = seen.home.items.find((i) => i.id === seen.picked);
  if (!it) return null;
  const good = goodOf(it.good)!;
  const worth = worthOf(it);
  const power = switches(it) && (
    <button type="button" onClick={() => stage.flipIt(it.id)}>
      <Power aria-hidden />{" "}
      {it.good === "cab_light"
        ? it.glow
          ? "Show VACANT"
          : "Show HIRED"
        : it.on
          ? "Turn off"
          : "Turn on"}
    </button>
  );
  // Something given has a plate on it, and a rack has what is on the rack.
  const says = it.mark?.says ?? good.grows?.[0];
  const about = (good.shows || says || it.origin) && (
    <>
      {good.shows && <Guns stage={stage} />}
      {says && <p className="hm-plate">{says}</p>}
      {it.origin && (
        <p className="hm-plate">
          From {it.origin.seller} · Day {it.origin.day} · {it.origin.price} eb
        </p>
      )}
    </>
  );
  if (seen.mode === "live")
    return (
      <div
        className="hm-card hm-card-live"
        data-about={about ? "" : undefined}
        role="group"
        aria-label={good.name}
        ref={hang(stage)}
      >
        {about && (
          <p className="hm-card-name">
            <strong>{good.name}</strong>
          </p>
        )}
        {about}
        {good.uses?.map((use) => (
          <UseItem key={use} stage={stage} seen={seen} does={does} item={it} use={use} />
        ))}
        {power}
        {does && offersPreparation(good) && (
          <button
            type="button"
            className="hm-dismiss"
            aria-label="Close actions"
            onClick={() => stage.pick(null)}
          >
            <X aria-hidden />
          </button>
        )}
      </div>
    );
  return (
    <div className="hm-card" role="group" aria-label={good.name} ref={hang(stage)}>
      <p className="hm-card-name">
        <strong>{good.name}</strong>
        <span>{good.line}</span>
      </p>
      {about}
      <Colors good={good} now={it} onPick={(c) => stage.tint(c)} />
      <div className="hm-card-do">
        <button type="button" onClick={() => stage.lift(it.id)}>
          <Move aria-hidden /> Move
        </button>
        {good.on !== "wall" && (
          <button type="button" onClick={() => stage.turnIt(1)}>
            <RotateCw aria-hidden /> Turn
          </button>
        )}
        {good.grows && stage.playMoney && (
          <button type="button" onClick={() => stage.rankUp(it.id)}>
            <ChevronsUp aria-hidden /> Next Rank
          </button>
        )}
        {stage.canCopy(it) && (
          <button type="button" onClick={() => stage.another(it.id)}>
            <Copy aria-hidden /> Another
          </button>
        )}
        {power}
        {it.of !== "house" && (
          <button type="button" onClick={() => stage.packIt(it.id)}>
            <Package aria-hidden /> Put it away
          </button>
        )}
        {!good.given && (
          <button type="button" className="hm-sell" onClick={() => stage.sellIt(it.id)}>
            {worth ? `Sell for ${worth}eb` : "Throw it out"}
          </button>
        )}
      </div>
    </div>
  );
}

function UseItem({ stage, seen, does, item, use }: CardProps & { item: Item; use: Use }) {
  const detail = useId();
  const choice = does && readyAt(does.choices, item, use);
  const repeat = choice && (does?.had || does?.ready?.id === choice.ready.id);
  const workshop = use === "build" && !stage.playMoney;
  const ordinary = (
    <button
      type="button"
      aria-describedby={repeat ? detail : undefined}
      onClick={() => stage.use(item.id, use)}
    >
      {workshop ? "Workshop" : USE[use]}
    </button>
  );
  if (!choice || !does) return ordinary;
  const { ready, short } = choice;
  if (repeat)
    return (
      <>
        <p className="hm-prep" id={detail}>
          {does.had ? "You've used your bonus on this job." : `Already prepared · ${ready.label}`}
        </p>
        {ordinary}
      </>
    );
  return (
    <>
      <div className="hm-prep" id={detail}>
        <strong>
          {ready.label}
          <span>
            <Clock3 aria-hidden /> {formatDuration(READY_MINUTES)}
          </span>
        </strong>
        {short ? (
          <p className="hm-short">{short}</p>
        ) : (
          <>
            <p>On a job · {readyDoes(ready)}</p>
            {does.ready && <p className="hm-replace">Replaces {does.ready.label}.</p>}
          </>
        )}
      </div>
      <button
        type="button"
        className="hm-prepare"
        aria-describedby={detail}
        disabled={!!short || seen.locked}
        onClick={() => stage.getReady(choice, does.ready)}
      >
        {ready.id === "role" ? ready.name : USE[use]}
      </button>
      {/* The Tech can also open fabrication without spending an hour on a job bonus. */}
      {workshop && ordinary}
    </>
  );
}

/** What is on the rack, where each came from and what it has been through. */
function Guns({ stage }: { stage: HomeStage }) {
  if (!stage.guns.length) return <p className="hm-plate">Nothing on it yet. Buy a gun.</p>;
  return (
    <ul className="hm-guns" tabIndex={0} aria-label="What you own">
      {stage.guns.map((g, i) => (
        <li key={i}>
          <b>{g.name}</b>
          {g.says && <span>{g.says}</span>}
        </li>
      ))}
    </ul>
  );
}
const hang = (stage: HomeStage) => (el: HTMLElement | null) => void (stage.card = el);

const ROWS = [
  ["color", "colors", "Color"],
  ["second", "second", "Trim"],
  ["glow", "glow", "Light"],
] as const;
export function Colors({
  good,
  now,
  onPick,
}: {
  good: Good;
  now: Tinted;
  onPick: (c: Partial<Tinted>) => void;
}) {
  const rows = ROWS.filter(([, list]) => (good[list]?.length ?? 0) > 1);
  if (!rows.length) return null;
  return (
    <div className="hm-colors">
      {rows.map(([key, list, label]) => (
        <div key={key} role="group" aria-label={label}>
          <span aria-hidden>{label}</span>
          {good[list]!.map((hex, i) => (
            <button
              key={hex}
              type="button"
              className="hm-dot"
              data-glow={key === "glow" || undefined}
              style={{ "--dot": hex } as React.CSSProperties}
              aria-label={colorName(hex)}
              title={colorName(hex)}
              aria-pressed={now[key] === i}
              onClick={() => onPick({ [key]: i })}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
