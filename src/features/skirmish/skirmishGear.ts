/** What each gun, each piece of chrome and each Role's own move is in words, and what it
 * needs pointing at. What any of it does is the engine's; nothing here is a rule. */
import {
  costNow,
  beside,
  bladeOf,
  byHandNow,
  CARDS,
  chromeOf,
  frontRow,
  gunOf,
  grenadeOf,
  healsFor,
  holds,
  itemOf,
  listens,
  learnedCost,
  learnedNeeds,
  pairCost,
  pairNeeds,
  pairWith,
  partNow,
  rabbitTargets,
  ranksOf,
  refusal,
  roleMoveOf,
  SKIRMISH,
  standing,
  youIn,
  type Blade,
  type BladeId,
  type CharacterId,
  type ChromeId,
  type FriendRole,
  type GunId,
  type Injury,
  type ItemId,
  type RoleWay,
  type Skirmish,
  type Gun,
  type SkirmishAction,
  type Way,
} from "@/engine/skirmish";
import { tilesFor, type Tile } from "@/engine";

const C = SKIRMISH.chrome;
const I = SKIRMISH.items;

/** What the ten of them do, as the rules call it. */
export const ROLE: Record<CharacterId, string> = {
  solo: "Solo",
  netrunner: "Netrunner",
  tech: "Tech",
  medtech: "Medtech",
  rockerboy: "Rockerboy",
  media: "Media",
  exec: "Exec",
  lawman: "Lawman",
  fixer: "Fixer",
  nomad: "Nomad",
};
const DOES: Record<NonNullable<Gun["does"]>, string> = {
  fry: "Burns out chrome and machines. Jams the gun of anybody else.",
  scream: "Leaves them reeling, and everybody beside them deaf.",
  acid: "Eats their armor. A good one takes their eyes as well.",
};
/** The ways to shoot at somebody, and what each is for. */
export const WAYS: Record<Way, { name: string; does: (gun: GunId) => string }> = {
  body: {
    name: "Body",
    does: (gun) => {
      const { does, spares, rails, stream } = gunOf(gun);
      if (does) return DOES[does];
      if (stream) return "Everybody that way burns, whatever they are behind.";
      if (rails) return "Through cover, armor, them, and whoever is behind them.";
      return spares ? "Puts them out, and leaves them breathing." : "The easy shot.";
    },
  },
  head: { name: "Head", does: () => "Twice the damage." },
  arm: { name: "Arm", does: () => "Half damage. They drop what they are holding." },
  leg: { name: "Leg", does: () => "Half damage. They barely walk after it." },
  burst: {
    name: "Burst",
    does: (gun) => `${gunOf(gun).burst} rounds, each with its own chance.`,
  },
  tank: { name: "Tank", does: () => "It goes up, and takes everybody near it along." },
  pin: {
    name: "Pin",
    does: (gun) => `${gunOf(gun).burst} rounds. Hit or miss, they stay put and shoot badly.`,
  },
};
/** What some have on their back is not a tank. */
export const BOX: (typeof WAYS)["tank"] = {
  name: "Box",
  does: () => "It comes off a piece at a time, and nobody gets back up without it.",
};
/** What a gun is good for, in a line. */
export const GUN: Partial<Record<GunId, string>> = {
  heavy_pistol: "Goes for a head, an arm or a leg.",
  shotgun: "Puts them on their back, up close.",
  assault_rifle: "Three at once, or keep somebody pinned.",
  smg: "Sprays. Best across a table.",
  sniper_rifle: "Stand still and nobody is far enough away.",
  hurricane: "Two shells at once. It takes your whole turn to fill.",
  malorian: "The second shot is as good as the first.",
  helix: "Five at a time, and the furniture goes first.",
  railgun: "Nothing stops it. Not armor, not a wall of steel.",
  flamethrower: "Never misses, and does not reach far.",
  dartgun: "Quiet, and what is on the end does the work.",
  microwaver: "Cooks chrome. Jams guns.",
  shrieker: "Nobody near it can hear, or think.",
  air_pistol: "Eats armor off them for the next shot.",
};
/** Everything of theirs there is a button for, in the order the buttons come. */
export const kitOf = (state: Skirmish): Exclude<GearId, "item">[] => [
  ...(youIn(state).blade ? (["strike"] as const) : []),
  ...state.fitted,
  // Whoever came along does what anybody could. The rest is the player's own.
  ...(state.lent ? [] : (["role"] as const)),
  ...(pairWith(state) ? (["pair"] as const) : []),
  ...(state.learned && !state.lent ? (["learned"] as const) : []),
  ...(!state.lent && standing(state, "them").some((f) => listens(state, f))
    ? (["talk"] as const)
    : []),
];
/** What a wound that stays does, once there is a ripperdoc bill for it. */
export const INJURY: Record<Injury, { name: string; does: string }> = {
  arm: { name: "Ruined arm", does: "Anything bigger than a pistol shakes in it." },
  leg: { name: "Ruined leg", does: "You walk like it, too." },
  eye: { name: "Lost eye", does: "Far away is a guess." },
};

