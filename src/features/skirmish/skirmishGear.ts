/** What each gun, each piece of chrome and each Role's own move is in words, and what it
 * needs pointing at. What any of it does is the engine's; nothing here is a rule. */
import {
  characterOf,
  chromeOf,
  gunOf,
  refusal,
  roleCostOf,
  roleMoveOf,
  SKIRMISH,
  standing,
  youIn,
  type CharacterId,
  type ChromeId,
  type GunId,
  type Injury,
  type RoleWay,
  type Skirmish,
  type SkirmishAction,
  type Way,
} from "@/engine/skirmish";
import { tilesFor } from "@/engine";

const R = SKIRMISH.roleMoves,
  C = SKIRMISH.chrome;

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
/** The ways to shoot at somebody, and what each is for. */
export const WAYS: Record<Way, { name: string; does: (gun: GunId) => string }> = {
  body: { name: "Body", does: () => "The easy shot." },
  head: { name: "Head", does: () => "Twice the damage." },
  arm: { name: "Arm", does: () => "Half damage. They drop what they are holding." },
  leg: { name: "Leg", does: () => "Half damage. They barely walk after it." },
  burst: {
    name: "Burst",
    does: (gun) => `${gunOf(gun).burst} rounds, each with its own chance.`,
  },
  pin: {
    name: "Pin",
    does: (gun) => `${gunOf(gun).burst} rounds. Hit or miss, they stay put and shoot badly.`,
  },
};
/** What a gun is good for, in a line. */
export const GUN: Partial<Record<GunId, string>> = {
  heavy_pistol: "Goes for a head, an arm or a leg.",
  shotgun: "Puts them on their back, up close.",
  assault_rifle: "Three at once, or keep somebody pinned.",
  smg: "Sprays. Best across a table.",
  sniper_rifle: "Stand still and nobody is far enough away.",
};
/** What a wound that stays does, once there is a ripperdoc bill for it. */
export const INJURY: Record<Injury, { name: string; does: string }> = {
  arm: { name: "Ruined arm", does: "Anything bigger than a pistol shakes in it." },
  leg: { name: "Ruined leg", does: "You walk like it, too." },
  eye: { name: "Lost eye", does: "Far away is a guess." },
};

export type GearId = "chrome" | "role";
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
export const ROLE_MOVE: Record<CharacterId, Words> = {
  solo: {
    label: "Everybody",
    needs: "nothing",
    does: "One shot at every one of them you can see, for one action.",
  },
  netrunner: {
    label: "Hack",
    needs: "person",
    verb: "Do it",
    does: "Get into the chrome of anybody you can see.",
  },
  tech: {
    label: "Turret",
    needs: "square",
    hint: "Pick where it stands.",
    does: "Shoots at somebody every turn, until somebody shoots it.",
  },
  medtech: {
    label: "Black case",
    needs: "person",
    verb: "Do it",
    does: `One dose left. It puts ${R.medtech.patch.heals} HP back in you, or takes ${R.medtech.dose.damage} out of somebody beside you.`,
  },
  rockerboy: {
    label: "Noise",
    needs: "nothing",
    does: "Everybody near enough is thrown out from behind their cover, with their ears bleeding.",
  },
  media: {
    label: "Go live",
    needs: "nothing",
    does: `A camera with a very bright light on it. Nobody has any cover from you for ${R.media.rounds} turns.`,
  },
  lawman: {
    label: "Backup",
    needs: "nothing",
    does: "Two officers, through the street door, on your side.",
  },
  exec: {
    label: "Buy out",
    needs: "person",
    verb: "Pay them",
    does: "One of them takes the money and goes home. Only somebody you have not hurt.",
  },
  fixer: {
    label: "Stash",
    needs: "square",
    hint: "Pick where it lands.",
    does: "You hid something in here once. Get to it, and you have one shot with it.",
  },
  nomad: {
    label: "The car",
    needs: "square",
    hint: "Pick where it stops.",
    does: "Yours, through the wall, over whoever is in that row. It stays where it stops.",
  },
};
export const ROLE_WAY: Record<RoleWay, { name: string; does: string }> = {
  jam: { name: "Jam the gun", does: "They spend their next turn clearing it." },
  blind: { name: "Kill the eyes", does: "They can hardly hit anything on their next turn." },
  turn: { name: "Turn them", does: "They go for their own side on their next turn." },
  patch: { name: "Patch yourself up", does: `${R.medtech.patch.heals} HP, now.` },
  dose: {
    name: "Give them all of it",
    does: `${R.medtech.dose.damage} damage, and no armor helps. They have to be beside you.`,
  },
};

export type Gear = Words & {
  id: GearId;
  /** Its proper name. */
  name: string;
  left: number;
  cost: string;
  /** Everything it could be used for now. */
  can: GearAction[];
  /** Why it cannot be used at all, when it cannot. */
  why: string | null;
  ways: RoleWay[];
};
export type GearAction = Extract<SkirmishAction, { kind: GearId }>;
const WAYS_OF: Partial<Record<CharacterId, RoleWay[]>> = {
  netrunner: ["jam", "blind", "turn"],
  medtech: ["patch", "dose"],
};
export const usesOf = (how: RoleWay) =>
  how === "jam" || how === "blind" || how === "turn" ? R.netrunner[how].uses : 1;

/** The chrome or the Role move of whoever the player is, and where it can go from here. */
export function gearOf(state: Skirmish, id: GearId): Gear {
  const { chrome } = characterOf(state.who);
  const words = id === "chrome" ? CHROME[chrome] : ROLE_MOVE[state.who];
  const ways = id === "role" ? (WAYS_OF[state.who] ?? []) : [];
  const foes = standing(state, "them");
  const all: GearAction[] =
    words.needs === "nothing"
      ? [{ kind: id }]
      : words.needs === "square"
        ? tilesFor(state.arena).map((at) => ({ kind: id, at }))
        : ways.length
          ? ways.flatMap((how): GearAction[] =>
              how === "patch"
                ? [{ kind: "role", how }]
                : foes.map((f) => ({ kind: "role", how, targetId: f.id })),
            )
          : foes.map((f) => ({ kind: id, targetId: f.id }));
  const can = all.filter((a) => !refusal(state, a));
  const free = id === "chrome" && chromeOf(chrome).cost === 0;
  return {
    ...words,
    id,
    ways,
    can,
    name: id === "chrome" ? chromeOf(chrome).name : roleMoveOf(state.who).name,
    left: id === "chrome" ? state.chrome : state.special,
    cost: free
      ? "Free"
      : id === "role" && roleCostOf(state.who) > 1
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
    const at = a.targetId ? state.fighters[a.targetId]!.tile : a.at;
    return at ? Math.hypot(at.col - tile.col, at.row - tile.row) || 99 : 0;
  };
  return [...all].sort((a, b) => far(a) - far(b))[0]!;
}
export const gearRadius = (state: Skirmish) => (state.who === "fixer" ? R.fixer.radius : null);
