import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { EncounterChangedError } from "@/features/campaign/encounterState";
import type { DispatchPlan } from "@/engine/dispatch";
import { itemCapabilities } from "./capabilityModel";
import type { CombatBundle } from "./combatOps";
import { commitDispatch, rollDispatch } from "./dispatchCombat";
import { answerOfficeQuestion } from "@/engine/officeIdeas";
import { interpretDispatch, type DispatchIdea } from "./dispatchIdea";

type Sheet = { id: string; version: number; intent: DispatchIdea; idea: string; pinned: boolean };
type Proposal = { id: string; idea: string; next: DispatchPlan[] };

/** Only confirmed actions belong to the campaign. Later steps are suggestions
 * for this board, re-checked on opening, and spend nothing automatically. */
export function useDispatchPlan(
  bundle: CombatBundle | undefined,
  blocked: boolean,
  invalidate: () => Promise<unknown>,
  begin: () => void,
) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const live = bundle?.encounter;
  const next = proposal && proposal.id === live?.id ? proposal.next : [];
  const resolve = useMutation({
    onMutate: begin,
    mutationFn: ({
      request,
    }: {
      request: ReturnType<typeof rollDispatch>;
      later: DispatchPlan[];
      idea: string;
    }) => commitDispatch(request),
    onSuccess: (_receipt, { request, later, idea }) => {
      setSheet(null);
      setProposal(
        request.payload.roll.success && later.length
          ? { id: request.live.id, next: later, idea }
          : null,
      );
    },
    onSettled: invalidate,
  });
  const parse = useMutation({
    mutationFn: ({ input, witness }: { input: string; witness: string }) =>
      interpretDispatch(
        input,
        witness,
        itemCapabilities(bundle?.inventory ?? []).map((item) => item.name),
      ),
  });
  const pending = resolve.isPending || parse.isPending;
  const prior =
    resolve.isError &&
    !(resolve.error instanceof EncounterChangedError) &&
    resolve.variables?.request.live.id === live?.id &&
    resolve.variables?.request.live.version === live?.version
      ? resolve.variables
      : null;
  const active = sheet && live && sheet.id === live.id ? sheet : null;
  function inspect(intent: DispatchIdea, idea = "", pinned = false) {
    if (!live?.sceneContext?.evidence || blocked || resolve.isPending) return;
    if (resolve.error instanceof EncounterChangedError) resolve.reset();
    setSheet({ id: live.id, version: live.version, intent, idea, pinned });
  }
  async function interpret(input: string) {
    const witness =
      live?.sceneContext?.facts.entities.find((a) => a.id === "dispatcher")?.name ?? "Dispatcher";
    return parse.mutateAsync({ input, witness });
  }
  return {
    pending,
    next: next[0]?.move,
    open: () =>
      next[0] ? inspect({ ...next[0], later: next.slice(1) }, proposal?.idea, true) : inspect({}),
    submit: async (input: string) => {
      if (!live?.sceneContext?.evidence) return false;
      if (blocked || pending) return true;
      const intent = await interpret(input);
      if (!intent) return false;
      inspect(intent, input);
      return true;
    },
    sheet: active && {
      ...active,
      retry: prior?.request.payload,
      stale: active.version !== live?.version || resolve.error instanceof EncounterChangedError,
      close: () => {
        if (!pending) setSheet(null);
      },
      reply: (answer: string) => {
        if (
          !answer.trim() ||
          !active.intent.advice ||
          pending ||
          blocked ||
          prior ||
          active.version !== live?.version ||
          resolve.error instanceof EncounterChangedError
        )
          return;
        const intent = answerOfficeQuestion(active.intent.advice, answer);
        setSheet((current) =>
          current === active
            ? {
                ...active,
                intent,
                pinned: false,
                idea: active.idea.split("\n↳ ")[0] + "\n↳ " + answer.trim(),
              }
            : current,
        );
      },
      revise: async (input: string) => {
        if (
          pending ||
          blocked ||
          prior ||
          active.version !== live?.version ||
          resolve.error instanceof EncounterChangedError
        )
          return;
        // A rewrite inside the dialog is always a preview, even when the
        // revised wording is a normal command. Keep the version it came from.
        const intent = await interpret(input);
        setSheet((current) =>
          current === active
            ? {
                ...active,
                idea: input,
                pinned: false,
                intent: intent ?? {
                  clarification: "Use that order on the board. Nothing has been spent.",
                },
              }
            : current,
        );
      },
      pin: (next: DispatchPlan[]) => {
        if (!pending && !blocked && active.version === live?.version && !prior) {
          setProposal(next.length ? { id: active.id, next, idea: active.idea } : null);
          setSheet(null);
        }
      },
      confirm: (plan: DispatchPlan, luck: number, later: DispatchPlan[]) => {
        if (
          !bundle ||
          !live ||
          active.version !== live.version ||
          pending ||
          blocked ||
          resolve.error instanceof EncounterChangedError
        )
          return;
        resolve.mutate(
          prior ?? {
            request: rollDispatch(bundle, active.version, plan, luck),
            later,
            idea: active.idea,
          },
        );
      },
    },
  };
}
