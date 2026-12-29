/** Public local offers. The same place, fee and opening back a card or a typed turn. */
import {
  DEFAULT_START,
  SHIFT_SEARCH,
  localNeeds,
  placeKeyOf,
  placesWithTag,
  shiftNear,
  terms,
  unavailable,
  type LocalNeed,
  type WorkHere,
} from "@/engine";
import { roomNow } from "./gm/tonight";
import type { LifeBundle } from "./lifeBundleOps";
import type { LifeActionCard } from "./lifeResponse";

export function workHere(bundle: LifeBundle): WorkHere | null {
  if (
    !bundle.income ||
    bundle.job ||
    bundle.story ||
    (bundle.phase !== "life" && bundle.phase !== "hook")
  )
    return null;
  const from = bundle.campaign.location_key ?? DEFAULT_START;
  return {
    from,
    clock: bundle.clock,
    today: bundle.income,
    places: bundle.places,
    barred: (at) => bundle.barredToday?.includes(at) ?? false,
    privateRoom: !!roomNow(bundle.events, from),
  };
}

export function localLead(here: WorkHere, preferShift = false): LocalNeed | undefined {
  const shift = shiftNear(here);
  const needs = localNeeds(here);
  const first = preferShift || shift?.at === placeKeyOf(here.from);
  return (first ? [shift, ...needs] : [...needs, shift]).find(
    (n): n is LocalNeed => !!n && !unavailable(here.today, n),
  );
}

/** A scene is allowed to mention work without turning an ordinary evening
 * into a list. The engine still knows which purses are already closed. */
export function localForGm(bundle: LifeBundle, player: string): string[] | undefined {
  const here = workHere(bundle);
  if (!here || (!player && bundle.current?.key !== "broke")) return;
  const shift = shiftNear(here);
  const needs = localNeeds(here);
  const leads = [shift, ...needs].flatMap((n) =>
    n && !unavailable(here.today, n) ? [n.source + " — " + terms(n)] : [],
  );
  return leads.length ? leads : ["No local buyer available now. Try tomorrow."];
}

export function workCard(bundle: LifeBundle): LifeActionCard | null {
  const here = workHere(bundle);
  if (!here) return null;
  const lead = localLead(here, bundle.vitals.eurobucks === 0 || bundle.current?.key === "broke");
  if (!lead) return null;
  const shift = lead.source === "shift";
  return {
    label: shift ? "Take the shift at " + lead.name : "Ask about the work here",
    description: terms(lead),
    // Asking about a predicament leaves the solution to the player.
    timeMinutes: shift ? lead.minutes + lead.walk : 0,
    knownCost: null,
    skillId: null,
    local: { kind: shift ? "shift" : "ask", at: lead.at },
  };
}

export type LocalCommand = { kind: "shift" | "search" | "ask"; at?: string };

/** Only unambiguous choices bypass interpretation. A proposal in the player's
 * own words is read by the GM, not matched against a list of paid verbs. */
export function shiftCommand(input: string): LocalCommand | null {
  if (
    input.includes("?") ||
    /\b(?:no|not|never|don['’]t|won['’]t|decline|instead|fixer|contract|if|might|whether|should|could|would|can|consider|discuss|about)\b/i.test(
      input,
    )
  )
    return null;
  const choice = input
    .trim()
    .replace(
      /^(?:(?:yes|yeah|okay|sure|please|ok|then)[,!. ]+)*(?:i(?:['’]ll| will| want to| agree to)? )?/i,
      "",
    );
  const named = placesWithTag("factory").find((p) =>
    input.toLowerCase().includes(p.name.toLowerCase().replace(/^the /, "")),
  );
  const where = named ? { at: named.key } : {};
  if (/^(?:look|search|hunt)(?:ing)? for (?:a |an? open |the )?shift\b/i.test(choice))
    return { kind: "search", ...where };
  if (
    /^(?:take|work|accept|start|do|cover|sign up for|clock in for|pick up) (?:[\w-]+ ){0,4}shift\b/i.test(
      choice,
    )
  )
    return { kind: "shift", ...where };
  return null;
}

export function noPay(input: string): boolean {
  return /\b(?:for free|free of charge|no (?:charge|pay|tips?)|without pay|as a favou?r|on the house|just for fun|volunteer|unpaid|without (?:a )?(?:fee|payment)|don['’]t pay me|refuse (?:the )?(?:cash|pay))\b/i.test(
    input,
  );
}

export function shiftSearchCard(card: LifeActionCard, at: string): LifeActionCard {
  return { ...card, local: { kind: "search", at } };
}

/** The engine never offers a trip to a shut door or an exhausted purse. */
export function canSearch(bundle: LifeBundle, at: string): boolean {
  const here = workHere(bundle);
  const shift = here && shiftNear(here, at);
  return !!shift && !unavailable(here!.today, shift);
}

export function workCardInput(card: LifeActionCard): string {
  const name = placesWithTag("factory").find((p) => p.key === card.local?.at)?.name;
  if (!name || card.local?.kind === "ask") return card.label + ".";
  return (
    (card.local?.kind === "search" ? SHIFT_SEARCH.label + " at " : "Take the shift at ") +
    name +
    "."
  );
}
