import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Info, Minus, Play, Plus } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ammoForms, getWeapon, type AmmoForm, type ShopQuote } from "@/engine";
import { ammoFits, roundWeapons } from "@/engine/skirmish/counter";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import type { Inspect } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import { findCard, eb, packLabel, SPACE } from "./shopViewModel";
import { DepositSlip, Risk, Spend } from "./SwapTicket";

function Fits({
  shop,
  id,
  form,
  other,
}: {
  shop: ShopController;
  id: string;
  form: AmmoForm;
  other: Inspect;
}) {
  if (!shop.kit) return null;
  const weapons = form === "rounds" ? roundWeapons(shop.kit, id) : [];
  if (weapons.length)
    return (
      <div className="swap-fit">
        <ItemThumb kind="weapon" itemId={weapons[0]!} className="swap-gun" />
        <div>
          <strong>{[...new Set(weapons)].map((w) => getWeapon(w).name).join(" · ")}</strong>
          <span>
            <Check size={17} />
            Fits your combat loadout
          </span>
        </div>
      </div>
    );
  const kit = shop.kit;
  const alternative = shop.shelf.find(
    (i) =>
      i.available &&
      !i.pickup &&
      i.kind === "ammunition" &&
      i.itemId !== id &&
      // The comparison opens the new item's default pack.
      ammoForms(i.itemId)[0] === form &&
      ammoFits(kit, i.itemId, form),
  );
  return ammoFits(kit, id, form) ? (
    <p className="swap-cool">
      {form === "grenade" ? "You can throw this by hand." : "Fits your rocket tube."}
    </p>
  ) : (
    <div className="swap-incompatible">
      <p className="swap-warning">Your combat loadout can’t use this ammunition.</p>
      <p>You can keep it for later.{alternative && " Or try a compatible option."}</p>
      {alternative && (
        <button
          type="button"
          className="swap-secondary"
          onClick={(e) => other(alternative, e.currentTarget)}
        >
          Compare {alternative.name} · {eb(alternative.price)} <ArrowRight size={18} />
        </button>
      )}
    </div>
  );
}

type Props = {
  ask: () => void;
  other: Inspect;
  shop: ShopController;
  item: StockedItem;
  quote: ShopQuote;
  reserve: ShopQuote | null;
  repeat: boolean;
  choices: AmmoForm[];
  setForm: (form: AmmoForm) => void;
  most: number;
  setQuantity: (quantity: number) => void;
  pay: (deal: ShopQuote) => Promise<void>;
  demo: { label: string; open: () => void } | null;
  home: { size: string; space: ReturnType<ShopController["spaceFor"]> } | null;
  description: string;
  effect: string | null;
  children: ReactNode;
};

