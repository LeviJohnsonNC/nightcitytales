import { CRITICAL_INJURY_BONUS_DAMAGE } from "@/engine/combat";
import { contestGrip, contactVerdict } from "@/engine/closeContact";
import { fightingSpirit } from "@/engine/readNerve";
import { answerChallenge } from "@/engine/intervention";
import { declareWatch, releaseOnMove } from "./heldAction";
import { pickupReply } from "./crewAppearance";
import type { SceneAttackIntent } from "@/engine";
import { battlefieldFor } from "@/engine";
import type { Fitted } from "./playModel";
import { samePoint } from "@/engine/grid";
import { chimePath } from "@/engine/evidenceObjective";
import { attackImpact, courierBeat } from "./combatBeat";
import { dispatchReply } from "./dispatchCues";
import { dispatcherTurn, othersStanding } from "./dispatchRoute";
import { dispatchDoubt, dispatchGuardStep, dispatchStandDown } from "@/engine/dispatchTurns";
import { alternativeOpen, crewOpposition, crewRoute, rescueOpponent } from "./crewRoute";
import {
  interceptStep,
  reportSighting,
  LAST_CALL_ENFORCER,
  LAST_CALL_LOOKOUT,
  pickupAt,
} from "@/engine/evacuationOpposition";
import { publishCombatFrames, type CombatFrame } from "./combatPlayback";
/**
 * Sequencing a fight: the engine resolves, this module persists and logs.
 * No dice are rolled here and no hit/miss is decided here — every mechanical
 * answer comes from src/engine/encounter.ts.
 */
import {
  advanceTurn,
  bystanderStep,
  crowdLine,
  isExtra,
  lifeFightId,
  LEDGER_EVENTS,
  moveLegData,
  advanceGarageRepair,
  evacuationExit,
  EXTRACTION_CONTACT,
  OFFICE_SECURITY_DOOR,
  extractionFollowPath,
  BRAWLING_WEAPON,
  walkIntoMelee,
  withinMeleeReach,
  weaponProfile,
  combatMoveSquares,
  movementBudget,
  GARAGE_MECHANIC,
  garageEnemyIntent,
  GARAGE_REPAIR_ROUNDS,
  playerCombatant,
  standingGarageHostiles,
  applyCoverDamage,
  arenaFor,
  coverBlocking,
  shotObstacles,
  structuresBetween,
  nearestPointOn,
  rangeMetres,
  resolveAttack,
  woundActionPenalty,
  beginTurn,
  currentCombatant,
  performAttack,
  clampToArena,
  combatGoalFor,
  defeatCombatant,
  describeGoalMet,
  describeMorale,
  describeVerdict,
  goalSatisfiedBy,
  judgeAction,
  moraleTriggerFor,
  rollMorale,
  metresBetween,
  previewMovement,
  previewMovementToward,
  walkTowardTile,
  walkToStructuralSight,
  placeHostiles,
  singleShotDV,
  jumpTheOrder,
  startEncounter as rollInitiativeOrder,
  rollDamage,
  stepToRange,
  tacticalStep,
  manifestGuardMove,
  threatFor,
  weighForce,
  type ActionCost,
  type CapabilitySnapshot,
  type CombatGoal,
  type Combatant,
  type BattlefieldSnapshot,
  type AuthoredScene,
  readBattlefieldSnapshot,
  type CombatantRoleEffects,
  type EncounterState,
  type LegalityVerdict,
  type PerformAttackResult,
  type Point,
  type WeaponRangeType,
  type WoundStateCode,
} from "@/engine";
import {
  logAttack,
  logCoverDamage,
  logDeathSave,
  logMorale,
  MORALE_EVENT,
} from "@/features/campaign/combatLog";
import {
  createLiveEncounter,
  encounterSavePayload,
  EncounterChangedError,
  encounterEndReceipt,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import type { GmEnemy } from "@/features/gm/gmResponse";
import {
  appendCampaignEvent,
  recordCombatMove,
  type CampaignInventoryItem,
  type CampaignEventInsert,
  type CampaignVitals,
  type FullCharacter,
  type Json,
} from "@/lib/backend";
import { openFight } from "@/features/skirmish/fightState";
import { arriveBackup, type PendingBackup } from "./backupFlow";
import { deathSaveOwed } from "./deathSavePrompt";
import {
  hostileCombatant,
  metresApart,
  evasionFor,
  moveAllowance,
  moveSquares,
  playerCombatant as buildPlayerCombatant,
  sceneCombatants,
  spendTurn,
  type CombatantData,
} from "./encounterModel";

const MAX_NPC_TURNS = 24;

/** Roll initiative for a GM-proposed fight and persist it. */
export async function beginEncounter(input: {
  campaignId: string;
  characterId: string;
  beatId: string | null;
  name: string;
  character: FullCharacter;
  vitals: CampaignVitals;
  /** The campaign's kit, so armor bought mid-campaign actually protects. */
  inventory?: CampaignInventoryItem[];
  /** What is fitted, for the plating under their skin and what it does to their BODY. */
  cyberware?: Fitted[];
  enemies: GmEnemy[];
  /** Which of the engine's arenas this is happening in. */
  arena?: string;
  layout?: BattlefieldSnapshot;
  scene?: AuthoredScene;
  sceneRef?: { id: string; revision: number };
  initiatingIntent?: SceneAttackIntent;
  /**
   * What the opposition came for. Decides when they stop: a crew that came to
   * rob you has what it wanted once you are down, and leaves. Omitted, they
   * came to kill, which is what every fight here used to assume.
   */
  goal?: CombatGoal;
  /**
   * What the player's Role Ability brings into the fight — a Solo's Combat
   * Awareness division. Carried on their combatant so the engine applies it on
   * their own attacks AND on the ones they take.
   */
  roleEffects?: CombatantRoleEffects;
  /** The player moved before anybody knew it had started, or everybody else did. */
  jump?: "first" | "late";
  /** Fought the new way (`features/skirmish`): what the player's body brings to it. */
  skirmish?: Pick<
    Parameters<typeof openFight>[0],
    "cyberware" | "injury" | "loads" | "ready" | "jump" | "plan" | "mate"
  >;
}): Promise<{ live: LiveEncounter; lines: string[] }> {
  const data: Record<string, CombatantData> = {};
  const combatants: Combatant[] = [];

  // The place decides the opening ranges, and so the opening DVs. It is the
  // engine's arena, chosen from a closed list — not a number the GM sent.
  const layout = input.scene?.layout ?? input.layout;
  const arena = layout?.arena ?? arenaFor(input.arena);
  if (input.scene) {
    readBattlefieldSnapshot({
      ...layout,
      arena: { ...arena, hostileSlots: input.scene.actors.map((a) => a.position) },
    });
  }
  const spots = placeHostiles(arena, input.enemies.length);
  // Why they are here. The caller knows — a force template carries it, and a
  // GM-composed fight falls back to the old implicit answer rather than
  // silently acquiring a mercy nobody asked for.
  const goal = combatGoalFor(input.goal);

  const player = buildPlayerCombatant(
    input.character,
    input.vitals,
    crypto.randomUUID(),
    input.inventory,
    arena,
    input.cyberware,
  );
  if (input.roleEffects) player.combatant.roleEffects = input.roleEffects;
  combatants.push(player.combatant);
  data[player.combatant.id] = player.data;

  if (input.scene) {
    for (const built of sceneCombatants(input.scene, goal)) {
      combatants.push(built.combatant);
      data[built.combatant.id] = built.data;
    }
  } else {
    input.enemies.forEach((enemy, index) => {
      // Never the player's own start: a hostile at 0 m would read a melee DV off
      // a rifle and put somebody inside the character. placeHostiles always
      // returns one spot per enemy, so this is a floor, not a path.
      const spot = spots[index] ??
        arena.hostileSlots[0] ?? { x: arena.playerStart.x, y: arena.extent.height };
      const hostile = hostileCombatant(enemy, crypto.randomUUID(), spot, goal);
      combatants.push(hostile.combatant);
      data[hostile.combatant.id] = hostile.data;
    });
  }

  const rolled = rollInitiativeOrder(combatants);
  const state =
    input.jump && !input.skirmish ? jumpTheOrder(rolled, player.combatant.id, input.jump) : rolled;
  if (input.skirmish)
    data[player.combatant.id]!.skirmish = openFight({
      ...input.skirmish,
      roleEffects: input.roleEffects ?? null,
      character: input.character,
      vitals: input.vitals,
      inventory: input.inventory ?? [],
      arena,
      state,
      data,
      profiles: new Map(
        input.scene
          ? input.scene.actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))
          : input.enemies.map((e) => [e.key, threatFor(e.profile)] as const),
      ),
      toKill: goal === "kill",
    }) as unknown as Json;
  const live = await createLiveEncounter({
    campaignId: input.campaignId,
    characterId: input.characterId,
    beatId: input.beatId,
    name: input.name,
    state,
    data,
    arena: arena.key,
    ...(layout ? { layout } : {}),
    ...(input.sceneRef ? { sceneRef: input.sceneRef } : {}),
    ...(input.initiatingIntent ? { initiatingIntent: input.initiatingIntent } : {}),
    ...(input.scene
      ? {
          sceneSource: {
            template: input.scene.template,
            templateVersion: input.scene.templateVersion,
            anchor: input.scene.anchor,
            actors: input.scene.actors,
          } as unknown as Json,
        }
      : {}),
  });

  // Everyone who beat the player on Initiative acts before the player does.
  //
  // startEncounter parks the order on its highest roll, which is usually NOT
  // the player. Nothing else advances it: handOverTheTurn only runs off an
  // action the player takes, and they cannot take one when it is not their
  // turn. So a fight opened on a hostile and stayed there — the board was inert
  // because the order said so, and the only way out was the GM path, which
  // never checked whose turn it was and so let the player act out of order.
  //
  // Handing over HERE means a fight always arrives at the player's own Turn
  // with the initiative order already honoured, whoever rolled highest.
  // The new fight has no initiative: whoever walked in goes first.
  const opened = input.skirmish
    ? { live, lines: [] as string[] }
    : await runNpcTurns(input.campaignId, input.beatId, live, "current");

  // What the player has walked into, weighed against what one Edgerunner can
  // take, and said OUT LOUD.
  //
  // The engine never refuses a fight over this — Night City is entitled to put
  // four Tyger Claws around a corner. What it may not do is present that as an
  // encounter and let the player find out over four Rounds, which is exactly
  // what happened in playtesting: four hostiles, four Actions to the player's
  // one, and 5 HP left by Round 3. The verdict goes in the ledger where the GM
  // reads it, so the narration can carry the weight the numbers already have.
  const weight = weighForce(
    input.scene
      ? input.scene.actors.flatMap((a) =>
          a.side === "hostile" && a.profile
            ? [{ key: a.id, name: a.name, profile: a.profile }]
            : [],
        )
      : input.enemies.map((e) => ({ key: e.key, name: e.name, profile: threatFor(e.profile) })),
  );

  // Written after the opening, so one event carries the whole start of the
  // fight: who rolled what, and what the people who won the roll did with it.
  if (!live.origin)
    await appendCampaignEvent({
      campaign_id: input.campaignId,
      type: "encounter_started",
      summary:
        `${input.name} — initiative: ${state.order
          .map((id) => `${state.combatants[id]!.name} (${state.combatants[id]!.initiative ?? 0})`)
          .join(", ")} — ${describeVerdict(weight.verdict)}.` +
        (opened.lines.length > 0 ? ` ${opened.lines.join(" ")}` : ""),
      data: {
        encounterId: live.id,
        verdict: weight.verdict,
        load: weight.load,
        mooks: weight.mooks,
        lieutenants: weight.lieutenants,
        bosses: weight.bosses,
      } as unknown as Json,
      ...(input.beatId ? { beat_id: input.beatId } : {}),
    });

  // The same bookkeeping any stretch of NPC Turns earns — the opening is just
  // the one that happens before the player has acted once.
  //
  // Without it, a fight that opens on a Mortally Wounded character arrives at
  // their Turn owing a Death Save with nothing to roll it: the card renders off
  // a `death_save_prompt` row in the ledger, and no path had written one. The
  // board said it was their Turn and every action was refused, with no card and
  // no explanation. Seed a mortal character from /combat and it is the first
  // thing that happens.
  if (!input.skirmish) await settleNpcTurns(input.campaignId, input.beatId, opened.live);

  return opened;
}

