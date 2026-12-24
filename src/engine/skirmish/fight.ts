/** The new fight, one action at a time.
 *
 * `act` takes the fight as it stands and one thing the player does, and answers with the
 * fight afterwards and everything that happened on the way, in order, for whoever is
 * drawing it. It is the only way anything changes. */
import type { Arena } from "../battlefield";
import { applyCoverDamage, coverMaxHp } from "../cover";
import { defaultRng, rollDie } from "../dice";
import { centreOf, pathTo, samePoint, tileKey, tilesFor, type Tile } from "../grid";
import type { RNG } from "../types";
import { finishable, planFor, reachOf, standing, youIn } from "./foes";
import { groundOf, lobs, sees, shieldFrom } from "./ground";
import { gradeOf, metresOf, rollDamage, shotOdds, soak } from "./odds";
import { bladeOf, foeSpec, gunOf, setupOf, SKIRMISH, type FoeRole, type SetupId } from "./rules";
import type { Fighter, Impact, Odds, Plan, Skirmish, SkirmishAction, SkirmishEvent } from "./types";

/** One of the second lot, before anybody knows where they will be standing. */
export const lateFoe = (role: FoeRole, i: number, at: Tile = { col: 0, row: 0 }) =>
  foeOf(role, `late_${i + 1}`, at);

export type SkirmishFloor = {
  arena: Arena;
  start: Tile;
  /** Where the first lot can be standing, by what they do. */
  posts: Record<FoeRole, Tile[]>;
  door: Tile;
};

function foeOf(role: FoeRole, id: string, tile: Tile): Fighter {
  const spec = foeSpec(role);
  return {
    ...blank(id, "them", role, tile, spec),
    guns: spec.gun ? [spec.gun] : [],
    loaded: spec.gun ? [gunOf(spec.gun).magazine] : [],
    blade: spec.blade ?? null,
  };
}
const blank = (
  id: string,
  side: Fighter["side"],
  role: Fighter["role"],
  tile: Tile,
  spec: { hp: number; armor: number; skill: number; move: number },
): Omit<Fighter, "guns" | "loaded" | "blade"> => ({
  id,
  side,
  role,
  tile,
  hp: spec.hp,
  hpMax: spec.hp,
  armor: spec.armor,
  skill: spec.skill,
  move: spec.move,
  gun: 0,
  down: false,
  staggered: false,
  hunkered: false,
  pinnedBy: null,
  watching: 0,
});

export function startSkirmish(
  floor: SkirmishFloor,
  setup: SetupId = "standard",
  rng: RNG = defaultRng,
): Skirmish {
  const guns = SKIRMISH.player.guns as Fighter["guns"];
  const you: Fighter = {
    ...blank("you", "you", "you", floor.start, SKIRMISH.player),
    guns,
    loaded: guns.map((g) => gunOf(g).magazine),
    blade: null,
  };
  const taken = new Set([tileKey(floor.start)]);
  const foes = setupOf(setup).foes.map((role, i) => {
    const open = floor.posts[role].filter((t) => !taken.has(tileKey(t)));
    const tile = open[rollDie(open.length, rng) - 1]!;
    taken.add(tileKey(tile));
    return foeOf(role, `foe_${i + 1}`, tile);
  });
  return {
    arena: floor.arena,
    setup,
    cover: {},
    round: 1,
    actions: SKIRMISH.actions,
    shots: 0,
    rushed: false,
    boosted: false,
    boosts: SKIRMISH.sandevistan.uses,
    grenades: SKIRMISH.grenade.carried,
    fighters: Object.fromEntries([you, ...foes].map((f) => [f.id, f])),
    order: ["you", ...foes.map((f) => f.id)],
    outcome: null,
    door: floor.door,
    tally: {
      fired: 0,
      hits: 0,
      dealt: 0,
      taken: 0,
      best: 0,
      broken: 0,
      exposed: 0,
      takedowns: 0,
    },
  };
}

