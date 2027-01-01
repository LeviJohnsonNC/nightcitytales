import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { shopGreeting } from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import { worthInAFight } from "@/features/skirmish/worthInAFight";
import { TalkAcross, type Talk } from "../TalkAcross";
import type { ShopController } from "../useShop";
import type { Inspect } from "./CounterTop";
import { eb, findCard, itemLine, printedText, shortLine } from "./shopViewModel";

type Props = {
  shop: ShopController;
  item: StockedItem;
  talk: Talk | undefined;
  tips: ReactNode;
  inspect: Inspect;
  leave: () => void;
};

function pitch(shop: ShopController, item: StockedItem) {
  const card = findCard(item.itemId);
  if (!shop.keeper) return card?.contract ?? shortLine(item);
  if (item.itemId === "rabbit")
    return "“Gunner’s got your friend pinned? Wind her up. For one second every eye in the room’s on her.”";
  if (card) return card.what;
  if (item.kind === "ammunition")
    return "“Before you spend anything, tell me what you’re shooting. Rounds do you no good if they don’t fit.”";
  if (item.itemId === "tech_bag")
    return "“Every tool gets a pocket. Even the ones you’re going to swear you left at home.”";
  return printedText(item.kind, item.itemId) ?? shortLine(item);
}

export function SwapTalk({ shop, item, talk, tips, inspect, leave }: Props) {
  const [page, show] = useState<"start" | "other" | "tips" | "room">("start");
  const panel = useRef<HTMLElement>(null);
  const speaker = shop.keeper?.name ?? "The seller";
  const rabbit = item.itemId === "rabbit";
  const others = shop.shelf
    .filter(
      (i) =>
        i.available &&
        !i.pickup &&
        i.itemId !== item.itemId &&
        (rabbit
          ? ["smoke_ammo", "grapple_gun"].includes(i.itemId)
          : i.kind === item.kind && i.price < item.price),
    )
    .sort((a, b) => a.price - b.price)
    .slice(0, 3);
  const back = page !== "start";
  useEffect(() => {
    // Focus after the item review has given focus back to the counter.
    const id = requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, []);
  const lines = shop.vendor.scene.filter(
    (line) => !shop.vendor.keeper || shop.keeper || !line.includes(shop.vendor.keeper.name),
  );
  return (
    <section
      ref={panel}
      className="counter-feature swap-dialogue"
      aria-label={"Talk to " + speaker}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (back) show("start");
          else leave();
        }
      }}
    >
      <header>
        <h3>
          {speaker} <span>About {item.name}</span>
        </h3>
        <button type="button" aria-label="Close conversation" onClick={leave}>
          <X />
        </button>
      </header>
      <div className="swap-conversation">
        {!back && !talk?.last && (
          <>
            <p className="swap-speech">{pitch(shop, item)}</p>
            {rabbit && shop.keeper && <em>He slides his coffee out of reach.</em>}
            {!rabbit && (
              <em>
                {findCard(item.itemId)?.contract ??
                  worthInAFight(item.itemId) ??
                  itemLine(item, shop)}
              </em>
            )}
          </>
        )}
        {back && (
          <button type="button" onClick={() => show("start")}>
            ← Back to {item.name}
          </button>
        )}
        {page === "other" && (
          <>
            <p>
              {rabbit
                ? "“These won’t break a pin. They’ll help you stay out of one.”"
                : "Cheaper options on this shelf"}
            </p>
            {others.map((i) => (
              <button
                className="swap-option"
                type="button"
                key={i.itemId}
                onClick={(e) => inspect(i, e.currentTarget)}
              >
                <ChevronRight />
                <span>
                  {i.name} · {eb(i.price)}
                  <small>
                    {rabbit
                      ? i.itemId === "smoke_ammo"
                        ? "Screen a sightline"
                        : "Move yourself only"
                      : itemLine(i, shop)}
                  </small>
                </span>
              </button>
            ))}
          </>
        )}
        {page === "tips" && <div className="swap-tips">{tips}</div>}
        {page === "room" && (
          <div className="swap-surroundings">
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {shop.keeper && <p>{shop.keeper.who}</p>}
            <em>
              {shopGreeting({
                knowsYou: shop.knowsYou,
                backRoomOpen:
                  shop.knowsYou && !shop.backRoomClosed && shop.vendor.backRoom.length > 0,
              })}
            </em>
          </div>
        )}
        {!back && (
          <div className="swap-questions">
            {rabbit && (
              <button type="button" onClick={(e) => inspect(item, e.currentTarget, "demo")}>
                <ChevronRight />
                Show me how she works.
              </button>
            )}
            {others.length > 0 && (
              <button type="button" onClick={() => show("other")}>
                <ChevronRight />
                {rabbit ? "What else gets me out?" : "Got anything cheaper?"}
              </button>
            )}
            <button type="button" onClick={() => show("tips")}>
              <ChevronRight />
              Keep an eye out for…{shop.word.length > 0 && <b>{shop.word.length} tips</b>}
            </button>
            <button type="button" onClick={() => show("room")}>
              <ChevronRight />
              Tell me about this place.
            </button>
          </div>
        )}
        {talk && (
          <div className="swap-say" aria-live="polite">
            <TalkAcross
              talk={{
                ...talk,
                onSay: async (text) => {
                  show("start");
                  return talk.onSay(text, shop.vendor.id);
                },
              }}
              label={"Say something to " + speaker}
              ask={"Say something to " + speaker + "…"}
            />
            {!talk.waitingOnRoll && (
              <small>Quick questions are free · Sending uses 1 Life turn</small>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
