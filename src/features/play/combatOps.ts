/** Shared combat operations for any campaign phase. No mission or narrator dependency. */
import {
  currentCombatant,
  holdRefusal,
  ONE_ACTION,
  weaponProfile,
  type HoldChoice,
  type HeldAttack,
  judgeAction,
  remainingCombatTurn,
  previewAttack,
  LUCK_MODIFIER_LABEL,
  type CapabilitySnapshot,
  type Point,
  type BeginTurnResult,
  type PerformAttackResult,
} from "@/engine";
import {
  appendCampaignEvent,
  recordCombatHold,
  recordCombatReload,
  recordCombatAttack,
  recordCombatDeathSave,
  type DeathSaveCommand,
  getCampaign,
  getCharacter,
  listCampaignEvents,
  type Campaign,
  type CampaignVitals,
  type FullCharacter,
  type CampaignInventoryItem,
  type CampaignCyberware,
  type CampaignEvent,
  type Json,
  listCampaignFlags,
} from "@/lib/backend";
import { attackEvent, deathSaveEvent } from "@/features/campaign/combatLog";
import { readLoads, setLoads } from "@/features/campaign/gunLoads";
import { prepareReload } from "@/features/campaign/shopping";
import {
  encounterSavePayload,
  loadLiveEncounter,
  encounterEndReceipt,
  EncounterChangedError,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { describeAttack, movePlayerTo, runNpcTurns, settleNpcTurns } from "./combatFlow";
import { attackImpact } from "./combatBeat";
import { publishCombatFrames } from "./combatPlayback";
import {
  distanceToTarget,
  weaponAttackFactors,
  pendingAttackFrom,
  type AttackOption,
  type PendingAttack,
} from "./attackPrompt";
import { deathSaveOwed, type PendingDeathSave } from "./deathSavePrompt";
import { pendingBackup, combatRoleEffects, withPlayerRoleEffects } from "./roleAbilityModel";
import { ammoAfterShot, buildCapabilitySnapshot, withAttackSpent } from "./capabilityModel";
import { liveInventory } from "./liveInventory";
import { hasFreeExit } from "./combatTurn";
import { effectiveStatsRecord } from "./playModel";
import { spendTurn } from "./encounterModel";

/** The live inputs combat needs; a Life encounter has no beat. */
export type CombatBundle = {
  campaign: Campaign;
  vitals: CampaignVitals;
  character: FullCharacter;
  inventory: CampaignInventoryItem[];
  cyberware: CampaignCyberware[];
  events: CampaignEvent[];
  encounter: LiveEncounter | null;
  beat: { id: string } | null;
};

/** Load combat without resolving a mission, querying its runtime, or calling the GM. */
export async function loadCombat(campaignId: string) {
  const full = await getCampaign(campaignId);
  if (!full) throw new Error("Campaign not found.");
  if (!full.vitals) throw new Error("Campaign has no vitals to play with.");
  const [character, events, fight] = await Promise.all([
    getCharacter(full.campaign.character_id),
    listCampaignEvents(campaignId),
    loadLiveEncounter(campaignId),
  ]);
  if (!character) throw new Error("This campaign's character no longer exists.");
  const encounter = withPlayerRoleEffects(
    fight,
    combatRoleEffects(full.campaign, character, full.cyberware),
  );
  return { ...full, vitals: full.vitals, character, events, encounter, beat: null };
}

export function snapshotFor(bundle: CombatBundle): CapabilitySnapshot {
  return buildCapabilitySnapshot({
    character: bundle.character,
    vitals: bundle.vitals,
    inventory: bundle.inventory,
    cyberware: bundle.cyberware,
    roleState: bundle.campaign.role_state,
    encounter: bundle.encounter,
    events: bundle.events,
    beatId: bundle.beat?.id ?? null,
  });
}

export type RolledAttack = {
  bundle: CombatBundle;
  pending: PendingAttack;
  option: AttackOption;
  result: PerformAttackResult;
  commandId: string;
};

/** Persist the rolled attack, its costs and its Journal receipt together. */
export async function commitAttack({ bundle, pending, option, result, commandId }: RolledAttack) {
  if (!bundle.encounter) throw new Error("There is no encounter to attack in.");
  if (
    pending.encounterVersion !== undefined &&
    pending.encounterVersion !== bundle.encounter.version
  ) {
    throw new EncounterChangedError();
  }
  const preview = previewAttack(snapshotFor(bundle), pending.target.id, option.weapon.itemId);
  if (preview.gap) throw new Error(preview.gap);
  if (owesASave(bundle)) throw new Error("Resolve the Death Save before attacking.");
  const campaignId = bundle.campaign.id;
  const beatId = pending.beatId;

  // The Round's bookkeeping: the Action is spent, the shot counts against the
  // weapon's ROF, and a round comes out of the magazine.
  const live: LiveEncounter = {
    ...bundle.encounter,
    state: result.state,
    data: withAttackSpent(
      { ...bundle.encounter, state: result.state },
      pending.attacker.id,
      option.weapon.itemId,
    ),
  };
  const spent = ammoAfterShot(bundle.inventory, option.weapon.itemId);
  const event = attackEvent(campaignId, result, {
    attackerName: pending.attacker.name,
    playerAttack: true,
    targetName: pending.target.name,
    weapon: option.weapon.name,
    ...(spent
      ? {
          ammo: {
            inventoryId: spent.inventoryId,
            before: spent.ammoLoaded + 1,
            after: spent.ammoLoaded,
          },
        }
      : {}),
    ...(result.targetWoundState ? { targetWoundState: result.targetWoundState } : {}),
    beatId,
  });
  const payload = encounterSavePayload(
    live,
    spent ? { inventoryId: spent.inventoryId, loaded: spent.ammoLoaded } : null,
  );
  const outcome = await recordCombatAttack({
    ...payload,
    attack: {
      commandId,
      event,
      luckSpent:
        result.attack.modifiers?.find(({ label }) => label === LUCK_MODIFIER_LABEL)?.value ?? 0,
      expectedLuck: bundle.vitals.luck_current,
      weaponItemId: option.weapon.itemId,
      expectedLoaded: spent?.expectedLoaded ?? null,
    },
  });
  if (!outcome) throw new EncounterChangedError();
  if (!outcome.current) return outcome.receipt;
  const saved = { ...live, version: live.version + 1 };
  const line = describeAttack(
    pending.attacker.name,
    pending.target.name,
    option.weapon.name,
    result,
  );
  publishCombatFrames(campaignId, [
    {
      live: saved,
      kind: "attack",
      actorId: pending.attacker.id,
      targetId: pending.target.id,
      targetHpBefore: pending.target.hp,
      hit: result.attack.hit,
      weaponRange: option.weapon.rangeType,
      attackStyle: option.weapon.melee ? "melee" : "ranged",
      text: line,
      impact: attackImpact(
        result,
        pending.target.hp,
        result.state.combatants[pending.target.id]!.hp,
      ),
    },
  ]);

  if (saved.state.status === "active") await finishCombatAction(bundle, saved, beatId, [line]);
  return outcome.receipt;
}

/** Retain the player's remaining choices; only a spent turn advances initiative. */
export async function finishCombatAction(
  bundle: CombatBundle,
  live: LiveEncounter,
  beatId: string | null,
  lines: string[] = [],
): Promise<void> {
  if (live.state.status !== "active") return;
  if (deathSaveOwed(live)) return;
  if (hasFreeExit(live)) return;
  // The committed turn already proves whether Move or Action remains.
  // Neither depends on ammunition. Let the ordinary refresh load inventory
  // once in that case. Never use pre-action attack counts to decide handover.
  const left = remainingCombatTurn(snapshotFor({ ...bundle, encounter: live }));
  if (left.action || left.movement > 0) return;

  // Re-read ammunition and vitals after the action. Previewing against the
  // pre-shot magazine would keep an empty weapon's second shot available.
  const full = await getCampaign(bundle.campaign.id);
  if (!full?.vitals) throw new Error("Campaign could not be reloaded after the action.");
  const fresh = {
    ...bundle,
    campaign: full.campaign,
    vitals: full.vitals,
    inventory: full.inventory,
    encounter: live,
  };
  if (remainingCombatTurn(snapshotFor(fresh)).exhausted) {
    await handOverTheTurn(fresh, live, beatId, lines, "spent");
  }
}

/**
 * Is the player standing on their own Turn with a Death Save unrolled?
 *
 * CP:R pg. 187: a Mortally Wounded character makes the save at the start of
 * their Turn, before they do anything else. The board is disabled while one is
 * owed, but the rule belongs behind the buttons as well as on them — every
 * board action is a write, and a refusal that only lives in the component is
 * one stale render away from being no refusal at all.
 */
export function owesASave(bundle: CombatBundle): boolean {
  return Boolean(deathSaveOwed(bundle.encounter));
}

/**
 * The player walking to a spot they picked on the board.
 *
 * The first player action in the game that never goes near the model: the
 * board hands the engine a point, the engine prices and clamps it, and the GM
 * is told afterwards. An unused Action remains available; a move that spends
 * the final remaining choice hands the Turn over.
 */
export async function commitBoardMove(
  bundle: CombatBundle,
  to: Point,
  commandId: string,
  submittedAt?: number,
): Promise<void> {
  if (!bundle.encounter) throw new Error("There is no fight to move in.");
  if (owesASave(bundle)) return;
  const beatId = bundle.beat?.id ?? null;
  const moved = await movePlayerTo({
    submittedAt,
    commandId,
    campaignId: bundle.campaign.id,
    beatId,
    live: bundle.encounter,
    capability: snapshotFor(bundle),
    to,
    intent: "moves on the board",
  });
  if (moved.refusal) {
    await appendCampaignEvent({
      campaign_id: bundle.campaign.id,
      type: "action_refused",
      // The same shape narrate()'s own refusals take, so the GM reads one
      // kind of refusal rather than two.
      summary: `Not possible: ${moved.refusal.reason}`,
      data: { code: moved.refusal.code } as unknown as Json,
      ...(beatId ? { beat_id: beatId } : {}),
    });
  } else if (moved.live !== bundle.encounter) {
    await finishCombatAction(bundle, moved.live, beatId);
  }
}

/**
 * The player calling a shot by clicking somebody on the board.
 *
 * Deliberately the SMALLEST possible change to how an attack happens: it posts
 * the same attack_prompt the GM's proposal posts, so the card, the dice, the
 * Luck stepper and the whole resolution path behind them are untouched. Only
 * who started it moves — from the model naming a target to the player pointing
 * at one — and the gate judges it either way.
 */
export async function commitCallShot(
  bundle: CombatBundle,
  targetId: string,
  weaponItemId: string,
): Promise<void> {
  const live = bundle.encounter;
  if (!live || live.state.status !== "active") return;
  if (owesASave(bundle)) return;
  const target = live.state.combatants[targetId];
  if (!target || target.defeated || target.isPlayer) return;

  // Clicking the same person twice is one shot, not two prompts.
  //
  // The ledger is append-only and the card reads the NEWEST unresolved prompt,
  // so a second identical row changed nothing anybody could see — it just sat
  // in the log, and in the eight lines of recent events the GM is handed, where
  // a few impatient clicks push the actual fiction out of the window. Asked
  // through the same function the card is rendered from, so "already prompted"
  // and "already showing" cannot mean two different things.
  const showing = pendingAttackFrom(
    bundle.events,
    bundle.character,
    live,
    bundle.inventory,
    bundle.vitals,
    bundle.cyberware,
  );
  if (showing?.target.id === target.id && showing.weaponId === weaponItemId) return;
  const campaignId = bundle.campaign.id;
  const beatId = bundle.beat?.id ?? null;
  const beatFields = beatId ? { beat_id: beatId } : {};

  // Measured, never asserted — the same distance the DV on the board was read
  // at, and the same one the card will re-measure when the trigger is pulled.
  const metres = distanceToTarget(live, targetId);
  const preview = previewAttack(snapshotFor(bundle), targetId, weaponItemId);
  const verdict = preview.verdict;
  if (preview.gap && verdict.ok) throw new Error(preview.gap);
  if (!verdict.ok) {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "action_refused",
      summary: `Not possible: ${verdict.reason}`,
      data: { code: verdict.code } as unknown as Json,
      ...beatFields,
    });
    return;
  }

  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "attack_prompt",
    summary: `Attack ${target.name} at ${metres}m`,
    data: {
      targetId: target.id,
      targetName: target.name,
      distance: metres,
      weaponId: weaponItemId,
      intent: preview.dv === null ? "Melee attack" : "takes the shot",
    } as unknown as Json,
    ...beatFields,
  });
}