export const gunIn = (f: Fighter) => f.guns[f.gun]!;
/** What walking somewhere costs, or null when it is too far. */
export function moveCost(state: Skirmish, to: Tile): number | null {
  const you = youIn(state);
  const reached = reachOf(state, you, state.actions).get(tileKey(to));
  return reached && reached.cost > 0 ? Math.max(1, Math.ceil(reached.cost / you.move)) : null;
}

/** Why something cannot be done, in words for the player, or null when it can. */
export function refusal(state: Skirmish, action: SkirmishAction): string | null {
  if (state.outcome) return "It's over.";
  const you = youIn(state);
  if (action.kind === "end" || action.kind === "swap") return null;
  if (action.kind === "boost") return state.boosts > 0 ? null : "It needs time to cool down.";
  if (state.actions < 1) return "No actions left.";
  switch (action.kind) {
    case "move":
      return moveCost(state, action.to) === null ? "Too far." : null;
    case "shoot": {
      const target = state.fighters[action.targetId];
      if (!target || target.down || target.side === "you") return "Nobody there.";
      if (you.loaded[you.gun]! < 1) return "Empty. Reload first.";
      return shotOdds(state, you, target) ? null : "No line to them from here.";
    }
    case "takedown": {
      const target = state.fighters[action.targetId];
      return target && finishable(state, target) ? null : "Not close enough, or not hurt enough.";
    }
    case "throw":
      if (state.grenades < 1) return "None left.";
      if (metresOf(you.tile, action.at) > SKIRMISH.grenade.range) return "Too far to throw.";
      return lobs(groundOf(state.arena, state.cover), you.tile, action.at)
        ? null
        : "There's a wall in the way.";
    case "reload":
      return you.loaded[you.gun]! < gunOf(gunIn(you)).magazine ? null : "Already full.";
    case "watch":
      return you.loaded[you.gun]! < 1 ? "Empty. Reload first." : null;
    case "hunker":
      return null;
  }
}

/** One fight being changed. Everything below writes to it and says what it did. */
class Turn {
  readonly events: SkirmishEvent[] = [];
  readonly state: Skirmish;
  constructor(
    before: Skirmish,
    private readonly rng: RNG,
  ) {
    this.state = {
      ...before,
      tally: { ...before.tally },
      fighters: Object.fromEntries(
        Object.entries(before.fighters).map(([id, f]) => [id, { ...f, loaded: [...f.loaded] }]),
      ),
    };
  }
  say(event: SkirmishEvent) {
    this.events.push(event);
  }
  get you() {
    return youIn(this.state);
  }

  /** Take Hit Points off somebody, and see to it if that was the last of them. */
  hurt(target: Fighter, damage: number, by: Fighter) {
    target.hp = Math.max(0, target.hp - damage);
    const { tally } = this.state;
    if (target.side === "you") tally.taken += damage;
    else if (by.side === "you") {
      tally.dealt += damage;
      tally.best = Math.max(tally.best, damage);
    }
  }
  settleDown(target: Fighter, by: Fighter, reaction = false) {
    if (target.hp > 0 || target.down) return;
    target.down = true;
    target.staggered = false;
    this.say({ type: "down", id: target.id, by: by.id });
    this.free(target.id);
    const { state } = this;
    if (target.side === "you") state.outcome = "lost";
    else if (by.side === "you" && !reaction && !state.rushed) {
      state.rushed = true;
      state.actions += SKIRMISH.rush.actions;
      this.say({ type: "rush", id: by.id });
    }
    if (!standing(state, "them").length && !this.coming()) state.outcome = "won";
  }
  /** Whether more of them are still on the way. */
  coming() {
    const { second } = setupOf(this.state.setup);
    return !!second && !this.state.order.some((id) => id.startsWith("late_"));
  }
  /** Whoever was pinned by somebody no longer is. */
  free(by: string) {
    for (const f of Object.values(this.state.fighters))
      if (f.pinnedBy === by) {
        f.pinnedBy = null;
        this.say({ type: "freed", id: f.id });
      }
  }
  stagger(target: Fighter, from: Tile, pushed: boolean) {
    if (target.down) return;
    target.staggered = true;
    target.watching = 0;
    let to: Tile | null = null;
    if (pushed) {
      const [dx, dy] = [target.tile.col - from.col, target.tile.row - from.row];
      const big = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
      const back = {
        col: target.tile.col + Math.round(dx / big),
        row: target.tile.row + Math.round(dy / big),
      };
      if (this.open(back)) to = target.tile = back;
    }
    this.say({ type: "stagger", id: target.id, to });
    this.free(target.id);
  }
  open(tile: Tile) {
    const { arena, cover, fighters } = this.state;
    return (
      tile.col >= 0 &&
      tile.row >= 0 &&
      tile.col < arena.extent.width / 2 &&
      tile.row < arena.extent.height / 2 &&
      !groundOf(arena, cover).blocked.has(tileKey(tile)) &&
      !Object.values(fighters).some((f) => !f.down && tileKey(f.tile) === tileKey(tile))
    );
  }
  breakCover(id: string, damage: number): { id: string; destroyed: boolean } | null {
    const piece = this.state.arena.cover?.find((c) => c.id === id);
    if (!piece) return null;
    const hit = applyCoverDamage(piece, this.state.cover, damage);
    if (!hit.applied) return null;
    this.state.cover = hit.damageMap;
    if (hit.destroyed) this.state.tally.broken++;
    return { id, destroyed: hit.destroyed };
  }

