/**
 * The shop, bound to the campaign: `useShop` for what is on the counter, the
 * place's own painting for the storefront, and the nearest sellers for when
 * the character is standing nowhere that sells. Shown inline in the Life
 * screen's main column in place of the scene (`LifeScreen`).
 */
import { useEffect, useMemo } from "react";
import { homeOf } from "@/features/campaign/home";
import { DEFAULT_START, nearestShops, travelMinutes, type TravelMode, type Vendor } from "@/engine";
import { uploadedAsset } from "@/features/chargen/art";
import { placeImage, placeThumb } from "./shopViewModel";
import type { LifeBundle } from "../lifeOps";
import { useShop } from "../useShop";
import { CounterView } from "./CounterView";
import type { Talk } from "../TalkAcross";

export function ShopView({
  bundle,
  onClose,
  goHome,
  onTravel,
  travelBusy = false,
  travelMode,
  onTalk,
  talk,
  vendorId = null,
  fromLead,
}: {
  bundle: LifeBundle;
  /** The seller to open on, when the story asked for one. */
  vendorId?: string | null;
  fromLead?: string | undefined;
  /** Talk across the counter without leaving it. */
  talk?: Talk | undefined;
  onClose: (vendor: Vendor) => void;
  goHome?: () => void;
  onTravel?: ((placeKey: string) => void) | undefined;
  travelBusy?: boolean;
  travelMode?: TravelMode | undefined;
  onTalk?: (() => void) | undefined;
}) {
  const shop = useShop(bundle, true, vendorId);
  const home = homeOf(bundle);
  const from = bundle.campaign.location_key ?? DEFAULT_START;
  const near = useMemo(() => nearestShops(from, travelMode), [from, travelMode]);
  // A seller at a place shows that place; the fixer and an unpictured place
  // show the shop backdrop the character creator uses.
  const image =
    (shop.vendor.id === "home@h3"
      ? "/images/home-goods/steves-shed.webp"
      : shop.vendor.place && placeImage(shop.vendor.place)) || uploadedAsset("scene-shop");
  const close = () => {
    shop.endVisit();
    onClose(shop.vendor);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // An item review handles its own Escape, even if it closes immediately.
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("[role=dialog]")
      )
        close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // While a talk turn is with the narrator, the till waits. The turn was read
  // off a snapshot and writes the clock and balance back from it, so a
  // purchase landing in between would be refunded and its visit rewound.
  const counter = talk?.busy ? { ...shop, busy: true } : shop;
  return (
    <CounterView
      shop={counter}
      fromLead={shop.vendor.id === vendorId ? fromLead : undefined}
      delivery={
        goHome && bundle.homeRoom && shop.message?.delivery
          ? { go: goHome, minutes: home.here ? 0 : travelMinutes(from, home.at, travelMode) }
          : undefined
      }
      image={image}
      near={near}
      imageOf={placeThumb}
      onClose={close}
      onTravel={onTravel}
      travelBusy={travelBusy}
      talk={talk}
      onTalk={
        onTalk
          ? () => {
              shop.endVisit();
              onTalk();
            }
          : undefined
      }
    />
  );
}
