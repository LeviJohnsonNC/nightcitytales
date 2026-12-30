/** Only match something the engine is already showing. A knife on a belt
 * and the pop-up blade share a combat profile. Prefer the actual knife in
 * that ambiguous case. A fitted gun can fire while a normal gun stays held. */
import type { HeldKind } from "../../play/people/figureParts";
import type { Device, Mechanism } from "../../likeness/chrome";
import type { Look } from "../skirmishCast";
import type { Actor } from "./troupe";
import type { Move } from "../figures/moves";
import type { V } from "../../play/people/frames";
import type { Stand } from "../figures/pose";

export function builtIn(
  look: Pick<Look, "kit" | "chrome">,
  kind: HeldKind | null,
  using?: Mechanism,
) {
  const devices = look.chrome?.devices;
  if (!devices?.length) return;
  if (using) return devices.find((d) => d.kind === using);
  if (kind === "claws")
    return devices.find(
      (d) =>
        d.kind === "rippers" ||
        d.kind === "scratchers" ||
        d.kind === "slice_n_dice" ||
        d.kind === "wolvers",
    );
  if (kind === "knife" && !look.kit?.weapons.some((w) => w.kind === "knife"))
    return devices.find((d) => d.kind === "popup_melee");
  return undefined;
}

export function movingPart(actor: Actor) {
  if (actor.down || actor.empty || actor.body.dropped) return;
  return builtIn(actor.part.look, actor.body.kind, actor.deploy);
}

export function setStroke(current: number, active: boolean, ms: number) {
  return active ? Math.min(1, current + ms / 145) : Math.max(0, current - ms / 180);
}

export function barrel(actor: Actor) {
  const d = movingPart(actor);
  if (!d) return actor.body.spot("foreL", [0, 0.3, 0.05]);
  return actor.body.spot(d.side === "left" ? "handL" : "handR", [
    0,
    d.kind === "popup_grenade_launcher" ? 0.252 : 0.213,
    -0.043,
  ]);
}

export function eyePort(actor: Actor) {
  const eyes = actor.part.look.chrome?.sites.filter((l) => l.site === "eye") ?? [];
  const eye = eyes.find((l) => l.options.includes("cybereye_dartgun")) ?? eyes[0];
  return actor.body.spot("head", [(eye?.side === "left" ? -1 : 1) * 0.054, 0.1, 0]);
}

const mirrored = new WeakMap<Move, Move>();
/** Mirror the action, never the figure. Swap only the keyed channels so
 * unchanged joints can still interpolate through a sparse move. */
export function sided(
  move: Move,
  device: Device | undefined,
  authored: "left" | "right" = "right",
): Move {
  if (!device || device.side === authored) return move;
  const kept = mirrored.get(move);
  if (kept) return kept;
  const result: Move = {
    ...move,
    // A right-arm device needs the firing hand clear as well.
    ...(move.free === "left" && { free: "both" as const }),
    ...(move.fingers && {
      fingers: (ms: number) => {
        const f = move.fingers!(ms);
        return [...f.slice(4), ...f.slice(0, 4)];
      },
    }),
    keys: move.keys.map(([t, p]) => {
      const pose: Stand = {};
      for (const [key, value] of Object.entries(p)) {
        const dest = key.startsWith("right")
          ? "left" + key.slice(5)
          : key.startsWith("left")
            ? "right" + key.slice(4)
            : key;
        if (Array.isArray(value)) {
          const [x, y, z] = value as unknown as V;
          Object.assign(pose, { [dest]: key === "head" ? [-x, y] : [-x, y, z] });
        } else
          Object.assign(pose, { [dest]: ["yaw", "hipYaw", "roll"].includes(key) ? -value : value });
      }
      return [t, pose] as const;
    }),
  };
  mirrored.set(move, result);
  return result;
}