/**
 * Putting rounds back in the gun, mid-fight.
 *
 * Reloading existed only in Life's shop, where nothing budgets a Turn. In a
 * firefight it is an Action like any other, so it goes through the gate — which
 * refuses it when the Action is spent, the gun is full, or there is nothing
 * left to load — and then spends what the gate priced.
 */
export async function commitReload(bundle: CombatBundle, weaponItemId: string, commandId: string) {
  const live = bundle.encounter;
  if (!live || live.state.status !== "active" || owesASave(bundle)) return;
  const campaignId = bundle.campaign.id;
  const beatId = bundle.beat?.id ?? null;
  const verdict = judgeAction(snapshotFor(bundle), { kind: "reload", weapon: weaponItemId });
  if (!verdict.ok) {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "action_refused",
      summary: `Not possible: ${verdict.reason}`,
      data: { code: verdict.code } as unknown as Json,
      ...(beatId ? { beat_id: beatId } : {}),
    });
    return;
  }

  const inventory = liveInventory(bundle.inventory, bundle.character);
  const row = inventory.find((r) => r.slot === "weapon" && r.item_id === weaponItemId);
  const player = currentCombatant(live.state);
  if (!row || !player?.isPlayer) return;
  const reload = prepareReload(inventory, row, readLoads(await listCampaignFlags(campaignId)));
  if (!reload.ok) throw new Error(reload.reason);
  const existing = live.data[player.id];
  if (!existing) throw new Error("Missing player combatant data.");
  const next = {
    ...live,
    data: {
      ...live.data,
      [player.id]: {
        ...existing,
        turn: spendTurn(existing.turn, live.state.round, verdict.cost, weaponItemId),
      },
    },
  };
  const outcome = await recordCombatReload({
    ...encounterSavePayload(next, { inventoryId: row.id, loaded: reload.data.loaded }),
    reload: {
      commandId,
      expectedLoaded: row.ammo_loaded,
      reserves: reload.reserves,
      data: reload.data,
      summary: reload.summary,
    },
  });
  if (!outcome) throw new EncounterChangedError();
  await setLoads(campaignId, reload.loads);
  // A delayed retry can recover its receipt even after another turn or the end of the fight.
  if (!outcome.current) return outcome.summary;
  const saved = { ...next, version: live.version + 1 };
  publishCombatFrames(campaignId, [
    { live: saved, kind: "reload", actorId: player.id, text: `${player.name} reloads.` },
  ]);
  await finishCombatAction(bundle, saved, beatId);
  return outcome.summary;
}

