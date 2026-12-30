import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { EVENT_WINDOW } from "@/lib/backend";
import { DEFAULT_START } from "@/engine";
import type { TravelModeRule } from "@/engine/geography";
import type { TripRequest } from "@/engine/mapTravel";
import { keeperOf } from "@/features/campaign/theDead";
import { standingAt } from "@/features/campaign/favours";
import { loadShopEvents, SHOP_EVENT_TYPES } from "@/features/campaign/shopping";
import { checkLead, shopLead, type Lead } from "@/features/campaign/shopLead";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import type { LifeBundle } from "../lifeBundleOps";

function tip({ item, vendor }: Lead, dead: LifeBundle["dead"]) {
  const name = keeperOf(vendor, dead)?.name;
  if (item.panel) return `${name ?? "They"} can put legs on your panel from ${item.panel.place}.`;
  if (item.forYou) return `You asked around. They’ve got ${item.name}.`;
  if (!name) return `On the counter this week. ${item.name}.`;
  switch (item.itemId) {
    case "rabbit":
      return "Marrow says he’s got a wind-up way out of a pin.";
    case "last_stop":
      return "Toggle cut a bus shelter down to carry-on size.";
    case "borrowed_sun":
      return "Steve’s selling a square of morning. Works after dark.";
  }
  return item.name;
}
const types = new Set<string>(SHOP_EVENT_TYPES);

export function ShopLead({
  bundle,
  vehicle,
  busy,
  depart,
  browse,
}: {
  bundle: LifeBundle;
  vehicle: TravelModeRule | null;
  busy: boolean;
  depart: (request: TripRequest) => Promise<void>;
  browse: (id: string, itemId: string) => void;
}) {
  const [trip, setTrip] = useState<Lead | null>(null);
  const { campaign, shopWindow, clock } = bundle;
  const here = standingAt(campaign);
  const recent = useMemo(() => bundle.events.filter((e) => types.has(e.type)), [bundle.events]);
  // Most campaigns already have the entire shop ledger in Life. Longer
  // ones ask separately so the scene never waits on a shopping tip.
  const complete = shopWindow && shopWindow.size < EVENT_WINDOW;
  const older = useQuery({
    queryKey: ["shop", campaign.id, "word", here, clock.day, recent.at(-1)?.seq],
    queryFn: () => loadShopEvents(campaign.id),
    enabled: complete === false,
    retry: false,
  });
  const events = complete ? recent : older.data;
  const input = useMemo(() => {
    if (!events || !shopWindow) return;
    const ability = liveRoleAbility(bundle.character);
    return {
      campaignId: campaign.id,
      start: {
        from: campaign.location_key ?? DEFAULT_START,
        clock,
        vehicle,
        ride: vehicle ? ("vehicle" as const) : ("cab" as const),
      },
      here,
      eurobucks: bundle.vitals.eurobucks,
      context: { events, flags: shopWindow.flags, places: bundle.places },
      hasRoom: !!bundle.homeRoom,
      operatorRank: ability?.info.abilityId === "operator" ? ability.rank : 0,
    };
  }, [bundle, events, here, shopWindow, campaign, clock, vehicle]);
  const arrived = trip && trip.vendor.place === here ? trip : null;
  const offer = useMemo(() => input && !arrived && shopLead(input), [input, arrived]);
  if (!input || (!complete && (older.isFetching || older.isError))) return null;
  if (arrived) {
    const item = checkLead(input, arrived);
    return (
      <div role="status" className="text-sm text-muted-foreground">
        {item ? (
          <button
            type="button"
            className="life-link min-h-11"
            disabled={busy}
            onClick={() => browse(arrived.vendor.id, item.itemId)}
          >
            Still here · See {item.name} · {item.price}eb
          </button>
        ) : (
          "That tip’s gone cold. Nothing was held or charged."
        )}
      </div>
    );
  }
  if (!offer) return null;
  const { vendor, item, restock, trip: leg } = offer;
  return (
    <aside
      aria-label="Word around town"
      className="border-l-2 border-accent/70 pl-3 text-sm leading-relaxed"
    >
      <p>
        <strong>{vendor.label}</strong> · {tip(offer, bundle.dead)}{" "}
        <span className="num">{item.price}eb</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-3">
        <button
          type="button"
          className="life-link inline-flex min-h-11 items-center gap-1"
          disabled={busy}
          onClick={() => {
            setTrip(offer);
            void depart(leg).catch(() => setTrip(null));
          }}
        >
          Visit {vendor.label} · {leg.minutes} min by {leg.mode}{" "}
          <ArrowUpRight aria-hidden size={15} />
        </button>
        <span className="text-xs text-muted-foreground">Restocks day {restock} · No hold</span>
      </div>
    </aside>
  );
}