/** A piece of chrome, the Role's own move, whatever they hit people with, their mouth,
 * something out of their pockets, what they and somebody else do together, or what somebody
 * showed them how to do. */
export type GearId = ChromeId | "role" | "strike" | "talk" | "item" | "pair" | "learned";
/** What it has to be pointed at before it does anything. */
type Needs = "nothing" | "person" | "square";
type Words = {
  /** On the button. */
  label: string;
  does: string;
  needs: Needs;
  /** On the button that does it, once somebody has been picked. */
  verb?: string;
  /** While a square is being picked. */
  hint?: string;
};
export const CHROME: Record<ChromeId, Words> = {
  sandevistan: {
    label: "Sandevistan",
    needs: "nothing",
    does: `The world slows down and you do not. ${C.sandevistan.actions} more actions, and nobody can touch you on the move.`,
  },
  wolvers: {
    label: "Wolvers",
    needs: "person",
    verb: "Open them up",
    does: `Blades out of both arms, on anybody within ${C.wolvers.squares} squares. You end up beside them.`,
  },
  boosters: {
    label: "Leap",
    needs: "square",
    hint: "Pick where you come down.",
    does: "Over anything that is not a wall. Whoever you land beside is knocked off their stride.",
  },
  cyberarm: {
    label: "Throw them",
    needs: "person",
    verb: "Throw them",
    does: "Pick up whoever is beside you and put them through whatever is behind them.",
  },
  reflex: {
    label: "Reflexes",
    needs: "nothing",
    does: `Hard to hit until your next turn: ${SKIRMISH.odds.dodging * 10}% off every shot at you. Shakes off being pinned.`,
  },
};
const most = (n: number, one: string, more: string) => (n > 1 ? more : one);
/** What only their Role can do, at the Rank they have. */
const ROLE_MOVE: { [W in CharacterId]: (move: RoleMoves[W]) => Words } = {
  solo: (m) => ({
    label: "Everybody",
    needs: "nothing",
    does: `One shot at every one of them you can see, for one action.${m.more ? ` Each that lands does ${m.more} more.` : ""}`,
  }),
  netrunner: () => ({
    label: "Hack",
    needs: "person",
    verb: "Do it",
    does: "Get into the chrome of anybody you can see.",
  }),
  tech: () => ({
    label: "Turret",
    needs: "square",
    hint: "Pick where it stands.",
    does: "Shoots at somebody every turn, until somebody shoots it.",
  }),
  medtech: (m) => ({
    label: "Black case",
    needs: "person",
    verb: "Do it",
    does: `One dose puts ${m.patch.heals} HP back in you, or takes ${m.dose.damage} out of somebody beside you.`,
  }),
  rockerboy: () => ({
    label: "Noise",
    needs: "nothing",
    does: "Everybody near enough is thrown out from behind their cover, with their ears bleeding.",
  }),
  media: (m) => ({
    label: "Go live",
    needs: "nothing",
    does: `A camera with a very bright light on it. Nobody has any cover from you for ${m.rounds} turns${m.tenths ? `, and you are ${m.tenths * 10}% surer of them` : ""}.${m.shakes ? ` They are ${m.shakes * 10}% less sure of you.` : ""}`,
  }),
  lawman: (m) => ({
    label: "Backup",
    needs: "nothing",
    does: `${COUNT[m.officers] ?? m.officers} officers, through the street door, on your side.`,
  }),
  exec: (m) => ({
    label: "Buy out",
    needs: "person",
    verb: "Pay them",
    does: `One of them takes the money and goes home.${m.hurt ? "" : " Only somebody you have not hurt."}`,
  }),
  fixer: (m) => ({
    label: "Stash",
    needs: "square",
    hint: "Pick where it lands.",
    does: `You hid something in here once. Get to it, and you have ${most(m.uses, "one shot", "two shots")} with it.`,
  }),
  nomad: () => ({
    label: "The car",
    needs: "square",
    hint: "Pick where it stops.",
    does: "Yours, through the wall, over whoever is in that row. It stays where it stops.",
  }),
};
type RoleMoves = (typeof SKIRMISH)["roleMoves"];
const COUNT = ["No", "One", "Two", "Three", "Four"];
export const roleWords = (who: CharacterId, rank?: number): Words =>
  (ROLE_MOVE[who] as (move: unknown) => Words)(roleMoveOf(who, rank));
