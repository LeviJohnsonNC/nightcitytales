import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  LockKeyhole,
  Plus,
  Search,
  X,
} from "lucide-react";
import { CYBERWARE } from "@/engine/catalog";
import { BODY_PARTS, chromeFor } from "@/engine/firstChrome";
import { previewCyberware } from "@/engine/cyberwarePreview";
import { Build, Catalog, Tray } from "./Catalog";
import { Estimate } from "./Estimate";
import { Fit, Sockets } from "./Fit";
import { Review } from "./Review";
import { Scan } from "./Scan";
import { Vitals, Forecast } from "./Vitals";
import { itemName, price, selectedBase, type StudioProps, type Choice, type Strip } from "./model";
import "./studio.css";

const firstNight = BODY_PARTS.flatMap((part) => chromeFor(part.id));
type Panel = "catalog" | "estimate" | "build" | "review";

/** A choice is local until an explicit handoff to the chair or clinic. */
export default function Studio(studio: StudioProps) {
  const { room, mode } = studio;
  const creation = mode === "creation";
  const [choice, select] = useState(studio.initial);
  const [goal, setGoal] = useState<Choice>();
  const [peek, setPeek] = useState(false);
  const [loss, setLoss] = useState<number>();
  const [panel, open] = useState<Panel>();
  const [filter, setFilter] = useState<string | null>(null);
  const [message, say] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const catalog = creation ? firstNight : CYBERWARE;
  const get = useMemo(() => {
    const preferred = selectedBase(choice);
    const plans = new Map<string, ReturnType<typeof previewCyberware>>();
    return (id: string) => {
      const cached = plans.get(id);
      if (cached) return cached;
      const view = previewCyberware(room, id, preferred);
      plans.set(id, view);
      return view;
    };
  }, [room, choice]);
  const plan = get(choice.itemId);
  const { item, forecast, reason, short } = plan;
  const quote = studio.mode === "life" ? studio.quote(choice) : null;
  const current = studio.mode !== "creation" && studio.pin.current;
  const pinned = current && current.itemId === choice.itemId;
  const next = plan.needsBase && plan.next;
  const separate = next && (!creation || plan.graft?.short);
  const blocked = !!reason || (!!plan.chip && !next);
  const close = () => open(undefined);
  const browse = () => {
    setFilter(null);
    open("catalog");
  };

  function reset() {
    setLoss(undefined);
    setPeek(false);
    say("");
    if (studio.mode === "life") studio.clearMessage();
    if (pane.current) pane.current.scrollTop = 0;
  }
  function choose(value: Choice, track?: Choice) {
    reset();
    close();
    select(value);
    setGoal(track);
    top.current?.scrollIntoView({ block: "start" });
  }
  function pick(itemId: string) {
    choose({ ...choice, itemId });
  }
  function preview(itemId: string) {
    choose({ ...choice, itemId }, goal ?? choice);
  }
  function chooseBase(base: Strip) {
    reset();
    select({ ...choice, foundationId: base.id });
  }
  function done() {
    close();
    if (studio.mode === "life" && pinned) studio.pin.save(null);
    if (goal) {
      select(goal);
      setGoal(undefined);
    }
    setLoss(undefined);
    if (pane.current) pane.current.scrollTop = 0;
  }

  function action() {
    if (blocked)
      return (
        <button type="button" className="cw-primary cw-other" onClick={browse}>
          <Search />
          Find another implant
        </button>
      );
    if (studio.mode === "sheet" && plan.chip && next)
      return (
        <button type="button" className="cw-primary cw-other" onClick={() => preview(next.item.id)}>
          Preview {next.item.name}
          <ArrowRight />
        </button>
      );
    if (studio.mode === "sheet") {
      return (
        <button
          type="button"
          className="cw-primary"
          onClick={() => {
            if (!pinned) studio.pin.save(choice);
            open("estimate");
          }}
        >
          {pinned ? (
            <>
              View estimate <BookmarkCheck />
            </>
          ) : (
            <>
              {current ? "Replace clinic pin" : "Pin for clinic"} <Bookmark />
            </>
          )}
        </button>
      );
    }
    if (separate && next)
      return (
        <button type="button" className="cw-primary cw-other" onClick={() => preview(next.item.id)}>
          Preview {next.item.name}
          <ArrowRight />
        </button>
      );
    if (studio.mode === "creation") {
      const unsafe = !!forecast?.riskChance;
      return (
        <button
          type="button"
          className="cw-primary"
          disabled={!!short || unsafe}
          onClick={() => {
            const why = studio.put(choice);
            if (!why) done();
            say(why ?? item.name + " added to your build.");
          }}
        >
          {unsafe ? (
            "Not enough Humanity"
          ) : short ? (
            price(short) + " short"
          ) : (
            <>
              {plan.added.length > 1 ? "Add set" : "Add"} · {price(plan.cost)} <Plus />
            </>
          )}
        </button>
      );
    }
    if (!studio.here && studio.directions) return studio.directions;
    return (
      <button
        type="button"
        className="cw-primary"
        disabled={studio.busy || !quote?.available}
        onClick={() => {
          studio.clearMessage();
          open("review");
        }}
      >
        {studio.busy ? (
          "On the table…"
        ) : quote?.available ? (
          <>
            Review install · {price(quote.cost)}
            <ArrowRight />
          </>
        ) : (
          <>
            <LockKeyhole /> {short ? price(short) + " short" : "Unavailable"}
          </>
        )}
      </button>
    );
  }

  function helper() {
    if (blocked) return plan.chip ? "Chips are listed for reference." : "No changes made.";
    if (studio.mode === "sheet")
      return plan.chip
        ? "Reference only."
        : short
          ? price(short) + " short for the set. You can still pin it."
          : "Preview only. No charge or surgery.";
    if (separate && next)
      return (
        "First step · " +
        price(next.cost) +
        (short ? " · " + price(short) + " short for the set" : "")
      );
    if (studio.mode === "creation") return price(plan.reserved) + " reserved for essential gear.";
    if (quote?.reason) return quote.reason;
    if (quote?.steady && forecast?.worst.loss)
      return quote.steady + " · Lighter of two rolls per piece.";
    return studio.passesHook
      ? "Going under passes on the current job."
      : "Review the time and cost before surgery.";
  }
  const controls = {
    studio,
    plan,
    preview,
    chooseBase,
    before: peek,
    browse: () => {
      setFilter(item.category);
      open("catalog");
    },
  };
  const shop = { get, pick, catalog, creation };
  const result = studio.mode === "life" ? studio.message : message;
  return (
    <div className="cw cw-studio" ref={top} data-mode={mode}>
      <div className="cw-content">
        <Vitals studio={studio} plan={plan} loss={loss} peek={peek} />
        <div className="cw-main">
          <Scan studio={studio} plan={plan} peek={peek} setPeek={setPeek} />
          <div className="cw-inspector">
            <div className="cw-reading" ref={pane}>
              {goal && (
                <button type="button" className="cw-link cw-goal" onClick={() => choose(goal)}>
                  <ArrowLeft />
                  For {itemName(goal.itemId)}
                </button>
              )}
              <Sockets {...controls} />
              {loss !== undefined && forecast ? (
                <Forecast
                  plan={plan}
                  name={studio.who.name}
                  loss={loss}
                  choose={setLoss}
                  back={() => setLoss(undefined)}
                />
              ) : (
                <Fit {...controls} odds={() => setLoss(forecast?.likely.loss)} />
              )}
              {mode === "life" && pinned && (
                <div className="cw-booked">
                  <BookmarkCheck />
                  Pinned for clinic
                  <button type="button" onClick={() => studio.pin.save(null)}>
                    Unpin
                  </button>
                </div>
              )}
              {mode === "life" && plan.chip && !blocked && (
                <small>Only the supporting hardware can be installed here.</small>
              )}
            </div>
            <div className="cw-actions">
              {action()}
              <small>{helper()}</small>
            </div>
          </div>
          <Tray
            {...shop}
            itemId={choice.itemId}
            browse={browse}
            manage={creation ? () => open("build") : undefined}
          />
        </div>
        {mode === "sheet" && (
          <div className="cw-return">
            <button type="button" className="cw-link" onClick={studio.leave}>
              <ArrowLeft />
              Installed cyberware
            </button>
            {current && !pinned && (
              <button type="button" className="cw-link" onClick={() => choose(current)}>
                <Bookmark />
                {itemName(current.itemId)}
              </button>
            )}
          </div>
        )}
        {result && panel !== "review" && (
          <div role="status" className="cw-result">
            <Check />
            {result}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => (studio.mode === "life" ? studio.clearMessage() : say(""))}
            >
              <X />
            </button>
          </div>
        )}
      </div>
      {panel === "catalog" && <Catalog {...shop} close={close} filter={filter} />}
      {panel === "build" && studio.mode === "creation" && (
        <Build studio={studio} close={close} preview={pick} />
      )}
      {panel === "estimate" && studio.mode === "sheet" && (
        <Estimate studio={studio} plan={plan} close={close} />
      )}
      {panel === "review" && studio.mode === "life" && quote && (
        <Review
          studio={studio}
          choice={choice}
          plan={plan}
          quote={quote}
          close={close}
          success={done}
        />
      )}
    </div>
  );
}
