import { useState } from "react";
import {
  Banknote,
  Check,
  ChevronRight,
  MessagesSquare,
  Radio,
  UserRoundSearch,
} from "lucide-react";
import { canAsk, formatDuration, getSkill, HOOK_ASKS, hookAskSpec, type HookAsk } from "@/engine";
import { Button } from "@/components/ui/button";
import type { LifeHook } from "./hookOffer";
import { DoorArt } from "@/features/opening/DoorArt";
import { NpcText } from "@/features/cast/NpcText";
import "./work-offer.css";

const approaches = {
  pay: {
    title: "Ask for a higher fee",
    hint: "A refusal could sour the relationship.",
    success: "The client raised the fee.",
    refusal: "The client held firm.",
    Icon: Banknote,
  },
  patron: {
    title: "Ask who’s paying",
    hint: "Press for a name. It could cost you goodwill.",
    success: "The client named the employer.",
    refusal: "The client kept the name private.",
    Icon: UserRoundSearch,
  },
  risk: {
    title: "Ask around quietly",
    hint: "Work your contacts without involving the client.",
    refusal: "Your contacts had no leads.",
    Icon: MessagesSquare,
  },
};

type Props = {
  hook: LifeHook;
  busy: boolean;
  onAccept: () => void;
  onPass: (reason: string) => void;
  onAsk: (ask: HookAsk) => void;
};

function NewsReport() {
  return (
    <div className="lucy-report">
      <div className="lucy-story">
        <p className="lucy-kicker">
          <Radio aria-hidden="true" size={18} /> Net 54 Crimewatchers
        </p>
        <h3 id="lucy-title">Lucy Rhinemeyer is missing</h3>
        <p>
          A nursing student, and the seventh person to disappear near the university in five weeks.
        </p>
      </div>
      <div className="lucy-photo">
        <img
          src="/images/missions/evergreen-desk-1440.webp"
          srcSet="/images/missions/evergreen-desk-720.webp 720w, /images/missions/evergreen-desk-1440.webp 1440w"
          sizes="(max-width: 600px) 720px, 1080px"
          width={1440}
          height={480}
          loading="lazy"
          alt="Lucy’s student photo on the Net 54 broadcast"
        />
      </div>
    </div>
  );
}

const fee = (amount: number) => amount.toLocaleString("en-CA") + " eb";

/** One contact, one amount, and the same offer throughout the conversation.
 * Keep the pitch and broadcast available when it is the player's turn to roll. */
export function WorkOffer({
  report,
  pending,
  short,
  ...actions
}: Props & {
  report: boolean;
  pending: boolean;
  short: boolean;
}) {
  const { terms, offer } = actions.hook;
  const raised = terms.payout > terms.basePayout;
  const free = !terms.basePayout;
  const recap = pending || short;
  const pitch = (
    <p className="offer-pitch">
      <NpcText text={offer.pitch} />
    </p>
  );
  return (
    <section className="work-offer" aria-label={free ? "A personal request" : "Job offer"}>
      <div className="job-speaker">
        <DoorArt door={{ choice: "take_work", person: { name: offer.brokerName } }} />
        <span>
          <strong>{offer.brokerName}</strong>
          {short && !pending ? (
            <>
              <NpcText text={offer.ask} />
              {!free && " · "}
            </>
          ) : free ? (
            "A personal favor"
          ) : raised ? (
            "Negotiated fee"
          ) : (
            "Offered fee"
          )}
          {!free && (
            <>
              {" "}
              <b className="offer-price">
                {short && !pending && raised && "Raised to "}
                {fee(terms.payout)}
              </b>
            </>
          )}
        </span>
      </div>
      {!recap && pitch}
      <div className="offer-actions">
        {!pending && <OfferDecisions {...actions} compact />}
        <details className="lucy-disclosure">
          <summary>
            {report ? "News & pitch" : free ? "About the request" : "Offer details"}
          </summary>
          {report && <NewsReport />}
          {recap && pitch}
          <p>{offer.brokerLine}</p>
          {!recap && (
            <p>
              <NpcText text={offer.ask} />
            </p>
          )}
          {raised && <p>Originally {fee(terms.basePayout)}</p>}
        </details>
      </div>
    </section>
  );
}

/** The first night already has its own disclosure, so the questions
 * open directly inside that one. */
export function OfferDecisions({
  hook,
  busy,
  onAccept,
  onPass,
  onAsk,
  compact = false,
}: Props & { compact?: boolean }) {
  const [reading, setReading] = useState(false);
  const [passing, setPassing] = useState(false);
  const [reason, setReason] = useState("");
  const { terms, offer } = hook;
  const free = !terms.basePayout;
  const questions = (
    <section aria-labelledby="lucy-options">
      <h2 id="lucy-options">Before you decide</h2>
      <ul className="lucy-asks">
        {HOOK_ASKS.map((ask) => {
          if (ask === "patron" && offer.introduced) return null;
          const { title, hint, Icon, refusal } = approaches[ask];
          const { skillId, minutes } = hookAskSpec(ask);
          const available = canAsk(terms, ask, offer);
          let result = refusal;
          if (terms.learned.includes(ask)) {
            result =
              ask === "risk"
                ? offer.opposition
                : ask === "patron"
                  ? `${offer.patronName} · ${offer.patronOrg}`
                  : approaches.pay.success;
          }
          return (
            <li key={ask}>
              {available ? (
                <button type="button" disabled={busy} onClick={() => onAsk(ask)}>
                  <Icon size={18} aria-hidden="true" />
                  <strong>{title}</strong>
                  <ChevronRight size={16} aria-hidden="true" />
                  <span>{hint}</span>
                  <small>
                    {getSkill(skillId).name} · {formatDuration(minutes)}
                  </small>
                </button>
              ) : (
                <div className="lucy-answer">
                  <Check size={18} aria-hidden="true" />
                  <strong>{title}</strong>
                  <span>{result}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
  return (
    <>
      <div className="lucy-decisions">
        <Button disabled={busy} onClick={onAccept}>
          {free ? "I’ll be there" : "Take the job"}
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          aria-expanded={passing}
          onClick={() => setPassing(!passing)}
        >
          {free ? "Not this time" : "Pass on this offer"}
        </Button>
      </div>
      {passing && (
        <form
          className="lucy-pass"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) onPass(reason.trim() || "Not this one.");
          }}
        >
          <label>
            Reason for passing (optional)
            <input value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button variant="outline" disabled={busy} type="submit">
            {free ? "Tell them to go without me" : "Decline and return to Life"}
          </Button>
        </form>
      )}

      {!free &&
        (compact ? (
          <details className="lucy-disclosure">
            <summary>{terms.asked.length ? "Questions" : "Negotiate or ask around"}</summary>
            {questions}
          </details>
        ) : (
          <>
            {questions}
            <details className="lucy-disclosure" onToggle={(e) => setReading(e.currentTarget.open)}>
              <summary>News report</summary>
              {reading && <NewsReport />}
            </details>
          </>
        ))}
    </>
  );
}
