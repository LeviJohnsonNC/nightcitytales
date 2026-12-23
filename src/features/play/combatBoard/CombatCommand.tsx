import type { ReactNode } from "react";
import {
  CornerUpLeft,
  Crosshair,
  Footprints,
  MessageSquare,
  RotateCcw,
  SkipForward,
  X,
} from "lucide-react";
import { combatMoveSquares, type CapabilitySnapshot, type Tile } from "@/engine";
import type { itemArt } from "@/features/chargen/art";
import { CombatPortrait } from "../CombatPortrait";
import type { InteractionEvent } from "../combatInteraction";
import type { ActionVerdict, BoardActor, RaisedWeapon, TurnBudget } from "./boardTypes";

/**
 * The command dock under the board: the player's vitals, a shortcut into each
 * action this Turn can still afford, the equipped weapon and End turn.
 */
export function CombatCommand({
  hold,
  player,
  playerPortrait,
  spotTile,
  previewingMove,
  projectedLeft,
  returnStep,
  canMove,
  dispatch,
  lockedId,
  canAct,
  resolving,
  onAttack,
  targets,
  remaining,
  dice,
  reload,
  onReload,
  weapon,
  improvisation,
  hasPlan,
  setPanel,
  weaponArt,
  failedWeaponArt,
  setFailedWeaponArt,
  busy,
  onWeaponId,
  capability,
  canResume,
  onEndTurn,
}: {
  hold: ReactNode;
  player: BoardActor | undefined;
  playerPortrait: string | null | undefined;
  spotTile: Tile | null;
  previewingMove: boolean;
  projectedLeft: number | null;
  returnStep: { tile: Tile; cost: number } | null;
  canMove: boolean;
  dispatch: (event: InteractionEvent) => void;
  lockedId: string | null;
  canAct: boolean;
  resolving: boolean;
  onAttack: ((targetId: string, weaponId: string) => void) | undefined;
  targets: BoardActor[];
  remaining: TurnBudget | null;
  dice: ReactNode;
  reload: ActionVerdict | null;
  onReload: ((weaponId: string) => void) | undefined;
  weapon: RaisedWeapon;
  improvisation: ReactNode;
  hasPlan: boolean;
  setPanel: (panel: "journal" | "improvise" | null) => void;
  weaponArt: ReturnType<typeof itemArt> | null;
  failedWeaponArt: string | null;
  setFailedWeaponArt: (src: string | null) => void;
  busy: boolean;
  onWeaponId: (id: string) => void;
  capability: CapabilitySnapshot | null;
  canResume: boolean;
  onEndTurn: (() => void) | undefined;
}) {
  // The compact dock hides the budget line visually. Keep it in the accessible name.
  const moveBudget = remaining?.movementSquares
    ? `${remaining.movementSquares} ${remaining.movementSquares === 1 ? "square" : "squares"}`
    : "Spent";
  const back = !previewingMove && returnStep;
  const previewReturn = back
    ? `Move back · costs ${back.cost} ${back.cost === 1 ? "square" : "squares"} · ${moveBudget} left`
    : undefined;
  const full = capability ? combatMoveSquares(capability.move, capability.woundState) : 0;
  const current = remaining?.movementSquares ?? 0;
  const after = projectedLeft ?? current;
  return (
    <footer className="combat-command">
      <div className="combat-operator">
        <CombatPortrait
          of={player?.actor.id}
          name={player?.actor.name ?? "Player"}
          src={playerPortrait ?? null}
          look={player?.look}
        />
        <div className="combat-operator-info">
          <span className="combat-eyebrow">Your character</span>
          <strong>{player?.actor.name ?? "Player"}</strong>
          <span className="combat-vitals">
            {player?.actor.hp ?? "—"} / {player?.actor.hpMax ?? "—"} <small>HP</small>{" "}
            <span>SP {player?.actor.spBody ?? "—"}</span>
          </span>
          {player && (
            <progress aria-label="Health" value={player.actor.hp} max={player.actor.hpMax} />
          )}
          <span className="combat-condition">
            {player?.actor.woundState === "none"
              ? "Unwounded"
              : player?.actor.woundState.replaceAll("_", " ")}
          </span>
        </div>
      </div>
      <div className="combat-actions" aria-label="Combat actions">
        {/* The dock reads the Turn's economy and offers a shortcut into each
            action. It is no longer a mode switch: the board is always live
            for both, so neither of these has to be pressed first. */}
        <button
          className={spotTile ? "is-selected" : ""}
          title={previewReturn}
          aria-label={previewingMove ? "Cancel move" : (previewReturn ?? `Move ${moveBudget}`)}
          aria-keyshortcuts={previewingMove ? "Escape" : undefined}
          disabled={!canMove && !previewingMove}
          onClick={() =>
            dispatch(back ? { kind: "preview-stop", tile: back.tile } : { kind: "cancel" })
          }
        >
          {previewingMove ? <X /> : back ? <CornerUpLeft /> : <Footprints />}
          <span>
            {previewingMove ? (
              "Cancel"
            ) : back ? (
              <>
                Move back<span className="back-price"> · {back.cost} sq</span>
              </>
            ) : (
              "Move"
            )}
            <small>
              {previewingMove
                ? projectedLeft === null
                  ? "Move preview"
                  : `${after} sq left after`
                : back
                  ? `Costs ${back.cost} sq · ${current} left`
                  : moveBudget}
            </small>
          </span>
          {canMove && full > 0 && (
            <i
              className="combat-move-track"
              aria-hidden="true"
              style={{ backgroundSize: `${100 / full}% 100%` }}
            >
              <i style={{ width: `${(100 * after) / full}%` }} />
              <i style={{ width: `${(100 * (current - after)) / full}%` }} />
            </i>
          )}
        </button>
        <button
          className={lockedId ? "is-selected" : ""}
          disabled={!canAct || resolving || !onAttack || !targets.length}
          onClick={() => {
            const next = targets.find(({ actor }) => actor.side === "hostile") ?? targets[0];
            if (next) dispatch({ kind: "click-unit", targetId: next.actor.id });
          }}
        >
          <Crosshair />
          <span>
            {weapon?.melee ? "Melee" : "Shoot"}
            <small>
              {remaining?.attacks
                ? `${remaining.attacks} ${weapon?.melee ? "attack" : "shot"}${remaining.attacks === 1 ? "" : "s"} available`
                : "Unavailable"}
            </small>
          </span>
        </button>
        {hold}
        <button
          disabled={!canAct || !!dice || !reload?.ok || !onReload}
          title={reload && !reload.ok ? reload.reason : "Reload weapon"}
          onClick={() => {
            if (weapon) onReload?.(weapon.itemId);
          }}
        >
          <RotateCcw />
          <span>
            Reload<small>{reload?.ok ? "1 Action" : "Unavailable"}</small>
          </span>
        </button>
        <button
          disabled={!canAct || !improvisation || !!dice}
          className="combat-improvise"
          onClick={() => setPanel("improvise")}
        >
          <MessageSquare />
          <span>
            {hasPlan ? "Your plan" : "Try something…"}
            <small>{hasPlan ? "Review next step" : "Your own idea"}</small>
          </span>
        </button>
      </div>
      <div className="combat-equipped">
        <div className="combat-weapon-art" aria-hidden="true">
          {weaponArt?.src && failedWeaponArt !== weaponArt.src ? (
            <img src={weaponArt.src} alt="" onError={() => setFailedWeaponArt(weaponArt.src)} />
          ) : (
            <Crosshair />
          )}
        </div>
        <label>
          <span className="combat-eyebrow">Equipped weapon</span>
          <select
            aria-label="Weapon"
            value={weapon?.itemId ?? ""}
            disabled={busy || !!dice}
            onChange={(e) => onWeaponId(e.target.value)}
          >
            {!weapon && <option value="">No weapon</option>}
            {capability?.weapons.map((w) => (
              <option key={w.itemId} value={w.itemId}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <div className="combat-weapon-stats">
          <span>
            <small>DMG</small> {weapon?.damageDice ? `${weapon.damageDice}d6` : "—"}
          </span>
          <span>
            <small>ROF</small> {weapon?.rof ?? "—"}
          </span>
          <span>
            <small>AMMO</small>{" "}
            {weapon?.roundsLoaded != null
              ? `${weapon.roundsLoaded}/${weapon.magazine ?? "—"}`
              : "—"}
          </span>
        </div>
      </div>
      <button
        className="combat-end"
        data-resume={canResume || undefined}
        disabled={(!canAct && !canResume) || busy || !!dice || !onEndTurn}
        onClick={onEndTurn}
      >
        <SkipForward size={19} />
        <span>
          {canResume ? "Continue combat" : "End turn"}
          <small>
            {canResume
              ? "Resolve NPC turns"
              : remaining?.action
                ? "Action ready"
                : remaining?.attacks
                  ? "Attack remaining"
                  : "Action spent"}
          </small>
        </span>
      </button>
    </footer>
  );
}
