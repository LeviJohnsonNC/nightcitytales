import { useState } from "react";
import { Activity, BookmarkMinus, RotateCw } from "lucide-react";
import { formatDuration } from "@/engine/clock";
import type { CyberwarePreview } from "@/engine/cyberwarePreview";
import { days, dosage, imagePath, price, range, type Sheet } from "./model";
import { Overlay } from "./Overlay";

export function Estimate({
  studio,
  plan,
  close,
}: {
  studio: Sheet;
  plan: CyberwarePreview;
  close: () => void;
}) {
  const [back, turn] = useState(false);
  const { who, pin } = studio;
  const { item, forecast: f, schedule } = plan;
  const day = String(who.day ?? 1).padStart(2, "0");
  const next = plan.next!;
  const slip = (
    <div className="cw-paperprint">
      <div className="cw-rx">
        <Activity />
        Ripperdoc
        <br /> estimate
        <small>
          Day
          <br />
          {day}
        </small>
      </div>
      <hr />
      <div>
        Client <b>{who.name}</b>
      </div>
      <div>
        {item.category}
        <b>
          {plan.steps.length} {plan.steps.length === 1 ? "procedure" : "procedures"}
        </b>
      </div>
      <h3>{item.name}</h3>
      <div>
        {plan.needsBase ? "Complete set" : "Implant"} <b>{price(plan.cost)}</b>
      </div>
      {plan.needsBase ? (
        <div>
          First · {next.item.name}
          <b>{price(next.cost)}</b>
        </div>
      ) : (
        <div>
          Surgery<b>Included</b>
        </div>
      )}
      <div className="cw-total-print">
        Estimate <b>{price(plan.cost)}</b>
      </div>
      <div>
        Procedure <b>{formatDuration(schedule.minutes)}</b>
      </div>
      <div>
        Recovery <b>{days(schedule.days)}</b>
      </div>
      <hr />
      <div>
        Humanity loss<b>{dosage(plan)}</b>
      </div>
      {f && (
        <>
          <div>
            Humanity left<b>{range(f.worst.humanity, f.best.humanity)}</b>
          </div>
          <div>
            Empathy
            <b>
              {f.before.emp} → {range(f.worst.emp, f.best.emp)}
            </b>
          </div>
        </>
      )}
      <strong>Not paid</strong>
      <i />
    </div>
  );
  return (
    <Overlay
      title="Pinned for the clinic"
      kicker={who.name + " / Day " + day}
      kind="cw-estimate"
      close={close}
    >
      <div className="cw-desk" data-back={back}>
        <div className="cw-artwork">
          <img alt="" src={imagePath("estimate")} />
          <div className="cw-polaroid">
            {studio.photo}
            <span>First night. {who.name}</span>
          </div>
          <div className="cw-paper">
            {back ? (
              <div className="cw-paperprint cw-note">
                {f?.firstDrop
                  ? `If I wake up at ${f.firstDrop.humanity}, will I still laugh like that?`
                  : "When I look in the mirror, I want to remember the first night."}
                <span>— {who.name}</span>
              </div>
            ) : (
              slip
            )}
          </div>
        </div>
      </div>
      <footer>
        <button
          type="button"
          className="cw-link"
          onClick={() => {
            pin.save(null);
            close();
          }}
        >
          <BookmarkMinus />
          Unpin
        </button>
        <small>
          {pin.temporary ? "Saved for this session." : "On this device."} Open Life → Ripperdoc to
          review.
        </small>
        <button type="button" className="cw-mini" onClick={() => turn(!back)}>
          <RotateCw />
          Turn over
        </button>
      </footer>
    </Overlay>
  );
}
