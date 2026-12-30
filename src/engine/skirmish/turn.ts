/** One fight being changed. */
import type { CoverPiece } from "../battlefield";
import { bystanderStep } from "../bystanders";
import { applyCoverDamage } from "../cover";
import { rollDie } from "../dice";
import { centreOf, tileKey, tileOf, tilesFor, type Tile } from "../grid";
import type { RNG } from "../types";
import { planFor, WRECKS } from "./foes";
import { filmed, isOut } from "./nerve";
import { groundOf } from "./ground";
import { burnable, dangersOf, firesIn, metal } from "./dangers";
import { beside, gradeOf, metresOf, rollDamage, shotOdds, soak, strikeOdds } from "./odds";
import {
  bladeOf,
  gunOf,
  plainWay,
  roleMoveOf,
  roleOf,
  roundOf,
  SKIRMISH,
  specOf,
  wayOf,
  type BladeId,
  type Breach,
  type FoeRole,
  type FriendRole,
  type GunId,
  type Injury,
  type PersonId,
  type Way,
} from "./rules";
import { byCard, CARDS, firstTime, headsUp, offCamera, holds } from "./cards";
import { barEnds, bossEnds, crown, goOffOmens, hitTheBox, lastBar, letGo, nextBar } from "./bosses";
import { reckon } from "./goals";
import { blast, choke } from "./grenades";
import { holdsVenom } from "./items";
import { goOffLobs, lobbed } from "./lobs";
import { bleedOut, bleeds, fallen, mateIn, newMate } from "./mate";
import { bite, inGun } from "./rounds";
import { alight, behindThem, torch } from "./streams";
import { burn, burnDown, fallout, goOff, putOut, singe, topple, wreck } from "./room";
import type {
  Fighter,
  Impact,
  Late,
  Odds,
  Plan,
  Skirmish,
  SkirmishEvent,
  Trouble,
  Sure,
} from "./types";
import { noticing, notices } from "./stealth";
import { burnOf } from "./tactics";
import { flies, mannerIn, moreComing, partNow, standing, wardUp, youIn } from "./who";

/** What is in their hands to shoot with, when anything is. */
export const gunIn = (f: Fighter): GunId | null => f.guns[f.gun] ?? null;
export const fresh = (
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
  dodging: false,
  trouble: null,
  dazed: null,
  turned: false,
  lame: false,
  maimed: false,
  gone: false,
  broken: false,
  as: null,
  facing: null,
  marks: null,
  spent: false,
  breaches: 0,
  beyond: false,
});
/** Somebody who is not the player. */
export function made(
  role: FoeRole | FriendRole,
  id: string,
  tile: Tile,
  side: Fighter["side"] = "them",
): Fighter {
  const spec = specOf(role);
  return crown({
    ...fresh(id, side, role, tile, spec),
    guns: spec.gun ? [spec.gun] : [],
    loaded: spec.gun ? [gunOf(spec.gun).magazine] : [],
    blade: spec.blade ?? null,
  });
}
/** One of the people there are, whatever it is they do. */
export const person = (
  as: PersonId,
  id: string,
  tile: Tile,
  side: Fighter["side"] = "them",
): Fighter => ({ ...made(roleOf(as), id, tile, side), as });
/** One of a later lot, before anybody knows where they will be standing. */
export const lateFoe = (
  { role, as, name }: Late,
  nth: number,
  at: Tile = { col: 0, row: 0 },
): Fighter => ({ ...made(role, `late_${nth}`, at), as: as ?? null, ...(name && { name }) });
/** Everybody who is still on the way, under the names they will have when they get here. */
export const stillToCome = ({ waves, order }: Pick<Skirmish, "waves" | "order">): Fighter[] => {
  const been = order.filter((id) => id.startsWith("late_")).length;
  return (waves ?? []).flatMap((w) => w.foes).map((f, i) => lateFoe(f, been + i + 1));
};
/** Somebody with a shield turns it to whoever they are after, and somebody with a tank on
 * their back turns that the other way. */
export const faceTo = (who: Fighter, tile: Tile) => {
  const manner = mannerIn(who);
  if (
    (manner === "shield" || manner === "burner" || who.boss?.box !== undefined) &&
    tileKey(who.tile) !== tileKey(tile)
  )
    who.facing = { col: tile.col - who.tile.col, row: tile.row - who.tile.row };
};

/** What the next hit of the player's has on top of it. */
export const spotting = ({ aware }: Pick<Skirmish, "aware">) =>
  aware && !aware.spotted ? aware.spot : 0;