/**
 * Who an NPC on their Turn shoots at.
 *
 * Until Backup existed every non-player combatant was hostile, so "the target"
 * was always the player. Friendly NPCs changed that: a Lawman's Backup takes
 * its Turn through the same loop, and must shoot the people it came to shoot.
 */
function targetFor(state: EncounterState, actor: Combatant): Combatant | null {
  if (actor.side === "neutral") return null;
  const standing = Object.values(state.combatants).filter((c) => !c.defeated);
  if (actor.side === "hostile") {
    // Hostiles go for the player first, and for their friends when the player
    // is already down.
    const player = standing.find((c) => c.isPlayer);
    return player ?? standing.find((c) => c.side === "friendly") ?? null;
  }
  return standing.find((c) => c.side === "hostile") ?? null;
}

/**
 * Run every hostile turn until it is the player's turn again (or the fight is
 * over). Returns the updated encounter and plain lines describing what the
 * engine decided, for the GM to narrate.
 */
export async function runNpcTurns(
  campaignId: string,
  beatId: string | null,
  live: LiveEncounter,
  /**
   * Whether the combatant currently on the clock acts, or the next one does.
   *
   * "next" is the ordinary case: the player has just taken their Turn, so the
   * order moves off them first. "current" is how a fight OPENS — initiative has
   * been rolled, nobody has acted, and whoever is at the top of the order is
   * owed their Turn rather than skipped. "spent" also explains automatic handover.
   */
  from: "current" | "next" | "spent" = "next",
  inbound?: PendingBackup | null,
): Promise<{ live: LiveEncounter; lines: string[]; backupArrived?: boolean }> {
  if (
    live.state.status !== "active" ||
    (from === "current" && currentCombatant(live.state)?.isPlayer)
  )
    return { live, lines: [] };
  let state = live.state;
  // Positions change during these turns, so the data map is carried the same
  // way state is rather than mutated in place.
  let data = live.data;
  // So does the cover, once somebody starts shooting it.
  let cover = live.cover;
  const arena = battlefieldFor(live);
  const garage = arena.environment?.garageHoldout;
  const extraction = arena.environment?.extraction;
  const evidence = live.sceneContext?.evidence;
  const dispatcherId =
    evidence &&
    Object.keys(data).find(
      (id) => data[id]?.key === "dispatcher" && state.combatants[id]?.side === "neutral",
    );
  const evacuation = live.sceneContext?.evacuation;
  const enforcerId = evacuation && rescueOpponent(live, LAST_CALL_ENFORCER)?.id;
  const lookoutId = evacuation && rescueOpponent(live, LAST_CALL_LOOKOUT)?.id;
  const crewRemaining = () =>
    Object.values(state.combatants).some((c) => c.side === "neutral" && !c.defeated && c.hp > 0);
  const contactId =
    extraction && Object.keys(data).find((id) => data[id]?.key === EXTRACTION_CONTACT);
  const mechanicId = garage && Object.keys(data).find((id) => data[id]?.key === GARAGE_MECHANIC);
  const lines: string[] = [];
  const frames: CombatFrame[] = [];
  const events: CampaignEventInsert[] = [];
  const emit = async (event: CampaignEventInsert) => {
    events.push(event);
  };
  let heldAmmo: { inventoryId: string; loaded: number } | null = null;
  const chimeArmed = () => {
    const id = playerCombatant(state)?.id;
    return (
      !!id &&
      !!data[id]?.dispatch?.chime?.success &&
      !Object.values(data).some((g) => g.dispatchResponded?.includes("chime"))
    );
  };
  const capture = (kind: CombatFrame["kind"], text: string, details: Partial<CombatFrame> = {}) => {
    // Clip the actual movement before resolving a Hold. No trigger or
    // playback beyond the stop. The response is saved with this NPC turn.
    const id = details.actorId;
    const guard = id && state.combatants[id];
    if (kind === "move" && evidence && id && guard && guard.side === "hostile" && details.path) {
      const clipped = chimePath(evidence, details.path, chimeArmed());
      if (clipped) {
        const pos = clipped.at(-1)!;
        const current = data[id]!;
        data = {
          ...data,
          [id]: {
            ...current,
            position: pos,
            dispatchResponded: [...(current.dispatchResponded ?? []), "chime"],
          },
        };
        text = `Service door chimes. ${guard.name} stops on the threshold.`;
        lines.push(text);
        details = {
          ...details,
          path: clipped,
          radio: true,
          beat: { kind: "signal", label: "Door chime · Move stopped", face: pos },
        };
      }
    }
    const frame = { live: { ...live, state, data, cover }, kind, text, ...details };
    if (kind === "move" && details.actorId && details.path) {
      const reaction = releaseOnMove(
        { ...frame, actorId: details.actorId, path: details.path },
        campaignId,
        beatId,
      );
      if (reaction) {
        state = reaction.live.state;
        data = reaction.live.data;
        heldAmmo = reaction.ammo;
        events.push(reaction.event);
        lines.push(reaction.line);
        frames.push(...reaction.frames);
        return;
      }
    }
    frames.push(frame);
  };

  let crowd: Record<string, Point[]> = {};
  let moved: Parameters<typeof crowdLine>[0] = [];
  /** Show what the bystanders have done since anybody else acted. */
  const scatter = () => {
    const line = crowdLine(moved);
    if (line) lines.push(line);
    const running = Object.keys(crowd).length > 0;
    if (line || running)
      capture(running ? "move" : "status", line || "People scatter.", running ? { crowd } : {});
    crowd = {};
    moved = [];
  };

  if (from === "spent") {
    const actor = currentCombatant(state);
    if (actor?.isPlayer) {
      const line = "Your turn ends. You have no Move or actions left.";
      lines.push(line);
      capture("status", line, { actorId: actor.id, handover: true });
    }
  }
  /** In Life a fight is over the moment the player is down, unless somebody means to
   * finish it. Waiting for each of them to have another turn first would make every bar
   * brawl a coin toss with the character's life. */
  const leaveThemDown = () => {
    const player = lifeFightId(live.origin) ? playerCombatant(state) : null;
    if (!player || player.hp > 0) return;
    const there = Object.values(state.combatants).filter(
      (c) => c.side === "hostile" && !c.defeated,
    );
    const goals = there.map((c) => combatGoalFor(data[c.id]?.combatGoal));
    if (!goals.every((goal) => goalSatisfiedBy(goal, player))) return;
    for (const c of there) {
      state = defeatCombatant(state, c.id);
      data = {
        ...data,
        [c.id]: { ...data[c.id]!, exitReason: "withdrawn", exitCause: "goal_met" },
      };
    }
    lines.push(`${player.name} is down. That is all they wanted.`);
    capture("status", lines.at(-1)!, { actorId: player.id });
  };

  for (let i = 0; i < MAX_NPC_TURNS; i += 1) {
    leaveThemDown();
    if (state.status !== "active") break;
    // Everyone after the first, always. The first only when the caller says the
    // combatant on the clock has not acted yet.
    const priorRound = state.round;
    if (i > 0 || from !== "current") state = advanceTurn(state);
    if (state.round > priorRound) {
      const player = playerCombatant(state);
      if (player && data[player.id]?.held) {
        const runner = { ...data[player.id]! };
        delete runner.held;
        data = { ...data, [player.id]: runner };
        const line = "Round over · your held attack expired without an opening.";
        lines.push(line);
        capture("status", line, { actorId: player.id });
      }
    }
    if (garage && mechanicId && state.round > priorRound && state.status === "active") {
      const player = playerCombatant(state);
      const runner = player && data[player.id];
      const rounds = runner?.garageRepairRounds ?? 0;
      if (player && runner && rounds < GARAGE_REPAIR_ROUNDS) {
        const progress = advanceGarageRepair(garage, rounds, standingGarageHostiles(state, data));
        data = { ...data, [player.id]: { ...runner, garageRepairRounds: progress.rounds } };
        const line = progress.contested
          ? "Repair stalled. A raider is in the bay."
          : progress.ready
            ? "Inez gets the engine running. Board the car to leave."
            : `Inez works on the car. ${progress.rounds} of ${GARAGE_REPAIR_ROUNDS} clear rounds.`;
        lines.push(line);
        capture("status", line, { actorId: mechanicId });
      }
    }
    const actor = currentCombatant(state);
    if (!actor) break;
    if (actor.isPlayer) {
      // The round can turn over between the two opponents. Arm the radio
      // call only when the player actually gets a chance to answer it.
      if (enforcerId) {
        const enforcer = data[enforcerId]!;
        const order = enforcer.intercept;
        if (order?.source === "lookout" && (order.phase === "queued" || order.phase === "warned")) {
          const phase = crewRemaining() ? "warned" : "spent";
          data = { ...data, [enforcerId]: { ...enforcer, intercept: { ...order, phase } } };
        }
      }
      break;
    }
    if (actor.side === "neutral" && actor.id === mechanicId) continue;
    // People with no part in this look after themselves, and all at once: a full room
    // may not cost the player a full room's worth of waiting.
    if (
      actor.side === "neutral" &&
      actor.hp > 0 &&
      !data[actor.id]?.grip &&
      (isExtra(data[actor.id]?.key) || lifeFightId(live.origin))
    ) {
      state = beginTurn(state).state;
      const stats = data[actor.id]!;
      const step = bystanderStep({
        arena,
        cover,
        who: stats.key,
        at: stats.position,
        squares: combatMoveSquares(stats.move, actor.woundState),
        round: state.round,
        occupied: othersStanding({ ...live, state, data }, actor.id),
        fighters: Object.values(state.combatants)
          .filter((c) => !c.defeated && c.side !== "neutral")
          .map((c) => data[c.id]!.position),
      });
      data = {
        ...data,
        [actor.id]: {
          ...stats,
          position: step.path.at(-1)!,
          ...(step.out ? { exitReason: "withdrawn" as const } : {}),
        },
      };
      if (step.out) state = defeatCombatant(state, actor.id);
      if (step.path.length > 1) crowd[actor.id] = step.path;
      moved.push({ key: stats.key, name: actor.name, did: step.did, out: step.out });
      continue;
    }
    scatter();
    // Keep the before-state for each NPC in the timeline, including
    // someone who waits. The queue does not give it screen time.
    capture("turn", actor.name + " is acting.", { actorId: actor.id });

    const begun = beginTurn(state);
    state = begun.state;
    if (begun.deathSave) {
      if (begun.died) data = { ...data, [actor.id]: { ...data[actor.id]!, exitReason: "dead" } };
      await logDeathSave(
        campaignId,
        begun.deathSave,
        {
          combatantName: actor.name,
          died: begun.died,
          beatId,
        },
        emit,
      );
      lines.push(`${actor.name} Death Save: ${begun.died ? "failed and is dead" : "survived"}.`);
      capture("status", lines.at(-1)!, { actorId: actor.id });
    }
    const live_actor = state.combatants[actor.id];
    if (!live_actor || live_actor.defeated) continue;

    if (data[actor.id]?.grip) {
      const escape = contestGrip({ state, data, arena, cover }, actor.id);
      const stats = { ...data[actor.id]! };
      if (escape && !escape.success) stats.grip = { ...stats.grip!, tested: true };
      else delete stats.grip;
      data = { ...data, [actor.id]: stats };
      if (escape) {
        const line =
          actor.name +
          (escape.success ? " breaks free." : " is still in your grasp. Restrain them next turn.") +
          " " +
          contactVerdict(escape);
        lines.push(line);
        capture("status", line, {
          actorId: actor.id,
          beat: {
            kind: "contact",
            contact: escape.success ? "release" : "firm",
            label: escape.success ? "Broke free" : "Control held",
            face: data[playerCombatant(state)!.id]!.position,
          },
        });
        continue;
      }
    }
    if (actor.id === contactId) {
      const stats = data[actor.id]!;
      const player = playerCombatant(state);
      const runner = player && data[player.id];
      if (!runner || !stats.escortFollowing || live_actor.hp <= 0) continue;
      const path = extractionFollowPath({
        arena,
        cover,
        from: stats.position,
        toward: runner.position,
        squares: combatMoveSquares(stats.move, live_actor.woundState),
        occupied: othersStanding({ ...live, state, data }, actor.id),
      });
      if (path.length > 1) {
        data = { ...data, [actor.id]: { ...stats, position: path.at(-1)! } };
        const line = `${actor.name} moves to follow you.`;
        lines.push(line);
        capture("move", line, { actorId: actor.id, path });
      }
      continue;
    }

    if (evacuation && actor.side === "neutral") {
      const runner = playerCombatant(state);
      const signal = runner && data[runner.id]?.evacuationSignal;
      if (!signal || live_actor.hp <= 0) continue;
      const route = crewRoute({ ...live, state, data, cover }, actor.id, evacuation, signal);
      if (!route) {
        const order = crewOpposition({ ...live, state, data });
        const line =
          order?.phase === "contesting" && order.target === signal
            ? actor.name +
              ": “" +
              (data[actor.id]!.key === "shift_kit"
                ? order.label + "’s blocked. Got another ride?"
                : data[actor.id]!.key === "shift_val"
                  ? "I can’t get through to " + order.label + ". Call the other car."
                  : "They’re at " + order.label + ". Holding here.") +
              "”"
            : actor.name + " waits for a clear route.";
        lines.push(line);
        capture("status", line, { actorId: actor.id });
        continue;
      }
      const { path, stop } = route;
      data = { ...data, [actor.id]: { ...data[actor.id]!, position: stop } };
      if (lookoutId && route.sighting) {
        const observer = { ...data[lookoutId]! };
        if (route.lookoutRisk) observer.evacuationSighting = route.lookoutRisk;
        else delete observer.evacuationSighting;
        data = { ...data, [lookoutId]: observer };
      }
      if (path.length > 1) {
        const line = actor.name + " heads for " + route.label + ".";
        lines.push(line);
        capture("move", line, { actorId: actor.id, path });
      }
      const exit = evacuationExit(evacuation, stop);
      if (exit && exit.label === route.label) {
        state = defeatCombatant(state, actor.id);
        data = {
          ...data,
          [actor.id]: { ...data[actor.id]!, exitReason: "withdrawn", safeRound: state.round },
        };
        const reply = pickupReply(data[actor.id]!.key);
        const line = actor.name + " at " + exit.label + " — “" + reply + "”";
        lines.push(line);
        capture("status", line, {
          actorId: actor.id,
          radio: true,
          beat: { kind: "escape", label: exit.label + " · Safe", speech: reply },
        });
      }
      continue;
    }
    // The dispatcher uses the same occupied floor and movement budget as everyone else.
    if (evidence && actor.id === dispatcherId && live_actor.hp > 0) {
      const witness = data[actor.id]!;
      const player = playerCombatant(state);
      if (!player) continue;
      const runner = data[player.id]!;
      const step = dispatcherTurn({ ...live, state, data, cover }, actor.id);
      if (!step) continue;
      const { path, position, escaped } = step;
      data = { ...data, [actor.id]: { ...witness, position } };
      if (path.length > 1) {
        const reroute =
          step.fallback && step.fallback + " is blocked. Trying " + step.destination + "!";
        const line = step.makingRoom
          ? `${actor.name} — “Let me make room. The file’s on the desk.”`
          : reroute
            ? `${actor.name} — “${reroute}”`
            : step.hasFile
              ? `${actor.name} ${step.ran ? "runs with" : "carries"} the signed file toward ${step.destination}.`
              : `${actor.name} heads for a way out.`;
        lines.push(line);
        capture("move", line, {
          actorId: actor.id,
          path,
          radio: !!step.fallback,
          beat: step.hasFile
            ? {
                kind: "carry",
                label: (step.ran ? "Running · " : "Original · ") + step.destination,
                ...(reroute ? { speech: reroute } : {}),
              }
            : undefined,
        });
      } else if (!escaped && step.hasFile) {
        const speech = step.playerInWay
          ? "You’re in my way! Give me room to get past."
          : "I’m cut off! Clear a way out.";
        const line = `${actor.name} — “${speech}”`;
        lines.push(line);
        capture("status", line, {
          actorId: actor.id,
          radio: true,
          beat: { kind: "talk", label: "Route blocked", face: runner.position, speech },
        });
      }
      if (escaped) {
        state = defeatCombatant(state, actor.id);
        data = { ...data, [actor.id]: { ...data[actor.id]!, exitReason: "withdrawn" } };
        if (step.hasFile) {
          data = {
            ...data,
            [player.id]: {
              ...runner,
              dispatch: { ...runner.dispatch, escaped: { exit: escaped, round: state.round } },
            },
          };
        }
        const beat = courierBeat(escaped, step.hasFile);
        const line = beat.speech
          ? `${actor.name} — “${beat.speech}”`
          : `${actor.name} escapes via ${step.label}.`;
        lines.push(line);
        capture("status", line, { actorId: actor.id, radio: step.hasFile, beat });
      }
      continue;
    }
    // Other civilians have no implicit allegiance or weapon.
    if (live_actor.side === "neutral") {
      lines.push(`${live_actor.name} stays down and does not engage.`);
      capture("status", lines.at(-1)!, { actorId: actor.id });
      continue;
    }

    // A guard can agree to stand down outright or be prompted to check
    // Morale. Both responses belong to this guard's own initiative slot.
    let doubt = false;
    if (evidence && live_actor.side === "hostile") {
      const player = playerCombatant(state);
      const guard = data[actor.id];
      const plan = player ? data[player.id]?.dispatch : undefined;
      const withdrawal = dispatchStandDown(plan, actor.id, guard?.dispatchResponded);
      doubt = !!dispatchDoubt(plan, actor.id, guard?.dispatchResponded);
      if (guard && withdrawal) {
        state = defeatCombatant(state, actor.id);
        data = {
          ...data,
          [actor.id]: {
            ...guard,
            exitReason: "withdrawn",
            dispatchResponded: [...(guard.dispatchResponded ?? []), withdrawal],
          },
        };
        const speech =
          withdrawal === "inspect"
            ? "An inspection? Fine. You didn’t see me here."
            : "Dispatch confirmed the chain of custody. I’m standing down.";
        const line = `${actor.name} — “${speech}”`;
        await emit({
          campaign_id: campaignId,
          ...(beatId ? { beat_id: beatId } : {}),
          type: MORALE_EVENT,
          summary: line,
          data: {
            combatant: actor.name,
            actorId: actor.id,
            encounterId: live.id,
            round: state.round,
            trigger: withdrawal === "inspect" ? "dispatch_inspection" : "dispatch_verified",
          },
        });
        lines.push(line);
        capture("status", line, {
          actorId: actor.id,
          radio: true,
          beat: { kind: "withdraw", label: "Standing down", speech },
        });
        continue;
      }
    }

    // Do they still want to be here?
    //
    // Checked at the top of their own Turn, before they act: a Mook who has
    // just watched half their crew go down gets to leave BEFORE taking another
    // shot at the player, which is the entire point. The engine decides only
    // that they are out — bolted or surrendered are both "no longer shooting at
    // you", and which of the two it was is the narrator's to say.
    const spent = (data[actor.id]?.moraleSpent ?? []) as string[];
    const spirit = fightingSpirit(data[actor.id]!, !!evacuation, !!garage?.lookout);
    const speaker = playerCombatant(state);
    const appeal = speaker && data[speaker.id]?.appeal;
    const heard =
      live_actor.side === "hostile" &&
      appeal?.success &&
      appeal.listeners.includes(actor.id) &&
      !spent.includes("appeal");
    const trigger = heard
      ? "appeal"
      : doubt
        ? "set_up"
        : moraleTriggerFor(state, live_actor, spent, spirit.fromRound);
    if (trigger) {
      const check = rollMorale(spirit.mentality, trigger);
      data = {
        ...data,
        [actor.id]: {
          ...data[actor.id]!,
          moraleSpent: [...spent, trigger],
          ...(trigger === "set_up"
            ? {
                dispatchResponded: [...(data[actor.id]?.dispatchResponded ?? []), "doubt" as const],
              }
            : {}),
        },
      };
      await logMorale(campaignId, actor.name, check, beatId, emit);
      lines.push(describeMorale(actor.name, check));
      if (heard) {
        const speech = check.broke ? "Fine. I’m walking." : "You can go. I’m staying.";
        capture("status", actor.name + " — “" + speech + "”", {
          actorId: actor.id,
          radio: true,
          beat: {
            kind: "doubt",
            label: check.broke ? "Walking away" : "Refuses the offer",
            speech,
          },
        });
      } else if (doubt) {
        const speech = check.broke
          ? "They’re hanging us out to dry. I’m gone."
          : "Nice story. I’m staying.";
        capture("status", `${actor.name} — “${speech}”`, {
          actorId: actor.id,
          radio: true,
          beat: { kind: "doubt", label: check.broke ? "Backing out" : "Holding firm", speech },
        });
      }
      if (check.broke) {
        state = defeatCombatant(state, actor.id);
        data = {
          ...data,
          [actor.id]: { ...data[actor.id]!, exitReason: "withdrawn", exitCause: "morale" },
        };
        capture("status", `${actor.name} withdraws from combat. ${lines.at(-1)!}`, {
          actorId: actor.id,
          beat: { kind: "withdraw", label: "Breaking away" },
        });
        continue;
      }
    }

    let stats = data[actor.id];

    let target = targetFor(state, live_actor);
    const contact = contactId ? state.combatants[contactId] : undefined;
    const escort = contact && data[contact.id];
    const runner = target && data[target.id];
    // The guard pressures an exposed contact once they start moving with you.
    if (
      target?.isPlayer &&
      runner &&
      contact &&
      !contact.defeated &&
      contact.hp > 0 &&
      escort?.escortFollowing &&
      stats &&
      shotObstacles(arena, stats.position, runner.position, cover).length > 0 &&
      shotObstacles(arena, stats.position, escort.position, cover).length === 0
    )
      target = contact;
    if (!target || target.defeated) break;

    // Do they still have a reason to shoot this person?
    //
    // Every fight here used to answer "yes, always": the opposition existed to
    // reduce the player to zero and then keep going. For a character with no
    // Medtech and no crew to drag them out, that is not grit — it is the only
    // failure state there is. A force that came to rob you has what it came for
    // once you are on the ground, and leaves.
    //
    // They leave THE FIGHT, not the fiction: what they take with them is the
    // narrator's, the same line drawn everywhere else in this module.
    const goal = combatGoalFor(stats?.combatGoal);
    const manifest = arena.environment?.manifest;
    const guardsManifest = manifest && live_actor.side === "hostile" && target.isPlayer;
    if (
      (guardsManifest ||
        ((garage || extraction) && live_actor.side === "hostile" && target.isPlayer)) &&
      target.hp <= 0
    ) {
      lines.push(
        `${actor.name} holds the ${garage ? "garage" : arena.environment?.recipe === "office" ? "office" : "warehouse"}.`,
      );
      continue;
    }
    if (target.isPlayer && goalSatisfiedBy(goal, target)) {
      state = defeatCombatant(state, actor.id);
      data = {
        ...data,
        [actor.id]: { ...data[actor.id]!, exitReason: "withdrawn", exitCause: "goal_met" },
      };
      lines.push(describeGoalMet(actor.name, goal));
      capture("status", `${actor.name} withdraws from combat. ${lines.at(-1)!}`, {
        actorId: actor.id,
        beat: { kind: "withdraw", label: "Leaving the fight" },
      });
      continue;
    }

    const targetStats = data[target.id];
    if (!stats || !targetStats) continue;
    // Withdrawal, grip and survival still take precedence. No remote tracking:
    // approach the original call, then resume ordinary objectives next time.
    const answer = answerChallenge({ state, data, arena, cover }, actor.id);
    if (answer?.lapsed) {
      stats = { ...stats, attention: { ...answer.mark, status: "answered" } };
      data = { ...data, [actor.id]: stats };
      lines.push(actor.name + " calls off the bargain. You came closer.");
    } else if (answer) {
      const { mark, path } = answer;
      const responding = {
        ...stats,
        position: path.at(-1)!,
        attention: { ...mark, status: "answered" as const },
      };
      delete responding.evacuationSighting;
      data = { ...data, [actor.id]: responding };
      const speech = mark.bargain
        ? "Keep your distance."
        : mark.standstill
          ? "That’s all the time you get."
          : mark.method === "acting"
            ? evacuation
              ? "Hey! What’s going on over there?"
              : "What the hell are you doing?"
            : evacuation
              ? "You want my attention? You got it."
              : "You want to see my orders?";
      const line =
        actor.name +
        (mark.bargain
          ? path.length > 1
            ? " gives ground as agreed. “"
            : " waits with no room to step back. “"
          : mark.standstill
            ? " honors the pause and holds position. “"
            : " spends the turn answering your diversion. “") +
        speech +
        "”";
      lines.push(line);
      capture(path.length > 1 ? "move" : "status", line, {
        actorId: actor.id,
        path,
        radio: true,
        beat: {
          kind: "divert",
          label: mark.bargain
            ? "Bargain kept"
            : mark.standstill
              ? "Holding position"
              : "Eyes on you",
          face: mark.at,
          speech,
        },
      });
      continue;
    }
    if (evacuation && enforcerId && live_actor.hp > 0 && live_actor.side === "hostile") {
      const sighting = reportSighting(data[enforcerId]?.intercept, stats.evacuationSighting);
      if (
        actor.id === lookoutId &&
        sighting &&
        crewRemaining() &&
        rescueOpponent({ ...live, state, data }, LAST_CALL_ENFORCER)
      ) {
        const rest = { ...stats };
        delete rest.evacuationSighting;
        data = {
          ...data,
          [actor.id]: rest,
          [enforcerId]: {
            ...data[enforcerId]!,
            intercept: sighting,
          },
        };
        const speech =
          (sighting.revised ? "They turned! Switch to " : "Saw movement. Check ") +
          pickupAt(evacuation, sighting.target).label +
          "!";
        const line = actor.name + " radios, “" + speech + "”";
        lines.push(line);
        capture("status", line, {
          actorId: actor.id,
          radio: true,
          beat: { kind: "signal", label: "Lookout · Radio", speech },
        });
        continue;
      }
      if (actor.id === enforcerId && stats.intercept) {
        const step = interceptStep({
          arena,
          cover,
          layout: evacuation,
          order: stats.intercept,
          from: stats.position,
          occupied: othersStanding({ ...live, state, data }, actor.id),
          allowance: moveSquares(stats.move, live_actor.woundState),
          crewRemaining: crewRemaining(),
          crewPositions: Object.values(state.combatants).flatMap((c) =>
            c.side === "neutral" && !c.defeated && c.hp > 0 && data[c.id]
              ? [data[c.id]!.position]
              : [],
          ),
          otherOpen:
            stats.intercept.phase === "contesting" &&
            alternativeOpen({ ...live, state, data, cover }, evacuation, stats.intercept.target),
        });
        if (step) {
          const { path, order } = step;
          data = { ...data, [actor.id]: { ...stats, position: path.at(-1)!, intercept: order } };
          const label = pickupAt(evacuation, order.target).label;
          const line =
            actor.name +
            (order.source === "decoy"
              ? " spends the turn chasing the false lead at " + label + "."
              : order.phase === "contesting"
                ? order.waits
                  ? " scans the approach to " + label + ". Still holding."
                  : " holds " + label + ". The crew can’t get through."
                : order.phase === "warned"
                  ? " runs toward " + label + "."
                  : " calls off the intercept at " + label + ".");
          lines.push(line);
          capture(path.length > 1 ? "move" : "status", line, {
            actorId: actor.id,
            path,
            radio: true,
            beat: {
              kind: "intercept",
              label: (order.source === "decoy" ? "False lead · " : "Intercept · ") + label,
            },
          });
          continue;
        }
      }
    }
    const watch = target.isPlayer && declareWatch({ ...live, state, data, cover });
    if (watch) {
      data = { ...data, [actor.id]: { ...stats, watch } };
      const line = `${actor.name} spends their Action watching ${watch.label} until the end of the round.`;
      lines.push(line);
      capture("status", line, {
        actorId: actor.id,
        radio: true,
        beat: {
          kind: "intercept",
          label: "Watching · " + watch.label,
          face: watch.zone[0]!,
          speech: "I’ve got " + watch.label + ".",
        },
      });
      continue;
    }
    const meleeWeapon = stats.meleeWeapon
      ? weaponProfile(stats.meleeWeapon, live_actor.body)
      : null;

    // MOVE first, then shoot. A hostile with a pistol at 40m is standing in a
    // band it can barely hit from; walking in is the difference between a fight
    // and two people who happen to be outdoors. Deterministic and engine-owned
    // — WHICH target, when to run and whether to beg is #07's problem.
    const garageIntent =
      garage && live_actor.side === "hostile" && target.isPlayer
        ? garageEnemyIntent({
            arena,
            cover,
            layout: garage,
            ready: (targetStats.garageRepairRounds ?? 0) >= GARAGE_REPAIR_ROUNDS,
            key: stats.key,
            from: stats.position,
            rangeType: stats.rangeType as WeaponRangeType | null,
            allowance: moveSquares(stats.move, live_actor.woundState),
            occupied: othersStanding({ ...live, state, data }, actor.id),
          })
        : null;
    if (
      evidence &&
      live_actor.side === "hostile" &&
      target.isPlayer &&
      (stats.rangeType || targetStats.dispatch)
    ) {
      const courier = dispatcherId && state.combatants[dispatcherId];
      const { path, post, response, sightedFileAt, skipAttack } = dispatchGuardStep({
        arena,
        cover,
        layout: evidence,
        dispatch: targetStats.dispatch,
        chimeArmed: chimeArmed(),
        round: state.round,
        guardId: actor.id,
        responded: stats.dispatchResponded,
        courier: courier && !courier.defeated && courier.hp > 0 ? data[courier.id]!.position : null,
        roster: live.sceneContext!.facts.entities,
        key: stats.key,
        from: stats.position,
        runner: targetStats.position,
        carrying: !!targetStats.evidenceTakenRound,
        seen: stats.evidenceSeen === true,
        allowance: moveSquares(stats.move, live_actor.woundState),
        occupied: othersStanding({ ...live, state, data }, actor.id),
      });
      if (path.length > 1 || sightedFileAt || response) {
        stats = {
          ...stats,
          position: path.at(-1)!,
          ...(sightedFileAt ? { evidenceSeen: true as const } : {}),
          ...(response
            ? { dispatchResponded: [...(stats.dispatchResponded ?? []), response] }
            : {}),
        };
        data = { ...data, [actor.id]: stats };
        const second = response && targetStats.dispatch?.[response]?.observers[0] !== actor.id;
        const reply = response && dispatchReply(response, post, !!second);
        const spotted = "Nice try. I saw the switch.";
        const line = reply
          ? `${actor.name} — “${reply}”`
          : [
              response === "handoff" ? `${actor.name} — “${spotted}”` : "",
              path.length > 1 ? `${actor.name} moves to cover ${post}.` : "",
              sightedFileAt
                ? `${actor.name} spots the file and turns toward ${sightedFileAt}.`
                : "",
            ]
              .filter(Boolean)
              .join(" ");
        capture(path.length > 1 ? "move" : "status", line, {
          actorId: actor.id,
          path,
          radio: !!response,
          beat:
            response === "report" ||
            response === "talk" ||
            response === "scatter" ||
            response === "alibi" ||
            response === "rift" ||
            response === "sign"
              ? {
                  kind: "listen",
                  label: {
                    report: "On the line",
                    talk: "Distracted",
                    scatter: "Looking down",
                    alibi: "Suspicion shifts",
                    rift: "Demanding answers",
                    sign: "Checking signature",
                  }[response],
                  ...(response === "rift"
                    ? {}
                    : {
                        face:
                          response === "alibi"
                            ? targetStats.dispatch!.alibi!.at
                            : targetStats.position,
                      }),
                  ...(reply ? { speech: reply } : {}),
                }
              : response === "handoff"
                ? { kind: "signal", label: "Witness", speech: spotted }
                : response && reply
                  ? {
                      kind: "divert",
                      label: "Diverted · " + post,
                      speech: reply,
                      face:
                        evidence.exits.find((e) => e.label === post)?.squares[0] ??
                        targetStats.dispatch![response]!.at,
                    }
                  : undefined,
        });
        // A door alert may have stopped the guard before the planned
        // post. Use that square for the rest of their activation.
        stats = data[actor.id]!;
        if (samePoint(stats.position, path.at(-1)!) || response) lines.push(line);
      }
      if (skipAttack) continue;
    } else if (guardsManifest && stats.rangeType) {
      const carrying = !!targetStats.manifestTakenRound;
      const item = manifest.item ?? "the manifest";
      const exit = manifest.item ? "the escape route" : "the loading exit";
      const post = manifest.item ? item : "the manifest rack";
      const exposed =
        shotObstacles(arena, stats.position, targetStats.position, cover).length === 0;
      const seen = stats.manifestSeen || (carrying && exposed);
      const path = manifestGuardMove({
        arena,
        cover,
        from: stats.position,
        target: exposed ? targetStats.position : null,
        toward: seen ? manifest.exit : manifest.pickup,
        allowance: moveSquares(stats.move, live_actor.woundState),
        occupied: othersStanding({ ...live, state, data }, actor.id),
      });
      const position = path.at(-1)!;
      const alreadySpotted = stats.manifestSeen === true;
      if (path.length > 1) {
        stats = { ...stats, position, ...(seen ? { manifestSeen: true } : {}) };
        data = { ...data, [actor.id]: stats };
        const line =
          seen && !alreadySpotted
            ? `${actor.name} spots ${item} and moves to cover ${exit}.`
            : `${actor.name} moves to cover ${seen ? exit : post}.`;
        lines.push(line);
        capture("move", line, { actorId: actor.id, path });
      }
      if (
        carrying &&
        !stats.manifestSeen &&
        shotObstacles(arena, position, targetStats.position, cover).length === 0
      ) {
        stats = { ...stats, manifestSeen: true };
        data = { ...data, [actor.id]: stats };
        const line = `${actor.name} spots ${item} and turns attention to ${exit}.`;
        lines.push(line);
        capture("status", line, { actorId: actor.id });
      }
    } else if (garageIntent) {
      const { path, movement } = garageIntent;
      const position = path.at(-1);
      if (position && path.length > 1) {
        stats = { ...stats, position };
        data = { ...data, [actor.id]: stats };
        const line = `${actor.name} ${movement}.`;
        lines.push(line);
        capture("move", line, { actorId: actor.id, path });
      }
    } else if (meleeWeapon) {
      const walked = walkIntoMelee({
        arena,
        cover,
        from: stats.position,
        target: targetStats.position,
        squares: moveSquares(stats.move, live_actor.woundState),
        occupied: othersStanding({ ...live, state, data }, actor.id),
      });
      if (walked.metres > 0) {
        stats = { ...stats, position: walked.position };
        data = { ...data, [actor.id]: stats };
        const line = `${actor.name} closes in on ${target.name}.`;
        lines.push(line);
        capture("move", line, { actorId: actor.id, path: walked.path });
      }
    } else if (stats.rangeType) {
      const step = tacticalStep({
        from: stats.position,
        target: targetStats.position,
        rangeType: stats.rangeType as WeaponRangeType,
        allowance: moveAllowance(stats.move, live_actor.woundState),
        arena,
      });
      // Hostiles walk the same 2m lattice the player does; the tactical step
      // says where they want to be, the grid says which square they get.
      const movement = {
        arena,
        cover,
        from: stats.position,
        toward: step.position,
        squares: moveSquares(stats.move, live_actor.woundState),
        occupied: Object.entries(data).flatMap(([id, d]) =>
          id === actor.id || live.state.combatants[id]?.defeated ? [] : [d.position],
        ),
      };
      const walked = structuresBetween(arena, stats.position, targetStats.position).length
        ? walkToStructuralSight({ ...movement, target: targetStats.position })
        : walkTowardTile(movement);
      if (walked.metres > 0) {
        stats = { ...stats, position: walked.position };
        data = { ...data, [actor.id]: stats };
        lines.push(
          `${actor.name} moves ${walked.metres} m, now ${metresApart(stats, targetStats)} m from ${target.name}.`,
        );
        capture("move", lines.at(-1)!, { actorId: actor.id, path: walked.path });
      }
    }

    if (state.combatants[actor.id]?.defeated) continue;
    const receiver = target;
    const striker = actor;
    if (meleeWeapon) {
      if (
        !withinMeleeReach(metresBetween(stats.position, targetStats.position)) ||
        shotObstacles(arena, stats.position, targetStats.position, cover).length
      )
        continue;
      for (let hit = 0; hit < meleeWeapon.rof && state.status === "active"; hit++) {
        const defender = state.combatants[target.id]!;
        const result = performAttack(state, {
          attackerId: actor.id,
          targetId: target.id,
          statLabel: "DEX",
          statValue: stats.dex ?? live_actor.ref,
          skillLabel: meleeWeapon.skillName,
          skillValue: stats.attackSkill,
          damageDice: meleeWeapon.damageDice!,
          melee: {
            defense: evasionFor(defender, targetStats),
            halfArmor: meleeWeapon.itemId !== BRAWLING_WEAPON,
          },
        });
        await recordNpcAttack(result, meleeWeapon.name, "melee", null);
      }
      continue;
    }

    const dv = stats.rangeType
      ? singleShotDV(stats.rangeType as WeaponRangeType, metresApart(stats, targetStats))
      : null;
    if (dv === null) continue; // No printed DV: the engine will not invent one.

    // Something in the way takes the round instead. This is what stops a
    // player who steps behind concrete from being unkillable: the cover is
    // what gets shot, and eventually it stops being cover.
    //
    // CP:R pg. 182: a section of cover "can be attacked just like you can", and
    // the printed example rolls a Shoulder Arms Check against a DV read off the
    // weapon and the range. So this is a real attack that can MISS, taken at
    // the DV for the distance to the COVER rather than to the person behind it.
    const structures = structuresBetween(arena, stats.position, targetStats.position);
    if (structures.length) {
      const line =
        structures.length === 1 && structures[0]!.id === OFFICE_SECURITY_DOOR.id
          ? `The closed security door blocks ${actor.name}'s line of sight.`
          : `${actor.name} has no clear line of sight.`;
      lines.push(line);
      capture("status", line, { actorId: actor.id });
      continue;
    }
    const blocking = coverBlocking(arena, stats.position, targetStats.position, cover);
    const shielding = blocking[0];
    if (shielding) {
      const aimPoint = nearestPointOn(shielding.rect, stats.position);
      const coverDv = singleShotDV(
        stats.rangeType as WeaponRangeType,
        rangeMetres(stats.position, aimPoint),
      );
      if (coverDv === null) continue;
      const woundPenalty = woundActionPenalty(state.combatants[actor.id]!.woundState);
      const shot = resolveAttack({
        statLabel: "REF",
        statValue: live_actor.ref,
        skillLabel: stats.weaponName,
        skillValue: stats.attackSkill,
        dv: coverDv,
        ...(woundPenalty !== 0 ? { modifiers: [{ label: "Wound", value: woundPenalty }] } : {}),
      });
      const coverBefore = cover;
      const hit = shot.hit
        ? applyCoverDamage(shielding, cover, rollDamage(stats.damageDice).total)
        : null;
      if (hit) cover = hit.damageMap;
      await logCoverDamage(
        campaignId,
        { attack: shot, hit },
        {
          attackerName: actor.name,
          playerAttack: actor.isPlayer,
          targetName: target.name,
          weapon: stats.weaponName,
          beatId,
        },
        emit,
      );
      lines.push(
        !hit
          ? `${actor.name} fires at ${target.name} and hits nothing but the air around ` +
              `${shielding.label} (${shot.formula}).`
          : hit.destroyed
            ? `${actor.name} fires at ${target.name}; ${hit.label} comes apart and is gone.`
            : `${actor.name} fires at ${target.name}; ${hit.label} takes it ` +
              `(${hit.hpBefore} to ${hit.hpAfter}).`,
      );
      capture("cover", lines.at(-1)!, {
        actorId: actor.id,
        aim: aimPoint,
        hit: shot.hit,
        weaponRange: stats.rangeType,
        coverPieceId: shielding.id,
        coverBefore,
        impact: hit
          ? hit.destroyed
            ? "COVER DESTROYED"
            : `COVER ${hit.hpBefore} → ${hit.hpAfter} HP`
          : "MISS",
      });
      continue;
    }

    const result = performAttack(state, {
      attackerId: actor.id,
      targetId: target.id,
      statLabel: "REF",
      statValue: live_actor.ref,
      skillLabel: stats.weaponName,
      skillValue: stats.attackSkill,
      dv,
      damageDice: stats.damageDice,
    });
    await recordNpcAttack(result, stats.weaponName, "ranged", stats.rangeType);

    async function recordNpcAttack(
      result: PerformAttackResult,
      weapon: string,
      attackStyle: "ranged" | "melee",
      weaponRange: string | null,
    ) {
      const targetHpBefore = state.combatants[receiver.id]!.hp;
      state = result.state;
      await logAttack(
        campaignId,
        result,
        {
          attackerName: striker.name,
          encounterId: live.id,
          playerTarget: receiver.isPlayer,
          playerAttack: striker.isPlayer,
          targetName: receiver.name,
          weapon,
          ...(result.targetWoundState ? { targetWoundState: result.targetWoundState } : {}),
          beatId,
        },
        emit,
      );
      const line = describeAttack(striker.name, receiver.name, weapon, result);
      lines.push(line);
      capture("attack", line, {
        actorId: striker.id,
        targetId: receiver.id,
        targetHpBefore,
        hit: result.attack.hit,
        weaponRange,
        attackStyle,
        impact: attackImpact(result, targetHpBefore, result.state.combatants[receiver.id]!.hp),
      });
    }
  }
  scatter();

  const resolved = { ...live, state, data, cover };
  const arrival =
    inbound && state.status === "active" && state.round >= inbound.arrivesOnRound
      ? await arriveBackup({
          beatId,
          live: resolved,
          pending: inbound,
          ammo: heldAmmo,
          events,
          ...(from === "current" ? {} : { handoverRound: live.state.round }),
        })
      : null;
  const next = arrival?.live ?? (await saveLiveEncounter(resolved, heldAmmo, events));
  if (arrival) lines.push(arrival.line);
  // No visual result escapes until the authoritative save succeeds.
  publishCombatFrames(
    campaignId,
    frames.map((frame) => ({ ...frame, live: { ...frame.live, version: next.version } })),
  );
  return { live: next, lines, backupArrived: Boolean(arrival) };
}

