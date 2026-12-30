/** What happened, in plain sentences: for anybody listening instead of looking, and for the
 * record behind the "What happened" button, which is the only place the dice are spelled out. */
import type {
  Blade,
  Breach,
  Fighter,
  GrenadeId,
  Impact,
  Plan,
  Skirmish,
  SkirmishEvent,
} from "@/engine/skirmish";
import { bladeOf, grenadeOf, gunOf, roundOf } from "@/engine/skirmish";
import { cardOf, type CardId } from "@/engine/climb";
import { crowdLine } from "@/engine/bystanders";
import { goalSaid, thing } from "./goalWords";
import { nameOf } from "./skirmishCast";
import { INJURY, learnedOf, pairOf } from "./skirmishGear";
import { thingName } from "./roomModel";
import { placeOf } from "./skirmishPlaces";

const landed = (i: Impact) =>
  i.damage
    ? `${i.damage}${i.grade === "critical" ? " critical" : i.grade === "graze" ? " graze" : ""}`
    : i.lands
      ? "hit"
      : "miss";
const dice = (all: Impact[]) =>
  all.map((i) => `rolled ${i.roll}, needed ${i.need}: ${landed(i)}`).join("; ");

export const turnsLeft = (n: number) => `${n} ${n === 1 ? "turn" : "turns"}`;

/** What people come in by, wherever this is. */
const waysIn = ({ setup, exit }: Skirmish) =>
  setup ? placeOf(setup) : { door: "far door", street: (exit?.label ?? "The door").slice(4) };
const HIT: Record<Blade["kind"], readonly [you: string, they: string]> = {
  fists: ["hit", "hits"],
  club: ["hit", "hits"],
  knife: ["stab", "stabs"],
  sword: ["cut", "cuts"],
  claws: ["cut", "cuts"],
};
/** What a card did, after its name. */
const CARD_SAYS: Partial<Record<CardId, (whom: string) => string>> = {
  still_looking: () => "you wait with one more shot than you kept actions for.",
  next: () => "you have the action back.",
  easy_throw: () => "that one cost you nothing.",
  slip_away: () => "that cost you nothing.",
  heads_up: (whom) => `${whom} is down before the shot gets there.`,
  one_after_another: () => "you go round the room by hand.",
  it_spreads: (whom) => `${whom} gets it too.`,
  ugly_thing: () => "whoever is nearest to it has to deal with it first.",
  from_over_here: (whom) => `you don't have to be anywhere near ${whom}.`,
  front_row: (whom) => `${whom} got the worst of it, and is no use to anybody for a turn.`,
  on_camera: (whom) => `${whom} isn't bleeding out in front of the whole city.`,
  round_the_back: () => "your people know the way in that they don't.",
  notice_period: (whom) => `${whom} has one thing left to do before they go.`,
  get_in: () => "you're in the car.",
  heads_down: (whom) => `${whom} saw that, and isn't moving.`,
  in_the_way: (whom) => `${whom} was standing where that went.`,
  stand_clear: () => "you knew exactly how far off to be.",
  your_turn: (whom) => `${whom} takes the next one.`,
  hear_me_out: (whom) => `${whom} is in no state to argue.`,
  and_a_vest: () => "somebody has left you something to wear.",
  never_empty: () => "the next magazine was already in your hand.",
  in_their_hands: (whom) => `it goes off with ${whom} still holding it.`,
  second_opinion: (whom) => `the turret has seen ${whom} as well.`,
  no_hands: () => "you did that without looking.",
  always_a_fan: (whom) => `${whom} has all of your records, and is going home.`,
  not_on_camera: () => "nobody wants to be the one on film.",
  they_talk: (whom) => `${whom} says where to aim.`,
  high_beams: () => "you left the lights on.",
  who_was_that: () => "none of them saw where it came from.",
};
/** People nobody has a name for are counted: strangers never get a line each. */
function crowd(e: Extract<SkirmishEvent, { type: "scatter" }>, after: Skirmish): string[] {
  const told = e.moves.map((m) => {
    const { id, name } = after.fighters[m.id]!;
    return { key: id, name: name ?? "Somebody", did: m.did, out: m.out };
  });
  const line = crowdLine(told);
  return line ? [line] : [];
}