  fire(shooter: Fighter, target: Fighter, as: { reaction?: boolean; pins?: boolean } = {}) {
    const odds = shotOdds(this.state, shooter, target, as.reaction ? { reaction: true } : {});
    if (!odds) return;
    const id = gunIn(shooter);
    const gun = gunOf(id);
    const impacts: Impact[] = [];
    let now: Odds = odds;
    let knocked = false;
    let worst = 0;
    for (let i = 0; i < gun.rounds && target.hp > 0; i++) {
      const roll = rollDie(10, this.rng);
      const grade = gradeOf(roll, now, target.hunkered);
      const raw = rollDamage(gun.damage, grade, this.rng);
      const damage = raw ? soak(raw, target.armor) : 0;
      const impact: Impact = {
        roll,
        need: now.need,
        grade,
        damage,
        soaked: raw - damage,
        hp: target.hp,
      };
      if (damage) {
        this.hurt(target, damage, shooter);
        impact.hp = target.hp;
        worst = Math.max(worst, damage);
        if (gun.knocks && now.metres <= gun.knocks && grade !== "graze") knocked = true;
      } else if (now.coverId && now.shield !== "none") {
        // It would have hit but for what is in the way, so what is in the way takes it.
        if (roll + SKIRMISH.odds[now.shield] >= now.need) {
          const cover = this.breakCover(now.coverId, gun.damage[1] * (gun.rounds > 1 ? 1 : 1.2));
          if (cover) {
            impact.cover = cover;
            if (cover.destroyed)
              now =
                shotOdds(this.state, shooter, target, as.reaction ? { reaction: true } : {}) ?? now;
          }
        }
      }
      impacts.push(impact);
    }
    if (shooter.side === "you") {
      shooter.loaded[shooter.gun]!--;
      const { tally } = this.state;
      tally.fired++;
      if (impacts.some((i) => i.damage)) tally.hits++;
      if (odds.shield === "none") tally.exposed++;
    }
    this.say({ type: "shot", id: shooter.id, targetId: target.id, gun: id, odds, impacts, ...as });
    this.settleDown(target, shooter, !!as.reaction);
    if (!target.down && (knocked || worst >= target.hpMax * SKIRMISH.stagger.share))
      this.stagger(target, shooter.tile, knocked);
    if (as.pins && !target.down) {
      target.pinnedBy = shooter.id;
      this.say({ type: "pinned", id: target.id, by: shooter.id });
    }
  }
  strike(striker: Fighter, target: Fighter, plan: Plan) {
    const odds = plan.odds!;
    const blade = bladeOf(striker.blade!);
    const roll = rollDie(10, this.rng);
    const grade = gradeOf(roll, { ...odds, shield: "half" }, false);
    const raw = rollDamage(blade.damage, grade, this.rng);
    const damage = raw ? soak(raw, target.armor) : 0;
    if (damage) this.hurt(target, damage, striker);
    this.say({
      type: "strike",
      id: striker.id,
      targetId: target.id,
      blade: striker.blade!,
      tenths: odds.tenths,
      impact: { roll, need: odds.need, grade, damage, soaked: raw - damage, hp: target.hp },
    });
    this.settleDown(target, striker);
  }