/** Everything below writes to the fight it holds and says what it did. */
export class Turn {
  readonly events: SkirmishEvent[] = [];
  readonly state: Skirmish;
  /** What has been broken that has not had its say yet, and by whom. */
  readonly due: { id: string; by: Fighter }[] = [];
  /** Something ought to have put the player down just now, and has not. */
  private held = false;
  /** The same, for what a ripperdoc left in them. */
  private kicked = false;
  /** Whoever has just been taken through one of their bars. */
  private through: Fighter | null = null;
  constructor(
    before: Skirmish,
    readonly rng: RNG,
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
  between([least, most]: readonly [number, number] | readonly number[]) {
    return least! + rollDie(most! - least! + 1, this.rng) - 1;
  }
  spend(actions: number) {
    this.state.actions -= actions;
  }

  /** Take Hit Points off somebody. `settleDown` sees to it if that was the last of them. */
  hurt(target: Fighter, damage: number, by: Fighter) {
    const { tally, numb, round, stood = round, extra = 0, kick } = this.state;
    // What they ate or took beforehand goes first.
    if (target.id === "you" && extra && damage) {
      this.state.extra = Math.max(0, extra - damage);
      damage = Math.max(0, damage - extra);
    }
    const vest = target.id === "you" ? Math.min(this.state.vest ?? 0, damage) : 0;
    if (vest) {
      this.state.vest = this.state.vest! - vest;
      damage -= vest;
    }
    // Somebody who cannot feel it stays up until they have had another turn.
    if (target.id === "you" && numb && damage >= target.hp && stood === round) {
      this.held = this.state.stood === undefined;
      this.state.stood = round;
      target.hp = 1;
    } else if (
      target.id === "you" &&
      kick &&
      damage >= target.hp &&
      (kick.used ?? round) === round
    ) {
      this.kicked ||= !kick.used;
      this.state.kick = { ...kick, used: round };
      target.hp = kick.used ? 1 : Math.min(SKIRMISH.kick.hp, target.hpMax);
    } else if (target.boss) {
      const ends = barEnds(target);
      if (this.through === target) return;
      target.hp = Math.max(ends, target.hp - damage);
      if (target.hp === ends && ends) this.through = target;
    } else target.hp = Math.max(0, target.hp - damage);
    if (target.id === "you") tally.taken += damage;
    else if (by.id === "you" && target.side === "them") {
      tally.dealt += damage;
      tally.best = Math.max(tally.best, damage);
    }
  }
  /** What a hit comes to once the player's own eye for these things has had a say in it. */
  noticed(target: Fighter, by: Fighter, damage: number): number {
    const { aware } = this.state;
    if (!aware || !damage) return damage;
    if (by.id === "you" && target.side === "them") {
      const more = spotting(this.state);
      this.state.aware = { ...aware, spotted: true };
      return damage + more;
    }
    if (target.id !== "you" || aware.deflected || !aware.deflect) return damage;
    this.state.aware = { ...aware, deflected: true };
    return Math.max(1, damage - aware.deflect);
  }
  /** One fewer of what they got ready, where it was in the chance they were given. */
  readied(odds: Odds) {
    const used = (ready: Sure | undefined) =>
      !!ready && odds.parts.some((p) => p.label === ready.label);
    const { sure, tip } = this.state;
    if (sure && used(sure)) this.state.sure = { ...sure, left: sure.left - 1 };
    if (tip && used(tip)) delete this.state.tip;
  }
  /** The player's own shield, when that is what it hits. Answers what is left of it. */
  warded(target: Fighter, raw: number): { ward: number } | null {
    const { state } = this;
    if (!raw || target.id !== "you" || !wardUp(state)) return null;
    state.ward = Math.max(0, state.ward! - raw);
    return { ward: state.ward };
  }
  settleDown(
    target: Fighter,
    by: Fighter,
    {
      reaction = false,
      whole = false,
      spares = false,
      byHand = false,
    }: { reaction?: boolean; whole?: boolean; spares?: boolean; byHand?: boolean } = {},
  ) {
    if (target.id === "you" && this.held) {
      this.held = false;
      this.say({ type: "stood", id: target.id });
    }
    if (target.id === "you" && this.kicked) {
      this.kicked = false;
      this.say({ type: "kick", id: target.id, from: this.state.kick!.from, hp: target.hp });
    }
    if (this.through === target) {
      this.through = null;
      nextBar(this, target, by, byHand);
    }
    if (target.hp > 0 || target.down) return;
    target.down = true;
    target.staggered = false;
    target.marks = null;
    // An ordinary bullet leaves somebody who can be got back up. Nothing else does.
    if (bleeds(target)) fallen(target, spares);
    else target.beyond ||= !whole || flies(target);
    this.say({
      type: "down",
      id: target.id,
      by: by.id,
      beyond: target.beyond,
      ...(target.bleeding && { bleeds: target.bleeding }),
    });
    this.free(target.id);
    if (target.boss) letGo(this, target);
    const { state } = this;
    // Whoever is being told what to do may have caught the player with something.
    if (target.role === "you") this.lose(target);
    else if (target.id === "you") state.actions = 0;
    else if (by.id === "you" && target.side === "them" && !reaction && !state.rushed) {
      state.rushed = true;
      state.actions += SKIRMISH.rush.actions;
      this.say({ type: "rush", id: by.id });
    } else if (by.id === "you" && target.side === "them" && !reaction && byHand) this.another();
    this.check();
    if (by.id === "you" && target.side === "them" && !reaction) this.theirGo();
  }
  /** The nearest turret that could, at whoever the player has just missed. Once a turn. */
  pointed(target: Fighter) {
    const { state } = this;
    if (!holds(state, "second_opinion") || state.pointed || state.outcome || state.lent) return;
    if (target.down || target.side !== "them") return;
    const [turret] = standing(state, "you")
      .filter((f) => f.role === "turret" && shotOdds(state, f, target, { reaction: true }))
      .sort((a, b) => metresOf(a.tile, target.tile) - metresOf(b.tile, target.tile));
    if (!turret) return;
    state.pointed = true;
    byCard(this, "second_opinion", target.id);
    this.fire(turret, target, { reaction: true });
  }
  /** Whoever is with the player sees the next of them looking the other way. Once a turn. */
  private theirGo() {
    const { state } = this;
    const mate = mateIn(state);
    if (!holds(state, "your_turn") || state.covered || state.outcome || state.lent) return;
    if (!mate || mate.down || mate.trouble || !gunIn(mate)) return;
    const next = standing(state, "them")
      .flatMap((f) => {
        const odds = shotOdds(state, mate, f, { reaction: true });
        return odds ? [{ f, tenths: odds.tenths }] : [];
      })
      .sort((a, b) => b.tenths - a.tenths || a.f.hp - b.f.hp)[0];
    if (!next) return;
    state.covered = true;
    byCard(this, "your_turn", mate.id);
    this.fire(mate, next.f, { reaction: true });
  }
  /** One more for the next of them, past the one anybody gets. */
  another() {
    if (!holds(this.state, "next")) return;
    this.state.actions += CARDS.next.actions;
    byCard(this, "next");
  }
  /** Down is lost. Whether it is worse than that is the book's own roll, and only where the
   * people who did it meant it. */
  lose(you: Fighter) {
    const { state } = this;
    state.outcome = "lost";
    if (state.deadly === null) return;
    const roll = rollDie(10, this.rng);
    state.died = roll === 10 || roll >= state.deadly;
    this.say({ type: "deathsave", id: you.id, roll, body: state.deadly, died: state.died });
  }
  /** Whether that was the last of them. */
  check() {
    const { state } = this;
    if (!state.outcome && !standing(state, "them").length && !this.coming()) state.outcome = "won";
  }
  /** Whether more of them are still on the way. */
  coming() {
    return moreComing(this.state);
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
    if (target.down || target.role === "turret") return;
    if (target.id === "you" && this.state.numb) return;
    if (!lastBar(target)) return this.say({ type: "shrug", id: target.id });
    target.staggered = true;
    target.watching = 0;
    this.rattle(target);
    let to: Tile | null = null;
    if (pushed) {
      const [dx, dy] = away(from, target.tile);
      const back = { col: target.tile.col + dx, row: target.tile.row + dy };
      if (this.open(back)) to = target.tile = back;
    }
    this.say({ type: "stagger", id: target.id, to });
    this.free(target.id);
  }
  /** They know where the player is again. `by` is nobody when the player gave it away. */
  seen(by: Fighter | null) {
    const { state } = this;
    if (!state.hidden) return;
    state.hidden = null;
    state.glimpsed = this.you.tile;
    this.say({ type: "seen", id: "you", by: by?.id ?? null });
  }
  /** Whether anybody has eyes on them where they are, for when nobody does any more. */
  glimpse() {
    if (!this.state.hidden && noticing(this.state)) this.state.glimpsed = this.you.tile;
  }
  /** Whether anybody has caught sight of the player, from wherever everybody is now. */
  spy(foe: Fighter | null = noticing(this.state)) {
    if (this.state.hidden && foe && notices(this.state, foe)) this.seen(foe);
  }
  /** Whatever they had lined up, they have lost. */
  rattle(target: Fighter) {
    if (!target.marks) return;
    target.marks = null;
    this.say({ type: "unmark", id: target.id });
  }
  /** Something is wrong with them, besides being hurt. */
  trouble(target: Fighter, what: Trouble) {
    if (target.down) return;
    if (target.boss && what !== "deaf" && what !== "blind" && what !== "lame")
      return this.say({ type: "shrug", id: target.id });
    if (what === "dropped" || what === "jammed") target.trouble = what;
    else if (what === "blind" || what === "deaf") target.dazed = what;
    else if (what === "turned") target.turned = true;
    else if (what === "lame") {
      if (target.lame) return;
      target.lame = true;
      target.move = Math.max(SKIRMISH.maimed.least, Math.floor(target.move / 2));
    } else {
      if (target.maimed) return;
      target.maimed = true;
      target.skill -= SKIRMISH.maimed.skill;
    }
    target.watching = 0;
    this.say({ type: "trouble", id: target.id, what });
    if (!target.down && what !== "lame") this.rattle(target);
  }
  /** Whether that is a square somebody could stand on, people aside. */
  floor(tile: Tile) {
    const { arena, cover } = this.state;
    return (
      tile.col >= 0 &&
      tile.row >= 0 &&
      tile.col < arena.extent.width / 2 &&
      tile.row < arena.extent.height / 2 &&
      !groundOf(arena, cover).blocked.has(tileKey(tile))
    );
  }
  at(tile: Tile): Fighter | null {
    const key = tileKey(tile);
    return (
      Object.values(this.state.fighters).find((f) => !f.down && tileKey(f.tile) === key) ?? null
    );
  }
  open(tile: Tile) {
    return this.floor(tile) && !this.at(tile);
  }
  /** The open squares nearest somewhere. */
  near(tile: Tile) {
    return tilesFor(this.state.arena)
      .filter((t) => this.open(t))
      .sort((a, b) => metresOf(a, tile) - metresOf(b, tile));
  }
  /** What is standing on a square. */
  piece(tile: Tile): CoverPiece | null {
    const id = groundOf(this.state.arena, this.state.cover).shields.get(tileKey(tile))?.coverId;
    return this.state.arena.cover?.find((c) => c.id === id) ?? null;
  }
  breakCover(id: string, damage: number, by: Fighter): { id: string; destroyed: boolean } | null {
    const piece = this.state.arena.cover?.find((c) => c.id === id);
    if (!piece) return null;
    const hit = applyCoverDamage(piece, this.state.cover, damage);
    if (!hit.applied) return null;
    this.state.cover = hit.damageMap;
    if (hit.destroyed) {
      this.state.tally.broken++;
      if (dangersOf(this.state.arena).get(id)?.kind) this.due.push({ id, by });
    }
    return { id, destroyed: hit.destroyed };
  }
  join(fighter: Fighter) {
    this.state.fighters[fighter.id] = fighter;
    this.state.order = [...this.state.order, fighter.id];
  }

  fire(
    shooter: Fighter,
    target: Fighter,
    as: {
      how?: Way;
      reaction?: boolean;
      pins?: boolean;
      volley?: boolean;
      luck?: number;
      fitted?: true;
    } = {},
  ) {
    const id = gunIn(shooter)!;
    const gun = gunOf(id);
    // One at each of them is one round each, whatever it usually does.
    const how = as.how ?? (as.volley ? "body" : plainWay(id));
    as = { ...as, how };
    const odds = shotOdds(this.state, shooter, target, as);
    if (!odds) return;
    if (gun.stream) return torch(this, shooter, target);
    const loaded = inGun(shooter);
    const round = roundOf(loaded);
    const { times } = wayOf(how);
    const held = how === "burst" || how === "pin" ? (gun.burst ?? gun.rounds) : gun.rounds;
    const rounds = shooter.id === "you" ? Math.min(held, shooter.loaded[shooter.gun]!) : held;
    const hard = target.hunkered || target.dodging;
    /** What it does besides hurting them, or instead of it. */
    const sly = shooter.id === "you" && !!this.state.hidden;
    const { range, armor } = bite(id, loaded, target, sly ? SKIRMISH.hide.times : 1);
    const more = as.volley
      ? roleMoveOf("solo", this.state.rank).more
      : shooter.role === "turret"
        ? roleMoveOf("tech", this.state.rank).turret.more
        : 0;
    const part = as.volley ? partNow(this.state) : 1;
    const harmless = how === "tank" || !range[1];
    const breaks =
      harmless || round.plain || gun.does ? 0 : gun.damage[1] * (round.pierces ? 2 : 1);
    const impacts: Impact[] = [];
    let now: Odds = odds;
    let knocked = false;
    let worst = 0;
    let best: Impact["grade"] = "miss";
    // Shouted at in time. Nobody hits somebody who is already on the way down.
    const warned =
      shooter.side === "them" &&
      ((bleeds(target) && headsUp(this, target)) || offCamera(this, target));
    for (let i = 0; i < rounds && target.hp > 0; i++) {
      const roll = warned ? 1 : rollDie(10, this.rng);
      const graded = gradeOf(roll, now, hard);
      const grade = round.plain && graded === "critical" ? "hit" : graded;
      const raw = harmless ? 0 : rollDamage(range, grade, this.rng);
      const ward = this.warded(target, raw);
      // The book doubles what gets through to a head, not what was fired at it.
      const through = ward
        ? 0
        : raw
          ? Math.max(1, Math.round(soak(raw, armor) * (grade === "graze" ? 1 : times)))
          : 0;
      const damage = this.noticed(
        target,
        shooter,
        through && Math.max(1, Math.round((through + more) * part)),
      );
      const impact: Impact = {
        roll,
        need: now.need,
        grade,
        damage,
        soaked: ward ? 0 : Math.max(0, raw - soak(raw || 1, armor)),
        hp: target.hp,
        ...ward,
      };
      if (damage) {
        this.hurt(target, damage, shooter);
        impact.hp = target.hp;
        worst = Math.max(worst, damage);
        if (grade === "critical" || best !== "critical") best = grade;
        if (gun.knocks && now.metres <= gun.knocks && grade !== "graze") knocked = true;
      } else if (harmless && (grade === "hit" || grade === "critical")) {
        impact.lands = true;
        best = grade;
      } else if (breaks && !ward && now.coverId && now.shield !== "none") {
        // It would have hit but for what is in the way, so what is in the way takes it.
        if (roll + SKIRMISH.odds[now.shield] >= now.need) {
          const cover = this.breakCover(now.coverId, breaks * (rounds > 1 ? 1 : 1.2), shooter);
          if (cover) {
            impact.cover = cover;
            if (cover.destroyed) now = shotOdds(this.state, shooter, target, as) ?? now;
          }
        }
      }
      // A gun like that does not wait to hit anybody: what they are behind comes apart.
      if (gun.chews === i + 1 && breaks && now.coverId && !impact.cover) {
        const cover = this.breakCover(now.coverId, WRECKS, shooter);
        if (cover) {
          impact.cover = cover;
          now = shotOdds(this.state, shooter, target, as) ?? now;
        }
      }
      impacts.push(impact);
    }
    if (shooter.id === "you") {
      this.readied(odds);
      shooter.loaded[shooter.gun]! -= how === "burst" || how === "pin" ? rounds : 1;
      const { tally } = this.state;
      tally.fired++;
      if (impacts.some((i) => i.damage || i.lands)) tally.hits++;
      if (odds.shield === "none") tally.exposed++;
    }
    if (target.id === "you" && impacts.some((i) => i.damage)) this.state.tally.struck++;
    const { reaction, volley } = as;
    const lands = best === "hit" || best === "critical";
    const beyond = gun.rails && lands ? behindThem(this.state, shooter, target) : [];
    // Whoever is having it out with the player is standing where that went.
    const stray =
      target.id === "you" && !gun.does && range[1] && impacts.some((i) => i.grade === "miss")
        ? this.inTheWay(shooter)
        : null;
    const through = beyond.map((f) => {
      const damage = Math.max(1, Math.round(this.between(gun.damage) * gun.through!));
      this.hurt(f, damage, shooter);
      if (f.id === "you") this.state.tally.struck++;
      return { id: f.id, damage, hp: f.hp };
    });
    if (stray) {
      const damage = soak(this.between(range), stray.armor);
      this.hurt(stray, damage, shooter);
      through.push({ id: stray.id, damage, hp: stray.hp });
      beyond.push(stray);
    }
    const pins = as.pins || how === "pin";
    this.say({
      type: "shot",
      id: shooter.id,
      targetId: target.id,
      gun: id,
      odds,
      impacts,
      how,
      ...(reaction && { reaction }),
      ...(pins && { pins }),
      ...(volley && { volley }),
      ...(as.fitted && { fitted: true as const }),
      ...(loaded !== "basic" && { round: loaded }),
      ...(through.length && { through }),
      ...(stray && { stray: true as const }),
    });
    if (stray) byCard(this, "in_the_way", stray.id);
    for (const f of beyond) this.settleDown(f, shooter);
    const spares = !!gun.spares || !!round.spares;
    // A bullet, and not one that takes half of them with it.
    const whole =
      spares ||
      (how !== "head" &&
        gun.kind !== "sniper" &&
        !gun.rails &&
        !(gun.kind === "shotgun" && odds.metres <= 6));
    this.settleDown(target, shooter, { ...(reaction && { reaction }), whole, spares });
    if (target.down && target.side === "them" && shooter.id === "you") this.cowed(target);
    if (target.down) return void (spares && !flies(target) && (target.dozing = true));
    if (how === "tank" && lands) {
      if (target.boss) return hitTheBox(this, target, best === "critical");
      return blast(this, target.tile, "tank", "tank", shooter);
    }
    if (worst) this.rattle(target);
    if (gun.does && lands) this.effect(target, gun.does, shooter, best);
    if (round.sleeps && lands && burnable(target)) return this.sleeps(target, shooter, round);
    if (round.dose && worst && burnable(target))
      target.sick = { kind: loaded, left: round.turns!, by: shooter.id };
    if (round.burns && lands && worst) alight(this, target, shooter);
    if (lands) {
      if (how === "arm") {
        this.trouble(target, "dropped");
        if (best === "critical") this.trouble(target, "maimed");
      }
      if (how === "leg") {
        this.trouble(target, "lame");
        if (best === "critical") knocked = true;
      }
    }
    if (knocked || worst >= target.hpMax * SKIRMISH.stagger.share)
      this.stagger(target, shooter.tile, knocked && how !== "leg");
    this.scar(target, best, worst);
    if (pins) {
      target.pinnedBy = shooter.id;
      this.say({ type: "pinned", id: target.id, by: shooter.id });
    }
  }
  /** Whoever saw that from nearest to it, and is in the same line of fire. */
  private cowed(gone: Fighter) {
    const { state, you } = this;
    if (state.lent || state.outcome || !holds(state, "heads_down")) return;
    const [next] = standing(state, "them")
      .filter((f) => !f.pinnedBy && !flies(f) && shotOdds(state, you, f, { reaction: true }))
      .sort((a, b) => metresOf(a.tile, gone.tile) - metresOf(b.tile, gone.tile));
    if (!next) return;
    next.pinnedBy = "you";
    byCard(this, "heads_down", next.id);
    this.say({ type: "pinned", id: next.id, by: "you" });
  }
  /** Whoever the player is up close with, besides the one shooting. */
  private inTheWay(shooter: Fighter): Fighter | null {
    const { state } = this;
    if (state.lent || !holds(state, "in_the_way")) return null;
    return (
      standing(state, "them").find(
        (f) => f !== shooter && !flies(f) && beside(f.tile, this.you.tile),
      ) ?? null
    );
  }
  /** What some of them do besides. */
  private effect(
    target: Fighter,
    does: "fry" | "scream" | "acid",
    by: Fighter,
    grade: Impact["grade"],
  ) {
    const { acid, scream } = SKIRMISH.tricks;
    if (does === "acid") target.armor = Math.max(0, target.armor - acid);
    this.say({
      type: "effect",
      id: target.id,
      does,
      by: by.id,
      ...(does === "acid" && { armor: target.armor }),
    });
    if (does === "acid") {
      if (grade === "critical") this.trouble(target, "blind");
    } else if (does === "fry") {
      if (metal(target)) this.stagger(target, by.tile, false);
      else if (gunIn(target)) this.trouble(target, "jammed");
    } else {
      for (const f of standing(this.state, target.side))
        if (metresOf(f.tile, target.tile) <= scream && burnable(f)) this.trouble(f, "deaf");
      this.stagger(target, by.tile, false);
    }
  }
  /** Anybody with much left in them only sways. */
  private sleeps(target: Fighter, by: Fighter, { sleeps }: { sleeps?: number }) {
    if (target.id === "you" || target.hp > target.hpMax * sleeps!)
      return this.stagger(target, by.tile, false);
    this.say({ type: "slept", id: target.id, by: by.id });
    this.hurt(target, target.hp, by);
    this.settleDown(target, by, { whole: true, spares: true });
    target.dozing = true;
  }
  /** What is in them already goes on working. */
  private sickens(who: Fighter) {
    const { sick } = who;
    if (!sick || who.down) return;
    const round = roundOf(sick.kind);
    const by = this.state.fighters[sick.by] ?? who;
    const damage = this.between(round.dose!);
    who.sick = sick.left > 1 ? { ...sick, left: sick.left - 1 } : null;
    this.hurt(who, damage, by);
    this.say({ type: "sick", id: who.id, by: by.id, kind: sick.kind, damage, hp: who.hp });
    this.settleDown(who, by, { reaction: true, whole: !round.kills });
  }
  /** The worst of it does not always heal. */
  scar(target: Fighter, grade: Impact["grade"], damage: number) {
    const { state } = this;
    const { injury } = SKIRMISH;
    if (target.id !== "you" || state.lent) return;
    if (target.down || state.injury || grade !== "critical") return;
    if (damage < target.hpMax * injury.share || rollDie(10, this.rng) > injury.chance) return;
    const part = (["arm", "leg", "eye"] as Injury[])[Math.ceil(rollDie(6, this.rng) / 2) - 1]!;
    state.injury = part;
    if (part === "leg" && !state.numb) target.move -= injury.leg.move;
    this.say({ type: "injury", id: target.id, part });
  }
  strike(striker: Fighter, target: Fighter, blade: BladeId = striker.blade!, luck = 0) {
    const sly = striker.id === "you" && !!this.state.hidden;
    const odds = strikeOdds({ ...striker, blade }, target, { luck, sly, sure: this.state.sure })!;
    if (striker.id === "you") this.readied(odds);
    const roll = rollDie(10, this.rng);
    const grade = gradeOf(roll, { ...odds, shield: "half" }, target.dodging);
    const raw = Math.round(
      rollDamage(bladeOf(blade).damage, grade, this.rng) * (sly ? SKIRMISH.hide.times : 1),
    );
    const ward = this.warded(target, raw);
    const damage = this.noticed(target, striker, raw && !ward ? soak(raw, target.armor) : 0);
    if (damage) this.hurt(target, damage, striker);
    if (damage && target.id === "you") this.state.tally.struck++;
    this.say({
      type: "strike",
      id: striker.id,
      targetId: target.id,
      blade,
      tenths: odds.tenths,
      impact: {
        roll,
        need: odds.need,
        grade,
        damage,
        soaked: ward ? 0 : Math.max(0, raw - damage),
        hp: target.hp,
        ...ward,
      },
    });
    const { spares } = bladeOf(blade);
    this.settleDown(target, striker, { whole: !!spares, spares: !!spares, byHand: true });
    const { coat } = this.state;
    if (coat && damage && striker.id === "you" && holdsVenom(blade) && burnable(target)) {
      if (!target.down)
        target.sick = { kind: coat.round, left: roundOf(coat.round).turns!, by: striker.id };
      if (!bladeOf(blade).soaks)
        this.state.coat = coat.left > 1 ? { ...coat, left: coat.left - 1 } : null;
    }
    if (target.down) return void (spares && (target.dozing = true));
    // Swinging at somebody who is ready for it and missing leaves you wide open.
    if (target.hunkered && !damage) {
      // Once a turn: by then they are out of their stance.
      target.hunkered = false;
      this.say({ type: "parry", id: target.id, by: striker.id });
      this.stagger(striker, target.tile, false);
    }
    if (striker.id === "you" && damage >= target.hpMax * SKIRMISH.stagger.share)
      this.stagger(target, striker.tile, false);
    const { shoves } = bladeOf(blade);
    if (shoves && damage) this.shove(target, striker, shoves);
    this.scar(target, grade, damage);
  }
  /** Put back so many squares, away from whoever did it, and out of whatever they had. */
  shove(target: Fighter, by: Fighter, squares: number) {
    const [dx, dy] = away(by.tile, target.tile);
    const path = [target.tile];
    while (path.length <= squares) {
      const next = { col: path.at(-1)!.col + dx, row: path.at(-1)!.row + dy };
      if (!this.open(next)) break;
      path.push(next);
    }
    target.tile = path.at(-1)!;
    target.hunkered = false;
    target.watching = 0;
    this.say({ type: "shove", id: target.id, by: by.id, path });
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
          ...(who.id === "you" && this.state.boosted && { fast: true }),
        });
      leg = [leg.at(-1)!];
    };
    for (const tile of path.slice(1)) {
      who.tile = tile;
      leg.push(tile);
      if (who.id === "you") this.glimpse();
      const eyes = !this.state.hidden
        ? null
        : who.id === "you"
          ? noticing(this.state)
          : who.side === "them" && notices(this.state, who)
            ? who
            : null;
      if (eyes) {
        flush();
        this.seen(eyes);
      }
      for (const other of standing(this.state, who.side === "you" ? "them" : "you")) {
        const pinned = who.pinnedBy === other.id;
        const loaded = other.id !== "you" || other.loaded[other.gun]! > 0;
        const waiting = other.watching > 0 || (pinned && !(who.id === "you" && this.state.boosted));
        if (!waiting || !loaded || !other.guns.length || other.trouble) continue;
        if (!shotOdds(this.state, other, who, { reaction: true })) continue;
        flush();
        if (pinned) {
          who.pinnedBy = null;
          this.say({ type: "freed", id: who.id });
        } else other.watching--;
        this.fire(other, who, { reaction: true });
        if (other.id === "you") this.seen(null);
        if (who.down || (who.side === "them" && who.staggered)) return false;
      }
    }
    flush();
    singe(this, who, path.slice(1));
    return true;
  }

  /** Somebody does what they meant to, and the room has its say about it. */
  go(who: Fighter) {
    this.acts(who);
    if (who.boss) bossEnds(this, who);
    fallout(this);
    reckon(this);
  }
  private acts(who: Fighter) {
    const { state } = this;
    this.free(who.id);
    this.sickens(who);
    if (who.down) return;
    if (who.burning) return putOut(this, who);
    choke(this, who);
    const plan = planFor(state, who);
    if (who.side === "them") this.spy(who);
    if (who.staggered) {
      who.staggered = who.spent = false;
      this.say({ type: "steady", id: who.id });
      return;
    }
    if (who.trouble) {
      this.say({ type: "recover", id: who.id, what: who.trouble });
      who.trouble = null;
      return;
    }
    const target = state.fighters[plan.targetId]!;
    if (plan.kind !== "snipe") this.rattle(who);
    if (who.spent) {
      who.spent = false;
      this.say({ type: "cool", id: who.id });
    }
    if (plan.kind === "flee") return this.flee(who, plan.path);
    if (!this.walk(who, plan.path)) return;
    // Finding somebody is all there is time for.
    if (plan.kind === "search") return;
    this.does(who, target, plan);
    faceTo(who, target.tile);
  }
  /** What they came to do, once they are where they meant to be. */
  does(who: Fighter, target: Fighter, plan: Plan) {
    const near = metresOf(who.tile, target.tile) < 3;
    if (plan.kind === "raise") {
      if (near && target.down && !target.beyond) this.raise(who, target);
      return;
    }
    if (target.down) return;
    switch (plan.kind) {
      case "strike":
      case "bash":
        return this.strike(who, target);
      case "wreck":
        return wreck(this, who, plan.thing!);
      case "topple":
        return topple(this, who, plan.thing!);
      case "clear":
        return;
      case "lob":
        return lobbed(this, who, plan.lob!);
      case "mark":
        who.marks = target.id;
        return this.say({ type: "mark", id: who.id, targetId: target.id });
      case "breach":
        return this.breach(who, target, plan.how!);
      case "mend": {
        const healed = Math.min(SKIRMISH.tricks.medic.heals, target.hpMax - target.hp);
        if (!near || !healed) return;
        target.hp += healed;
        return this.say({ type: "mend", id: who.id, targetId: target.id, healed, hp: target.hp });
      }
      default:
        if (plan.odds) this.fire(who, target, plan.kind === "pin" ? { pins: true } : {});
        who.marks = null;
        who.spent = plan.kind === "chew";
    }
  }
  /** Out, as fast as they can, past whoever is waiting for them to move. */
  flee(who: Fighter, path: Tile[]) {
    if (filmed(this.state, who)) firstTime(this, "on_camera", who.id);
    who.broken = !who.runs;
    who.watching = 0;
    this.rattle(who);
    const at = who.tile;
    const from = this.events.length;
    if (!this.walk(who, path)) return;
    const out = isOut(this.state, who.tile);
    if (out) this.walkOut(who);
    // One run is one thing to look at, when nobody shot at them on the way.
    const said = this.events.slice(from);
    if (said.every((e) => e.type === "move")) this.events.length = from;
    this.say({ type: "flee", id: who.id, path: said.length ? path : [at], out });
    this.check();
  }
  /** Out of it on their own feet. */
  walkOut(who: Fighter) {
    who.down = who.gone = true;
    this.free(who.id);
  }
  /** Everybody with no part in it gets out of the way, all at once. */
  scatter() {
    const { state } = this;
    const moves: Extract<SkirmishEvent, { type: "scatter" }>["moves"] = [];
    const { fires } = state;
    for (const who of standing(state, "nobody")) {
      if (who.burning) burn(this, who);
      if (who.down) continue;
      const others = Object.values(state.fighters).filter((f) => !f.down && f.id !== who.id);
      const { did, path, out } = bystanderStep({
        arena: state.arena,
        cover: state.cover,
        who: who.name ?? who.id,
        at: centreOf(who.tile),
        squares: who.move * 2,
        round: state.round,
        occupied: [...others, ...fires].map((f) => centreOf(f.tile)),
        fighters: others.filter((f) => f.side !== "nobody").map((f) => centreOf(f.tile)),
      });
      const way = path.map((p) => tileOf(state.arena, p));
      who.tile = way.at(-1)!;
      if (!firesIn(state).has(tileKey(who.tile))) who.burning = null;
      if (out) this.walkOut(who);
      if (did !== "stayed") moves.push({ id: who.id, path: way, did, out });
    }
    if (moves.some((m) => m.path.length > 1 || m.out || m.did === "froze"))
      this.say({ type: "scatter", moves });
  }
  /** Back on their feet, or nearly. Once is all anybody gets. */
  raise(by: Fighter, target: Fighter) {
    this.getUp(target, SKIRMISH.tricks.medic.raises);
    target.beyond = true;
    this.say({ type: "raise", id: by.id, targetId: target.id, at: target.tile, hp: target.hp });
  }
  /** With this share of their Hit Points, and in no state to do anything with it yet. */
  getUp(target: Fighter, share: number) {
    // Somebody may have been standing on them.
    if (this.at(target.tile)) target.tile = this.near(target.tile)[0]!;
    target.down = false;
    target.hp = Math.ceil(target.hpMax * share);
    target.trouble = target.dazed = target.pinnedBy = null;
    target.turned = target.spent = target.dozing = false;
    target.burning = target.sick = null;
    delete target.bleeding;
    target.marks = null;
    target.staggered = true;
  }
  /** Into somebody's chrome, through whatever is in the way. */
  breach(by: Fighter, target: Fighter, how: Breach) {
    const { state } = this;
    by.breaches++;
    let damage = 0;
    if (how === "eject" && gunIn(target)) target.loaded[target.gun] = 0;
    else if (how === "lock") state.locked = true;
    else {
      damage = this.between(burnOf(state, target));
      this.hurt(target, damage, by);
    }
    this.say({ type: "breach", id: by.id, targetId: target.id, how, damage, hp: target.hp });
    if (damage) this.settleDown(target, by);
  }
  everybodyElse() {
    const { state } = this;
    state.locked = false;
    bleedOut(this);
    // The player is still alight, or left something burning behind them.
    if (this.you.burning) burn(this, this.you);
    const mate = mateIn(state);
    if (mate?.burning && !mate.down) burn(this, mate);
    if (!state.outcome) goOff(this, "them");
    if (!state.outcome) goOffLobs(this);
    if (!state.outcome) goOffOmens(this);
    reckon(this);
    if (state.outcome) return;
    this.scatter();
    for (const { id, role } of standing(state, "you")) {
      if (role === "you" || id === state.mate?.id) continue;
      if (state.outcome) return;
      const friend = state.fighters[id]!;
      if (friend.down) continue;
      // They have had their turn, with the player.
      if (state.pair?.busy && state.pair.id === id) continue;
      this.go(friend);
      // Head down, wherever they have got to.
      if (friend.role === "minded") friend.hunkered = !friend.down;
      friend.dazed = null;
    }
    if (state.pair?.busy) state.pair = { id: state.pair.id, used: true };
    if (state.outcome) return;
    this.say({ type: "turn", side: "them", round: state.round });
    for (const { id } of standing(state, "them")) {
      if (state.outcome) return;
      const foe = state.fighters[id]!;
      if (foe.down) continue;
      this.go(foe);
      foe.dazed = null;
      foe.turned = false;
    }
    // Nobody left but people on their way out of the door is nobody left.
    const left = standing(state, "them");
    if (!state.outcome && left.every((f) => f.broken) && !this.coming()) {
      for (const f of left) this.walkOut(f);
      this.check();
    }
  }
  newRound() {
    const { state, you } = this;
    if (state.outcome) return;
    burnDown(this);
    goOff(this, "you");
    if (state.outcome) return;
    state.round++;
    reckon(this);
    if (state.outcome) return;
    // Getting up off the floor is half of a turn, whoever's work it was that did it.
    const { kick } = state;
    state.actions = SKIRMISH.actions - (kick?.used === state.round - 1 ? SKIRMISH.kick.costs : 0);
    state.shots = 0;
    state.rushed = state.boosted = state.moved = false;
    if (state.quick) state.quick = false;
    if (state.covered) state.covered = false;
    if (state.pointed) state.pointed = false;
    if (state.popped) state.popped = false;
    const out = state.flares?.filter((f) => f.left <= 1) ?? [];
    if (state.flares?.length)
      state.flares = state.flares.flatMap((f) => (f.left > 1 ? { ...f, left: f.left - 1 } : []));
    if (out.length) this.say({ type: "fades", tiles: out.map((f) => f.tile) });
    you.hunkered = you.dodging = you.staggered = false;
    you.watching = 0;
    if (state.aware) state.aware = { spot: state.aware.spot, deflect: state.aware.deflect };
    this.free("you");
    choke(this, you);
    for (const f of standing(state, "you")) f.dodging = false;
    const mate = mateIn(state);
    if (mate) {
      const { id, uses } = state.mate!;
      state.mate = { ...newMate(id), uses, ...(mate.down && { actions: 0 }) };
      mate.hunkered = mate.dodging = mate.staggered = false;
      mate.watching = 0;
      mate.trouble = null;
      this.free(id);
      choke(this, mate);
    }
    if (state.lit > 0 && --state.lit === 0) this.say({ type: "dark" });
    const [next, ...rest] = state.waves ?? [];
    if (next) {
      if (state.round >= next.round || !standing(state, "them").length) {
        state.waves = rest;
        this.reinforce(next.foes);
      } else if (state.round === next.warned)
        this.say({ type: "warning", at: state.door, count: next.foes.length });
    }
    this.say({ type: "turn", side: "you", round: state.round });
  }
  reinforce(foes: Late[]) {
    for (const one of foes) {
      const { order } = this.state;
      const at = this.near(this.state.door)[0]!;
      const foe = lateFoe(one, order.filter((id) => id.startsWith("late_")).length + 1, at);
      faceTo(foe, this.you.tile);
      this.join(foe);
      this.say({ type: "arrive", id: foe.id, at });
    }
  }
}
/** One square on, straight away from somewhere. */
export function away(from: Tile, to: Tile): [number, number] {
  const [dx, dy] = [to.col - from.col, to.row - from.row];
  const big = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
  return [Math.round(dx / big), Math.round(dy / big)];
}
