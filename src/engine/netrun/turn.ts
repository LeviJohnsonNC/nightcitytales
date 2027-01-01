import { rollDice, seededRng, statSkillCheck } from "../dice";
import { ALARM } from "../openJob";
import { OPPOSED_CHECK_TIE_GOES_TO } from "../rulesData";
import type { RNG } from "../types";
import {
  actionsFor,
  contest,
  costOf,
  cutoff,
  encountered,
  options,
  rules,
  type Action,
  type Run,
  type RecordOfAction,
} from "./afterHours";

/** Resolve the player's move, any ICE response, and the physical consequences
 * together. Neither animation completion nor wall time advances a turn. */
export function perform(
  before: Run,
  action: Action,
  rng: RNG = seededRng(before.setup.seed + before.dice),
): Run {
  if (!options(before).includes(action)) throw new Error("Unavailable NET action: " + action);
  const run: Run = { ...before, moves: [...before.moves], left: before.left - costOf(action) };
  const log: RecordOfAction = {
    action,
    turn: run.turn,
    message: "",
    rolls: [],
    checks: [],
    damage: 0,
    hit: 0,
    missed: false,
  };
  const ice = rules.hunter;
  const start = !run.live
    ? before.moves[0]!
    : run.live.kind === "job"
      ? { missionId: run.live.file.missionId, day: run.live.day }
      : null;
  const noise = () => {
    if (start) run.moves.push({ ...start, alarm: ALARM.found });
  };

  function wins(move: Action | "bite") {
    const check = contest(before, move);
    if (!check) return true;
    const now = () => new Date(0);
    const other = "opponent" in check ? statSkillCheck(check.opponent, rng, { now }) : null;
    if (other) log.rolls.push((move === "bite" ? "You" : "Hunter") + " · " + other.formula);
    const dv = "dv" in check ? check.dv : other!.total;
    const mine = statSkillCheck(check.base, rng, other ? { now } : { dv, now });
    const tie = other && mine.total === dv;
    const won = tie ? OPPOSED_CHECK_TIE_GOES_TO === "actor" : mine.total > dv;
    const die = ({ base, modifier, total, critical, criticalDie }: typeof mine) => ({
      base,
      modifier,
      total,
      critical,
      criticalDie,
    });
    log.checks.push({
      move,
      player: die(move === "bite" ? other! : mine),
      enemy: other ? die(move === "bite" ? mine : other) : null,
      dv,
      playerWon: move === "bite" ? !won : won,
    });
    const result = other
      ? tie
        ? " · tie to " + OPPOSED_CHECK_TIE_GOES_TO
        : won
          ? " · won"
          : " · lost"
      : "";
    log.rolls.push((move === "bite" ? "Hunter" : "You") + " · " + mine.formula + result);
    return won;
  }

  function damage(count: number, target: string) {
    const dice = rollDice(count, 6, rng);
    const sum = dice.reduce((n, d) => n + d, 0);
    log.rolls.push(target + " · " + count + "d6 (" + dice.join(" + ") + ") = " + sum);
    return sum;
  }

  function bite() {
    const armor = run.armor ? rules.armor : 0;
    const harm = Math.max(0, damage(ice.dice, "Brain") - armor);
    if (armor) log.rolls.push("Armor absorbs up to " + armor);
    log.damage = Math.min(run.hp - 1, harm);
    if (harm >= run.hp) {
      if (!run.exit) noise();
      run.exit = "overload";
      log.message += " Deck failsafe trips. 1 HP left.";
    } else {
      log.message += harm ? " Hunter bites for " + harm + " HP." : " Armor eats the bite.";
    }
    run.hp -= log.damage;
  }

  function disconnect(reason: "caught" | "pulled") {
    run.exit = reason;
    log.message += reason === "caught" ? " Time’s up. Link cut!" : " Cable yanked. Alarm tripped.";
    noise();
    if (encountered(run)) bite();
  }

  const success = wins(action);
  log.missed = !success;
  switch (action) {
    case "scan":
      run.floor = "reader";
      log.message = "Stockroom reader found.";
      break;
    case "jack":
      run.floor = "vault";
      log.message = "Connected. The latch is buried one floor down.";
      break;
    case "worm":
      run.worm = true;
      log.message = "Worm is eating through the password.";
      break;
    case "backdoor":
    case "control":
      run.fault = success ? null : action;
      if (!success) log.message = "Rejected. You caught the reply. Retry for a sure pass.";
      else if (action === "backdoor") {
        run.floor = "node";
        log.message = "Password cracked. That key controls the real lock.";
      } else {
        run.controlled = true;
        log.message = "You own the switch. Throw the bolt.";
      }
      break;
    case "open":
      if (start) run.moves.push({ ...start, past: ["way"] });
      log.message =
        run.live?.kind === "stadium"
          ? "The south service gate slides open."
          : run.live
            ? "Click. The door unlocks."
            : "Click. The stockroom door swings open.";
      break;
    case "divert":
      run.diverted = true;
      noise();
      log.message = run.live
        ? "Power rerouted. Guards alerted."
        : "Till rings. An extra turn, but the guards heard it.";
      break;
    case "pathfinder":
      run.searched = true;
      run.mapped = success;
      log.message = success
        ? "Route mapped. Walk past the first ambush."
        : "Map scrambled. Watch for an ambush.";
      break;
    case "armor":
      run.armor = true;
      log.message = "Armor online. Your brain has a buffer.";
      break;
    case "descend":
      run.floor = "aisle";
      log.message = run.mapped
        ? "Ambush bypassed."
        : success
          ? "You beat the Hunter to the draw."
          : "Ambushed!";
      if (!success) bite();
      break;
    case "zap":
    case "sword":
      if (action === "sword") run.sword = true;
      if (success) {
        log.hit = Math.min(run.rez, damage(rules[action].dice, "REZ"));
        run.rez -= log.hit;
        log.message = "Hit for " + log.hit + " REZ.";
        if (!run.rez) {
          run.floor = "archive";
          log.message += " Hunter shattered. File copied.";
        }
      } else log.message = "Miss. Its teeth close around empty code.";
      break;
    case "slide":
      run.slid = true;
      if (success) {
        run.floor = "archive";
        log.message = "Slipped past. File copied. The Hunter is still live.";
      } else log.message = "It sees you. Slide recharges next turn.";
      break;
    case "identify":
      if (start) run.moves.push({ ...start, learned: ["eyes"] });
      log.message = run.live ? "Guard intel saved." : "Guard routine decoded. Get it out clean.";
      break;
    case "out":
      run.exit = "safe";
      log.message = run.live
        ? "Jack out complete."
        : "Jack out complete. No trace left on the reader.";
      break;
    case "pull":
      disconnect("pulled");
      break;
    case "slip":
      if (start) run.moves.push({ ...start, past: ["eyes"] });
      log.message = "You slip inside unseen. You still need to find the crate.";
      break;
  }

  // An orderly exit always beats the breaker. Never take both a free hit
  // for disconnection and the normal end-of-turn attack.
  if (!run.exit && run.left === 0) {
    if (run.turn === cutoff(run)) disconnect("caught");
    else {
      if (run.floor === "aisle") {
        if (wins("bite")) bite();
        else log.message += " Hunter misses.";
      }
      if (!run.exit) {
        run.turn++;
        run.left = actionsFor(run.setup.rank);
        run.sword = run.slid = false;
      }
    }
  }
  if (log.rolls.length) run.dice++;
  run.history = [...before.history, log];
  return run;
}