  /** Walk somebody along a path, with whoever is waiting for them taking their shot.
   * Answers whether they got where they were going on their feet. */
  walk(who: Fighter, path: Tile[]): boolean {
    let leg: Tile[] = [path[0]!];
    const flush = () => {
      if (leg.length > 1)
        this.say({
          type: "move",
          id: who.id,
          path: leg,
          ...(who.side === "you" && this.state.boosted && { fast: true }),
        });
      leg = [leg.at(-1)!];
    };
    for (const tile of path.slice(1)) {
      who.tile = tile;
      leg.push(tile);
      for (const other of standing(this.state, who.side === "you" ? "them" : "you")) {
        const waiting =
          other.side === "you"
            ? other.watching > 0 && other.loaded[other.gun]! > 0
            : who.pinnedBy === other.id && !this.state.boosted;
        if (!waiting || !shotOdds(this.state, other, who, { reaction: true })) continue;
        flush();
        if (other.side === "you") other.watching--;
        else {
          who.pinnedBy = null;
          this.say({ type: "freed", id: who.id });
        }
        this.fire(other, who, { reaction: true });
        if (who.down || (who.side === "them" && who.staggered)) return false;
      }
    }
    flush();
    return true;
  }

  foesTurn() {
    const { state } = this;
    this.say({ type: "turn", side: "them", round: state.round });
    for (const { id } of standing(state, "them")) {
      if (state.outcome) return;
      const foe = state.fighters[id]!;
      if (foe.down) continue;
      this.free(foe.id);
      const plan = planFor(state, foe);
      if (foe.staggered) {
        foe.staggered = false;
        this.say({ type: "steady", id });
        continue;
      }
      if (!this.walk(foe, plan.path)) continue;
      const { you } = this;
      if (plan.kind === "strike") this.strike(foe, you, plan);
      else if (plan.odds) this.fire(foe, you, plan.kind === "pin" ? { pins: true } : {});
    }
  }
  newRound() {
    const { state, you } = this;
    if (state.outcome) return;
    state.round++;
    state.actions = SKIRMISH.actions;
    state.shots = 0;
    state.rushed = state.boosted = false;
    you.hunkered = false;
    you.watching = 0;
    const { second } = setupOf(state.setup);
    if (second && this.coming()) {
      if (state.round >= second.round || !standing(state, "them").length) this.reinforce(second);
      else if (state.round === second.warned)
        this.say({ type: "warning", at: state.door, count: second.foes.length });
    }
    this.say({ type: "turn", side: "you", round: state.round });
  }
  reinforce(second: { foes: FoeRole[] }) {
    const { state } = this;
    for (const [i, role] of second.foes.entries()) {
      const at = tilesFor(state.arena)
        .filter((t) => this.open(t))
        .sort((a, b) => metresOf(a, state.door) - metresOf(b, state.door))[0]!;
      const foe = lateFoe(role, i, at);
      state.fighters[foe.id] = foe;
      state.order = [...state.order, foe.id];
      this.say({ type: "arrive", id: foe.id, at });
    }
  }
}