/** A flat, factual line the GM must narrate rather than re-decide. */
export function describeAttack(
  attackerName: string,
  targetName: string,
  weapon: string,
  result: PerformAttackResult,
): string {
  if (!result.attack.hit) {
    return `${attackerName} attacks ${targetName} with ${weapon}: MISS (${result.attack.formula}).`;
  }
  const applied = result.applied;
  const parts = [
    `${attackerName} attacks ${targetName} with ${weapon}: HIT (${result.attack.formula})`,
  ];
  if (result.damage && applied) {
    parts.push(
      `${result.damage.total} damage rolled, ${applied.damageThroughArmor} through armor` +
        (applied.criticalInjury
          ? ` plus a Critical Injury (${CRITICAL_INJURY_BONUS_DAMAGE} extra damage)`
          : "") +
        `, ${targetName} is at ${applied.hpAfter} HP`,
    );
  }
  if (result.targetWoundState && result.targetWoundState !== "none") {
    parts.push(`${targetName} is ${result.targetWoundState.replace("_", " ")}`);
  }
  if (result.targetDefeated) parts.push(`${targetName} is out of the fight`);
  return `${parts.join("; ")}.`;
}

// ---------------------------------------------------------------------------
// The bookkeeping that follows a stretch of NPC Turns.
//
// Both callers need it: the play loop after the player ends their Turn, and
// beginEncounter after the OPENING Turns. It lives here rather than in
// usePlay.ts because the opening is not a hook — the harness seeds a fight
// through combatFlow alone — and a fight that ends, or a save that comes due,
// must be written down whichever door it came through.
// ---------------------------------------------------------------------------