/**
 * The player giving up the rest of their Turn.
 *
 * What `handOverTheTurn` was built for and nothing could call: until the board
 * existed, attacking was the only thing that advanced a Round, so a character
 * who moved and chose not to shoot left the hostiles standing still.
 */
export async function endPlayerTurn(bundle: CombatBundle): Promise<void> {
  const live = bundle.encounter;
  if (!live || live.state.status !== "active") return;
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) return;
  // Only the player's own Turn is theirs to give up. The board disables the
  // button off-turn, but a Turn belonging to somebody else must not be endable
  // through any path — handing it over would walk the order past whoever is
  // actually on the clock.
  if (!currentCombatant(live.state)?.isPlayer) {
    if (!live.origin) return;
    // An interrupted opening has committed initiative but no NPC action yet.
    // Resolve the actor ON the clock; never skip them by advancing first.
    const resumed = await runNpcTurns(
      bundle.campaign.id,
      bundle.beat?.id ?? null,
      live,
      "current",
      pendingBackup(bundle.campaign),
    );
    await settleNpcTurns(bundle.campaign.id, bundle.beat?.id ?? null, resumed.live);
    return;
  }
  // A Mortally Wounded character rolls their Death Save before anything else
  // happens on their Turn (CP:R pg. 187). Handing the Turn over here would
  // walk the order straight past a save they owe.
  if (owesASave(bundle)) return;
  await handOverTheTurn(bundle, live, bundle.beat?.id ?? null, [
    `${player.name} takes no further action and ends their Turn.`,
  ]);
}

