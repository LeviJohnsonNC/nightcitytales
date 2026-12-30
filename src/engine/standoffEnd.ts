/** What it leaves behind when a fight never happened.
 *
 * The same receipt a fight writes, with nobody hurt in it: what the Game Master is told,
 * what everybody will remember, who has a score to settle and whether the player is wanted
 * back. Pure: `features/life/gm/standoffOps.ts` writes it down. */
import type { LifeFightMarks } from "./ledger";
import { isExtra, listed, type LifeFight, type LifeFighter } from "./lifeFight";
import { looksLikeAPerson } from "./settlement";
import {
  bearsAGrudge,
  givingUp,
  STANDOFF_MINUTES,
  type Standoff,
  type StandoffEnd,
  type StandoffIdea,
} from "./standoff";
import { roleMoveIn } from "./standoffOwn";

export type StandoffOver =
  | { how: Exclude<StandoffEnd["how"], "idea"> }
  | { how: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> }
  | { how: "pay"; paid: number; company?: true }
  | { how: "surrender" | "leave" | "undo" };

/** Where it was, as far as walking out of it goes. */
export type StandoffPlace = {
  at: string;
  room?: string | undefined;
  /** There is no door to be kept out of. */
  outside: boolean;
  /** It is the player's own home. */
  home: boolean;
  /** They are on a job there, which is still to be done whichever way this goes. */
  job?: boolean;
};

