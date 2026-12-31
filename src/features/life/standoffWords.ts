/** What the moment before a fight says to the player. Every figure is the engine's. */
import {
  givingUp,
  listed,
  payOff,
  type LifeFight,
  type Standoff,
  type StandoffChoice,
  type StandoffMove,
  type StandoffRoll,
  type StandoffIdea,
} from "@/engine";

/** What each roll is for, as the player reads it and as the ledger keeps it. */
export function stakesOf(
  move: StandoffRoll,
  lead: string,
  idea?: Pick<StandoffIdea, "said" | "win" | "lose">,
) {
  if (idea)
    return {
      intent: `${idea.said.charAt(0).toUpperCase()}${idea.said.slice(1)}${/[.!?…”"]$/.test(idea.said) ? "" : "."}`,
      win: idea.win,
      lose: idea.lose,
    };
  switch (move) {
    case "stare":
      return {
        intent: `Make ${lead} be the one who looks away.`,
        win: "they back off",
        lose: "they do not blink, and there is less patience left",
      };
    case "talk":
      return {
        intent: `Talk ${lead} out of it.`,
        win: "they let it go",
        lose: "they are not having it, and there is less patience left",
      };
    case "run":
      return {
        intent: "Be out of there before anybody gets a hand on you.",
        win: "the player gets away",
        lose: "they are caught up with on the way out, and it is a fight",
      };
    default:
      return {
        intent: `Move before ${lead} knows it has started.`,
        win: "the player gets a move in before anybody else does",
        lose: "they saw it coming, and go first",
      };
  }
}

type Facing = { fight: LifeFight; standoff: Standoff; job?: unknown };

export const theyWant = ({ fight, standoff }: Facing): string => {
  const lead = listed([standoff.against[0]!.name]);
  const [they, mean] =
    standoff.against.length > 1
      ? ["They", "mean"]
      : [lead.charAt(0).toUpperCase() + lead.slice(1), "means"];
  return {
    beat: `${they} ${mean} to put you on the floor, and leave it there.`,
    rob: `${they} ${mean} to take what you have.`,
    arrest: `${they} ${mean} to take you in.`,
    kill: `${they} ${mean} to kill you.`,
  }[fight.wants];
};

export const howLong = ({ standoff }: Facing): string =>
  `Fail ${{ 1: "once", 2: "twice" }[standoff.left] ?? `${standoff.left} times`}${
    standoff.left < standoff.patience ? " more" : ""
  }, and they swing first.`;

/** What each is called and what it costs, before anybody presses it. */
export function moveWords(
  move: StandoffMove,
  facing: Facing,
  cash: number,
  skillName: string,
): { name: string; says: string; can: boolean } {
  const { fight, standoff } = facing;
  const lead = listed([standoff.against[0]!.name]);
  switch (move) {
    case "stare":
      return { name: "Stare them down", says: "Your COOL and your name against theirs", can: true };
    case "talk":
      return { name: "Talk them down", says: skillName, can: true };
    case "run":
      return {
        name: "Make a run for it",
        says: `${skillName}. Fail, and it starts by the way out`,
        can: true,
      };
    case "strike":
      return {
        name: "Hit first",
        says: `${skillName}. Win, and you get an extra move`,
        can: true,
      };
    case "pay": {
      const price = payOff(fight, standoff.against, cash);
      return {
        name: "Pay them off",
        says: price?.free
          ? `${price.ask}eb, no roll, and the company pays. Once a job`
          : price?.can
            ? `${price.ask}eb, no roll`
            : `They want ${price?.ask ?? 0}eb. You have ${Math.max(0, cash)}eb`,
        can: !!price?.can,
      };
    }
    case "surrender": {
      const { hours, cash: fine } = givingUp(cash);
      return {
        name: "Give yourself up",
        says: `No roll. ${hours} hours in a cell${fine ? ` and a ${fine}eb fine` : ""}`,
        can: true,
      };
    }
    case "leave":
      return {
        name: "Back down",
        says: facing.job
          ? "No roll. The job still has to be done, and they will be waiting"
          : `No roll. ${lead.charAt(0).toUpperCase()}${lead.slice(1)} will remember it`,
        can: true,
      };
    case "undo":
      return { name: "Not what I meant", says: "Take it back. It never happened", can: true };
    default:
      return { name: "Your idea", says: skillName, can: true };
  }
}

export const isRoll = (move: StandoffMove): move is Exclude<StandoffRoll, "idea"> =>
  move === "stare" || move === "talk" || move === "run" || move === "strike";
export const isChoice = (move: StandoffMove): move is StandoffChoice =>
  move === "pay" || move === "surrender" || move === "leave" || move === "undo";
