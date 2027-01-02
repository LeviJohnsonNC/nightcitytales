import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { ammoForms, shopGreeting, turnMinutes } from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import { ammoFits } from "@/engine/skirmish/counter";
import { worthInAFight } from "@/features/skirmish/worthInAFight";
import { ItemThumb } from "./ItemThumb";
import { TalkAcross, type Talk } from "../TalkAcross";
import type { ShopController } from "../useShop";
import type { Inspect } from "./CounterTop";
import { eb, findCard, homeCollection, itemLine, printedText, shortLine } from "./shopViewModel";

type Props = {
  shop: ShopController;
  item: StockedItem | undefined;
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
  if (item.itemId === "marrows_mug")
    return "“If you take it home, put it somewhere quiet. Hasn’t had a quiet morning in years.”";
  if (item.itemId === "tech_bag")
    return "“Every tool gets a pocket. Even the ones you’re going to swear you left at home.”";
  return printedText(item.kind, item.itemId) ?? shortLine(item);
}

const NEEDS = {
  exit: { label: "Get out of trouble", items: ["rabbit", "smoke_ammo", "grapple_gun"] },
  ammo: { label: "Ammo I can use", items: [] },
  home: { label: "Something for home", items: [] },
  weapon: { label: "Weapons in my budget", items: [] },
  armor: { label: "Armor in my budget", items: [] },
  gear: { label: "Everyday gear in my budget", items: [] },
} as const;
type Need = keyof typeof NEEDS;

function recommendations(shop: ShopController, need: Need) {
  return shop.shelf
    .filter((i) => {
      if (!i.available || i.pickup) return false;
      if (need === "exit") return NEEDS.exit.items.some((id) => id === i.itemId);
      if (need === "home") return i.kind === "home";
      if (need === "weapon") return i.kind === "weapon" && i.affordable;
      if (need === "armor") return i.kind === "armor" && i.affordable;
      if (need === "gear") return i.kind === "gear" && i.affordable;
      const kit = shop.kit;
      const form = i.kind === "ammunition" ? ammoForms(i.itemId)[0] : undefined;
      return !!(kit && form && ammoFits(kit, i.itemId, form));
    })
    .sort((a, b) => a.price - b.price)
    .slice(0, 3);
}

export function SwapTalk({ shop, item, talk, tips, inspect, leave }: Props) {
  const [page, show] = useState<"start" | "other" | "tips" | "room" | "recommend">("start");
  const { deals } = shop.vendor;
  const needs: Need[] = [];
  if (shop.vendor.id === "street@k3") needs.push("exit");
  if (deals.includes("weapon")) needs.push("weapon");
  if (deals.includes("armor")) needs.push("armor");
  if (deals.includes("gear")) needs.push("gear");
  if (deals.includes("ammunition")) needs.push("ammo");
  if (homeCollection(shop).length > 0) needs.push("home");
  const [need, choose] = useState<Need>(needs[0] ?? "gear");
  const options = page === "recommend" ? recommendations(shop, need) : [];
  const panel = useRef<HTMLElement>(null);
  const speaker = shop.keeper?.name ?? "The seller";
  const rabbit = item?.itemId === "rabbit";
  const others = item
    ? shop.shelf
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
        .slice(0, 3)
    : [];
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
          {speaker} {item && <span>About {item.name}</span>}
        </h3>
        <button type="button" aria-label="Close conversation" onClick={leave}>
          <X />
        </button>
      </header>
      <div className="swap-conversation">
        {!back && !talk?.last && (
          <>
            <p className="swap-speech">{item ? pitch(shop, item) : shop.vendor.line}</p>
            {rabbit && shop.keeper && <em>He slides his coffee out of reach.</em>}
            {item && !rabbit && (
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
            ← Back to {item?.name ?? speaker}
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
        {page === "recommend" && (
          <section className="swap-recommendations" aria-label="Recommendations">
            <div aria-label="What do you need?" role="group">
              {needs.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === need}
                  onClick={() => choose(key)}
                >
                  {NEEDS[key].label}
                </button>
              ))}
            </div>
            {options.length === 0 && <p>No match on the shelf today.</p>}
            {options.map((choice) => (
              <button
                type="button"
                className="swap-option"
                key={choice.itemId}
                onClick={(e) => inspect(choice, e.currentTarget)}
              >
                <ItemThumb kind={choice.kind} itemId={choice.itemId} className="swap-thumb" />
                <span>
                  <strong>
                    {choice.name} · {eb(choice.price)}
                  </strong>
                  <small>{worthInAFight(choice.itemId) ?? itemLine(choice, shop)}</small>
                  {choice.price > shop.eurobucks && <em>Over budget</em>}
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </section>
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
            <button type="button" onClick={() => show("recommend")}>
              <ChevronRight />
              What would you recommend?
            </button>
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
              counter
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
              <small>
                Quick questions are free · Sending takes {turnMinutes("moments")} min in Life
              </small>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
