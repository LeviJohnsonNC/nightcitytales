/** What a turn of one of the new fights leaves in the campaign's ledger: the same rows an old
 * one leaves, so the city, a job's settling and an obituary read either the same way. */
import type { SomebodySaved } from "@/engine/ledger";
import { remainingBodySp } from "@/engine/skirmish/enlist";
import {
  attackEventData,
  coverAttackerData,
  deathSaveEventData,
  fightGoalEventData,
  LEDGER_EVENTS,
  readThingWent,
  thingWentData,
  type ThingWent,
} from "@/engine";
import {
  bladeOf,
  grenadeOf,
  gunOf,
  roundOf,
  type Skirmish,
  type SkirmishEvent,
} from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { CampaignEventInsert, Json } from "@/lib/backend";
import { roundsIn, rowOf, type SavedFight } from "./fightState";
import { thingName } from "./roomModel";
import { nameOf } from "./skirmishCast";

type Blow = {
  by: string;
  /** What it was, where nobody else did it to them: "The car". */
  itself?: string;
  to: string;
  weapon: string;
  /** Out of their own arm or eye, so nothing came out of the gun they are holding. */
  fitted?: boolean | undefined;
  /** By hand, or quietly enough that nobody down the street would know. */
  close?: boolean;
  /** The die and what it had to beat, for whatever was rolled. */
  die?: { roll: number; need: number };
  hit: boolean;
  /** What it did to them, and what their armor kept out. */
  damage: number;
  soaked?: number;
  hp: number;
  /** Aimed at them with no die to it, so it still has to come through what they are wearing. */
  aimed?: boolean;
};

const TOLD = { "set burning": "is burning", "blew up": "blows up", "caught fire": "is on fire" };