/**
 * What the ledger owes after a stretch of NPC Turns has run.
 *
 * Two things, and they are the same two whether the stretch was the OPENING —
 * everyone who beat the player on Initiative, before the player has acted once
 * — or the ordinary handover after the player ends their Turn. A fight that
 * finished gets said so; a Mortally Wounded player whose Turn has come round
 * gets the prompt their Death Save card is rendered from.
 *
 * The opening did neither, and the second one was reachable: seed a Mortally
 * Wounded character from /combat and the fight arrived at their Turn owing a
 * save with no card to roll it and every action silently refused.
 *
 * Returns what the caller needs to tell the GM: the closing line, if the fight
 * closed, and the combatant who owes a save, if one does.
 */
export async function settleNpcTurns(
  campaignId: string,
  beatId: string | null,
  live: LiveEncounter,
): Promise<{ status: string; owed: Combatant | null }> {
  const status = live.state.status === "active" ? "" : encounterEndReceipt(live).summary;
  const owed = deathSaveOwed(live);
  if (owed) await promptDeathSave(campaignId, beatId, owed.name);
  return { status, owed };
}

/** Post the prompt the DeathSaveCard renders. */
async function promptDeathSave(
  campaignId: string,
  beatId: string | null,
  name: string,
): Promise<void> {
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "death_save_prompt",
    summary: `${name} must roll a Death Save`,
    data: {} as Json,
    ...(beatId ? { beat_id: beatId } : {}),
  });
}

