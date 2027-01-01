import { useLayoutEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoryEnd } from "@/engine";
import { DoorArt } from "@/features/opening/DoorArt";
import "@/features/opening/opening.css";
import { findNpc } from "@/features/cast/npcDirectory";
import { NpcText } from "@/features/cast/NpcText";
import { injuryName } from "@/features/campaign/injury";
import type { PlayBundle } from "./playBundleOps";
import type { SettlementView } from "./settlementReport";
import type { usePlay } from "./usePlay";

/** Read the closed job's actual receipt. Include only costs which left a
 * mark and people whose relationship changed. A quiet return can stay short. */
function Costs({ view }: { view: SettlementView }) {
  const { account, mechanical, payment, sold } = view;
  const hurt = mechanical.hp?.lost;
  return (
    <div className="after-costs">
      {payment && !!(payment.paid || payment.agreed) && (
        <div className="after-cash">
          <strong>
            {payment.paid ? "+" + payment.paid + "eb paid" : payment.agreed + "eb fee forgone"}
          </strong>
          {!!payment.paid && payment.paid !== payment.agreed && (
            <span>{payment.agreed}eb agreed</span>
          )}
        </div>
      )}
      {payment?.text && payment.agreed !== payment.paid && <p>{payment.text}</p>}
      {!!account?.sale && <p>+{account.sale}eb from the sale, already in hand</p>}
      {sold && <p>+{sold.eb}eb for the story</p>}
      {!!account?.fightPay && <p>+{account.fightPay}eb already collected after fights</p>}
      {!!account?.spent && <p>−{account.spent}eb spent along the way</p>}
      {!!account?.other && <p>{signed(account.other)}eb from other activity</p>}
      {!!hurt && <p>Lost {hurt} HP</p>}
      {mechanical.armor
        .filter((a) => a.ablated)
        .map((a) => (
          <p key={a.location}>
            {a.location === "head" ? "Head" : "Body"} armor {a.before} → {a.after} SP
          </p>
        ))}
      {mechanical.criticalInjuries > 0 && (
        <p>
          {mechanical.criticalInjuries} critical{" "}
          {mechanical.criticalInjuries === 1 ? "injury" : "injuries"}
        </p>
      )}
    </div>
  );
}
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

/** No dice or purchase menus between the ending and the street. */
export function AftermathLead({
  end,
  view,
  says,
  bundle,
  play,
}: {
  end: StoryEnd | null;
  says: string;
  view: SettlementView | null;
  bundle: PlayBundle;
  play: ReturnType<typeof usePlay>;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [bundle.campaign.id]);
  const person = view?.people.find(
    (p) => p.key === view.brokerKey && p.before !== null && p.before !== p.after,
  );
  const cost = view?.people.find((p) => p.cost)?.cost;
  const reaction =
    person && person.before !== null
      ? person.after > person.before
        ? `${person.name} trusts you more.`
        : `${person.name} trusts you less.`
      : null;
  // The saved agreement names the caller. They need not be in Contacts yet.
  const broker = view?.broker && findNpc(view.broker) ? view.broker : null;
  const first = end?.after[0];
  const { vitals } = bundle;
  return (
    <section
      className="after-lead"
      aria-label="How it ended"
      data-testid={end ? "story-end" : undefined}
    >
      <div className="job-speaker">
        {broker && <DoorArt door={{ choice: "take_work", person: { name: broker } }} />}
        <p className="after-kicker">
          {view?.payment?.agreed === 0 && !view.payment.paid ? "Personal" : "Aftermath"}
          {view?.broker && !says.includes(view.broker) ? " · " + view.broker : ""}
        </p>
      </div>
      <h2 tabIndex={-1} ref={heading}>
        {end?.title ?? (says || "Job closed")}
      </h2>
      {end && says && (
        <p>
          <NpcText text={says} />
        </p>
      )}
      {first && first !== says && (
        <p>
          <NpcText text={first} />
        </p>
      )}
      {cost && (
        <p className="after-person">
          <NpcText text={cost} />
        </p>
      )}
      {reaction && (
        <p className="after-person">
          <NpcText text={reaction} />
        </p>
      )}
      {view && <Costs view={view} />}
      <p className="after-pocket">
        {vitals.eurobucks}eb on hand · HP {vitals.hp_current}/{vitals.hp_max}
        {bundle.injury && " · " + injuryName(bundle.injury)}
      </p>
      <Button
        className="after-return"
        onClick={() => play.backToLife()}
        disabled={play.backToLifeBusy}
      >
        {play.backToLifeBusy ? "Heading out…" : "Back to the street"}{" "}
        <ArrowRight aria-hidden size={18} />
      </Button>
      {play.backToLifeError && (
        <p role="alert" className="text-destructive">
          {play.backToLifeError.message}
        </p>
      )}
    </section>
  );
}
