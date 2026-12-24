/** What happened, in plain sentences: for anybody listening instead of looking, and for the
 * record behind the "What happened" button, which is the only place the dice are spelled out. */
import type { Fighter, Impact, Plan, Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { gunOf } from "@/engine/skirmish";
import { nameOf } from "./skirmishCast";
import { INJURY } from "./skirmishGear";

const landed = (i: Impact) =>
  i.damage
    ? `${i.damage}${i.grade === "critical" ? " critical" : i.grade === "graze" ? " graze" : ""}`
    : "miss";
const dice = (all: Impact[]) =>
  all.map((i) => `rolled ${i.roll}, needed ${i.need}: ${landed(i)}`).join("; ");

export function wordsFor(events: SkirmishEvent[], after: Skirmish): string[] {
  const who = (id: string) => (id === "you" ? "You" : nameOf(after.fighters[id]!));
  const whom = (id: string) => (id === "you" ? "you" : who(id));
  const did = (id: string, you: string, they: string) =>
    id === "you" ? `You ${you}` : `${who(id)} ${they}`;
  return events.flatMap((e): string[] => {
    switch (e.type) {
      case "turn":
        return [e.side === "you" ? `Round ${e.round}. Your turn.` : "Their turn."];
      case "shot": {
        const hurt = e.impacts.reduce((n, i) => n + i.damage, 0);
        const verb = hurt
          ? `${e.id === "you" ? "hit" : "hits"} ${whom(e.targetId)}${AT[e.how]} for ${hurt}`
          : `${e.id === "you" ? "miss" : "misses"} ${whom(e.targetId)}`;
        return [
          `${who(e.id)} ${verb} with the ${inWords(gunOf(e.gun).name)}. (${e.odds.tenths * 10}%: ${dice(e.impacts)})`,
        ];
      }
      case "strike":
        return [
          `${e.impact.damage ? `${did(e.id, "cut", "cuts")} ${whom(e.targetId)} for ${e.impact.damage}` : `${did(e.id, "swing", "swings")} at ${whom(e.targetId)} and ${e.id === "you" ? "miss" : "misses"}`}. (${e.tenths * 10}%: ${dice([e.impact])})`,
        ];
      case "takedown":
        return [`You finish ${whom(e.targetId)}.`];
      case "stagger":
        return [e.id === "you" ? "You are staggered." : `${who(e.id)} is staggered.`];
      case "steady":
        return [`${who(e.id)} spends the turn getting up.`];
      case "pinned":
        return [e.id === "you" ? "You are pinned." : `${who(e.id)} is pinned.`];
      case "down":
        return [e.id === "you" ? "You are down." : `${who(e.id)} is down.`];
      case "blast":
        return [
          `${e.by === "launcher" ? "What was in the stash" : "Your grenade"} goes off. ${e.hurt.length ? e.hurt.map((h) => `${who(h.id)} takes ${h.damage}`).join(", ") : "It catches nobody"}.`,
        ];
      case "rush":
        return ["You have one more action."];
      case "warning":
        return ["Somebody is at the service door. More of them are coming."];
      case "arrive":
        return [`${who(e.id)} comes through the service door.`];
      case "trouble":
        return [`${who(e.id)} ${TROUBLE[e.what]}.`];
      case "recover":
        return [
          `${who(e.id)} ${e.what === "dropped" ? "picks their gun back up" : "clears the jam"}.`,
        ];
      case "injury":
        return [`${INJURY[e.part].name}. That one stays with you.`];
      case "boost":
        return ["Everything slows down but you."];
      case "dodge":
        return [`${did(e.id, "are", "is")} very hard to hit.`];
      case "lunge":
        return [`${did(e.id, "go", "goes")} for ${whom(e.targetId)} with both blades out.`];
      case "leap":
        return ["You leap."];
      case "hurl":
        return [
          `You throw ${whom(e.targetId)}${e.into ? ` into ${e.into === "wall" ? "the wall" : e.into === "cover" ? "the furniture" : whom(e.other!.id)}` : ""} for ${e.damage}.`,
        ];
      case "volley":
        return [`You take a shot at every one of them you can see: ${e.targets.length}.`];
      case "hack":
        return [`You get into ${whom(e.targetId)}'s chrome.`];
      case "deploy":
        return ["Your turret is up."];
      case "patch":
        return [`You get ${e.healed} Hit Points back.`];
      case "dose":
        return [`You give ${whom(e.targetId)} all of it, for ${e.damage}.`];
      case "noise":
        return [`The noise hits ${e.hit.map((h) => `${whom(h.id)} for ${h.damage}`).join(", ")}.`];
      case "live":
        return ["You are live. None of them has any cover from you."];
      case "dark":
        return ["The light goes out."];
      case "backup":
        return ["Two officers come in off the street, on your side."];
      case "paid":
        return [`${who(e.targetId)} takes the money and leaves.`];
      case "ride":
        return [
          `Your car comes through the wall${e.hit.length ? ` and over ${e.hit.map((h) => `${whom(h.id)} for ${h.damage}`).join(", ")}` : ""}.`,
        ];
      case "over":
        return [e.won ? "It is over. You are still standing." : "It is over."];
      default:
        return [];
    }
  });
}

const AT = {
  body: "",
  head: " in the head",
  arm: " in the arm",
  leg: " in the leg",
  burst: "",
  pin: "",
} as const;
const TROUBLE = {
  dropped: "drops their gun",
  jammed: "has a jammed gun",
  blind: "cannot see",
  deaf: "cannot hear",
  turned: "is yours for a turn",
  lame: "can hardly walk",
  maimed: "loses an arm",
} as const;

/** What a thing standing about is called, by how it is drawn. */
const THING: Record<string, string> = {
  speaker: "speaker",
  arcade: "arcade machine",
  backbar: "back bar",
  server: "server rack",
  shelf: "shelf",
  cabinet: "cabinet",
  vending: "vending machine",
};
export const thingAt = (state: Skirmish, coverId: string | null) => {
  const art = state.arena.environment?.props.find((p) => p.coverId === coverId)?.art;
  return `The ${coverId ? (THING[art ?? ""] ?? "furniture") : "wall"} is in the way`;
};

/** What somebody is about to do, in as few words as it takes. */
export function intentOf(plan: Plan, state: Skirmish): string {
  if (plan.targetId === "you" || ["reel", "fetch", "wait"].includes(plan.kind))
    return INTENT[plan.kind];
  return `${plan.kind === "shoot" ? "Shoots" : "After"} ${nameOf(state.fighters[plan.targetId]!)}`;
}
/** A gun's name in the middle of a sentence. */
export const inWords = (name: string) => (name === name.toUpperCase() ? name : name.toLowerCase());
/** Everything the matter with them besides being hurt. */
export const ailing = (f: Fighter): string[] =>
  [
    f.turned && "Yours",
    f.trouble === "jammed" && "Jammed",
    f.trouble === "dropped" && "No gun",
    f.dazed === "blind" && "Blind",
    f.dazed === "deaf" && "Deaf",
    f.maimed && "One arm",
    f.lame && "Lame",
  ].filter((w): w is string => !!w);
const INTENT: Record<Plan["kind"], string> = {
  strike: "Katana",
  close: "Coming for you",
  shoot: "Shoots",
  pin: "Pins you",
  flank: "Goes round you",
  circle: "Circling",
  reel: "Loses this turn",
  fetch: "Sees to their gun",
  wait: "Waits",
};