export function ledgerOf(input: {
  campaignId: string;
  live: LiveEncounter;
  from: SavedFight["from"];
  before: Skirmish;
  now: Skirmish;
  events: readonly SkirmishEvent[];
}): CampaignEventInsert[] {
  const { live, from, before, now, events } = input;
  const rows: CampaignEventInsert[] = [];
  const called = (id: string) => {
    const row = rowOf(live, id);
    return row ? live.state.combatants[row]!.name : nameOf(now.fighters[id]!);
  };
  const hpOf = new Map(Object.values(before.fighters).map((f) => [f.id, f.hp]));
  let sp = remainingBodySp(from.sp, before.tally.struck);
  const you = before.fighters["you"]!;
  // One magazine a turn: the gun in hand is the only one that is fired.
  const gun = from.guns[you.gun];
  let spent = gun && {
    inventoryId: gun.id,
    before: roundsIn(from, before, you.gun),
    after: roundsIn(from, now, you.gun),
  };

  const push = (type: string, summary: string, data: unknown, roll?: unknown) =>
    rows.push({
      campaign_id: input.campaignId,
      type,
      summary,
      data: data as Json,
      ...(roll ? { roll: roll as Json } : {}),
    });
  const blow = (b: Blow, i: number) => {
    const was = hpOf.get(b.to) ?? b.hp + b.damage;
    hpOf.set(b.to, b.hp);
    // Somebody caught by what they set off themselves was hurt by that, and not by anybody.
    const own = b.by === b.to && b.itself;
    const [mine, me] = [b.by === "you" && !own, b.to === "you"];
    const by = own || called(b.by);
    // Only what is aimed at them has to come through what they are wearing.
    const through = b.hit && b.damage > 0 && (!!b.die || !!b.aimed);
    const spBefore = me ? sp : 0;
    if (me && through) sp = Math.max(0, sp - 1);
    const told = b.die ? ` d10(${b.die.roll}) needed ${b.die.need}:` : "";
    const ammo =
      mine && !b.close && !b.fitted && spent && spent.before > spent.after ? spent : undefined;
    if (ammo) spent = undefined;
    push(
      LEDGER_EVENTS.attack,
      `${by} → ${called(b.to)}${own ? "" : `, ${b.weapon}`}.${told} ${
        b.hit ? (b.damage ? `${b.damage} damage` : "hit") : "missed"
      }.`,
      attackEventData({
        encounterId: live.id,
        attacker: by,
        target: called(b.to),
        playerAttack: mine,
        playerTarget: me,
        hit: b.hit,
        margin: b.die ? b.die.roll - b.die.need : 0,
        ...(own ? {} : { weapon: b.weapon }),
        ...(b.close ? { attackStyle: "melee" as const } : {}),
        ...(ammo ? { ammo } : {}),
        ...(b.hit
          ? {
              damage: b.damage + (b.soaked ?? 0),
              applied: {
                damageThroughArmor: b.damage,
                bonusDamage: 0,
                hpAfter: b.hp,
                totalHpLoss: Math.max(0, was - b.hp),
                spBefore,
                spAfter: me ? sp : 0,
                ablated: me && through && spBefore > sp,
                criticalInjury: me && i === lasting,
                armorLocation: "body" as const,
              },
            }
          : {}),
      }),
      b.die,
    );
  };
  /** Everybody something in the room got at. */
  const caught = (
    by: string,
    hurt: readonly { id: string; damage: number; hp: number }[],
    weapon: string,
    i: number,
    close = false,
  ) => {
    const itself = `The ${weapon.toLowerCase()}`;
    for (const h of hurt)
      blow({ by, to: h.id, itself, weapon, close, hit: true, damage: h.damage, hp: h.hp }, i);
  };
  const went = (by: string, cover: string, how: ThingWent) => {
    const label = cover ? thingName(now, cover) : "floor";
    push(
      LEDGER_EVENTS.coverDamage,
      how === "pushed over"
        ? `${called(by)} pushes the ${label} over.`
        : `The ${label} ${TOLD[how]}.`,
      thingWentData({
        attacker: called(by),
        playerAttack: by === "you",
        cover,
        label,
        went: how,
      }),
    );
  };
  /** Everybody a gun got at without anybody rolling for them. */
  const sprayed = (
    e: Extract<SkirmishEvent, { type: "shot" | "torch" }>,
    hurt: readonly { id: string; damage: number; hp: number }[],
    i: number,
  ) => {
    const weapon = gunName(e.id, gunOf(e.gun).name);
    for (const h of hurt)
      blow({ by: e.id, to: h.id, weapon, aimed: true, hit: true, damage: h.damage, hp: h.hp }, i);
  };
  const gunName = (id: string, fallback: string) => (id === "you" && gun ? gun.name : fallback);

  // The one thing that lasts is told after what did it, which is the last thing to land.
  const ruined = events.findIndex((e) => e.type === "injury");
  const lasting = events.reduce((last, e, i) => {
    const landed =
      (e.type === "shot" && e.impacts.some((x) => x.damage > 0)) ||
      (e.type === "strike" && e.impact.damage > 0);
    return landed && e.targetId === "you" && i < ruined ? i : last;
  }, -1);

  events.forEach((e, i) => {
    switch (e.type) {
      case "shot": {
        const landed = e.impacts.filter((x) => x.damage > 0);
        const last = e.impacts.at(-1)!;
        const [first] = landed.length ? landed : e.impacts;
        blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: e.fitted ? gunOf(e.gun).name : gunName(e.id, gunOf(e.gun).name),
            fitted: e.fitted,
            die: { roll: first!.roll, need: first!.need },
            // Some of them do something other than damage.
            hit: landed.length > 0 || e.impacts.some((x) => x.lands),
            damage: landed.reduce((n, x) => n + x.damage, 0),
            soaked: landed.reduce((n, x) => n + x.soaked, 0),
            hp: last.hp,
          },
          i,
        );
        return sprayed(e, e.through ?? [], i);
      }
      case "torch":
        return sprayed(e, e.hurt, i);
      case "slept": {
        const damage = hpOf.get(e.id) ?? 0;
        const weapon = gunName(e.by, "Dart");
        return blow({ by: e.by, to: e.id, weapon, hit: true, damage, hp: 0 }, i);
      }
      case "sick":
        return blow(
          {
            by: e.by,
            to: e.id,
            weapon: roundOf(e.kind).name,
            close: true,
            hit: true,
            damage: e.damage,
            hp: e.hp,
          },
          i,
        );
      case "strike":
        return blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: bladeOf(e.blade).name,
            close: true,
            die: { roll: e.impact.roll, need: e.impact.need },
            hit: e.impact.damage > 0,
            damage: e.impact.damage,
            soaked: e.impact.soaked,
            hp: e.impact.hp,
          },
          i,
        );
      case "takedown": {
        const hands = !!e.quiet || you.gun < 0 || !gun;
        return blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: hands ? (you.blade ? bladeOf(you.blade).name : "Hands") : gun!.name,
            close: hands,
            hit: true,
            damage: hpOf.get(e.targetId) ?? 0,
            hp: 0,
          },
          i,
        );
      }
      case "blast":
        for (const h of e.hurt)
          blow(
            {
              by: e.id,
              to: h.id,
              weapon:
                e.by === "launcher" || grenadeOf(e.kind).flat
                  ? "Rocket"
                  : e.by === "tank"
                    ? "Fuel Tank"
                    : `${grenadeOf(e.kind).name} Grenade`,
              hit: true,
              damage: h.damage,
              hp: h.hp,
            },
            i,
          );
        return;
      case "noise":
      case "ride":
        for (const h of e.hit)
          blow(
            {
              by: e.id,
              to: h.id,
              weapon: e.type === "ride" ? "Car" : "Amplifier",
              hit: true,
              damage: h.damage,
              hp: h.hp,
            },
            i,
          );
        return;
      case "dose":
        return blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: "Injector",
            close: true,
            hit: true,
            damage: e.damage,
            hp: e.hp,
          },
          i,
        );
      case "hurl":
        blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: "Cyberarm",
            close: true,
            hit: true,
            damage: e.damage,
            hp: e.hp,
          },
          i,
        );
        if (e.other)
          blow(
            {
              by: e.id,
              to: e.other.id,
              weapon: "Cyberarm",
              close: true,
              hit: true,
              damage: e.other.damage,
              hp: e.other.hp,
            },
            i,
          );
        return;
      case "breach":
        if (!e.damage) return;
        return blow(
          {
            by: e.id,
            to: e.targetId,
            weapon: "Black ICE",
            close: true,
            hit: true,
            damage: e.damage,
            hp: e.hp,
          },
          i,
        );
      case "wreck": {
        const label = thingName(now, e.coverId);
        return push(LEDGER_EVENTS.coverDamage, `${called(e.id)} shoots the ${label}.`, {
          ...coverAttackerData(called(e.id), e.id === "you"),
          weapon: gunName(e.id, gunOf(e.gun).name),
          hit: true,
          cover: e.coverId,
          label,
          destroyed: !!e.broken?.destroyed,
        });
      }
      case "fuse":
        return went(e.by, e.coverId, "set burning");
      case "blaze":
        // Where it started is what matters, and not every square of it.
        if (rows.some((r) => readThingWent(r.data)?.went === "caught fire")) return;
        return went(e.by, "", "caught fire");
      case "boom":
        went(e.by, e.coverId, "blew up");
        return caught(e.by, e.hurt, `Exploding ${thingName(now, e.coverId)}`, i);
      case "spark":
        return caught(e.by, e.hurt, `Live ${thingName(now, e.coverId)}`, i);
      case "topple":
        went(e.id, e.coverId, "pushed over");
        return caught(e.id, e.hurt, `Falling ${thingName(now, e.coverId)}`, i, true);
      case "burn":
        return caught(e.by, [e], "Fire", i, true);
      case "mend":
      case "patch":
        hpOf.set("targetId" in e ? e.targetId : e.id, e.hp);
        return;
      case "down":
        if (e.id === "you" || !e.beyond || !rowOf(live, e.id)) return;
        return push(
          LEDGER_EVENTS.deathSave,
          `${called(e.id)} is dead.`,
          deathSaveEventData({ combatant: called(e.id), died: true }),
        );
      case "lost":
        return push(
          LEDGER_EVENTS.deathSave,
          `${called(e.id)} is dead. ${e.left ? "You left without them." : "Nobody got to them in time."}`,
          deathSaveEventData({ combatant: called(e.id), died: true }),
        );
      case "raise":
      case "staunch":
        if ("hp" in e) hpOf.set(e.targetId, e.hp);
        // Only for whoever would have died of it.
        if (before.fighters[e.targetId]?.side !== "you" || e.targetId === "you") return;
        return push(
          LEDGER_EVENTS.fightGoal,
          e.type === "raise"
            ? `${called(e.id)} ${e.id === "you" ? "get" : "gets"} ${called(e.targetId)} back up.`
            : `${called(e.id)} ${e.id === "you" ? "stop" : "stops"} the bleeding. ${called(e.targetId)} will live.`,
          { combatant: called(e.targetId), savedBy: called(e.id) } satisfies SomebodySaved,
        );
      case "deathsave":
        return push(
          LEDGER_EVENTS.deathSave,
          `${called(e.id)} Death Save: d10(${e.roll}) vs BODY ${e.body} — ${e.died ? "DEAD" : "survives"}`,
          deathSaveEventData({ combatant: called(e.id), died: e.died }),
          {
            roll: e.roll,
            penalty: 0,
            effective: e.roll,
            autoFail: e.roll === 10,
            survived: !e.died,
          },
        );
      case "talk":
        return push(
          LEDGER_EVENTS.fightGoal,
          `${called(e.targetId)} is told to give up. ${e.won ? "They do." : "They will not."}`,
          { combatant: called(e.targetId), broke: e.won, gaveUp: e.won },
          { roll: e.roll, need: e.need },
        );
      case "flee":
        // Once: they run for as long as it takes them to get there.
        if (before.fighters[e.id]?.broken) return;
        return push(LEDGER_EVENTS.fightGoal, `${called(e.id)} has had enough, and runs for it.`, {
          combatant: called(e.id),
          broke: true,
        });
    }
  });
  // What it was about, once there is no more to be done about it.
  const { goal, outcome } = now;
  if (goal && outcome) {
    const met = goal.now === "met";
    push(
      LEDGER_EVENTS.fightGoal,
      met ? "It got done." : "It did not get done.",
      fightGoalEventData(live.id, {
        now: met ? "met" : "missed",
        ...((goal.work?.broken ||
          Object.values(now.fighters).some(
            (f) => f.boss?.box !== undefined && f.boss.box <= 0,
          )) && { broke: true as const }),
        ...(goal.lost && { hurt: true as const }),
      }),
    );
  }
  return rows;
}