export function wordsFor(events: SkirmishEvent[], after: Skirmish): string[] {
  const who = (id: string) => (id === "you" ? "You" : nameOf(after.fighters[id]!));
  const whom = (id: string) => (id === "you" ? "you" : who(id));
  const did = (id: string, you: string, they: string) =>
    id === "you" ? `You ${you}` : `${who(id)} ${they}`;
  const takes = (hurt: readonly { id: string; damage: number }[]) =>
    `${hurt.length ? hurt.map((h) => `${did(h.id, "take", "takes")} ${h.damage}`).join(", ") : "It catches nobody"}.`;
  /** Who a grenade got, and how. The ones that hurt nobody say nothing about it. */
  const went = (e: Extract<SkirmishEvent, { type: "blast" }>) => {
    const slept = e.slept ?? [];
    const hurt = e.hurt.filter((h) => !slept.includes(h.id));
    const { damage, chrome } = grenadeOf(e.kind);
    return [
      ...slept.map((id) => `${who(id)} is asleep before they hit the floor.`),
      ...(hurt.length || damage || chrome ? [takes(hurt)] : []),
    ].join(" ");
  };
  return events.flatMap((e): string[] => {
    switch (e.type) {
      case "turn":
        return [e.side === "you" ? `Round ${e.round}. Your turn.` : "Their turn."];
      case "shot": {
        const hurt = e.impacts.reduce((n, i) => n + i.damage, 0);
        const landed = e.impacts.some((i) => i.lands);
        const verb = landed
          ? `${e.id === "you" ? "hit" : "hits"} ${whom(e.targetId)}${AT[e.how]}`
          : hurt
            ? `${e.id === "you" ? "hit" : "hits"} ${whom(e.targetId)}${AT[e.how]} for ${hurt}`
            : `${e.id === "you" ? "miss" : "misses"} ${whom(e.targetId)}`;
        const beyond = (e.through ?? []).map((h) => `${whom(h.id)} for ${h.damage}`);
        return [
          `${who(e.id)} ${verb} with the ${inWords(gunOf(e.gun).name)}. (${e.odds.tenths * 10}%: ${dice(e.impacts)})`,
          ...(beyond.length
            ? [
                e.stray
                  ? `It hits ${beyond.join(", ")} instead.`
                  : `It goes on through, and hits ${beyond.join(", ")}.`,
              ]
            : []),
        ];
      }
      case "strike":
        return [
          `${e.impact.damage ? `${did(e.id, ...HIT[bladeOf(e.blade).kind])} ${whom(e.targetId)} for ${e.impact.damage}` : `${did(e.id, "swing", "swings")} at ${whom(e.targetId)} and ${e.id === "you" ? "miss" : "misses"}`}. (${e.tenths * 10}%: ${dice([e.impact])})`,
        ];
      case "takedown":
        return [
          e.spares
            ? `You choke ${whom(e.targetId)} out${e.quiet ? ", and nobody notices" : ""}.`
            : `You finish ${whom(e.targetId)}${e.quiet ? " without a sound" : ""}.`,
        ];
      case "hide":
        return ["You slip out of sight. They only know where you were."];
      case "seen":
        return [e.by ? `${who(e.by)} spots you.` : "They know where you are again."];
      case "talk":
        return [
          `You tell ${whom(e.targetId)} to give up. ${e.won ? "They do." : "They will not."} (${e.tenths * 10}%: rolled ${e.roll}, needed ${e.need})`,
        ];
      case "charge":
        return e.path.length > 1 ? [`${did(e.id, "go", "goes")} for ${whom(e.targetId)}.`] : [];
      case "parry":
        return [`${did(e.id, "were", "was")} ready for it.`];
      case "swap":
        if (e.blade) return [];
        return e.id === "you"
          ? [e.gun ? `You get the ${inWords(gunOf(e.gun).name)} out.` : "You put the gun away."]
          : [];
      case "flee":
        return [`${who(e.id)} ${e.out ? "gets out" : "has had enough, and runs for it"}.`];
      case "scatter":
        return crowd(e, after);
      case "leave":
        return ["You get out."];
      case "deathsave":
        return [
          `Death Save: ${e.roll} against BODY ${e.body}. ${e.died ? "That is the end of you." : "You are still breathing."}`,
        ];
      case "stagger":
        return [e.id === "you" ? "You are staggered." : `${who(e.id)} is staggered.`];
      case "steady":
        return [`${who(e.id)} spends the turn getting up.`];
      case "pinned":
        return [e.id === "you" ? "You are pinned." : `${who(e.id)} is pinned.`];
      case "down":
        return [
          e.id === "you"
            ? "You are down."
            : e.bleeds
              ? `${who(e.id)} is down, and bleeding. ${turnsLeft(e.bleeds)} to get to them.`
              : `${who(e.id)} is down.`,
        ];
      case "bleed":
        return [`${who(e.id)} is bleeding. ${turnsLeft(e.left)} left.`];
      case "lost":
        return [
          e.left
            ? `You leave ${whom(e.id)} on the floor. They do not get out.`
            : `Nobody gets to ${whom(e.id)} in time. They are gone.`,
        ];
      case "staunch":
        return [`${did(e.id, "stop", "stops")} the bleeding. ${who(e.targetId)} will live.`];
      case "pair":
        return [
          `You and ${whom(e.withId)}: ${pairOf(e.as).does(e.targetId ? whom(e.targetId) : "")}`,
        ];
      case "learned":
        return [
          `The way ${e.from} showed you: ${learnedOf(e.as).does(e.targetId ? whom(e.targetId) : "")}`,
        ];
      case "word":
        return [`${who(e.id)}: “${e.line}”`];
      case "torch":
        return [
          `${did(e.id, "burn", "burns")} everything that way. ${e.hurt.length ? takes(e.hurt) : "Nobody was in it."}`,
        ];
      case "effect":
        return [
          e.does === "acid"
            ? `The acid eats into ${whom(e.id)}. ${e.armor ? `${e.armor} armor left.` : "No armor left."}`
            : e.does === "fry"
              ? `Whatever is electric on ${whom(e.id)} cooks.`
              : `${who(e.id)} cannot hear a thing.`,
        ];
      case "slept":
        return [`${who(e.id)} is asleep before they hit the floor.`];
      case "sick":
        return [`What is in ${whom(e.id)} takes ${e.damage} more.`];
      case "lob":
        return [
          `${did(e.id, "throw", "throws")} ${ONE[e.kind] ?? "one"}. It goes off when their turn comes round.`,
        ];
      case "return":
        return ["You send it back."];
      case "reload":
        return e.id === "you" && e.round ? [`You load ${inWords(roundOf(e.round).name)}.`] : [];
      case "blast": {
        const kind = inWords(grenadeOf(e.kind).name);
        const what =
          e.by === "launcher"
            ? "What was in the stash"
            : e.by === "tank"
              ? "The tank on their back"
              : e.by === "floor"
                ? `The ${kind}`
                : `Your ${kind}`;
        return [`${what} goes off. ${went(e)}`.trim()];
      }
      case "cloud":
        return [`${e.kind === "gas" ? "Gas" : "Smoke"} fills the room around it.`];
      case "thins":
        return [`The ${e.kind} clears.`];
      case "stood":
        return ["That should have put you down. You do not feel it."];
      case "kick":
        return [
          `That should have put you down. Something in your chest kicks, and you’re up on ${e.hp} HP, with one action when it’s your turn. It’s ${e.from}’s work.`,
        ];
      case "rush":
        return ["You have one more action."];
      case "card":
        return [`${cardOf(e.card).name}: ${CARD_SAYS[e.card]?.(whom(e.id)) ?? ""}`];
      case "burst":
        return [`${did(e.id, "take", "takes")} ${e.damage}.`];
      case "warning":
        return [`Somebody is at the ${waysIn(after).door}. More of them are coming.`];
      case "arrive":
        return [`${who(e.id)} comes in by the ${waysIn(after).door}.`];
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
        return [e.made === "turret_2" ? "Your second turret is up." : "Your turret is up."];
      case "patch":
        return [
          `${e.with === "hypo" ? "The Airhypo gives" : e.with === "bag" ? "You patch yourself up, and get" : "You get"} ${e.with === "hypo" ? "you " : ""}${e.healed} Hit Points back.`,
        ];
      case "coat":
        return [`There is ${e.round === "biotoxin" ? "biotoxin" : "poison"} on your blade.`];
      case "freed":
        return e.rabbit
          ? [
              `Rabbit takes off, drawing the gunner’s eye. ${e.id === "you" ? "You're free." : whom(e.id) + " can move again."}`,
            ]
          : [];
      case "braced":
        return ["The feet lock. Half cover on both sides of the timetable."];
      case "flare":
        return ["You light a flare. Whoever is near it has nowhere to hide."];
      case "fades":
        return ["A flare burns out."];
      case "zip":
        return ["You go up a line, and come down somewhere else."];
      case "reel":
        return [`You reel ${whom(e.targetId)} in, to right beside you.`];
      case "immune":
        return [SPARED[e.to]];
      case "dose":
        return [`You give ${whom(e.targetId)} ${e.far ? "part" : "all"} of it, for ${e.damage}.`];
      case "noise":
        return [`The noise hits ${e.hit.map((h) => `${whom(h.id)} for ${h.damage}`).join(", ")}.`];
      case "live":
        return ["You are live. None of them has any cover from you."];
      case "dark":
        return ["The light goes out."];
      case "backup":
        return [
          `${COUNT[e.officers.length] ?? e.officers.length} officers come in ${e.back ? "behind them" : `by the ${waysIn(after).street}`}, on your side.`,
        ];
      case "offer":
        return [`${who(e.targetId)} takes the money.`];
      case "paid":
        if (e.earned) return [`${who(e.targetId)} leaves.`];
        return [`${who(e.targetId)} takes the money and leaves.`];
      case "ride":
        return [
          `Your car comes through the wall${e.hit.length ? ` and over ${e.hit.map((h) => `${whom(h.id)} for ${h.damage}`).join(", ")}` : ""}.`,
        ];
      case "mark":
        return [`${who(e.id)} has ${whom(e.targetId)} lined up. The shot comes next turn.`];
      case "unmark":
        return [`${who(e.id)} loses the shot.`];
      case "shove":
        return [`${did(e.id, "are", "is")} thrown back.`];
      case "cool":
        return [`${who(e.id)} lets the gun cool.`];
      case "breach":
        return [
          e.how === "eject"
            ? `${who(e.id)} empties ${e.targetId === "you" ? "your" : `${whom(e.targetId)}'s`} gun onto the floor.`
            : e.how === "lock"
              ? `${who(e.id)} locks your chrome for a turn.`
              : `${who(e.id)} burns ${whom(e.targetId)} from the inside for ${e.damage}.`,
        ];
      case "raise":
        return [`${did(e.id, "get", "gets")} ${whom(e.targetId)} back up, with ${e.hp} HP.`];
      case "mend":
        return [`${who(e.id)} puts ${e.healed} HP back in ${whom(e.targetId)}.`];
      case "wreck":
        return [`${did(e.id, "shoot", "shoots")} the ${thingName(after, e.coverId)}.`];
      case "fuse":
        return [`The ${thingName(after, e.coverId)} is burning. It will go up.`];
      case "boom":
        return [`The ${thingName(after, e.coverId)} blows up. ${takes(e.hurt)}`];
      case "spark":
        return [`The ${thingName(after, e.coverId)} arcs. ${takes(e.hurt)}`];
      case "topple":
        return [
          `${did(e.id, "push", "pushes")} the ${thingName(after, e.coverId)} over. ${takes(e.hurt)}`,
        ];
      case "alight":
        return [`${did(e.id, "are", "is")} on fire.`];
      case "burn":
        return [`${did(e.id, "burn", "burns")} for ${e.damage}.`];
      case "douse":
        return [`${did(e.id, "put yourself", "puts it")} out.`];
      case "goal":
        return [`${goalSaid(after, e.now)}.`];
      case "work":
        return [`${did(e.id, "work", "works")} on the ${thing(after)}: ${e.done} of ${e.need}.`];
      case "phase":
        return [`${who(e.id)} is hurt, and angry about it.`];
      case "shrug":
        return [`${who(e.id)} shrugs it off.`];
      case "omen":
        return [
          `${who(e.id)} ${e.what === "leap" ? "is going to come down on" : "is about to blow the speakers by"} what is marked on the floor. Be off it by the end of your turn.`,
        ];
      case "slam":
        return [
          `${who(e.id)} ${e.what === "leap" ? "comes down on it" : "blows the speakers"}. ${takes(e.hurt)}`,
        ];
      case "wake":
        return [`${who(e.id)} gets ${e.up.map((u) => whom(u.id)).join(" and ")} back up.`];
      case "box":
        return [
          e.left
            ? `The box on their back is cracked. ${e.left} more would do it.`
            : "The box on their back comes apart.",
        ];
      case "drop":
        return [
          `${e.ids.map((id) => who(id)).join(" and ")} ${e.ids.length > 1 ? "drop" : "drops"} where they stand.`,
        ];
      case "over":
        return after.outcome === "left"
          ? []
          : [e.won ? "It is over. You are still standing." : "It is over."];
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
  tank: "'s tank",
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

export const thingAt = (state: Skirmish, coverId: string | null) => {
  const name = coverId ? thingName(state, coverId) : "wall";
  return `The ${name} ${name.endsWith("s") ? "are" : "is"} in the way`;
};

/** What somebody is about to do, in as few words as it takes. */
export function intentOf(plan: Plan, state: Skirmish): string {
  const them = () => (plan.targetId === "you" ? "you" : nameOf(state.fighters[plan.targetId]!));
  if (plan.kind === "raise") return `Gets ${them()} up`;
  if (plan.kind === "mend") return `Patches ${them()} up`;
  if (plan.kind === "mark" && plan.targetId !== "you") return `Lines ${them()} up`;
  if (plan.kind === "breach" && plan.how) return BREACH[plan.how];
  if (plan.kind === "chew" && plan.breaks && plan.targetId === "you")
    return "Shoots your cover away";
  if (plan.kind === "wreck") return `Shoots the ${thingName(state, plan.thing!)} by ${them()}`;
  if (plan.kind === "lob") return `Throws ${ONE[plan.lob!.kind] ?? "one"} at ${them()}`;
  if (plan.kind === "torch" && plan.targetId !== "you") return `Burns ${them()}`;
  if (plan.kind === "topple") return `Pushes the ${thingName(state, plan.thing!)} on ${them()}`;
  const { blade } = state.fighters[plan.id]!;
  if (plan.kind === "strike" && blade && plan.targetId === "you") return bladeOf(blade).name;
  if (
    plan.targetId === "you" ||
    ["reel", "fetch", "wait", "cool", "clear", "douse", "search"].includes(plan.kind)
  )
    return INTENT[plan.kind];
  return `${plan.kind === "shoot" ? "Shoots" : "After"} ${nameOf(state.fighters[plan.targetId]!)}`;
}
/** A gun's name in the middle of a sentence. */
export const inWords = (name: string) => (name === name.toUpperCase() ? name : name.toLowerCase());
/** Everything the matter with them besides being hurt. */
export const ailing = (f: Fighter, coolingShown = false): string[] =>
  [
    f.burning && "On fire",
    f.sick && "Poisoned",
    f.turned && "Yours",
    f.spent && !coolingShown && "Too hot",
    f.trouble === "jammed" && "Jammed",
    f.trouble === "dropped" && "No gun",
    f.dazed === "blind" && "Blind",
    f.dazed === "deaf" && "Deaf",
    f.maimed && "One arm",
    f.lame && "Lame",
  ].filter((w): w is string => !!w);
const ONE: Partial<Record<GrenadeId, string>> = {
  frag: "a grenade",
  fire: "a fire bomb",
  gas: "gas",
  emp: "an EMP",
  flash: "a flashbang",
};
/** What did not work on the player, and what saw to that. */
const SPARED = {
  flash: "The flash does nothing to you.",
  gas: "You breathe straight through it.",
  emp: "Your chrome does not even flicker.",
} as const;
const INTENT: Record<Plan["kind"], string> = {
  strike: "Goes for you",
  close: "Coming for you",
  shoot: "Shoots",
  pin: "Pins you",
  flank: "Goes round you",
  circle: "Circling",
  reel: "Loses this turn",
  fetch: "Sees to their gun",
  wait: "Waits",
  mark: "Lines you up",
  snipe: "Takes the shot",
  bash: "Shield, in your face",
  chew: "Opens up on you",
  cool: "Gun too hot",
  breach: "Into your chrome",
  raise: "Gets them up",
  mend: "Patches them up",
  flee: "Running for it",
  wreck: "Uses the room",
  topple: "Uses the room",
  clear: "Getting clear",
  douse: "Putting it out",
  torch: "Burns you out",
  lob: "Throws one at you",
  search: "Looking for you",
};
const COUNT = ["", "One", "Two", "Three", "Four"];
const BREACH: Record<Breach, string> = {
  eject: "Empties your gun",
  burn: "Burns you",
  lock: "Locks your chrome",
};