/** The same, with what the player's cards make of it. */
function roleNow(state: Skirmish): Words {
  const words = roleWords(state.who, state.rank);
  if (byHandNow(state))
    return {
      label: "One by one",
      needs: "nothing",
      does: "With your gun away: go from one of them to the next, a blow at each, for one action.",
    };
  const more: string[] = [];
  const part = partNow(state);
  if (part < 1 && state.who === "tech") more.push("This one is thrown together: it won't last.");
  else if (part < 1 && state.who !== "exec")
    more.push(`This one does ${part > 0.5 ? "a third less" : "half the damage"}.`);
  if (holds(state, "it_spreads") && !state.done?.includes("it_spreads"))
    more.push("The first gun you jam, or eyes you kill, whoever is close by gets it too.");
  if (holds(state, "ugly_thing"))
    more.push("This turn, whoever is nearest to it shoots at it and not at you.");
  if (holds(state, "from_over_here"))
    more.push(
      `Thrown from up to ${CARDS.from_over_here.metres} metres off, it does ${partDose(state)}.`,
    );
  if (holds(state, "front_row"))
    more.push(
      `Anybody within ${CARDS.front_row.metres} metres loses their next turn. That is ${frontRow(state).length} of them now.`,
    );
  if (holds(state, "on_camera"))
    more.push("Anybody under half their HP runs for the way out while it's on.");
  if (holds(state, "round_the_back"))
    return {
      ...words,
      does: words.does.replace("through the street door", "in right behind them"),
    };
  if (holds(state, "notice_period")) more.push("They shoot one of the others on the way out.");
  if (holds(state, "and_a_vest") && !state.done?.includes("and_a_vest"))
    more.push(`There is a vest in it, for the next ${CARDS.and_a_vest.takes} damage.`);
  if (holds(state, "in_their_hands") && !state.done?.includes("in_their_hands"))
    more.push("The first gun you jam goes off in their hands.");
  if (holds(state, "second_opinion")) more.push("Once a turn it has a go at whoever you miss.");
  if (holds(state, "never_empty")) more.push("If anybody goes down, your gun is loaded again.");
  if (holds(state, "always_a_fan") && !state.done?.includes("always_a_fan"))
    more.push("The first of them it leaves under half their HP goes home.");
  if (holds(state, "not_on_camera") && !state.done?.includes("not_on_camera"))
    more.push("The first shot at you after that misses.");
  if (holds(state, "they_talk")) more.push("Your next shot after that can't miss.");
  if (holds(state, "high_beams"))
    more.push(`Anybody within ${CARDS.high_beams.metres} metres of where it stops is blinded.`);
  if (holds(state, "get_in"))
    more.push(
      "Bring it through where you stand, or right beside you, and you get in, and get out where it stops.",
    );
  return more.length ? { ...words, does: [words.does, ...more].join(" ") } : words;
}
/** What of a dose arrives, when it is thrown. */
export const partDose = (state: Skirmish): number =>
  Math.round(roleMoveOf("medtech", state.rank).dose.damage * CARDS.from_over_here.share);