// ---------------------------------------------------------------------------
// The player going somewhere.
// ---------------------------------------------------------------------------

/** The Move and the refusal it might have earned. */
export type MovePlayerResult = {
  live: LiveEncounter;
  refusal: Extract<LegalityVerdict, { ok: false }> | null;
};

/** A Move the gate allowed, priced and clamped — or the refusal it earned. */
type PlannedStep =
  | { ok: true; position: Point; path: Point[]; moved: number; cost: ActionCost }
  | { ok: false; refusal: Extract<LegalityVerdict, { ok: false }> };

/** Adapt live encounter state to the same engine planner the board previews. */
function planStep(input: {
  live: LiveEncounter;
  capability: CapabilitySnapshot;
  from: Point;
  to: Point;
  occupied: Point[];
}): PlannedStep {
  const plan = previewMovement({
    arena: battlefieldFor(input.live),
    cover: input.live.cover,
    from: input.from,
    to: input.to,
    capability: input.capability,
    occupied: input.occupied,
  });
  return plan.ok ? plan : { ok: false, refusal: plan };
}

/** Persist the same planned move for either entry point. */
async function savePlayerMove(input: {
  live: LiveEncounter;
  player: Combatant;
  plan: Extract<PlannedStep, { ok: true }>;
  submittedAt?: number | undefined;
  commandId: string;
  event: CampaignEventInsert;
}): Promise<MovePlayerResult> {
  const { live, player, plan, commandId, event } = input;
  const from = live.data[player.id]!;
  const next = {
    ...live,
    data: {
      ...live.data,
      [player.id]: {
        ...from,
        position: plan.position,
        turn: spendTurn(from.turn, live.state.round, plan.cost),
      },
    },
  };
  const move = {
    live: next,
    kind: "move" as const,
    text: `${player.name} moves ${plan.moved} m.`,
    actorId: player.id,
    path: plan.path,
  };
  const reaction = releaseOnMove(
    move,
    event.campaign_id,
    event.beat_id ?? null,
    commandId,
    input.submittedAt,
  );
  const final = reaction?.live ?? next;
  const outcome = await recordCombatMove({
    ...encounterSavePayload(final, null, reaction ? [reaction.event] : []),
    move: { commandId, event },
  });
  if (!outcome) throw new EncounterChangedError();
  if (!outcome.current) return { live, refusal: null };

  const saved = { ...final, version: live.version + 1 };
  publishCombatFrames(
    event.campaign_id,
    (reaction?.frames ?? [move]).map((frame) => ({
      ...frame,
      live: { ...frame.live, version: saved.version },
    })),
  );
  return { live: saved, refusal: null };
}

