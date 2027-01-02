import { useState } from "react";
import { ArrowLeft, ArrowRight, Backpack, Check, ReceiptText, Tag, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDuration, heldBalance } from "@/engine";
import { ammoFits } from "@/engine/skirmish/counter";
import type { ShopController, ShopMessage } from "../useShop";
import type { Inspect } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import { counterPalette, eb } from "./shopViewModel";

type Receipt = NonNullable<ShopMessage["receipt"]>;

export function SwapReceipt({
  shop,
  ticket,
  inventory,
  delivery,
}: {
  shop: ShopController;
  ticket: Receipt;
  inventory: () => void;
  delivery?: { go: () => void; minutes: number } | undefined;
}) {
  const { deal, preview, refill } = ticket;
  const { form } = deal.got;
  const home = deal.kind === "home";
  const incompatible = form && shop.kit && !ammoFits(shop.kit, deal.itemId, form);
  const close = shop.clearMessage;
  if (refill && !preview)
    return (
      <div className="swap-refilled" role="status">
        <Check /> <strong>Refilled · {deal.what}</strong>
        <span>
          {eb(deal.cost)} paid · {eb(deal.after)} left
        </span>
        <button type="button" onClick={inventory}>
          View inventory
        </button>
        <button type="button" aria-label="Dismiss receipt" onClick={close}>
          <X />
        </button>
      </div>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        data-swap
        data-store={counterPalette(shop.vendor.id)}
        className="counter-sheet swap-receipt"
      >
        <section className="swap-bill">
          <header>
            <ReceiptText size={26} /> {shop.vendor.label} <span>Day {deal.day}</span>
          </header>
          <div className="swap-stamp">
            {preview ? "Sample" : deal.pickup ? "Collected" : "Paid"}
          </div>
          <DialogTitle className="swap-title">{deal.what}</DialogTitle>
          <DialogDescription>
            {preview
              ? "Counter preview · Nothing was charged or saved."
              : home
                ? "Waiting in a box at your door"
                : "Added to your inventory"}
          </DialogDescription>
          <dl>
            {deal.pickup && (
              <>
                <dt>Deposit already paid</dt>
                <dd>{eb(deal.pickup.deposit)}</dd>
              </>
            )}
            {!!deal.saved && (
              <>
                <dt>Haggle savings</dt>
                <dd>{eb(deal.saved)}</dd>
              </>
            )}
            <dt>{preview ? "Sample payment" : "Paid now"}</dt>
            <dd>{eb(deal.cost)}</dd>
            <dt>Time spent</dt>
            <dd>{deal.minutes ? formatDuration(deal.minutes) : "None"}</dd>
            <dt>Wallet after purchase</dt>
            <dd>{eb(deal.after)}</dd>
          </dl>
          <footer>
            {shop.shopper.name}
            <span>{preview ? "Preview" : "Filed in Orders"}</span>
          </footer>
        </section>
        {incompatible ? (
          <p className="swap-warning">Your combat loadout can’t use this ammunition.</p>
        ) : (
          form === "rounds" && <p>Rounds go in your bag. Reload separately.</p>
        )}
        <div className="swap-bill-actions">
          {!preview && home && delivery && (
            <button
              type="button"
              className="swap-secondary"
              onClick={() => {
                close();
                delivery.go();
              }}
            >
              {delivery.minutes ? "Go home · " + formatDuration(delivery.minutes) : "Your place"}
            </button>
          )}
          {!preview && !home && (
            <button type="button" className="swap-secondary" onClick={inventory}>
              <Backpack size={19} />
              View inventory
            </button>
          )}
          <button type="button" className="swap-primary" onClick={close}>
            Keep shopping <ArrowRight />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SwapOrders({
  shop,
  inspect,
  inventory,
}: {
  shop: ShopController;
  inspect: Inspect;
  inventory: () => void;
}) {
  const { hold, orders } = shop;
  const held = shop.shelf.find((i) => i.pickup);
  const [cancel, setCancel] = useState(false);
  return (
    <section className="swap-orders">
      <header>
        <h2 className="swap-title">Orders</h2>
        <button className="swap-secondary" type="button" onClick={inventory}>
          <Backpack size={18} />
          View inventory
        </button>
      </header>
      {hold && (
        <div className="swap-reservation">
          <ItemThumb kind={hold.kind} itemId={hold.itemId} className="swap-thumb" />
          <div>
            <strong>
              <Tag size={18} /> Held at {hold.vendorLabel} · Through day {hold.until}
            </strong>
            <h3>{hold.name}</h3>
            <p>
              {eb(hold.deposit)} down · {eb(heldBalance(hold))} to collect
            </p>
          </div>
          {held ? (
            <button
              className="swap-primary"
              type="button"
              onClick={(e) => inspect(held, e.currentTarget)}
            >
              Review hold <ArrowRight />
            </button>
          ) : cancel ? (
            <div className="swap-links">
              <button type="button" onClick={() => setCancel(false)}>
                Keep hold
              </button>
              <button type="button" disabled={shop.busy} onClick={() => shop.callOffHold(hold)}>
                Give up {eb(hold.deposit)}
              </button>
            </div>
          ) : (
            <button className="swap-secondary" type="button" onClick={() => setCancel(true)}>
              Cancel hold
            </button>
          )}
        </div>
      )}
      <h3>Recent receipts</h3>
      {!orders.length && <p>No receipts at {shop.vendor.label} yet.</p>}
      {orders.map((o) => (
        <article key={o.id}>
          <ItemThumb kind={o.kind} itemId={o.itemId} className="swap-thumb" />
          <div className="swap-order-line">
            <span>
              <ReceiptText size={18} /> {o.day !== null ? "Day " + o.day : "Receipt"}
            </span>
            <p>{o.summary}</p>
          </div>
        </article>
      ))}
    </section>
  );
}

export function SwapBag({ shop, back }: { shop: ShopController; back: () => void }) {
  return (
    <section className="swap-orders">
      <header>
        <h2 className="swap-title">Inventory</h2>
        <button className="swap-secondary" type="button" onClick={back}>
          <ArrowLeft size={18} /> Back to orders
        </button>
      </header>
      {!shop.bag.length && <p>No items in your bag.</p>}
      {shop.bag.map((group) => (
        <section key={group.kind}>
          <h3>{group.label}</h3>
          {group.lines.map((line) => {
            const weapon = shop.reloadable.find((w) => w.row.id === line.id);
            return (
              <article key={line.id}>
                <ItemThumb kind={group.kind} itemId={line.itemId} className="swap-thumb" />
                <p>
                  {line.name} {line.detail && <small>{line.detail}</small>}
                </p>
                <b>× {line.quantity}</b>
                {weapon && (
                  <button
                    type="button"
                    className="swap-secondary"
                    disabled={shop.busy}
                    aria-label={"Reload " + line.name}
                    onClick={() => shop.reload(weapon.row.id)}
                  >
                    Reload
                  </button>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </section>
  );
}