export type StandoffAftermath = {
  /** For the ledger, and the player's own record of it. */
  summary: string;
  /** What the Game Master is told, and may not change a word of. */
  report: string;
  marks: LifeFightMarks;
  minutes: number;
  cash: number;
  /** They are taken to the police, when that is how it ended. */
  held: boolean;
  /** One of them will want another go. */
  grudge: LifeFighter | null;
  /** Who is out of the way now, and whether the player is the one who left. */
  cleared: LifeFighter[];
  left: boolean;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What was tried first, for whoever tells it. */
export function whatWasTried(now: Standoff): string {
  const tried = now.tries.flatMap((t) => {
    if (t.move === "strike") return [];
    const what =
      t.move === "stare"
        ? "stare them down"
        : t.move === "talk"
          ? "talk them out of it"
          : t.move === "run"
            ? "run for it"
            : t.move === "idea"
              ? `something of their own (“${t.idea?.said ?? ""}”)`
              : (t.idea?.said ?? "settle it");
    return [`${what}${t.won ? "" : ", and it did not work"}`];
  });
  const went = now.gone.length
    ? ` ${capital(listed(now.gone.map((p) => p.name)))} thought better of it and left.`
    : "";
  const also = now.notes.map((n) => ` ${n.line}`).join("");
  return tried.length
    ? `Before that the player tried to ${tried.join(". Then to ")}.${went}${also}`
    : "";
}

export function standoffAftermath(input: {
  fight: LifeFight;
  now: Standoff;
  over: StandoffOver;
  place: StandoffPlace;
  day: number;
  cash: number;
  /** Whoever spoke up for the player, when that is what did it. */
  friend?: string | undefined;
}): StandoffAftermath {
  const { fight, now, over, place, day, friend } = input;
  const { how } = over;
  const all = [...now.against, ...now.gone];
  const who = listed(now.against.map((p) => p.name));
  const Who = capital(who);
  const many = now.against.length > 1;
  const lead = now.against[0]!;
  const undone = how === "undo";
  // The roll that ended it, when it was a move of the player's own and not something typed.
  const last = how === "idea" ? now.tries.at(-1) : undefined;
  const mine = !!last && last.won && last.move !== "idea";
  const wrecked = undone ? [] : now.wrecked;
  const away =
    how === "ran" ||
    how === "leave" ||
    (how === "idea" && over.idea.end === "player_gets_away") ||
    how === "surrender";
  const barred =
    (how === "leave" || how === "ran") && !place.outside && !place.home && !place.job
      ? lead.name
      : undefined;
  const inside = !place.outside;
  const fine = how === "surrender" ? givingUp(input.cash) : null;
  // What was being tried when it ended is told as the ending, not as something before it.
  const before = whatWasTried(
    how === "stared" || how === "talked" || how === "ran" || how === "idea"
      ? {
          ...now,
          tries: now.tries.slice(0, -1),
          notes: now.notes.filter((n) => n.after < now.tries.length),
        }
      : now,
  );
  const [said, summary] = ((): [string, string] => {
    switch (over.how) {
      case "stared":
        return [
          `The player stared ${who} down. ${many ? "They were" : "That was"} the one${many ? "s" : ""} who looked away and backed off, and everybody there saw it. ${many ? "They leave" : `${Who} leaves`} the player alone tonight.`,
          `Stared down ${who}.`,
        ];
      case "talked":
        return [
          `The player talked ${who} out of it. Nobody is angry any more, or not enough to do anything about it, and ${many ? "they let" : `${who} lets`} it go.`,
          `Talked ${who} down.`,
        ];
      case "idea":
        return [
          `${mine ? `The player set out to ${over.idea.said}` : `What the player did instead: “${over.idea.said}”`}. It worked. ${over.idea.win} ${
            over.idea.end === "they_go"
              ? `${Who} ${many ? "leave" : "leaves"}.`
              : over.idea.end === "they_let_it_go"
                ? `${Who} ${many ? "let" : "lets"} it go.`
                : `The player gets away, and is ${inside ? "just outside" : "round the corner, out of sight"}. ${Who} ${many ? "are" : "is"} still back there.`
          }`,
          `Got out of a fight with ${who}.`,
        ];
      case "ran":
        return [
          `The player ran for it and got away. They are ${inside ? "outside, a street away" : "round the corner, out of sight"}, out of breath. ${Who} ${many ? "are" : "is"} still back there.`,
          `Got away from ${who}.`,
        ];
      case "pay":
        return [
          `The player paid ${who} to leave it. It cost ${over.paid}eb, which ${over.company ? "the company the player works for has paid, on expenses" : "is already settled"}. ${many ? "They take" : `${Who} takes`} the money and ${many ? "are" : "is"} done with it.`,
          `Paid ${who} ${over.paid}eb to leave it${over.company ? ", on expenses" : ""}.`,
        ];
      case "surrender":
        return [
          `The player gave themselves up and went quietly. ${many ? "They were" : "It was"} done by the book: cuffs, a ride, ${fine!.hours} hours in a cell and a fine${fine!.cash ? ` of ${fine!.cash}eb, already paid` : " they could not pay, which went on a list somewhere"}. Nobody laid a hand on them. They have just been let go.`,
          `Gave themselves up${fine!.cash ? `, and paid a ${fine!.cash}eb fine` : ""}.`,
        ];
      case "leave":
        return [
          place.home
            ? `The player backed down in their own home. ${Who} made ${many ? "their" : "a"} point of it, and left.`
            : place.outside
              ? `The player backed down and walked away. They are round the corner now, and ${who} watched them go.`
              : `The player backed down and walked out. They are outside now. ${Who} watched them go, and enjoyed it.${place.job ? "" : " The player is not welcome back in there until tomorrow."}`,
          `Backed down from ${who}.`,
        ];
      case "undo":
        return [
          `The player never meant to go for anybody, and did not. None of it happened: it was a thought and it passed, nobody saw anything, and nobody is angry about it. ${Who} and everybody else are doing what they were doing the minute before. Pick it up from there, and leave the player to say what they do.`,
          "Thought better of it.",
        ];
    }
  })();
  const report = [
    undone ? "" : "It came close to a fight and there was none. Nobody has been hurt.",
    before,
    said,
    wrecked.length ? `${capital(listed(wrecked.map((t) => t.name)))} got wrecked.` : "",
    !place.job || undone
      ? ""
      : away
        ? `${how === "surrender" ? "They have come straight back to it, and are within sight of the place. " : ""}The job is still to be done, and ${who} ${many ? "are" : "is"} still in the way of it. The player can come back at it however they like, and will be expected.`
        : "Nobody is in the way of the job here any more. It is still the player's to finish.",
  ]
    .filter(Boolean)
    .join(" ");
  const fact: Record<StandoffOver["how"], string> = {
    stared: "was stared down by the player in front of people",
    talked: "was about to fight the player, who talked them out of it",
    idea: "was about to fight the player, who found another way out of it",
    ran: "nearly fought the player, who ran for it",
    pay: "was paid by the player to walk away from a fight",
    surrender: "took the player in, and they went quietly",
    leave: "made the player back down",
    undo: "",
  };
  const by = { stared: -1, talked: 1, idea: 0, ran: 0, pay: 0, surrender: 1, leave: -1, undo: 0 }[
    how
  ];
  const warms = (by ?? 0) + (mine ? (roleMoveIn(last.role, fight.against)?.warms ?? 0) : 0);
  const known = all.filter((p) => !isExtra(p.id));
  return {
    summary,
    report,
    marks: {
      at: place.at,
      remember: undone
        ? []
        : [
            ...known.map((p) => ({ who: p.id, fact: `${fact[how]}, day ${day}` })),
            ...(how === "stared" || how === "leave"
              ? fight.others.map((p) => ({
                  who: p.id,
                  fact: `${how === "stared" ? `saw the player stare ${who} down` : `saw the player back down from ${who}`}, day ${day}`,
                }))
              : []),
            ...(mine && last.move === "friend" && friend
              ? [{ who: friend, fact: `talked ${who} out of a fight with the player, day ${day}` }]
              : []),
          ],
      warmer: warms ? known.map((p) => ({ who: p.id, by: warms })) : [],
      killed: 0,
      loud: false,
      seen: false,
      broken: wrecked.map((t) => t.name),
      // A job is on a map of its own, and its pieces are not the ones the place has.
      wrecked: place.job ? [] : wrecked.map((t) => t.piece),
      ground: fight.ground?.at ?? "here",
      ...(place.room && { room: place.room }),
      ...(!away && { stayed: true }),
      quiet: true,
      ...(barred && { barred }),
      ...(undone && { undone: true }),
    },
    minutes: undone ? 0 : fine ? fine.hours * 60 : STANDOFF_MINUTES,
    cash: over.how === "pay" ? (over.company ? 0 : over.paid) : (fine?.cash ?? 0),
    held: how === "surrender",
    grudge:
      how === "stared"
        ? (now.against.find(
            (p) =>
              looksLikeAPerson(p.name) &&
              !/^(the|an?|some|your) /i.test(p.name) &&
              bearsAGrudge(p.id),
          ) ?? null)
        : null,
    cleared: undone || away ? [] : all,
    left: away,
  };
}