/** Do one thing. Throws on something that cannot be done: ask `refusal` first. */
export function act(
  before: Skirmish,
  action: SkirmishAction,
  rng: RNG = defaultRng,
): { state: Skirmish; events: SkirmishEvent[] } {
  const no = refusal(before, action);
  if (no) throw new Error(no);
  const turn = new Turn(before, rng);
  const { state, you } = turn;
  // Getting up and doing something ends whatever waiting they were doing.
  if (action.kind !== "end" && action.kind !== "swap") you.hunkered = false;
  switch (action.kind) {
    case "move": {
      const field = reachOf(state, you, state.actions);
      state.actions -= moveCost(state, action.to)!;
      turn.walk(you, pathTo(field, action.to)!);
      break;
    }
    case "shoot":
      state.actions--;
      turn.fire(you, state.fighters[action.targetId]!);
      state.shots++;
      break;
    case "takedown": {
      const target = state.fighters[action.targetId]!;
      state.actions--;
      state.tally.takedowns++;
      turn.say({ type: "takedown", id: you.id, targetId: target.id });
      state.tally.dealt += target.hp;
      target.hp = 0;
      turn.settleDown(target, you);
      break;
    }
    case "throw": {
      state.actions--;
      state.grenades--;
      blast(turn, action.at, rng);
      break;
    }
    case "hunker":
      state.actions = 0;
      you.hunkered = true;
      turn.say({ type: "hunker", id: you.id });
      break;
    case "watch":
      you.watching = Math.min(state.actions, you.loaded[you.gun]!);
      state.actions = 0;
      turn.say({ type: "watch", id: you.id, shots: you.watching });
      break;
    case "reload":
      state.actions--;
      you.loaded[you.gun] = gunOf(gunIn(you)).magazine;
      turn.say({ type: "reload", id: you.id });
      break;
    case "swap":
      you.gun = (you.gun + 1) % you.guns.length;
      turn.say({ type: "swap", id: you.id, gun: gunIn(you) });
      break;
    case "boost":
      state.boosts--;
      state.boosted = true;
      state.actions += SKIRMISH.sandevistan.actions;
      if (you.pinnedBy) turn.free(you.pinnedBy);
      turn.say({ type: "boost", id: you.id });
      break;
    case "end":
      turn.foesTurn();
      turn.newRound();
      break;
  }
  if (state.outcome) turn.say({ type: "over", won: state.outcome === "won" });
  return { state, events: turn.events };
}

/** Everybody and everything a grenade would catch there. */
export function blastArea(state: Skirmish, at: Tile) {
  const ground = groundOf(state.arena, state.cover);
  const { radius } = SKIRMISH.grenade;
  const middle = centreOf(at);
  return {
    people: state.order.filter((id) => {
      const f = state.fighters[id]!;
      return !f.down && metresOf(f.tile, at) <= radius && lobs(ground, at, f.tile);
    }),
    cover: (state.arena.cover ?? []).filter(({ rect, id }) => {
      const dx = Math.max(rect.x - middle.x, 0, middle.x - rect.x - rect.width);
      const dy = Math.max(rect.y - middle.y, 0, middle.y - rect.y - rect.height);
      return (
        Math.hypot(dx, dy) < radius - 0.6 &&
        (state.cover[id] ?? 0) < coverMaxHp(state.arena.cover!.find((c) => c.id === id)!)
      );
    }),
  };
}
function blast(turn: Turn, at: Tile, rng: RNG) {
  const { state, you } = turn;
  const { damage, edge, cover } = SKIRMISH.grenade;
  const caught = blastArea(state, at);
  const hurt = caught.people.map((id) => {
    const f = state.fighters[id]!;
    const rolled = damage[0]! + rollDie(damage[1]! - damage[0]! + 1, rng) - 1;
    const far = metresOf(f.tile, at) > 2.1;
    const done = soak(Math.max(1, Math.round(rolled * (far ? edge : 1))), f.armor);
    turn.hurt(f, done, you);
    return { id, damage: done, hp: f.hp };
  });
  const broken = caught.cover.flatMap((c) => turn.breakCover(c.id, cover) ?? []);
  turn.say({ type: "blast", id: you.id, from: you.tile, at, hurt, cover: broken });
  for (const { id, damage: done } of hurt) {
    const f = state.fighters[id]!;
    turn.settleDown(f, you);
    if (!f.down && f.side === "them" && done >= f.hpMax * SKIRMISH.stagger.share)
      turn.stagger(f, at, !samePoint(centreOf(f.tile), centreOf(at)));
  }
}

/** What standing somewhere is worth: who could shoot the player there, and past what. */
export function shelterAt(state: Skirmish, tile: Tile) {
  const ground = groundOf(state.arena, state.cover);
  return standing(state, "them").map((foe) => ({
    id: foe.id,
    seen: sees(ground, tile, foe.tile),
    shield: shieldFrom(ground, tile, foe.tile).level,
  }));
}