/** What the next Rank that changes anything here would do for them. */
export const nextRank = (who: CharacterId, rank: number): string | null => {
  const next = ranksOf(who).find((r) => r.at > rank);
  return next ? `At Rank ${next.at}: ${next.gives}` : null;
};
export function roleWay(how: RoleWay, state: Skirmish): { name: string; does: string } {
  const { patch, dose } = roleMoveOf("medtech", state.rank);
  const { metres } = CARDS.from_over_here;
  return {
    jam: { name: "Jam the gun", does: "They spend their next turn clearing it." },
    blind: { name: "Kill the eyes", does: "They can hardly hit anything on their next turn." },
    turn: { name: "Turn them", does: "They go for their own side on their next turn." },
    patch: {
      name: "Patch yourself up",
      does: `${patch.heals} HP, now.${holds(state, "no_hands") ? " It takes no action." : ""}`,
    },
    dose: {
      name: "Give them all of it",
      does: holds(state, "from_over_here")
        ? `${dose.damage} damage beside you, or ${partDose(state)} from up to ${metres} metres off. No armor helps.`
        : `${dose.damage} damage, and no armor helps. They have to be beside you.`,
    },
  }[how];
}

export type Gear = Words & {
  id: GearId;
  /** Which thing out of their pockets. */
  what?: ItemId;
  /** Its proper name. */
  name: string;
  /** Uses, for what runs out. */
  left: number | null;
  cost: string;
  /** Everything it could be used for now. */
  can: GearAction[];
  /** Why it cannot be used at all, when it cannot. */
  why: string | null;
  ways: RoleWay[];
  /** What more of their Role would add to it. */
  next: string | null;
};
export type GearAction = Extract<
  SkirmishAction,
  { kind: "chrome" | "role" | "strike" | "talk" | "item" | "pair" | "learned" }
>;
export type GearKind = GearAction["kind"];
export const kindOfGear = (id: GearId): GearKind =>
  id === "role" ||
  id === "strike" ||
  id === "talk" ||
  id === "item" ||
  id === "pair" ||
  id === "learned"
    ? id
    : "chrome";
const WAYS_OF: Partial<Record<CharacterId, RoleWay[]>> = {
  netrunner: ["jam", "blind", "turn"],
  medtech: ["patch", "dose"],
};
export const usesOf = (how: RoleWay, rank?: number) =>
  how === "jam" || how === "blind" || how === "turn" ? roleMoveOf("netrunner", rank)[how].uses : 1;

