/** What is picked: what can be done with it, or to it. */
import { ChevronsUp, Copy, Move, Package, Power, RotateCw } from "lucide-react";
import { goodOf, worthOf, type Good } from "@/engine/homeRoom";
import { colorName, USE } from "./homeWords";
import { switches, type HomeStage, type Seen, type Tinted } from "./stage/stage";

export function HomeCard({ stage, seen }: { stage: HomeStage; seen: Seen }) {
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
  const about = good.shows ? <Guns stage={stage} /> : says && <p className="hm-plate">{says}</p>;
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
        {(good.uses ?? []).map((use) => (
          <button key={use} type="button" onClick={() => stage.use(it.id, use)}>
            {USE[use]}
          </button>
        ))}
        {power}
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
