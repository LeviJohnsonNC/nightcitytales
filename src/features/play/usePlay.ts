/**
 * A fight on the older board, and the wrap-up after a job, bound to React.
 *
 * What they do is in `combatOps.ts` and `playSettleOps.ts`, which know nothing about React;
 * this is the half that wires it to TanStack Query: the bundle, a mutation per player action,
 * and the invalidation that follows each one.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  attackPercent,
  beginTurn,
  clampLuckSpend,
  luckPoolMax,
  luckRemaining,
  previewAttack,
  weaponProfile,
  type HoldChoice,
  type IpPlaystyle,
  type Point,
} from "@/engine";
import { appendCampaignEvent } from "@/lib/backend";
import { EncounterChangedError } from "@/features/campaign/encounterState";
import type { IpTally } from "@/features/campaign/ipAward";
import {
  openingAttackIntentFrom,
  pendingAttackFrom,
  rollPlayerShot,
  weaponAttackFactors,
  type AttackOption,
  type PendingAttack,
} from "./attackPrompt";
import { rollHistory } from "./checkPrompt";
import {
  commitAttack,
  commitBoardMove,
  commitCallShot,
  commitHold,
  commitReload,
  endPlayerTurn,
  owesASave,
  snapshotFor,
  type RolledAttack,
} from "./combatOps";
import { pendingDeathSaveFrom, type PendingDeathSave } from "./deathSavePrompt";
import { evasionFor } from "./encounterModel";
import { commitLifeExit } from "./lifeExitCombat";
import { loadPlay, type PlayBundle } from "./playBundleOps";
import { effectiveStatsRecord, statsRecord } from "./playModel";
import { commitDeathSave, returnToLife, settleIp } from "./playSettleOps";
import { useCombatPlayback } from "./useCombatPlayback";

export function usePlay(campaignId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["play", campaignId], queryFn: () => loadPlay(campaignId) });
  const bundle = query.data;
  const live = bundle?.encounter;

  const playback = useCombatPlayback(campaignId, live ?? null);
  const invalidate = () =>
    playback.refresh(() =>
      Promise.all(
        ["play", "campaign-phase", "life", "scene"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
        ),
      ),
    );
  const loaded = (): PlayBundle => {
    if (!bundle) throw new Error("Still loading.");
    return bundle;
  };
  /**
   * An action on the board. The engine prices and resolves it before anything is drawn.
   *
   * Everything is read again after a failure as well. A write the fight moved on past was
   * worked out from a state that is gone, and without a fresh one every retry refuses itself.
   */
  const acting = { onMutate: playback.begin, onError: invalidate, onSuccess: invalidate };

  const combat = useMutation({ ...acting, mutationFn: commitAttack });
  const boardMove = useMutation({
    ...acting,
    mutationFn: (m: { bundle: PlayBundle; to: Point; commandId: string; submittedAt: number }) =>
      commitBoardMove(m.bundle, m.to, m.commandId, m.submittedAt),
  });
  const hold = useMutation({
    ...acting,
    mutationFn: (m: { bundle: PlayBundle; choice: HoldChoice; commandId: string }) =>
      commitHold(m.bundle, m.choice, m.commandId),
  });
  const reload = useMutation({
    ...acting,
    mutationFn: (m: { bundle: PlayBundle; weaponItemId: string; commandId: string }) =>
      commitReload(m.bundle, m.weaponItemId, m.commandId),
  });
  const endTurn = useMutation({ ...acting, mutationFn: endPlayerTurn });
  const death = useMutation({ ...acting, mutationFn: commitDeathSave });
  const callShot = useMutation({
    onError: invalidate,
    onSuccess: invalidate,
    mutationFn: ({ targetId, weaponItemId }: { targetId: string; weaponItemId: string }) =>
      commitCallShot(loaded(), targetId, weaponItemId),
  });
  const cancelShot = useMutation({
    mutationFn: async (promptId: string) => {
      await appendCampaignEvent({
        campaign_id: loaded().campaign.id,
        type: "attack_cancelled",
        data: { promptId },
      });
    },
    onSuccess: invalidate,
  });
  const leave = useMutation({
    mutationFn: () => commitLifeExit(loaded()),
    onSettled: invalidate,
  });

  const ip = useMutation({
    mutationFn: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) =>
      settleIp(loaded(), playstyles),
    onSuccess: invalidate,
  });
  const street = useMutation({ mutationFn: () => returnToLife(loaded()), onSuccess: invalidate });

  // Exactly one card is ever live: a Death Save outranks everything, because nobody acts
  // until they have made it.
  const pendingDeathSave = bundle ? pendingDeathSaveFrom(bundle.encounter, null) : null;
  const pendingAttack =
    bundle && !pendingDeathSave
      ? pendingAttackFrom(
          bundle.events,
          bundle.character,
          bundle.encounter,
          bundle.inventory,
          bundle.vitals,
          bundle.cyberware,
        )
      : null;

  const failed = <T extends { isError: boolean; error: unknown }>(m: T) =>
    m.isError && !(m.error instanceof EncounterChangedError);
  const handover = endTurn.variables?.encounter;
  const canRetryEndTurn =
    failed(endTurn) && !!handover && handover.id === live?.id && handover.version === live.version;
  const canRetry =
    !!bundle &&
    (failed(death) ||
      failed(combat) ||
      failed(hold) ||
      failed(boardMove) ||
      failed(reload) ||
      canRetryEndTurn);
  const retry = () => {
    if (failed(death)) death.mutate(death.variables!);
    else if (failed(combat)) combat.mutate(combat.variables!);
    else if (failed(hold)) hold.mutate(hold.variables!);
    else if (failed(boardMove)) boardMove.mutate(boardMove.variables!);
    else if (failed(reload)) reload.mutate(reload.variables!);
    else if (canRetryEndTurn) endTurn.mutate(endTurn.variables!);
  };
  const dismissable = [combat, reload, hold, boardMove, endTurn, leave].find((m) => m.isError);

  return {
    bundle,
    isPending: query.isPending,
    error: query.error as Error | null,
    playback,

    /**
     * What the character can actually do right now, so the cards can grey out the impossible
     * instead of letting the player roll for it.
     */
    capability: bundle
      ? snapshotFor(playback.frame ? { ...bundle, encounter: playback.frame.live } : bundle)
      : null,
    /** The live fight, for the board and the initiative and status rail. */
    encounter: playback.frame?.live ?? live ?? null,
    shotChance: (weaponId: string, targetId: string, dv: number | null) => {
      if (!bundle?.encounter) return null;
      const actor = Object.values(bundle.encounter.state.combatants).find((c) => c.isPlayer);
      if (!actor) return null;
      const weapon = weaponProfile(weaponId);
      const factors = weaponAttackFactors(
        weapon,
        effectiveStatsRecord(bundle.character, bundle),
        bundle.character.skills,
      );
      const target = bundle.encounter.state.combatants[targetId];
      const against =
        weapon.melee && target ? evasionFor(target, bundle.encounter.data[targetId]) : dv;
      return against === null
        ? null
        : attackPercent(actor, factors.statValue + factors.skillValue, against);
    },
    /** The Luck Pool as the table sees it: what is left, and what it holds full. */
    luck: {
      remaining: bundle
        ? luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character))
        : 0,
      max: bundle ? luckPoolMax(statsRecord(bundle.character)) : 0,
    },

    holdAction: (choice: HoldChoice) => {
      if (bundle) hold.mutate({ bundle, choice, commandId: crypto.randomUUID() });
    },
    /**
     * Walk to a spot on the board. The engine decides how far they get; a Move does not end
     * the Turn, so the Action is still theirs afterwards.
     */
    moveTo: (to: Point) => {
      if (bundle)
        boardMove.mutate({ bundle, to, commandId: crypto.randomUUID(), submittedAt: Date.now() });
    },
    /** Put rounds back in a gun, spending the Action the gate prices it at. */
    reload: (weaponItemId: string) => {
      if (bundle) reload.mutate({ bundle, weaponItemId, commandId: crypto.randomUUID() });
    },
    /** Give up the rest of the Turn and let the hostiles take theirs. */
    endTurn: () => {
      if (bundle) endTurn.mutate(bundle);
    },
    /** Out through a door the scene set. */
    leave: () => leave.mutate(),

    /** The attack waiting on the player's dice, if any. */
    pendingAttack,
    /** Call a shot on somebody, which posts the prompt the card resolves. */
    callShot: (targetId: string, weaponItemId: string) =>
      callShot.mutate({ targetId, weaponItemId }),
    cancelShot: () => {
      if (pendingAttack) cancelShot.mutate(pendingAttack.eventId);
      else if (bundle?.encounter && openingAttackIntentFrom(bundle.events, bundle.encounter))
        cancelShot.mutate(bundle.encounter.id);
    },
    /** Roll the attack — the engine resolves To-Hit, damage and armor. */
    rollAttack: (pending: PendingAttack, option: AttackOption, luckSpend = 0) => {
      if (!bundle?.encounter) throw new Error("There is no encounter to attack in.");
      if (pending.encounterVersion !== bundle.encounter.version) throw new EncounterChangedError();
      const preview = previewAttack(snapshotFor(bundle), pending.target.id, option.weapon.itemId);
      if (preview.gap) throw new Error(preview.gap);
      if (owesASave(bundle)) throw new Error("Resolve the Death Save first.");
      const luck = clampLuckSpend(
        luckSpend,
        luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character)),
      );
      // Freeze the version, Luck pool and dice before animation begins.
      const request: RolledAttack = {
        bundle,
        pending,
        option,
        commandId: crypto.randomUUID(),
        result: rollPlayerShot(bundle.encounter.state, pending, option, preview.dv, luck),
      };
      return { result: request.result, commit: () => combat.mutate(request) };
    },
    attackFailed: combat.isError,
    combatBusy: combat.isPending,

    /** The Death Save the player owes before acting, if any. */
    pendingDeathSave,
    /** Preserve the roll and encounter snapshot from the moment the die was clicked. */
    rollDeathSave: (pending: PendingDeathSave) => {
      if (!bundle?.encounter) throw new Error("There is no encounter to save against.");
      if (pending.encounterVersion !== bundle.encounter.version) throw new EncounterChangedError();
      const request = {
        bundle,
        pending,
        commandId: crypto.randomUUID(),
        result: beginTurn(bundle.encounter.state),
      };
      return { result: request.result, commit: () => death.mutate(request) };
    },
    deathFailed: death.isError,
    deathBusy: death.isPending,
    rolls: bundle ? rollHistory(bundle.events) : [],

    /** Tally the session's Improvement Points once the job is over. */
    tallyIp: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) =>
      ip.mutate(playstyles),
    ipTally: (ip.data as IpTally | undefined) ?? null,
    ipBusy: ip.isPending,
    ipError: (ip.error as Error | null) ?? null,
    /** The I.P. this job already paid, if it has been tallied. */
    ipAwarded: bundle?.campaign.ip_awarded ?? null,
    /** How it is over: the character died, or the job is done. Null in a fight. */
    finished: !bundle
      ? null
      : bundle.campaign.status === "lost"
        ? ("died" as const)
        : bundle.campaign.phase === "aftermath"
          ? ("completed" as const)
          : null,
    /** Back to the street, keeping the run's money and wounds. */
    backToLife: () => street.mutate(),
    backToLifeBusy: street.isPending,
    backToLifeError: (street.error as Error | null) ?? null,

    busy:
      playback.locked ||
      query.isFetching ||
      [combat, hold, boardMove, endTurn, reload, callShot, cancelShot, death, leave].some(
        (m) => m.isPending,
      ),
    actionError: ([combat, hold, boardMove, endTurn, reload, cancelShot, callShot, death, leave]
      .map((m) => m.error)
      .find((error) => error) ?? null) as Error | null,
    canRetry,
    retry,
    dismissCombatError:
      death.error instanceof EncounterChangedError ? death.reset : dismissable?.reset,
  };
}