/** Let whoever won initiative act before the player's first Turn, from the
 * saved order. Safe to repeat: every write carries the encounter's version. */
export async function openingTurns(campaignId: string): Promise<void> {
  const bundle = await loadCombat(campaignId);
  const live = bundle.encounter;
  if (live?.state.status === "active" && !currentCombatant(live.state)?.isPlayer)
    await endPlayerTurn(bundle);
}

/**
 * Keys for player turns this session has already handed over.
 *
 * A double-submitted mutation would run the hostile Turns twice — free damage,
 * silently. The encounter version protects saves, while this guard also
 * avoids starting duplicate enemy work and ledger appends within this session.
 * The encounter's own (round, activeIndex) identifies the turn being ended, so
 * a second call with the same one is a duplicate and does nothing.
 *
 * Deliberately session-local and deliberately not a lock. It closes the
 * double-click and the retried mutation. Cross-tab writes also carry the
 * encounter version; the ledger still spans multiple writes (see AGENTS.md).
 */
const handedOver = new Set<string>();

/**
 * The player's Turn is over: the hostiles take theirs, Backup arrives if its
 * Round has come, the fight closes if it is finished, a Death Save is posted
 * if one is owed, and a deterministic exchange report records what happened.
 *
 * Extracted from commitAttack so that attacking is no longer the ONLY way a
 * Round can advance. Everything a player does that ends their Turn comes
 * through here, which is what stops a Move-and-pass from leaving the hostiles
 * standing still. `lines` is what the player just did, in the engine's own
 * words; every line this adds joins the same exchange report.
 */
