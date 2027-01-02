import { useRef, useState } from "react";
import { ArrowRight, Check, ReceiptText, Scale } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getVendor, RESALE_WEEKS, type SaleQuote } from "@/engine";
import type { ShopController } from "../useShop";
import { ItemThumb } from "./ItemThumb";
import { eb } from "./shopViewModel";
import "./sale-desk.css";

export function SaleDesk({ shop }: { shop: ShopController }) {
  const [review, setReview] = useState<{ deal: SaleQuote; story: string | null } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const swap = shop.vendor.id === "street@k3";
  const pawn = shop.vendor.id === "gun_shop@e7";
  const history = pawn ? shop.orders.filter((order) => order.type === "sold") : [];

  return (
    <section className="sale-desk" data-desk={swap ? "swap" : pawn ? "pawn" : undefined}>
      <header className="sale-desk-heading">
        <Scale aria-hidden size={24} />
        <div>
          <h3 tabIndex={-1} ref={title}>
            {swap ? "On the workbench" : pawn ? "Across the glass" : "Sell from your bag"}
          </h3>
          {swap && <p>The Swap pays extra for unusual finds and buys everyday gear.</p>}
          {pawn && (
            <p>Dragon’s Tooth pays extra for weapons and also appraises armor and unusual finds.</p>
          )}
        </div>
      </header>
      {shop.offers.length ? (
        <ul className="sale-list">
          {shop.offers.map(({ row, name, kind, price }) => (
            <li key={row.id}>
              <ItemThumb kind={kind} itemId={row.item_id} className="sale-thumb" />
              <div>
                <strong>{name}</strong>
                <p>
                  {row.quantity} carried{row.equipped ? " · Equipped" : ""}
                </p>
              </div>
              <button
                type="button"
                className="sale-action"
                aria-label={`Sell · ${eb(price)} · ${name}`}
                disabled={shop.busy}
                onClick={(event) => {
                  const deal = shop.quoteSale(row);
                  if (!deal) return;
                  opener.current = event.currentTarget;
                  setReview({ deal, story: shop.recordOf(row, name) });
                }}
              >
                Sell · {eb(price)} <ArrowRight aria-hidden size={17} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing in your bag matches what this counter buys.</p>
      )}

      {history.length > 0 && (
        <details className="sale-history">
          <summary>Recent sales</summary>
          <ul>
            {history.map((order) => (
              <li key={order.id}>
                {order.day !== null && <span>Day {order.day} · </span>}
                {order.summary}
              </li>
            ))}
          </ul>
        </details>
      )}

      <Dialog open={review !== null} onOpenChange={(open) => !open && setReview(null)}>
        <DialogContent
          data-desk={swap ? "swap" : pawn ? "pawn" : undefined}
          className="sale-paper"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = opener.current?.isConnected ? opener.current : title.current;
            target?.focus({ preventScroll: true });
          }}
        >
          {review && (
            <>
              <header className="sale-paper-title">
                <Scale aria-hidden size={30} />
                <div>
                  <p>{shop.vendor.label}</p>
                  <DialogTitle>{pawn ? "Pawn appraisal" : "Review sale"}</DialogTitle>
                  <DialogDescription>Sell one {review.deal.name}.</DialogDescription>
                </div>
              </header>
              <div className="sale-deal">
                <ItemThumb
                  kind={review.deal.kind}
                  itemId={review.deal.itemId}
                  className="sale-photo"
                />
                <div className="sale-detail">
                  <h3>{review.deal.name}</h3>
                  <dl className="sale-totals">
                    <div className="sale-amount">
                      <dt>You receive</dt>
                      <dd>{eb(review.deal.price)}</dd>
                    </div>
                    <div>
                      <dt>Left in your bag</dt>
                      <dd>{review.deal.row.quantity - 1}</dd>
                    </div>
                    <div>
                      <dt>Wallet after sale</dt>
                      <dd>{eb(review.deal.after)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
              {review.deal.row.equipped && (
                <p className="sale-warning" role="note">
                  {review.deal.row.quantity === 1
                    ? "This is equipped. Selling it takes it out of your loadout."
                    : "This stack is equipped. The remaining stack stays equipped."}
                </p>
              )}
              {review.story && <p className="sale-item-history">{review.story}</p>}
              {review.deal.resale && (
                <p>This find goes back on the shelf for up to {RESALE_WEEKS} stock weeks.</p>
              )}
              <footer>
                <button type="button" className="sale-quiet" onClick={() => setReview(null)}>
                  Keep it
                </button>
                <button
                  type="button"
                  className="sale-action"
                  disabled={shop.busy}
                  onClick={() => {
                    setReview(null);
                    void shop.sell(review.deal);
                  }}
                >
                  Confirm sale <ArrowRight aria-hidden size={17} />
                </button>
              </footer>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function SaleReceipt({ shop }: { shop: ShopController }) {
  const ticket = shop.message?.saleReceipt;
  if (!ticket) return null;
  const { deal, preview } = ticket;
  const vendor = getVendor(deal.vendorId);
  const pawn = vendor.id === "gun_shop@e7";
  return (
    <Dialog open onOpenChange={(open) => !open && shop.clearMessage()}>
      <DialogContent data-desk={pawn ? "pawn" : "swap"} className="sale-paper sale-receipt">
        <section className="sale-ticket">
          <header className="sale-ticket-head">
            <ReceiptText aria-hidden size={25} />
            <span>{vendor.label}</span>
            <span>Day {deal.day}</span>
          </header>
          <div className="sale-deal">
            <ItemThumb kind={deal.kind} itemId={deal.itemId} className="sale-photo" />
            <div className="sale-detail">
              <span className="sale-stamp">
                <Check size={18} aria-hidden /> {preview ? "Sample" : "Paid out"}
              </span>
              <DialogTitle>
                {preview ? "Sample sale receipt" : "Sold"} · {deal.name}
              </DialogTitle>
              <DialogDescription>
                {preview ? "Counter preview · Nothing was saved." : "One removed from your bag."}
              </DialogDescription>
              <dl className="sale-totals">
                <div className="sale-amount">
                  <dt>{preview ? "Sample payment" : "Cash received"}</dt>
                  <dd>{eb(deal.price)}</dd>
                </div>
                <div>
                  <dt>Wallet after sale</dt>
                  <dd>{eb(deal.after)}</dd>
                </div>
              </dl>
            </div>
          </div>
          {!preview && deal.resale && (
            <p className="sale-return">
              Back on the shelf with the <strong>Previously sold</strong> tag.
            </p>
          )}
        </section>
        <footer>
          <button type="button" className="sale-action" onClick={shop.clearMessage}>
            Keep shopping <ArrowRight aria-hidden size={17} />
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