export function SwapReview({
  ask,
  other,
  shop,
  item,
  quote,
  reserve,
  repeat,
  choices,
  setForm,
  most,
  setQuantity,
  pay,
  demo,
  home,
  description,
  effect,
  children,
}: Props) {
  const [holding, setHolding] = useState(false);
  const form = quote.got.form;
  const card = findCard(item.itemId);
  const deal = holding && reserve ? reserve : quote;
  const rabbit = item.itemId === "rabbit";
  const label = deal.hold
    ? "Pay deposit"
    : deal.pickup
      ? "Collect"
      : repeat
        ? "Confirm refill"
        : "Buy";
  const canReserve = reserve && quote.quantity === 1;
  return (
    <section className={"swap-review" + (repeat ? " swap-repeat" : "")}>
      <div className="swap-review-head">
        <ItemThumb kind={item.kind} itemId={item.itemId} large className="swap-review-art" />
        <div>
          <span className="swap-kicker">
            {repeat ? "Repeat purchase" : deal.pickup ? "Pickup" : "Review"}
          </span>
          <DialogTitle className="swap-title">{item.name}</DialogTitle>
          <DialogDescription className="swap-kind">
            {rabbit ? "Wind-up decoy" : (home?.size ?? card?.tags ?? shop.vendor.label)}
          </DialogDescription>
        </div>
      </div>
      <div className="swap-review-main">
        {!deal.hold && (
          <>
            {demo && (
              <button type="button" className="swap-secondary" onClick={demo.open}>
                <Play size={16} />
                {demo.label}
              </button>
            )}
            {!repeat &&
              (form && effect ? (
                <>
                  <p>{effect}</p>
                  <details>
                    <summary>Rules &amp; effects</summary>
                    <p>{description}</p>
                  </details>
                </>
              ) : (
                <>
                  <p>{rabbit ? description : (card?.contract ?? description)}</p>
                  {!rabbit && effect && <p>{effect}</p>}
                </>
              ))}
            {home && (
              <p className={home.space === "fits" ? "swap-cool" : "swap-warning"}>
                {home.space ? SPACE[home.space] : "You need a place of your own for delivery."}
              </p>
            )}
            {!repeat && (
              <button type="button" className="swap-question" onClick={ask}>
                Ask {shop.keeper?.name ?? "the seller"} about this <ArrowRight size={18} />
              </button>
            )}
            {card && (
              <details>
                <summary>Provenance & quirks</summary>
                <p>{card.what}</p>
                <p>{card.origin}</p>
                <p>{card.quirk}</p>
              </details>
            )}
            {form && (
              <>
                {choices.length > 1 && !repeat && (
                  <div className="swap-row">
                    {choices.map((f) => (
                      <button
                        type="button"
                        className="swap-secondary"
                        key={f}
                        aria-pressed={f === form}
                        onClick={() => setForm(f)}
                      >
                        {packLabel(f)}
                      </button>
                    ))}
                  </div>
                )}
                <Fits other={other} shop={shop} id={item.itemId} form={form} />
                <div className="swap-row">
                  <span>
                    {packLabel(form)}
                    {form === "rounds" ? " per pack" : ""}
                  </span>
                  <b>{eb(item.price)}</b>
                </div>
              </>
            )}
            {most > 1 && (
              <div className="swap-row">
                <span>{form === "rounds" ? "Packs" : "Quantity"}</span>
                <div className="swap-count">
                  <button
                    type="button"
                    aria-label="One fewer"
                    disabled={quote.quantity <= 1}
                    onClick={() => setQuantity(quote.quantity - 1)}
                  >
                    <Minus size={20} />
                  </button>
                  <b aria-live="polite">{quote.quantity}</b>
                  <button
                    type="button"
                    aria-label="One more"
                    disabled={quote.quantity >= most}
                    onClick={() => setQuantity(quote.quantity + 1)}
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
            )}
            {(form || quote.quantity > 1) && (
              <div className="swap-row">
                <strong>{quote.what}</strong>
                <strong className="swap-cool">{eb(quote.cost)}</strong>
              </div>
            )}
            {form === "rounds" && (
              <p className="swap-note">Adds rounds to your bag. Reload separately.</p>
            )}
            {deal.pickup && (
              <p>
                {eb(deal.pickup.deposit)} paid · Pick up through day {deal.pickup.until}
              </p>
            )}
            {!!deal.saved && (
              <p className="swap-cool">You talked {eb(deal.saved)} off the price.</p>
            )}
          </>
        )}
        {canReserve && (
          <fieldset>
            <legend className="sr-only">Payment options</legend>
            <label>
              <input
                type="radio"
                name="swap-payment"
                checked={!holding}
                onChange={() => setHolding(false)}
              />{" "}
              Buy now <b>{eb(quote.cost)}</b>
            </label>
            <label>
              <input
                type="radio"
                name="swap-payment"
                checked={holding}
                onChange={() => setHolding(true)}
              />{" "}
              Hold for me <b>{eb(reserve.cost)} down</b>
            </label>
          </fieldset>
        )}
        {deal.hold && (
          <>
            <DepositSlip hold={deal.hold} />
            <p className="swap-note">
              <Info size={18} />
              If you cancel or miss pickup, {shop.keeper?.name ?? "the shop"} keeps the{" "}
              {eb(deal.cost)} deposit.
            </p>
          </>
        )}
        <Risk deal={deal} />
        {shop.message?.tone === "refused" && (
          <p role="alert" className="swap-warning">
            {shop.message.text}
          </p>
        )}
        {children}
      </div>
      <Spend deal={deal}>
        <button
          type="button"
          className="swap-primary"
          aria-label={label + " · " + deal.cost + "eb"}
          disabled={
            shop.busy || deal.after < 0 || (holding && !canReserve) || (!!home && !home.space)
          }
          onClick={() => void pay(deal)}
        >
          {label}
          <span>
            {eb(deal.cost)} <ArrowRight />
          </span>
        </button>
      </Spend>
    </section>
  );
}