async function handOverTheTurn(
  bundle: CombatBundle,
  from: LiveEncounter,
  beatId: string | null,
  lines: string[],
  handover: "next" | "spent" = "next",
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const key = `${from.id}:${from.state.round}:${from.state.activeIndex}`;
  if (handedOver.has(key)) return;
  handedOver.add(key);
  try {
    await runTheTurnOver(bundle, from, beatId, lines, campaignId, handover);
  } catch (error) {
    // A turn that FAILED has not been handed over. Leaving the key behind
    // would make the fight unretryable — the player presses Retry, this
    // returns silently, and the hostiles never move again.
    handedOver.delete(key);
    throw error;
  }
}

async function runTheTurnOver(
  bundle: CombatBundle,
  from: LiveEncounter,
  beatId: string | null,
  lines: string[],
  campaignId: string,
  handover: "next" | "spent",
): Promise<void> {
  // A separate inventory writer can invalidate a reservation. Once the
  // changed kit is visible, let initiative continue without substituting a
  // different copy or overwriting its count. The SQL release checks the race.
  const actor = currentCombatant(from.state);
  const runner = actor?.isPlayer && from.data[actor.id];
  const ammo = runner && runner.held?.ammo;
  let start = from;
  if (
    actor &&
    runner &&
    ammo &&
    !bundle.inventory.some(
      (row) =>
        row.id === ammo.inventoryId &&
        row.item_id === runner.held?.weaponId &&
        row.quantity > 0 &&
        row.condition !== "broken" &&
        row.ammo_loaded === ammo.expectedLoaded,
    )
  ) {
    const unarmed = { ...runner };
    delete unarmed.held;
    start = { ...from, data: { ...from.data, [actor.id]: unarmed } };
    lines.push("Your held attack expired because the reserved magazine changed.");
  }
  const npc = await runNpcTurns(
    campaignId,
    beatId,
    start,
    handover,
    pendingBackup(bundle.campaign),
  );
  const live = npc.live;
  lines.push(...npc.lines);
  if (!npc.backupArrived)
    await appendCampaignEvent({
      campaign_id: campaignId,
      beat_id: beatId,
      type: "turn_ended",
      data: { encounterId: from.id, round: from.state.round },
    });

  // The fight's ending, and the Death Save a Mortally Wounded player owes
  // before they can act again — the same pair the opening writes.
  const { status, owed } = await settleNpcTurns(campaignId, beatId, live);

  // Routine exchanges have a complete deterministic report. No model round trip
  // is needed to tell the player who fired, what hit, or whose turn comes next.
  await appendCampaignEvent({
    campaign_id: campaignId,
    beat_id: beatId,
    type: "combat_exchange",
    summary: [...lines, status].filter(Boolean).join(" "),
    data: { encounterId: live.id, round: live.state.round },
  });
  publishCombatFrames(campaignId, [
    { live, kind: "turn", text: status || (owed ? "Death Save required." : "Your turn.") },
  ]);
}

export type RolledDeathSave = {
  bundle: CombatBundle;
  pending: PendingDeathSave;
  result: BeginTurnResult;
  commandId: string;
};

