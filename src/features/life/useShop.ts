/**
 * Going shopping, as a piece of application state.
 *
 * The rules of the visit live in engine/vendors.ts and the writes live in
 * campaign/shopping.ts; this is only the part React needs — who you are seeing,
 * what happened when you asked for something, and whether the evening has been
 * charged for yet.
 *
 * The visit costs its time on the FIRST purchase rather than on opening the
 * drawer, so browsing is free and going somewhere is not. Looking through a
 * catalog is not an errand; coming home with something is.
 */
import { homeOf } from "@/features/campaign/home";
import { districtOfPlace } from "@/engine";
import { carriedKit } from "@/features/play/carriedKit";
import { viewOver } from "@/engine/homeRoom";
import { pocketsOf } from "@/features/skirmish/fightState";
import { readLoads } from "@/features/campaign/gunLoads";
import { armorLoadout } from "@/features/play/encounterModel";
import { combatRoleEffects } from "@/features/play/roleAbilityModel";
import { lastRefill } from "@/engine/skirmish/counter";
import { useCheckout } from "./shop/useCheckout";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  readPurchaseEventData,
  type ShopQuote,
  rangeTrial,
  skillLevelFor,
  getSkill,
  opposedPercent,
  HAGGLE_PITCH_MODIFIER,
  HAGGLE_READ,
  haggleRead,
  weaponProfile,
  type Hold,
  type RangeBand,
  type StatKey,
  hagglePercent,
  shopBarred,
  hasFlag,
  haggleOn,
  FIXER_VENDOR,
  getVendor,
  shopsAt,
  spareRounds,
  type Vendor,
} from "@/engine";
import {
  rollHaggle,
  recordHaggle,
  type HaggleOutcome,
  kitRecord,
  loadShopContext,
  callOffHold,
  recordShopSeen,
  setShopInterests,
  wordAround,
  sell,
  sellOffers,
  shopShelf,
  reloadWeapon,
  reloadableWeapons,
} from "@/features/campaign/shopping";
import { standingAt } from "@/features/campaign/favours";
import { weaponAttackFactors } from "@/features/play/attackFactors";
import { effectiveStatsRecord, actorFor } from "@/features/play/playModel";
import { liveRoleAbility, roleCheckModifiers } from "@/features/play/roleAbilityModel";
import { castMemberInRole } from "@/features/campaign/castSeeding";
import { keeperOf } from "@/features/campaign/theDead";
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { keeperImage } from "./shop/keeperArt";
import { piecesFrom, spaceFor, type Space } from "@/engine/homeRoom";
import type { LifeBundle } from "./lifeOps";

export type ShopMessage = {
  tone: "bought" | "refused";
  text: string;
  delivery?: boolean;
  receipt?: { deal: ShopQuote; refill: boolean; preview?: boolean };
};

/** Who is behind the counter, for the face on the Counter and the haggle scene. */
export type CounterKeeper = { name: string; who: string; image: string | null };

/** One argument over the price, settled: both rolls, so the scene can show them. */
export type HaggleSide = {
  total: number;
  /** Every die face: the d10, then its critical die when there was one. */
  rolls: number[];
  critical: "success" | "failure" | null;
  formula: string;
  modifiers: { label: string; value: number }[];
};

/** One argument over the price, settled: both rolls, so the scene can show them. */
export type HaggleScene = {
  vendorId: string;
  approachId: string;
  won: boolean;
  percent: number;
  tie: boolean;
  margin: number;
  yours: HaggleSide;
  theirs: HaggleSide;
};

/** What the character knows before pitching: the odds, and what they read in the keeper. */
export type HaggleSetup = {
  /** Their roll's base before the pitch, and the seller's. */
  base: number;
  against: number;
  /** What a pitch the keeper warms to adds, and one that puts them off costs. */
  pitch: number;
  /** The reading Skill, and what it told them: an approach id, or null. */
  readSkill: string;
  readLevel: number;
  warms: string | null;
  cools: string | null;
};

/**
 * `open` is whether the sheet is showing: a look at a shelf is written down
 * (for "new since your last visit") only when somebody is actually looking.
 */