/**
 * The character breaking for somewhere, relative to somebody.
 *
 * The model supplies a person and a direction. Use the remaining allowance
 * because "closer" without a destination has no other natural
 * length. The board's own path (movePlayerTo) is where a player picks the spot.
 */
export async function movePlayer(input: {
  submittedAt?: number | undefined;
  commandId: string;
  campaignId: string;
  beatId: string | null;
  live: LiveEncounter;
  capability: CapabilitySnapshot;
  targetId: string;
  targetName: string;
  towards: "closer" | "away";
  intent: string;
}): Promise<MovePlayerResult> {
  const { live } = input;
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) return { live, refusal: null };
  const from = live.data[player.id];
  const to = live.data[input.targetId];
  if (!from || !to) return { live, refusal: null };

  const allowance = movementBudget(input.capability).movement;
  const before = metresApart(from, to);
  // Closing walks toward them; backing off walks the same distance the other
  // way. Either way it is bounded by MOVE and clamped to the arena, so a player
  // cannot back out of a room that has walls.
  const wanted = input.towards === "closer" ? Math.max(0, before - allowance) : before + allowance;
  const aim = stepToRange(from.position, to.position, wanted, allowance);
  const reached = previewMovementToward({
    arena: battlefieldFor(live),
    cover: live.cover,
    from: from.position,
    toward: clampToArena(battlefieldFor(live), aim.position),
    capability: input.capability,
    occupied: othersStanding(live, player.id),
  });
  const plan: PlannedStep = reached.ok ? reached : { ok: false, refusal: reached };
  if (!plan.ok) return { live, refusal: plan.refusal };
  const { position, moved } = plan;

  const after = metresApart({ ...from, position }, to);
  return savePlayerMove({
    live,
    player,
    plan,
    commandId: input.commandId,
    submittedAt: input.submittedAt,
    event: {
      campaign_id: input.campaignId,
      type: MOVE_EVENT,
      summary:
        `${player.name} moves ${moved} m ${input.towards === "closer" ? "toward" : "away from"} ` +
        `${input.targetName} — ${before} m to ${after} m.`,
      data: {
        targetId: input.targetId,
        ...moveLegData(plan),
        towards: input.towards,
        from: before,
        to: after,
        intent: input.intent,
      },
      ...(input.beatId ? { beat_id: input.beatId } : {}),
    },
  });
}

