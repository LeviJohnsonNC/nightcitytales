import { useEffect, useRef } from "react";
import { appendRoll, useChargenStore } from "@/features/chargen/store";
import { HoloDie } from "@/features/dice/HoloDie";
import type { Decision } from "./dice";
import { nextPin } from "./scenes";
import { useSeat } from "./seat";

/** How long the dice stay on the table once they have been read. */
const LINGER = 2200;

/** The dice, in the open. What they decide is written when the last of them lands. */
export function Tray({ thrown }: { thrown: Decision }) {
  const landed = useSeat((s) => s.landed);
  const rolling = useRef(thrown.dice.reduce((n, d) => n + (d.critical ? 1 : d.rolls.length), 0));
  const settle = () => {
    rolling.current -= 1;
    if (rolling.current > 0 || useSeat.getState().landed) return;
    for (const { label, result } of thrown.dice) appendRoll(label, result);
    useChargenStore.getState().patch(thrown.patch);
    useSeat.setState({
      landed: true,
      pin: nextPin(useChargenStore.getState()),
      ...(thrown.role && { front: thrown.role, turned: true }),
    });
  };
  useEffect(() => {
    if (!landed) return;
    // The first draw of the new figure can take longer than the reading
    // time. Let the landed tray paint before starting its clock. The player
    // can still move on immediately, which unmounts this tray.
    let timer = 0;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        timer = window.setTimeout(
          () => useSeat.setState({ throwing: null, landed: false }),
          LINGER,
        );
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [landed]);
  return (
    <div className="tray" data-landed={landed || undefined} role="status">
      {thrown.dice.map((die) => (
        <div key={die.label}>
          <span className="tray-label">{die.label}</span>
          <span className="tray-dice">
            {(die.critical ? die.rolls.slice(0, 1) : die.rolls).map((face, i) => (
              <HoloDie
                key={i}
                sides={die.sides}
                value={face}
                extra={die.critical ? die.rolls[1] : null}
                subtract={die.critical === "failure"}
                autoRoll="mount"
                size={die.rolls.length > 1 && !die.critical ? 40 : 52}
                label={die.label}
                onSettled={settle}
              />
            ))}
          </span>
          <strong>{landed ? die.says : " "}</strong>
        </div>
      ))}
    </div>
  );
}
