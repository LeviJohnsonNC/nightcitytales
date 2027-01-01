import { CheckCircle2 } from "lucide-react";
import { formatTimeOfDay } from "@/engine/clock";
import type { CyberwareInstallPlan } from "@/engine/cyberwareInstall";
import type { CyberwarePreview, FittingRoom } from "@/engine/cyberwarePreview";
import { Art } from "./Fit";
import { baseName, countName, price, type Person } from "./model";

export type FittingReceipt = {
  plan: CyberwarePreview;
  before: FittingRoom;
  surgery?: CyberwareInstallPlan;
};

/** Keep the just-fitted parts on the scan. A second copy is a new choice.
 * Life reports only the dice returned with the committed transaction. */
export function Fitted({ receipt, who }: { receipt: FittingReceipt; who: Person }) {
  const { plan, surgery } = receipt;
  const { item, forecast: f } = plan;
  const now = surgery?.clockAfter;
  const after = surgery?.humanity;
  const changed = plan.strips.filter((s) => s.targeted);
  return (
    <section className="cw-fitted" role="status">
      <h4 className="cw-kicker cw-current">
        <CheckCircle2 />
        {surgery ? "Installed" : "Added to your build"}
        <i />
      </h4>
      <h2
        className="cw-heading"
        data-mixed={item.name.includes("ß")}
        data-long={item.name.length > 22}
      >
        {item.name}
      </h2>
      {plan.breakdown.map((step) => (
        <div className="cw-line" key={step.item.id}>
          <Art item={step.item} />
          <span>
            {countName(step.item, step.quantity)}
            {!surgery && <small>−{step.flat} Humanity</small>}
          </span>
          <b>{price(step.cost)}</b>
        </div>
      ))}
      {changed.map((s) => (
        <div key={s.id} className="cw-usage">
          {baseName(plan, s, who)}
          <span>
            {s.slots.map((slot) => (
              <i key={slot.number} data-slot={slot.row ? "used" : "free"} />
            ))}
          </span>
          {s.free} free
        </div>
      ))}
      <dl className="cw-facts">
        {now && (
          <div>
            <dt>Back on your feet</dt>
            <dd>
              Day {now.day} · {formatTimeOfDay(now.minute)}
            </dd>
          </div>
        )}
        {surgery?.humanityRolls.map(
          (roll, i) =>
            roll.expression && (
              <div key={i}>
                <dt>
                  Roll {surgery.quantity > 1 ? i + 1 : ""} · {roll.expression}
                </dt>
                <dd>
                  {roll.divisor > 1
                    ? "(" + roll.rolls.join(" + ") + ") ÷ " + roll.divisor + " → "
                    : roll.rolls.join(" + ") + " = "}
                  {roll.total}
                  {roll.heavier != null && <small> · kept over {roll.heavier}</small>}
                </dd>
              </div>
            ),
        )}
        {f && (
          <>
            <div>
              <dt>Humanity</dt>
              <dd>
                {f.before.humanitySheet} → {after?.humanitySheet ?? f.best.humanity}
              </dd>
            </div>
            <div>
              <dt>Empathy</dt>
              <dd>
                {f.before.emp} → {after?.emp ?? f.best.emp}
              </dd>
            </div>
          </>
        )}
        {plan.cashAfter !== null && (
          <div>
            <dt>{surgery ? "Cash left" : "Left to spend"}</dt>
            <dd className="cw-current">{price(plan.cashAfter)}</dd>
          </div>
        )}
      </dl>
      {after?.cyberpsychosisRisk && <p className="cw-missing">Cyberpsychosis threshold crossed.</p>}
      {surgery?.passesHook && <p>You passed on the job to go under.</p>}
      {item.id === "chipware_socket" && (
        <p>A chip can go in the new socket. No chip was included.</p>
      )}
    </section>
  );
}
