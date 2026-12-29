import { homeTurf } from "@/features/campaign/you";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RIPPERDOC_RULES,
  appointmentDelayDays,
  atPractice,
  getCyberware,
  hasCyberware,
  installQuantity,
  looseChrome,
  partsCost,
  planCyberwarePlacement,
} from "@/engine";
import { castMemberInRole } from "@/features/campaign/castSeeding";
import { injuryName, MENDING, mendInjury, mendingRefusal } from "@/features/campaign/injury";
import { standingAt } from "@/features/campaign/favours";
import {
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
  /** The part is already theirs, in a bag. */
  brought: boolean;
  quantity: number;
  appointmentDays: number | null;
  procedureMinutes: number;
  recoveryDays: number;
  /** They have opened up for the player, so it costs no days. */
  waiting: boolean;
  /** Whoever it is that has what it takes rolled twice for them. */
  steady: string | null;
  available: boolean;
  reason: string | null;
};

export function quoteCyberware(bundle: LifeBundle, itemId: string): RipperdocQuote {
  const item = getCyberware(itemId);
  const quantity = installQuantity(itemId);
  const castMember = castMemberInRole(bundle.npcs, "ripperdoc");
  const ripperdoc = castMember
    ? (bundle.npcs.find((npc) => (npc.npc_id ?? npc.name) === castMember.key) ?? null)
    : null;
  const wait = ripperdoc ? appointmentDelayDays(ripperdoc.disposition) : null;
  const waiting = waitsFor(bundle, ripperdoc);
  const appointmentDays = wait && waiting ? 0 : wait;
  const placement = planCyberwarePlacement(
    // A legacy row can hold a printed label instead of a catalog id. Dropping
    // it keeps the ripperdoc usable instead of crashing the Life screen.
    bundle.cyberware
      .filter((row) => hasCyberware(row.item_id))
      .map((row) => ({
        id: row.id,
        itemId: row.item_id,
        foundationId: row.foundational_for,
      })),
    itemId,
    quantity,
  );

  const brought = looseChrome(bundle.inventory, itemId)?.quantity ?? 0;
  const cost = partsCost(itemId, brought);
  let reason: string | null = null;
  if (!ripperdoc) reason = "No ripperdoc is in your standing cast.";
  else if (appointmentDays === null) reason = `${ripperdoc.name} will not put you on the table.`;
  else if (bundle.phase !== "life" && bundle.phase !== "hook")
    reason = "Not while a job is active.";
  else if (!atPractice(practiceOf(bundle), standingAt(bundle.campaign)))
    reason = `${ripperdoc.name} does not work from here.`;
  else if (!placement.ok) reason = placement.reason;
  else if (cost > bundle.vitals.eurobucks)
    reason = `${cost}eb, with only ${bundle.vitals.eurobucks}eb on hand.`;
  return {
    cost,
    brought: brought > 0,
    quantity,
    appointmentDays,
    procedureMinutes: RIPPERDOC_RULES.procedureMinutesPerInstall * quantity,
    recoveryDays: waiting
      ? 0
      : (RIPPERDOC_RULES.recoveryDays[item.install as keyof typeof RIPPERDOC_RULES.recoveryDays] ??
        0),
    waiting,
    steady: bundle.left.steady?.from ?? null,
    available: reason === null,
    reason,
  };
}

export function useRipperdoc(bundle: LifeBundle, narrate: (facts: string) => Promise<boolean>) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const pendingInstall = useRef<PreparedRipperdocInstall | null>(null);
  const ripperdoc = useMemo(() => {
    const member = castMemberInRole(bundle.npcs, "ripperdoc");
    return member
      ? (bundle.npcs.find((npc) => (npc.npc_id ?? npc.name) === member.key) ?? null)
      : null;
  }, [bundle.npcs]);
  const mutation = useMutation({
    mutationFn: async (itemId: string) => {
      if (!ripperdoc) throw new Error("No ripperdoc is in your standing cast.");
      if (!pendingInstall.current || pendingInstall.current.itemId !== itemId) {
        pendingInstall.current = prepareRipperdocInstall({
          campaign: bundle.campaign,
          vitals: bundle.vitals,
          cyberware: bundle.cyberware,
          inventory: bundle.inventory,
          ripperdoc,
          phase: bundle.phase,
          hookSituationKey: bundle.hook?.situationKey ?? null,
          itemId,
          waiting: waitsFor(bundle, ripperdoc),
          practice: practiceOf(bundle),
          steady: bundle.left.steady?.from,
        });
      }
      return commitRipperdocInstall(pendingInstall.current);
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
      await narrate(outcome.narrationFacts);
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
    install: (itemId: string) => mutation.mutate(itemId),
  };
}