/** What going for somebody by hand is called, by what it is done with. */
const BY_HAND: Record<Blade["kind"], { label: string; verb: string }> = {
  fists: { label: "Hit", verb: "Hit them" },
  club: { label: "Hit", verb: "Hit them" },
  knife: { label: "Stab", verb: "Stab them" },
  sword: { label: "Cut", verb: "Cut them" },
  claws: { label: "Cut", verb: "Cut them" },
};
/** What becomes of whoever one of those finishes, and what it asks of whoever has it. */
export const bladeDoes = (id: BladeId, state: Skirmish) => {
  const { spares, bothHands } = bladeOf(id);
  return [
    spares
      ? "It puts them out, and leaves them breathing."
      : "Whoever that finishes does not get up.",
    bothHands && state.ward && "It takes both hands, so no shield.",
  ]
    .filter(Boolean)
    .join(" ");
};
const strikeWords = (state: Skirmish): Words => {
  const blade = youIn(state).blade ?? "fists";
  return {
    ...BY_HAND[bladeOf(blade).kind],
    needs: "person",
    does: `Go for somebody within ${SKIRMISH.strike.squares} squares. ${bladeDoes(blade, state)}`,
  };
};
const TALK: Words = {
  label: "Talk down",
  needs: "person",
  verb: "Say it",
  does: "Tell them it is over. If they believe you, nobody else gets hurt. You get one go at each of them.",
};
const P = SKIRMISH.pairs;
/** What the player and somebody who would bleed for them do together, by what that somebody is
 * good at: on the button, and once it has been done. */
type Together = { name: string; says: string; does: (at: string) => string };
const PAIR = {
  trigger: {
    name: "Crossfire",
    says: "They open up on somebody, and while that has their attention you take your shot.",
    does: (at) => `both of you, at ${at}.`,
  },
  bruiser: {
    name: "Hold them still",
    says: "They run in and hit somebody hard enough to put them off their feet. You take the shot.",
    does: (at) => `they go in, and you take ${at}.`,
  },
  wirehead: {
    name: "Lights out",
    says: "Whatever gun they have stops working, and anything without one is thrown off balance. Then you fire.",
    does: (at) => `everything ${at} has goes dead, and you fire.`,
  },
  sawbones: {
    name: "On me",
    says: `They get to you through all of it. ${P.heals} HP back in each of you, and you are both hard to hit until your next turn.`,
    does: () => "they get to you, and get you moving.",
  },
} satisfies Record<string, Together>;
export const pairOf = (as: FriendRole): Together =>
  (PAIR as Partial<Record<FriendRole, Together>>)[as] ?? PAIR.trigger;
const pairWords = (state: Skirmish): Words => {
  const { name, role } = pairWith(state)!;
  const { name: label, says } = pairOf(role);
  return {
    label,
    needs: pairNeeds(role) ? "person" : "nothing",
    verb: "Now",
    does: `You and ${name ?? "them"}, once a fight. ${says} It costs them ${state.mate?.id === state.pair!.id ? "an action" : "their turn"} too.`,
  };
};
const L = SKIRMISH.learned;
/** The same for what a friend showed them how to do. */
const LEARNED = {
  trigger: {
    name: "Where it'll be",
    says: `One shot, already lined up. ${SKIRMISH.odds.marked * 10}% surer than it would be.`,
    does: (at) => `where ${at} is going to be.`,
  },
  bruiser: {
    name: "In the heel",
    says: "You go for somebody, and they go off their feet with it.",
    does: (at) => `it's in the heel, and ${at} finds out.`,
  },
  wirehead: {
    name: "Give it the idea",
    says: "Somebody's gun stops working, and so does the nearest one to it.",
    does: (at) => `you give whatever ${at} has the idea.`,
  },
  sawbones: {
    name: "One-handed",
    says: `You see to yourself, badly, and badly is fine. ${L.heals} HP back.`,
    does: () => "one hand, and your eyes shut.",
  },
} satisfies Record<string, Together>;
export const learnedOf = (as: FriendRole): Together =>
  (LEARNED as Partial<Record<FriendRole, Together>>)[as] ?? LEARNED.trigger;
