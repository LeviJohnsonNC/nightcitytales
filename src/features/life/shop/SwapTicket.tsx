import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Clock3, Rabbit, Tag, Wallet } from "lucide-react";
import {
  formatDuration,
  getFaction,
  heldBalance,
  type FactionId,
  type Hold,
  type ShopQuote,
} from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import { ItemThumb } from "./ItemThumb";

export const eb = (amount: number) => amount.toLocaleString("en-US") + " eb";
export const visitTime = (deal: ShopQuote) =>
  deal.minutes ? "+" + formatDuration(deal.minutes) : deal.hold ? "No time spent" : "Visit paid";

export function Spend({ deal, children }: { deal: ShopQuote; children: ReactNode }) {
  return (
    <div className="swap-spend">
      <div>
        <span>
          <Clock3 size={17} />
          {visitTime(deal)}
        </span>
        <span className={deal.after < 0 ? "swap-warning" : ""}>
          {eb(Math.abs(deal.after))} {deal.after < 0 ? "short" : "left"}
        </span>
      </div>
      {children}
    </div>
  );
}

export function Risk({ deal }: { deal: ShopQuote }) {
  return deal.hot ? (
    <p className="swap-warning">
      {getFaction(deal.hot as FactionId).name} will hear who bought it.
    </p>
  ) : null;
}

/** The number is a visual shorthand only. Payments always use the whole ledger identity. */
export function claimNumber(hold: Hold) {
  const digits = hold.receiptId?.replace(/\D/g, "");
  return (digits || String(hold.day)).slice(-3).padStart(3, "0");
}

function Parcel({ name, number }: { name: string; number: string }) {
  // Keep ink and illustration on the same square canvas at every viewport size.
  const handle = Array.from(name.toUpperCase());
  const label = handle.length > 12 ? handle.slice(0, 11).join("") + "…" : handle.join("");
  return (
    <div className="swap-parcel">
      <img
        src="/images/swap/parcel.webp"
        alt="Rabbit boxed up with a hand-lettered tag on the winding key"
      />
      <svg viewBox="0 0 1254 1254" aria-hidden="true" className="swap-ink">
        <g transform="translate(948 883) skewX(-12) rotate(-2)" textAnchor="middle">
          <text textLength={Math.min(192, handle.length * 50)} lengthAdjust="spacingAndGlyphs">
            {label}
          </text>
          <path d="M-96 10 Q-27 7 89 12 M-82 111 Q-32 105 84 109" />
          <text y="99" textLength="155" lengthAdjust="spacingAndGlyphs">
            {number}
          </text>
        </g>
      </svg>
    </div>
  );
}

export function DepositSlip({ hold }: { hold: Hold }) {
  return (
    <div className="swap-paper swap-terms">
      <div className="swap-letterhead">
        <Rabbit />
        {hold.vendorLabel}
        <b>Hold terms</b>
      </div>
      <p>
        Deposit today <strong>{eb(hold.deposit)}</strong>
      </p>
      <p>
        Due at pickup <strong>{eb(heldBalance(hold))}</strong>
      </p>
      <p className="swap-total">
        Total price <strong>{eb(hold.price)}</strong>
      </p>
      <p>
        Pick up by the end of <mark>Day {hold.until}</mark>
      </p>
    </div>
  );
}

export function SwapPickup({
  shop,
  item,
  back,
}: {
  shop: ShopController;
  item: StockedItem;
  back: () => void;
}) {
  const [cancel, setCancel] = useState(false);
  const deal = shop.payment.quote(item);
  const hold = deal.pickup;
  if (!hold) return null;
  const number = claimNumber(hold);
  const name = shop.shopper.name;
  const keeper = shop.keeper?.name;
  const rabbit = item.itemId === "rabbit";
  return (
    <section className="swap-pickup">
      <div className="swap-box">
        {rabbit ? (
          <Parcel name={name} number={number} />
        ) : (
          <ItemThumb kind={item.kind} itemId={item.itemId} large className="swap-held-art" />
        )}
        <button type="button" className="swap-back swap-secondary" onClick={back}>
          <ArrowLeft size={18} /> Back to {shop.vendor.label}
        </button>
        <div className="swap-box-caption">
          <span className="swap-kicker">
            <Tag size={17} />
            Ready for pickup
          </span>
          <h2 className="swap-title">{item.name}</h2>
          <p>
            {keeper && <b>{keeper}</b>}
            {keeper && rabbit
              ? "“Even saved you the box.”"
              : "“Right where I put it. Still got the tag on.”"}
          </p>
        </div>
      </div>
      <div className="swap-collection">
        <div className="swap-paper">
          <div className="swap-letterhead">
            <Rabbit />
            {shop.vendor.label}
            <b>
              No. {number}
              <small>Claim check</small>
            </b>
          </div>
          <p className="swap-date">
            Issued day {hold.day}
            <span>Today · Day {shop.day}</span>
          </p>
          <div className="swap-name">
            Held for <strong>{name}</strong>
            <span>Deposit paid</span>
          </div>
          <p>
            1 × {hold.name}
            <strong>{eb(hold.price)}</strong>
          </p>
          <p>
            Deposit <strong>−{eb(hold.deposit)}</strong>
          </p>
          <p className="swap-total">
            Balance due<strong>{eb(deal.cost)}</strong>
          </p>
          <p>
            Pick up by the end of <mark>Day {hold.until}</mark>
          </p>
          <div className="swap-sign">
            <i aria-hidden="true" />
            {keeper && <span>– {keeper}</span>}
          </div>
        </div>
        <div className="swap-account">
          <p>
            <Wallet size={19} />
            Cash after pickup{" "}
            <strong className={deal.after < 0 ? "swap-warning" : ""}>
              {deal.after < 0 ? eb(-deal.after) + " short" : eb(deal.after)}
            </strong>
          </p>
          <p>
            <Clock3 size={19} />
            Time at the counter <strong>{visitTime(deal)}</strong>
          </p>
        </div>
        <Risk deal={deal} />
        {cancel ? (
          <div className="swap-cancel" role="group" aria-label="Cancel this hold">
            <p>You’ll lose your {eb(hold.deposit)} deposit.</p>
            <button type="button" className="swap-secondary" onClick={() => setCancel(false)}>
              Keep hold
            </button>
            <button
              type="button"
              className="swap-secondary"
              disabled={shop.busy}
              onClick={() => shop.callOffHold(hold)}
            >
              Give up {item.name}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="swap-primary"
              disabled={shop.busy || !item.available || deal.after < 0}
              onClick={() => void shop.payment.submit(deal)}
            >
              Pay {eb(deal.cost)} & collect <ArrowRight />
            </button>
            <p>{keeper ?? "The shop"} keeps the deposit if you cancel or miss pickup.</p>
            <div className="swap-links">
              <button type="button" onClick={back}>
                <ArrowLeft size={16} />
                Keep browsing
              </button>
              <button type="button" disabled={shop.busy} onClick={() => setCancel(true)}>
                Cancel hold
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
