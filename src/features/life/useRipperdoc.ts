import { homeTurf } from "@/features/campaign/you";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  afterProcedure,
  appointmentDelayDays,
  atPractice,
  getCyberware,
  looseChrome,
  procedureFor,
  planCyberwarePlacement,
  type CyberwareInstallPlan,
  type GameClock,
} from "@/engine";
import { castMemberInRole } from "@/features/campaign/castSeeding";
import { injuryName, MENDING, mendInjury, mendingRefusal } from "@/features/campaign/injury";
import { standingAt } from "@/features/campaign/favours";
import {
  campaignImplants,
  commitRipperdocInstall,
  prepareRipperdocInstall,
  type PreparedRipperdocInstall,
} from "@/features/campaign/cyberware";
import { keyOf } from "@/features/campaign/people";
import type { CampaignNpc } from "@/lib/backend";
import type { LifeBundle } from "./lifeOps";
import { ripperdocPractice } from "./lifeModel";

/** The places this campaign's ripperdoc works out of, derived like every other haunt. */
export function practiceOf(bundle: LifeBundle): string[] {
  return ripperdocPractice(bundle.npcs, bundle.campaign, homeTurf(bundle.character), bundle.places);
}

/** Whether it is this one who said to come whenever they liked. Somebody who has their chair by
 * now said nothing of the sort. */
const waitsFor = (bundle: LifeBundle, ripperdoc: CampaignNpc | null) =>
  !!ripperdoc && bundle.chairWaits === keyOf(ripperdoc);

export type RipperdocQuote = {
  cost: number;
  brought: boolean;
  quantity: number;
  appointmentDays: number | null;
  clockAfter: GameClock | null;
  procedureMinutes: number;
  recoveryDays: number;
  /** They have opened up for the player, so it costs no days. */
  waiting: boolean;
  /** Whoever it is that has what it takes rolled twice for them. */
  steady: string | null;
  available: boolean;
  reason: string | null;
};

function doctorFor(npcs: LifeBundle["npcs"]) {
  const member = castMemberInRole(npcs, "ripperdoc");
  return member ? (npcs.find((npc) => (npc.npc_id ?? npc.name) === member.key) ?? null) : null;
}

export function quoteCyberware(
  bundle: LifeBundle,
  itemId: string,
  preferredFoundationIds: string[] = [],
): RipperdocQuote {
  const item = getCyberware(itemId);
  const ripperdoc = doctorFor(bundle.npcs);
  const wait = ripperdoc ? appointmentDelayDays(ripperdoc.disposition) : null;
  const waiting = waitsFor(bundle, ripperdoc);
  const appointmentDays = wait && waiting ? 0 : wait;
  const procedure = procedureFor(itemId, looseChrome(bundle.inventory, itemId)?.quantity, waiting);
  const { cost, quantity, brought, procedureMinutes, recoveryDays, installLevel } = procedure;
  const placement = planCyberwarePlacement(
    campaignImplants(bundle.cyberware),
    itemId,
    quantity,
    preferredFoundationIds,
  );
  const { day, minute } = bundle.campaign;
  let reason: string | null = null;
  if (!ripperdoc) reason = "No ripperdoc is in your standing cast.";
  else if (appointmentDays === null) reason = `${ripperdoc.name} will not put you on the table.`;
  else if (bundle.phase !== "life" && bundle.phase !== "hook")
    reason = "Not while a job is active.";
  else if (!atPractice(practiceOf(bundle), standingAt(bundle.campaign)))
    reason = `${ripperdoc.name} does not work from here.`;
  else if (!installLevel) reason = `${item.name} is a chip, not a surgical install.`;
  else if (!placement.ok) reason = placement.reason;
  else if (cost > bundle.vitals.eurobucks)
    reason = `${cost}eb, with only ${bundle.vitals.eurobucks}eb on hand.`;
  return {
    cost,
    brought: brought > 0,
    quantity,
    appointmentDays,
    procedureMinutes,
    recoveryDays,
    clockAfter:
      appointmentDays === null || !installLevel
        ? null
        : afterProcedure({ day, minute }, appointmentDays, procedure),
    waiting,
    steady: bundle.left.steady?.from ?? null,
    available: reason === null,
    reason,
  };
}