/** Commit the rolled outcome, campaign consequences and Journal rows together. */
export async function commitDeathSave(
  { bundle, pending, result, commandId }: RolledDeathSave,
  missionFailure?: DeathSaveCommand["missionFailure"],
) {
  if (!bundle.encounter) throw new Error("There is no encounter to save against.");
  if (pending.encounterVersion !== bundle.encounter.version) throw new EncounterChangedError();
  if (deathSaveOwed(bundle.encounter)?.id !== pending.combatant.id) {
    throw new Error("This Death Save is no longer owed.");
  }
  const campaignId = bundle.campaign.id;
  const beatId = pending.beatId;
  const save = result.deathSave;
  if (!save) throw new Error("The engine did not roll a Death Save.");

  const live: LiveEncounter = {
    ...bundle.encounter,
    state: result.died ? { ...result.state, status: "friendlies_lost" } : result.state,
    data: result.died
      ? {
          ...bundle.encounter.data,
          [pending.combatant.id]: {
            ...bundle.encounter.data[pending.combatant.id]!,
            exitReason: "dead",
          },
        }
      : bundle.encounter.data,
  };
  const event = deathSaveEvent(campaignId, save, {
    combatantName: pending.combatant.name,
    died: result.died,
    beatId,
  });
  const line = result.died
    ? `${pending.combatant.name} failed the Death Save and is DEAD (d10 ${save.roll} + ${save.penalty} = ${save.effective} vs BODY ${pending.body}${save.autoFail ? ", a natural 10" : ""}). ${encounterEndReceipt(live).summary}`
    : `${pending.combatant.name} survived the Death Save (d10 ${save.roll} + ${save.penalty} = ${save.effective} vs BODY ${pending.body}); they are still Mortally Wounded and the next save is at +${save.penaltyAfter}.`;

  const outcome = await recordCombatDeathSave({
    ...encounterSavePayload(live),
    deathSave: {
      commandId,
      event,
      exchange: line,
      ...(result.died
        ? {
            campaignEnding: `${bundle.character.character.name} died in Night City.`,
            ...(missionFailure ? { missionFailure } : {}),
          }
        : {}),
    },
  });
  if (!outcome) throw new EncounterChangedError();
  if (outcome.current) {
    publishCombatFrames(campaignId, [
      {
        live: { ...live, version: live.version + 1 },
        kind: "status",
        actorId: pending.combatant.id,
        text: result.died
          ? `${pending.combatant.name} failed the Death Save.`
          : `${pending.combatant.name} survived the Death Save.`,
      },
    ]);
  }
  return outcome.receipt;
}

/** Buy one conditional attack now. Its cost survives a missed opportunity.
 * Keep only the roll inputs, never a pre-rolled hit or an old line of sight. */
export async function commitHold(bundle: CombatBundle, choice: HoldChoice, commandId: string) {
  const live = bundle.encounter;
  const actor = live && currentCombatant(live.state);
  if (!live || !actor?.isPlayer) throw new EncounterChangedError();
  const reason = holdRefusal(live.state, snapshotFor(bundle), choice.weaponId, choice.targetId);
  if (reason) throw new Error(reason);
  const weapon = weaponProfile(choice.weaponId, actor.body);
  const stats = effectiveStatsRecord(bundle.character, {
    vitals: bundle.vitals,
    inventory: bundle.inventory,
    cyberware: bundle.cyberware,
  });
  const ammo = ammoAfterShot(bundle.inventory, weapon.itemId);
  if (weapon.magazine !== null && !ammo) throw new EncounterChangedError();
  const held: HeldAttack = {
    ...choice,
    round: live.state.round,
    ...weaponAttackFactors(weapon, stats, bundle.character.skills),
    ...(ammo ? { ammo } : {}),
  };
  const existing = live.data[actor.id]!;
  const turn = spendTurn(existing.turn, live.state.round, ONE_ACTION);
  const target = live.state.combatants[choice.targetId]!;
  const when = choice.trigger === "closer" ? "closes in" : "moves";
  const summary = `Held Action · ${weapon.name} if ${target.name} ${when} and gives you a clear opening this round.`;
  const beatId = bundle.beat?.id ?? null;
  const outcome = await recordCombatHold({
    encounter_id: live.id,
    version: live.version,
    hold: held,
    commandId,
    summary,
    beatId,
  });
  if (!outcome) throw new EncounterChangedError();
  if (!outcome.current) return;
  const saved = {
    ...live,
    version: live.version + 1,
    data: { ...live.data, [actor.id]: { ...existing, turn, held } },
  };
  publishCombatFrames(bundle.campaign.id, [
    { live: saved, kind: "status", actorId: actor.id, text: summary },
  ]);
  await finishCombatAction(bundle, saved, beatId);
}
