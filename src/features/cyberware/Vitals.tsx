import { ArrowRight, ChevronLeft, Dices, Fingerprint } from "lucide-react";
import { applyCyberwareHumanityLoss } from "@/engine/humanity";
import type { CyberwarePreview } from "@/engine/cyberwarePreview";
import { dosage, pct, range, type StudioProps } from "./model";

export function Vitals({
  studio,
  plan,
  loss,
  peek,
}: {
  studio: StudioProps;
  plan: CyberwarePreview;
  loss: number | undefined;
  peek: boolean;
}) {
  const { room, who } = studio;
  const { cash, humanity } = room;
  const forecast = plan.forecast;
  const example = forecast?.outcomes.find((o) => o.loss === loss);
  const best = example ?? forecast?.best;
  const worst = example ?? forecast?.worst;
  const after = plan.cashAfter;
  const maximum = who.maximum || humanity || 1;
  const current =
    forecast?.before ?? (humanity == null ? null : applyCyberwareHumanityLoss(humanity, []));
  const now = current?.humanitySheet ?? humanity;
  const meter = (n: number | null) => Math.max(0, Math.min(1, (n ?? 0) / maximum)) * 100 + "%";
  const show = !peek && !plan.reason && !plan.chip;
  return (
    <div
      className="cw-vitals"
      role="group"
      aria-label={show ? "Projected vitals" : "Current vitals"}
    >
      <div>
        <span>
          <Fingerprint />
          Humanity
        </span>
        <strong>{now ?? "—"}</strong>
        {show && best && worst && (
          <>
            <ArrowRight />
            <strong className="cw-current">{range(worst.humanity, best.humanity)}</strong>
          </>
        )}
        <div className="cw-meter" aria-hidden>
          <i style={{ width: meter(now) }} />
          <i style={{ width: meter(show && worst ? worst.humanity : now) }} />
        </div>
      </div>
      <div>
        <span>Empathy</span>
        <strong>{current?.emp ?? studio.who.emp ?? "—"}</strong>
        {show && best && worst && (
          <>
            <ArrowRight />
            <strong
              className={forecast && forecast.before.emp > worst.emp ? "cw-missing" : "cw-current"}
            >
              {range(worst.emp, best.emp)}
            </strong>
          </>
        )}
      </div>
      <div>
        <span>{room.chair ? "To spend" : "Cash"}</span>
        <strong>{cash?.toLocaleString("en-US") ?? "—"}</strong>
        {show && after !== null && (
          <>
            <ArrowRight />
            <strong className={plan.short ? "cw-missing" : "cw-current"}>
              {after.toLocaleString("en-US")}
            </strong>
          </>
        )}
        <small>eb</small>
      </div>
    </div>
  );
}

export function Forecast({
  plan,
  loss,
  choose,
  back,
  name,
}: {
  plan: CyberwarePreview;
  loss: number;
  choose: (n: number) => void;
  back: () => void;
  name: string;
}) {
  const f = plan.forecast!;
  const sample = f.outcomes.find((o) => o.loss === loss) ?? f.likely;
  const drop = f.firstDrop;
  const odds = f.total <= 1296 ? f.empWays + " of " + f.total : pct(f.empChance) + " of";
  return (
    <section className="cw-odds">
      <button className="cw-link" type="button" onClick={back}>
        <ChevronLeft />
        {plan.item.name}
      </button>
      <h3>
        Humanity loss{" "}
        <span>
          <Dices />
          {dosage(plan)}
        </span>
      </h3>
      <p>
        {drop
          ? `At ${drop.humanity} Humanity, ${name} drops to ${drop.emp} Empathy. ${odds} outcomes reduce Empathy.`
          : "Every possible result leaves Empathy unchanged."}
      </p>
      {f.riskChance > 0 && (
        <p className="cw-missing">{pct(f.riskChance)} chance of cyberpsychosis.</p>
      )}
      <div className="cw-bars" aria-hidden>
        {f.outcomes.map((o) => (
          <button
            key={o.loss}
            tabIndex={-1}
            type="button"
            style={{ height: o.height * 100 + "%" }}
            className={o.emp < f.before.emp || o.risk ? "cw-missing" : "cw-current"}
            data-selected={o === sample}
            onClick={() => choose(o.loss)}
            title={pct(o.share)}
          >
            {o === sample && (
              <span>{f.total <= 1296 ? `${o.ways} / ${f.total}` : pct(o.share)}</span>
            )}
            <small>
              {f.outcomes.length <= 15 ||
              o === sample ||
              (o.loss % 5 === 0 && Math.abs(o.loss - loss) > 1)
                ? o.loss
                : ""}
            </small>
          </button>
        ))}
      </div>
      <input
        type="range"
        min={f.best.loss}
        max={f.worst.loss}
        aria-label="Example Humanity loss"
        value={sample.loss}
        aria-valuetext={`Lose ${sample.loss}. Humanity ${sample.humanity}. Empathy ${sample.emp}.`}
        onChange={(e) => choose(e.target.valueAsNumber)}
      />
      <div className="cw-example" aria-live="polite">
        <span>
          Example loss<b>{sample.loss}</b>
        </span>
        <span>
          Humanity
          <b>
            {f.before.humanitySheet}
            <ArrowRight />
            {sample.humanity}
          </b>
        </span>
        <span>
          Empathy
          <b>
            {f.before.emp}
            <ArrowRight />
            {sample.emp}
          </b>
        </span>
      </div>
      <small>
        Drag to try a result. The real roll happens at the clinic.
        {plan.next?.steady && " Each implant keeps the lighter of two rolls."}
      </small>
    </section>
  );
}