export function useShop(
  bundle: LifeBundle | undefined,
  open = false,
  /** The seller to open on, when the story asked for one ("what have you got?"). */
  initialVendorId: string | null = null,
) {
  const queryClient = useQueryClient();
  const campaignId = bundle?.campaign.id;
  // The recent purchases and looks a shelf is read from, and who knows the character.
  const context = useQuery({
    queryKey: ["shop", campaignId],
    queryFn: () => loadShopContext(campaignId!),
    enabled: !!campaignId,
  });
  const [vendorId, setVendorId] = useState<string | null>(initialVendorId);
  const [message, setMessage] = useState<ShopMessage | null>(null);
  /** The last argument over the price, with both rolls, for the haggle scene. */
  const [lastHaggle, setLastHaggle] = useState<HaggleScene | null>(null);
  /** True once the player chose to call the fixer from somewhere that sells nothing. */
  const [fixerChosen, setFixerChosen] = useState(initialVendorId === FIXER_VENDOR.id);
  /**
   * The argument just rolled here, until the ledger has caught up with it.
   *
   * The rule itself — one argument a day at each seller, the printed "only one
   * Fixer deal per transaction" — is the ledger's (`haggleOn`), read below.
   * This used to be the whole rule, so closing and reopening the Counter
   * bought a fresh roll, and a won discount vanished with the drawer.
   */
  const [justHaggled, setHaggled] = useState<{
    vendorId: string;
    day: number;
    won: boolean;
    percent: number;
  } | null>(null);

  // Whoever sells where the character is standing, and the fixer, who is a call.
  // Anywhere that is not a shop that is the fixer alone: the rest is a trip away.
  const stood = bundle ? standingAt(bundle.campaign) : null;
  // Somebody who backed down from a fight in there is not served again before tomorrow.
  const refused =
    shopBarred(context.data?.events ?? [], stood, bundle?.campaign.day ?? 1) ||
    !!(stood && hasFlag(bundle?.places[stood], "shut"));
  const vendors = useMemo(
    () => [...(refused ? [] : shopsAt(stood)), FIXER_VENDOR],
    [stood, refused],
  );
  const vendor: Vendor = useMemo(
    () => vendors.find((v) => v.id === vendorId) ?? vendors[0]!,
    [vendors, vendorId],
  );
  const eurobucks = bundle?.vitals.eurobucks ?? 0;
  // The Fixer's Operator, which decides both what a won argument is worth and
  // what the shelf never has to be rolled for. Null for every other Role.
  const ability = bundle ? liveRoleAbility(bundle.character) : null;
  const isFixer = ability?.info.abilityId === "operator";
  const operatorRank = isFixer ? ability.rank : 0;
  const day = bundle?.campaign.day ?? 1;
  /** How today's argument at this seller went, if there has been one. */
  const haggled = useMemo(
    () =>
      justHaggled?.vendorId === vendor.id && justHaggled.day === day
        ? justHaggled
        : haggleOn(context.data?.events ?? [], vendor.id, day),
    [justHaggled, vendor.id, context.data?.events, day],
  );
  /** The discount standing at this vendor right now, if the price was argued down. */
  const discount = haggled?.won ? haggled.percent : 0;
  const view = useMemo(() => {
    if (!bundle || !context.data) return null;
    return shopShelf({
      vendor,
      campaignId: bundle.campaign.id,
      day,
      eurobucks,
      context: { ...context.data, places: bundle.places },
      operatorRank,
    });
  }, [bundle, context.data, vendor, day, eurobucks, operatorRank]);

  const kit = useMemo(() => {
    if (!bundle || !context.data || !open || vendor.deals.includes("home")) return null;
    const { character, campaign, inventory, vitals, cyberware } = bundle;
    const { sheet } = pocketsOf({
      character,
      inventory,
      vitals,
      cyberware,
      roleEffects: combatRoleEffects(campaign, character, cyberware) ?? null,
      injury: bundle.injury?.part ?? null,
      loads: readLoads(context.data.flags),
      sp: armorLoadout(inventory).body,
    });
    return sheet;
  }, [bundle, context.data, open, vendor]);
  const refill = useMemo(
    () => (kit && view && context.data ? lastRefill(context.data.events, view.shelf, kit) : null),
    [kit, view, context.data],
  );
  const attackWith = useCallback(
    (itemId: string) => {
      if (!bundle || !kit) return null;
      const { character, inventory, vitals, cyberware } = bundle;
      const factors = weaponAttackFactors(
        weaponProfile(itemId),
        effectiveStatsRecord(character, { inventory, vitals, cyberware }),
        character.skills,
      );
      return { ...factors, total: factors.statValue + factors.skillValue };
    },
    [bundle, kit],
  );
  // Write down that this shelf was looked at, once per seller per stock week.
  const marked = useRef(new Set<string>());
  useEffect(() => {
    if (!open || !bundle || !view?.firstLookThisWeek) return;
    const key = `${vendor.id}#${day}`;
    if (marked.current.has(key)) return;
    marked.current.add(key);
    void recordShopSeen({
      campaignId: bundle.campaign.id,
      vendor,
      day,
      places: bundle.places,
      flags: context.data?.flags ?? [],
    })
      .then(() => queryClient.invalidateQueries({ queryKey: ["shop", bundle.campaign.id] }))
      // A look that failed to be written only costs the next visit its "new" strip.
      .catch(() => marked.current.delete(key));
  }, [open, bundle, view?.firstLookThisWeek, vendor, day, queryClient, context.data?.flags]);

  const invalidate = useCallback(async () => {
    await Promise.all(
      ["life", "play", "shop"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
      ),
    );
  }, [queryClient, campaignId]);

  const payment = useCheckout(bundle, vendor, isFixer, setMessage, invalidate);

  // A haggle is rolled on screen, die in hand, like every other check, and
  // written the moment it is rolled: the day's one try here is spent by rolling,
  // not by watching the second die land, so closing the scene cannot retry it.
  const recordArgument = useMutation({
    mutationFn: async (input: { outcome: HaggleOutcome; approachId: string }) => {
      if (!bundle) throw new Error("Still loading.");
      await recordHaggle({
        campaignId: bundle.campaign.id,
        vendorId: vendor.id,
        outcome: input.outcome,
        day,
        approachId: input.approachId,
      });
    },
    onSuccess: () => invalidate(),
    onError: (error: Error) => setMessage({ tone: "refused", text: error.message }),
  });

  const haggleActor = useCallback(() => {
    if (!bundle) throw new Error("Still loading.");
    return {
      actor: actorFor(bundle.character, {
        vitals: bundle.vitals,
        inventory: bundle.inventory,
        cyberware: bundle.cyberware,
      }),
      // The Operator Rank rides on the roll itself, per the printed Haggle
      // formula. Taken from the same helper every other check uses, so the
      // shop and the job screen cannot disagree about what a Fixer adds.
      modifiers: roleCheckModifiers({
        campaign: bundle.campaign,
        character: bundle.character,
        skillId: "trading",
      }),
    };
  }, [bundle]);

  const rollTheHaggle = useCallback(
    (approachId: string): HaggleScene => {
      if (!bundle) throw new Error("Still loading.");
      if (haggled) throw new Error("You have already argued the price here today.");
      const { actor, modifiers } = haggleActor();
      const outcome = rollHaggle({
        vendorId: vendor.id,
        actor,
        actorName: bundle.character.character.name,
        isFixer,
        operatorRank,
        modifiers,
        approachId,
      });
      const side = (r: HaggleOutcome["result"]["actor"]): HaggleSide => ({
        total: r.total,
        rolls: r.rolls,
        critical: r.critical,
        formula: r.formula,
        modifiers: r.modifiers,
      });
      const scene: HaggleScene = {
        vendorId: vendor.id,
        approachId,
        won: outcome.won,
        percent: outcome.percent,
        tie: outcome.result.tie,
        margin: outcome.result.margin,
        yours: side(outcome.result.actor),
        theirs: side(outcome.result.opponent),
      };
      setHaggled({ vendorId: vendor.id, day, won: outcome.won, percent: outcome.percent });
      setLastHaggle(scene);
      setMessage(
        outcome.won
          ? { tone: "bought", text: `They come down ${outcome.percent}%. Prices below are theirs.` }
          : { tone: "refused", text: "They do not move. That was your one try here today." },
      );
      recordArgument.mutate({ outcome, approachId });
      return scene;
    },
    [bundle, vendor.id, day, haggled, haggleActor, isFixer, operatorRank, recordArgument],
  );

  // Word of mouth: which sellers spotted something the player asked for.
  const word = useMemo(
    () =>
      bundle && context.data
        ? wordAround({
            campaignId: bundle.campaign.id,
            day,
            context: { ...context.data, places: bundle.places },
            except: vendor.id,
            operatorRank,
          })
        : [],
    [bundle, context.data, day, vendor.id, operatorRank],
  );

  /** Your odds with a gun on this shop's range, off the tables the fight rolls on. */
  const tryOnRange = useCallback(
    (itemId: string): RangeBand[] => {
      if (!bundle || !vendor.range) return [];
      try {
        const profile = weaponProfile(itemId);
        if (!profile.statKey || !profile.skillId) return [];
        const actor = actorFor(bundle.character, {
          vitals: bundle.vitals,
          inventory: bundle.inventory,
          cyberware: bundle.cyberware,
        });
        const stat = actor.stats[profile.statKey as StatKey] ?? 0;
        return rangeTrial(itemId, stat + skillLevelFor(actor, profile.skillId));
      } catch {
        return [];
      }
    },
    [bundle, vendor.range],
  );

  /** What a thing in the kit has been through, from the shop's slice of the ledger. */
  const recordOf = useCallback(
    (row: { id: string; item_id: string }, name: string): string | null =>
      context.data ? kitRecord(context.data, row, name) : null,
    [context.data],
  );

  const callOff = useMutation({
    mutationFn: async (hold: Hold) => {
      if (!bundle) throw new Error("Still loading.");
      await callOffHold(bundle.campaign.id, hold);
    },
    onSuccess: () => {
      setMessage({ tone: "refused", text: "Back on the shelf. They kept the deposit." });
      invalidate();
    },
  });

  const askAround = useMutation({
    mutationFn: async (needs: string[]) => {
      if (!bundle) throw new Error("Still loading.");
      return setShopInterests(bundle.campaign.id, needs);
    },
    onSuccess: () => invalidate(),
  });

  const sellOne = useMutation({
    mutationFn: async (inventoryId: string) => {
      if (!bundle) throw new Error("Still loading.");
      return sell({ campaignId: bundle.campaign.id, vendorId: vendor.id, inventoryId });
    },
    onSuccess: (outcome) => {
      setMessage(
        outcome.ok
          ? { tone: "bought", text: `Sold ${outcome.name} for ${outcome.paid}eb.` }
          : { tone: "refused", text: outcome.reason },
      );
      invalidate();
    },
    onError: (error: Error) => setMessage({ tone: "refused", text: error.message }),
  });

  const reload = useMutation({
    mutationFn: async (weaponRowId: string) => {
      if (!bundle) throw new Error("Still loading.");
      return reloadWeapon(bundle.campaign.id, weaponRowId);
    },
    onSuccess: (outcome) => {
      setMessage(
        outcome.ok
          ? { tone: "bought", text: outcome.summary }
          : { tone: "refused", text: outcome.reason },
      );
      invalidate();
    },
    onError: (error: Error) => setMessage({ tone: "refused", text: error.message }),
  });

  // Who is behind the counter. A seller at a place names its own keeper; the
  // fixer is the campaign's own fixer, with the face the cast already has.
  const keeper: CounterKeeper | null = useMemo(() => {
    const runs = keeperOf(vendor, bundle?.dead ?? []);
    if (runs) return { ...runs, image: keeperImage(vendor.id) };
    if (vendor.castRole === "fixer" && bundle) {
      const member = castMemberInRole(bundle.npcs, "fixer");
      if (!member) return null;
      const npc = findNpc(member.name);
      return {
        name: member.name,
        who: member.standing,
        image: npc ? npcArtwork(npc).src : null,
      };
    }
    return null;
  }, [vendor, bundle]);

  // What the character knows before pitching: their base and the seller's,
  // counted from the same actor and modifiers the roll uses, and what their
  // reading Skill tells them about this keeper.
  const haggleSetup: HaggleSetup | null = useMemo(() => {
    if (!bundle) return null;
    const { actor, modifiers } = haggleActor();
    const stat = actor.stats[getSkill("trading").stat as StatKey];
    if (typeof stat !== "number") return null;
    const readLevel = skillLevelFor(actor, HAGGLE_READ.skill);
    const read = haggleRead(vendor, readLevel);
    return {
      base: stat + skillLevelFor(actor, "trading") + modifiers.reduce((sum, m) => sum + m.value, 0),
      against: vendor.haggle.cool + vendor.haggle.trading,
      pitch: HAGGLE_PITCH_MODIFIER,
      readSkill: getSkill(HAGGLE_READ.skill).name,
      readLevel,
      ...read,
    };
  }, [bundle, vendor, haggleActor]);

  // The same recent ledger slice that prices the shelf also backs Orders.
  const orders = useMemo(
    () =>
      (context.data?.events ?? [])
        .flatMap((event) => {
          const purchase = event.type === "purchase" && readPurchaseEventData(event.data);
          return purchase && purchase.vendorId === vendor.id && event.summary
            ? [
                {
                  id: event.id ?? String(event.seq),
                  day: purchase.day,
                  summary: event.summary,
                  kind: purchase.kind,
                  itemId: purchase.itemId,
                },
              ]
            : [];
        })
        .reverse(),
    [context.data, vendor.id],
  );

  return {
    orders,
    bag: useMemo(() => carriedKit(bundle?.inventory ?? []), [bundle?.inventory]),
    day,
    shopper: {
      name: bundle?.character.character.name ?? "",
      campaignId: bundle?.campaign.id ?? "",
      minute: bundle?.clock.minute,
    },
    vendor,
    vendors,
    keeper,
    kit,
    refill,
    attackWith,
    room: bundle?.homeRoom?.room ?? null,
    outside: bundle?.homeRoom ? viewOver(districtOfPlace(homeOf(bundle).at)?.key) : undefined,
    boughtDog:
      context.data?.events.some(
        (e) =>
          e.type === "purchase" &&
          (e.data as { vendorId?: string })?.vendorId === "home@h3" &&
          (e.data as { itemId?: string })?.itemId === "dock",
      ) ?? false,
    haggleSetup,
    haggleOdds: haggleSetup ? opposedPercent(haggleSetup.base, haggleSetup.against) : null,
    lastHaggle: lastHaggle?.vendorId === vendor.id ? lastHaggle : null,
    /** True when the character is standing somewhere that sells. */
    atShop: vendors.length > 1,
    /** True once the player chose to deal with the fixer from somewhere that sells nothing. */
    fixerChosen,
    chooseFixer: () => setFixerChosen(true),
    setVendor: (id: string) => {
      setVendorId(id);
      setMessage(null);
    },
    /** What a won argument would be worth here, for the button that offers it. */
    hagglePercent: hagglePercent({ isFixer, operatorRank }),
    /** True once the price has been argued at this vendor today, win or lose. */
    haggleSpent: haggled !== null,
    haggleDiscount: discount,
    rollHaggle: rollTheHaggle,
    /** True when the shelf never has to be rolled for: the Fixer's own Reach. */
    operatorRank,
    /** Everything on offer, this week. Empty while the ledger is still loading. */
    shelf: view?.shelf ?? [],
    /** What is in that was not the last time the character looked. */
    fresh: view?.fresh ?? [],
    /** True when this seller keeps a back room the character is not yet let into. */
    backRoomClosed: view?.backRoomClosed ?? false,
    /** Days until the shelf turns over. */
    restockIn: view?.restockIn ?? null,
    loading: !view,
    eurobucks,
    message,
    clearMessage: () => setMessage(null),
    busy:
      payment.saving ||
      !!payment.pending ||
      reload.isPending ||
      recordArgument.isPending ||
      sellOne.isPending ||
      callOff.isPending ||
      askAround.isPending,
    /** The one thing held for the character anywhere, if any. */
    hold: view?.hold ?? null,
    /** True when this seller knows the character: they will hold things. */
    knowsYou: view?.knowsYou ?? false,
    /** What the character asked sellers who know them to keep an eye out for. */
    interests: view?.interests ?? [],
    setInterests: (needs: string[]) => askAround.mutate(needs),
    payment,
    callOffHold: (hold: Hold) => callOff.mutate(hold),
    /** What sellers who know the character set aside elsewhere this week. */
    word,
    tryOnRange,
    recordOf,
    /** True when what they sell is for a home. */
    furniture: vendor.deals.includes("home"),
    /** How many of this seller's pieces are at home already. */
    piecesHad:
      vendor.place && bundle?.homeRoom ? piecesFrom(bundle.homeRoom.room, vendor.place).length : 0,
    /** Whether a piece would go at home, or null with no home of theirs to put it in. */
    spaceFor: (good: string): Space | null =>
      bundle?.homeRoom ? spaceFor(bundle.homeRoom.room, good) : null,
    /** What in the kit this seller would buy, and for how much. */
    offers: bundle ? sellOffers(vendor, bundle.inventory) : [],
    sell: (inventoryId: string) => sellOne.mutate(inventoryId),
    reload: (weaponRowId: string) => reload.mutate(weaponRowId),
    reloadable: bundle ? reloadableWeapons(bundle.inventory) : [],
    spareRounds: bundle ? spareRounds(bundle.inventory) : 0,
    /** Reset when the drawer closes, so the next trip out costs its own time. */
    endVisit: () => {
      setFixerChosen(false);
      payment.end();
      setHaggled(null);
      setMessage(null);
    },
  };
}

/** Everything the shop screen reads and does: what `useShop` hands it. */
export type ShopController = ReturnType<typeof useShop>;