const learnedWords = (state: Skirmish): Words => {
  const { as, from } = state.learned!;
  const { name: label, says } = learnedOf(as);
  return {
    label,
    needs: learnedNeeds(as) ? "person" : "nothing",
    verb: "Now",
    does: `${says} ${from} showed you how. Once a fight.`,
  };
};
/** Everything there is under the Items button, as a hand reaching for it would put it. */
type Hands = Parameters<typeof healsFor>[0];
const ITEM: Record<ItemId, (state: Hands) => Omit<Words, "label">> = {
  hypo: (s) => ({
    needs: "nothing",
    verb: "Use it",
    does: `Puts ${healsFor(s, "hypo")} HP back. Once a fight.`,
  }),
  bag: (s) => ({
    needs: "nothing",
    verb: "Use it",
    does: `Your whole turn, and it puts ${healsFor(s, "bag")} HP back. Better hands do better.`,
  }),
  flare: () => ({
    needs: "square",
    verb: "Throw it",
    hint: "Pick where it lands.",
    does: `For ${I.flare.rounds} turns whoever is in the light is ${I.flare.tenths * 10}% easier to hit, and ${I.flare.glare * 10}% worse at hitting anybody who is not.`,
  }),
  rabbit: () => ({
    needs: "person",
    verb: "Release Rabbit",
    hint: "Pick somebody pinned down.",
    does: "Break a pin on yourself or one companion you can see. Nobody moves. Spent on use.",
  }),
  panel: () => ({
    needs: "square",
    verb: "Brace it",
    hint: "Choose an open square beside you.",
    does: "Plant destructible half cover. Both sides can use it. Get it back as scrap if it survives a win.",
  }),
  grapple: () => ({
    needs: "square",
    verb: "Go",
    hint: "Pick where you come down.",
    does: "Up a line and down somewhere else, over anything that is not a wall. Nobody gets a shot at you on the way.",
  }),
  poison: () => ({
    needs: "nothing",
    verb: "Coat it",
    does: `On whatever you cut people with. The next ${I.poison.hits} you cut go on losing HP.`,
  }),
  biotoxin: () => ({
    needs: "nothing",
    verb: "Coat it",
    does: `The same as poison, and a great deal worse. It lasts ${I.biotoxin.hits} cuts.`,
  }),
  popgun: () => ({
    needs: "person",
    verb: "Fire",
    does: "Out of your arm, on top of everything else you do. Once a turn.",
  }),
  dart: () => ({
    needs: "person",
    verb: "Fire",
    does: "Out of your eye. Nobody hears it, and what is on it does the work.",
  }),
  tube: () => ({
    needs: "square",
    verb: "Fire",
    hint: "Pick where it lands.",
    does: "A grenade out of your arm, and none out of your bag.",
  }),
  hand: () => ({
    needs: "person",
    verb: "Reel them in",
    does: "Out from behind whatever they are behind, to right beside you, with no idea what happened.",
  }),
};
/** What one of them does, in hands no better than anybody's. */
export const itemWords = (what: ItemId): string => ITEM[what]({}).does;
/** One of the things in their pockets, or fitted to them, and where it can go from here. */
export function itemGear(state: Skirmish, what: ItemId): Gear {
  const words = ITEM[what](state);
  const base = { kind: "item", what } as const;
  const all: GearAction[] =
    words.needs === "nothing"
      ? [base]
      : words.needs === "square"
        ? tilesFor(state.arena).map((at) => ({ ...base, at }))
        : (what === "rabbit" ? rabbitTargets(state) : standing(state, "them")).map((f) => ({
            ...base,
            targetId: f.id,
          }));
  const can = all.filter((a) => !refusal(state, a));
  const { name, cost } = itemOf(what);
  return {
    ...words,
    id: "item",
    what,
    label: name,
    name,
    ways: [],
    can,
    left: state.items?.[what] ?? 0,
    next: null,
    cost: COSTS[cost]!,
    why: can.length ? null : ((all[0] && refusal(state, nearest(state, all))) ?? "Not now."),
  };
}
const COSTS = ["Free", "1 action", "Your whole turn"];
/** Everything they have besides a gun, and where it can go from here. */
export function gearOf(state: Skirmish, id: Exclude<GearId, "item">): Gear {
  const words =
    id === "role"
      ? roleNow(state)
      : id === "strike"
        ? strikeWords(state)
        : id === "talk"
          ? TALK
          : id === "pair"
            ? pairWords(state)
            : id === "learned"
              ? learnedWords(state)
              : CHROME[id];
  const kind = kindOfGear(id);
  const base = { kind, ...(kind === "chrome" && { piece: id as ChromeId }) } as GearAction;
  const ways = id === "role" ? (WAYS_OF[state.who] ?? []) : [];
  const foes = standing(state, "them");
  const all: GearAction[] =
    words.needs === "nothing"
      ? [base]
      : words.needs === "square"
        ? tilesFor(state.arena).map((at) => ({ ...base, at }) as GearAction)
        : ways.length
          ? ways.flatMap((how): GearAction[] =>
              how === "patch"
                ? [{ kind: "role", how }]
                : foes.map((f) => ({ kind: "role", how, targetId: f.id })),
            )
          : foes.map((f) => ({ ...base, targetId: f.id }));
  const can = all.filter((a) => !refusal(state, a));
  const cost =
    id === "role"
      ? costNow(state)
      : id === "pair"
        ? pairCost(pairWith(state)!.role)
        : id === "learned"
          ? learnedCost(state.learned!.as)
          : 1;
  const free = kind === "chrome" && chromeOf(id as ChromeId).cost === 0;
  return {
    ...words,
    id,
    ways,
    can,
    name:
      id === "role"
        ? roleMoveOf(state.who).name
        : id === "strike"
          ? bladeOf(youIn(state).blade ?? "fists").name
          : id === "talk" || id === "pair" || id === "learned"
            ? words.label
            : chromeOf(id).name,
    left:
      id === "role"
        ? state.special
        : id === "pair"
          ? state.pair!.used
            ? 0
            : 1
          : id === "learned"
            ? state.learned!.used
              ? 0
              : 1
            : id === "strike" || id === "talk"
              ? null
              : (state.chrome[id] ?? 0),
    // A Rank is something only somebody out of the game has more of to look forward to.
    next:
      id === "role" && !state.setup && !byHandNow(state)
        ? nextRank(state.who, state.rank ?? 0)
        : null,
    cost:
      id === "learned" && state.learned!.as === "bruiser"
        ? "1 action, and your turn is over"
        : free || cost < 1
          ? "Free"
          : cost > 1
            ? "Your whole turn"
            : "1 action",
    // Whatever stops the last thing tried stops all of them.
    why: can.length ? null : ((all[0] && refusal(state, nearest(state, all))) ?? "Not now."),
  };
}
/** The one worth explaining: whatever it would have been used on. */
function nearest(state: Skirmish, all: GearAction[]): GearAction {
  const { tile } = youIn(state);
  const far = (a: GearAction) => {
    const at = a.targetId ? state.fighters[a.targetId]!.tile : "at" in a ? a.at : undefined;
    return at ? Math.hypot(at.col - tile.col, at.row - tile.row) || 99 : 0;
  };
  return [...all].sort((a, b) => far(a) - far(b))[0]!;
}
/** How far round where it lands it reaches, for the one thing of theirs that goes off. */
export const gearRadius = (state: Skirmish, gear: Pick<Gear, "id" | "what">) =>
  gear.id === "role" && state.who === "fixer"
    ? roleMoveOf("fixer", state.rank).radius
    : gear.what === "flare"
      ? I.flare.radius
      : gear.what === "tube"
        ? grenadeOf("frag").radius
        : null;
/** Asking for it, pointed as it is, for whoever says why not. */
export const askFor = (
  { id, what }: Pick<Gear, "id" | "what">,
  { person, tile, how }: { person?: string | null; tile?: Tile | null; how?: RoleWay | null },
) =>
  ({
    kind: kindOfGear(id),
    ...(kindOfGear(id) === "chrome" && { piece: id }),
    ...(what && { what }),
    ...(person && { targetId: person }),
    ...(tile && { at: tile }),
    ...(id === "role" && how && { how }),
  }) as SkirmishAction;