export function useRipperdoc(bundle: LifeBundle, narrate: (facts: string) => Promise<boolean>) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const pendingInstall = useRef<{ key: string; prepared: PreparedRipperdocInstall } | null>(null);
  const ripperdoc = useMemo(() => doctorFor(bundle.npcs), [bundle.npcs]);
  const mutation = useMutation({
    mutationFn: async ({
      itemId,
      preferredFoundationIds,
    }: {
      itemId: string;
      preferredFoundationIds: string[];
    }) => {
      if (!ripperdoc) throw new Error("No ripperdoc is in your standing cast.");
      // A deliberate switch to the other mount is a new decision. A retry of
      // the same one must replay the exact payload, including the original dice.
      const key = JSON.stringify([bundle.campaign.id, itemId, ...preferredFoundationIds]);
      if (pendingInstall.current?.key !== key) {
        const prepared = prepareRipperdocInstall({
          campaign: bundle.campaign,
          vitals: bundle.vitals,
          cyberware: bundle.cyberware,
          inventory: bundle.inventory,
          ripperdoc,
          phase: bundle.phase,
          hookSituationKey: bundle.hook?.situationKey ?? null,
          itemId,
          preferredFoundationIds,
          waiting: waitsFor(bundle, ripperdoc),
          practice: practiceOf(bundle),
          steady: bundle.left.steady?.from,
        });
        pendingInstall.current = { key, prepared };
      }
      return commitRipperdocInstall(pendingInstall.current.prepared);
    },
    onSuccess: async (outcome) => {
      pendingInstall.current = null;
      setMessage(
        `${outcome.plan.itemName} installed. Humanity ${outcome.plan.humanity.humanityBefore} → ${outcome.plan.humanity.humanityCurrent}.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["life", bundle.campaign.id] }),
        queryClient.invalidateQueries({ queryKey: ["play", bundle.campaign.id] }),
        queryClient.invalidateQueries({ queryKey: ["campaign-phase", bundle.campaign.id] }),
      ]);
      // The mechanics are already durable. A narration failure remains prose-
      // only and never turns this successful mutation into a retryable install.
      await narrate(outcome.narrationFacts).catch(() => false);
    },
    onError: (error: Error) => {
      // The plan is kept on a failure so a retry reuses its request id and
      // cannot install twice. But a plan the transaction refused as stale will
      // be refused every time it is sent, so that one is dropped and the
      // bundle refreshed for the next one to be priced against.
      if (/plan the installation again/i.test(error.message)) {
        pendingInstall.current = null;
        void queryClient.invalidateQueries({ queryKey: ["life", bundle.campaign.id] });
      }
      setMessage(error.message);
    },
  });

  const practice = practiceOf(bundle);
  const mending = useMutation({
    mutationFn: () => mendInjury({ campaignId: bundle.campaign.id, practice }),
    onSuccess: async (mended) => {
      setMessage(`${injuryName(mended)} put right.`);
      await Promise.all(
        ["life", "play", "campaign-phase"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, bundle.campaign.id] }),
        ),
      );
      const { cost, hours } = MENDING;
      await narrate(
        `${ripperdoc?.name ?? "The ripperdoc"} has spent ${hours} hours on the player’s ${injuryName(mended).toLowerCase()} and put it right. It works again, and it cost ${cost}eb, already paid.`,
      );
    },
    onError: (error: Error) => {
      setMessage(error.message);
      void queryClient.invalidateQueries({ queryKey: ["life", bundle.campaign.id] });
    },
  });
  return {
    /** What a fight left them with, and why nobody can see to it from here. */
    injury: bundle.injury,
    mendingRefusal: mendingRefusal({
      phase: bundle.phase,
      eurobucks: bundle.vitals.eurobucks,
      practice,
      standing: standingAt(bundle.campaign),
    }),
    mend: () => mending.mutate(),
    ripperdoc,
    /** The places they work out of, and whether the character is standing in one. */
    practice,
    atPractice: atPractice(practice, standingAt(bundle.campaign)),
    message,
    clearMessage: () => setMessage(null),
    busy: mutation.isPending || mending.isPending,
    waiting: waitsFor(bundle, ripperdoc),
    failed: mutation.isError || mending.isError,
    install: (
      itemId: string,
      preferredFoundationIds: string[],
      onSuccess: (plan: CyberwareInstallPlan) => void,
    ) =>
      mutation.mutate(
        { itemId, preferredFoundationIds },
        { onSuccess: (outcome) => onSuccess(outcome.plan) },
      ),
  };
}
