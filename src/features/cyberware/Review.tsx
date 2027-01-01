import { ArrowLeft, ArrowRight, AlertTriangle } from "lucide-react";
import { formatDuration, formatTimeOfDay } from "@/engine/clock";
import type { CyberwareInstallPlan } from "@/engine/cyberwareInstall";
import type { CyberwarePreview } from "@/engine/cyberwarePreview";
import type { RipperdocQuote } from "@/features/life/useRipperdoc";
import { baseName, days, dosage, price, range, riskText, type Clinic, type Choice } from "./model";
import { Overlay } from "./Overlay";

export function Review({
  studio,
  choice,
  plan,
  quote,
  close,
  success,
}: {
  studio: Clinic;
  choice: Choice;
  plan: CyberwarePreview;
  quote: RipperdocQuote;
  close: () => void;
  success: (receipt: CyberwareInstallPlan) => void;
}) {
  const { room, clock, busy, passesHook, practice, doctor } = studio;
  if (busy)
    return (
      <Overlay title="On the table…" kicker={doctor} close={close} locked kind="cw-review">
        <div className="cw-review-body" role="status">
          {studio.message ?? "Waiting for the clinic."}
        </div>
      </Overlay>
    );
  const { forecast: f, procedure } = plan;
  const { clockAfter: after } = quote;
  const placement = plan.strips
    .filter((s) => s.targeted && s.existing)
    .map((s) => baseName(plan, s, studio.who));
  return (
    <Overlay
      title={plan.item.name}
      kicker={"Review / " + practice}
      close={close}
      locked={busy}
      kind="cw-review"
    >
      <div className="cw-review-body">
        <dl className="cw-facts">
          <div>
            <dt>Ripperdoc</dt>
            <dd>{doctor}</dd>
          </div>
          {plan.fittedCount > 0 && (
            <div>
              <dt>Already fitted</dt>
              <dd>
                {plan.fittedCount} × {plan.item.name}
              </dd>
            </div>
          )}
          {placement.length > 0 && (
            <div>
              <dt>Fitting</dt>
              <dd>{placement.join(" + ")}</dd>
            </div>
          )}
          <div>
            <dt>Now</dt>
            <dd>
              Day {clock.day} · {formatTimeOfDay(clock.minute)}
            </dd>
          </div>
          <div>
            <dt>Appointment wait</dt>
            <dd>
              {quote.appointmentDays === null
                ? "Unavailable"
                : quote.appointmentDays
                  ? days(quote.appointmentDays)
                  : "None"}
            </dd>
          </div>
          <div>
            <dt>Procedure</dt>
            <dd>
              {formatDuration(quote.procedureMinutes)}
              {procedure.quantity > 1 && " · paired"}
            </dd>
          </div>
          <div>
            <dt>Recovery</dt>
            <dd>{quote.recoveryDays ? days(quote.recoveryDays) : "None"}</dd>
          </div>
          {after && (
            <div>
              <dt>Back on your feet</dt>
              <dd className="cw-current">
                Day {after.day} · {formatTimeOfDay(after.minute)}
              </dd>
            </div>
          )}
          {!!procedure.brought && (
            <div>
              <dt>Using your parts</dt>
              <dd>
                {procedure.brought} of {procedure.quantity}
              </dd>
            </div>
          )}
          <div>
            <dt>Cash</dt>
            <dd>
              {price(room.cash!)} → {plan.cashAfter === null ? "—" : price(plan.cashAfter)}
            </dd>
          </div>
          {f && (
            <>
              <div>
                <dt>Humanity · {dosage(plan)}</dt>
                <dd>
                  {f.before.humanitySheet} → {range(f.worst.humanity, f.best.humanity)}
                </dd>
              </div>
              <div>
                <dt>Empathy</dt>
                <dd className={f.empChance || f.riskChance ? "cw-missing" : "cw-current"}>
                  {riskText(f)}
                </dd>
              </div>
            </>
          )}
        </dl>
        {quote.waiting && (
          <p>{doctor} is holding the chair for you. No waiting or recovery days.</p>
        )}
        {quote.steady && f && f.worst.loss > 0 && (
          <p>{quote.steady} keeps you steady. Each piece takes the lighter of two rolls.</p>
        )}
        {passesHook && (
          <p className="cw-warning">
            <AlertTriangle />
            Going under passes on the job currently on the table.
          </p>
        )}
        {quote.reason && <p className="cw-missing">{quote.reason}</p>}
        {studio.message && <p role="status">{studio.message}</p>}
      </div>
      <footer>
        <button type="button" className="cw-mini" disabled={busy} onClick={close}>
          <ArrowLeft />
          Back
        </button>
        <button
          type="button"
          className="cw-primary"
          disabled={busy || !quote.available || !!plan.needsBase || !!plan.reason}
          onClick={() => {
            studio.clearMessage();
            studio.install(choice, success);
          }}
        >
          {busy ? (
            "On the table…"
          ) : (
            <>
              {passesHook ? "Pass job & install" : "Install"} · {price(quote.cost)}
              <ArrowRight />
            </>
          )}
        </button>
      </footer>
    </Overlay>
  );
}