/**
 * The character going to a spot the player picked on the board.
 *
 * The other half of cover, finally reachable. RED's cover is not a stance you
 * adopt (engine/cover.ts, pg. 182: "if they have line of sight on you, you
 * aren't in cover"), so taking cover deliberately is not a flag — it is
 * STANDING somewhere a piece of cover is between you and them, and the engine
 * answering that question the same way it always has. Which is why this
 * function has no notion of cover in it at all: it moves them, and then asks
 * coverBlocking what that changed.
 */
export async function movePlayerTo(input: {
  submittedAt?: number | undefined;
  commandId: string;
  campaignId: string;
  beatId: string | null;
  live: LiveEncounter;
  capability: CapabilitySnapshot;
  /** Where on the board they were sent, in metres. */
  to: Point;
  intent: string;
}): Promise<MovePlayerResult> {
  const { live } = input;
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) return { live, refusal: null };
  const from = live.data[player.id];
  if (!from) return { live, refusal: null };

  const arena = battlefieldFor(live);
  const wanted = input.to;
  const plan = planStep({
    live,
    capability: input.capability,
    from: from.position,
    to: wanted,
    occupied: othersStanding(live, player.id),
  });
  if (!plan.ok) return { live, refusal: plan.refusal };
  const { position, moved } = plan;

  // What the ground they chose is worth: who can still see them, and what is
  // standing in the way of everyone who cannot. Measured after the fact by the
  // same function the attack gate reads, so the board, the refusal and the
  // ledger cannot disagree about whether there is a shot.
  const blocked: string[] = [];
  let shielding: string | null = null;
  for (const other of Object.values(live.state.combatants)) {
    if (other.isPlayer || other.defeated || other.side !== "hostile") continue;
    const theirs = live.data[other.id];
    if (!theirs) continue;
    const between = shotObstacles(arena, position, theirs.position, live.cover);
    if (between.length === 0) continue;
    blocked.push(other.name);
    shielding = shielding ?? between[0]!.label;
  }

  return savePlayerMove({
    live,
    player,
    plan,
    commandId: input.commandId,
    submittedAt: input.submittedAt,
    event: {
      campaign_id: input.campaignId,
      type: MOVE_EVENT,
      summary:
        `${player.name} moves ${moved} m.` +
        (shielding
          ? ` ${shielding} is now between them and ${blocked.join(", ")} — no shot either way.`
          : ""),
      data: {
        ...moveLegData(plan),
        to: position,
        intent: input.intent,
        ...(blocked.length > 0 ? { coveredFrom: blocked, behind: shielding } : {}),
      },
      ...(input.beatId ? { beat_id: input.beatId } : {}),
    },
  });
}

/** The ledger type a Move is written under. */
export const MOVE_EVENT = LEDGER_EVENTS.move;
