import type { DecoyPlan } from "@/engine/evacuationDecoy";
import { pickupAt } from "@/engine/evacuationOpposition";
import { alignSelection } from "@/engine/proposalEdit";
import { sceneRoster } from "./sceneKnowledge";
import { reviewControl } from "@/engine/creativePlan";
import { fieldQuestion } from "./sceneIdea";
import { useLayoutEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { EncounterChangedError } from "@/features/campaign/encounterState";
import type { DispatchPlan } from "@/engine/dispatch";
import { reviewEncounterIdea } from "./encounterIdea";
import type { CombatBundle } from "./combatOps";
import { commitDispatch, rollDispatch } from "./dispatchCombat";
import { draftFocus, type DispatchIdea, type OfficeDraft } from "./dispatchIdea";

type Sheet = {
  edit: number;
  expanded?: "social" | "nerve" | "delay" | "appeal" | undefined;
  undo?: Omit<Sheet, "undo">[];
  before?: DispatchPlan | undefined;
  id: string;
  version: number;
  intent: DispatchIdea;
  idea: string;
  history?: string[];
  // A rewrite or cancellation starts a new context, without erasing what
  // the player can inspect under Earlier wording.
  contextStart?: number;
  pinned: boolean;
};
// An undo restores the reviewed selection, never a die or a committed turn.
function snapshot(sheet: Sheet, selected?: DispatchPlan, later: DispatchPlan[] = []) {
  const { undo, ...previous } = sheet;
  // A manual selection can drop the original listener, destination, or
  // later steps. Merging it into the original guess would restore them.
  const sameMethod = selected?.move === sheet.intent.move;
  const intent: DispatchIdea = selected
    ? {
        ...selected,
        ...(later.length && { later }),
        ...(sheet.intent.limit && { limit: sheet.intent.limit }),
        ...(sameMethod && sheet.intent.pitch && { pitch: sheet.intent.pitch }),
        ...(sameMethod && sheet.intent.evidence && { evidence: sheet.intent.evidence }),
        ...(sameMethod && sheet.intent.via && { via: sheet.intent.via }),
        ...(sameMethod &&
          sheet.intent.fallbackReason && { fallbackReason: sheet.intent.fallbackReason }),
      }
    : sheet.intent;
  return [...(undo ?? []).slice(-5), { ...previous, intent }];
}
type Proposal = Pick<Sheet, "id" | "idea" | "history" | "contextStart"> & {
  next: DispatchPlan[];
  limit?: string;
  pitch?: DispatchIdea["pitch"];
  evidence?: DispatchIdea["evidence"];
};

/** Only confirmed actions belong to the campaign. Later steps are suggestions
 * for this board, re-checked on opening, and spend nothing automatically. */
export function useDispatchPlan(
  bundle: CombatBundle | undefined,
  blocked: boolean,
  invalidate: () => Promise<unknown>,
  begin: () => void,
) {
  const [walkUp, setWalkUp] = useState<{ round: number; sheet: Sheet; label: string } | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const live = bundle?.encounter;
  // A composer can close before there is a sheet. Resetting a mutation
  // observer unlocks the UI but cannot cancel an already awaited promise.
  const generation = useRef(0);
  useLayoutEffect(
    () => () => {
      generation.current++;
    },
    [live?.id, live?.version],
  );
  const guardOpening = () => {
    const token = generation.current;
    return () => token === generation.current;
  };
  const next = proposal && proposal.id === live?.id ? proposal.next : [];
  const resolve = useMutation({
    onMutate: begin,
    mutationFn: ({
      request,
    }: {
      request: ReturnType<typeof rollDispatch>;
      later: DispatchPlan[];
      idea: string;
      history: string[];
      contextStart: number;
    }) => commitDispatch(request),
    onSuccess: (_receipt, { request, later, idea, history, contextStart }) => {
      setSheet(null);
      setProposal(
        request.payload.roll.success && later.length
          ? { id: request.live.id, next: later, idea, history, contextStart }
          : null,
      );
    },
    onSettled: invalidate,
  });
  const parse = useMutation({
    mutationFn: ({
      input,
      witness,
      draft,
    }: {
      input: string;
      witness: string;
      draft?: OfficeDraft;
    }) => {
      return reviewEncounterIdea(live, input, witness, bundle?.inventory ?? [], draft);
    },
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
  function inspect(intent: DispatchIdea, idea = "", pin?: Proposal, previous?: string) {
    if (
      !live?.origin ||
      (!live.sceneContext?.evidence && !intent.field) ||
      blocked ||
      resolve.isPending
    )
      return;
    if (resolve.error instanceof EncounterChangedError) resolve.reset();
    generation.current++;
    if (intent.field) setWalkUp(null);
    setSheet({
      edit: 0,
      id: live.id,
      version: live.version,
      intent,
      idea,
      pinned: !!pin,
      history: pin?.history ?? (previous ? [previous] : []),
      contextStart: pin?.contextStart ?? 0,
    });
  }
  const witness =
    live?.sceneContext?.facts.entities.find((a) => a.id === "dispatcher")?.name ?? "Dispatcher";
  async function interpret(input: string, draft?: OfficeDraft) {
    return parse.mutateAsync({ input, witness, ...(draft ? { draft } : {}) });
  }
  return {
    pending,
    resumeLabel: walkUp?.label,
    resumeReview:
      live && walkUp?.sheet.id === live.id && walkUp.round === live.state.round
        ? () => {
            if (blocked || pending) return;
            // Restore wording only. The entire reach and opposed check are
            // computed from the new field, never from the planned destination.
            setSheet({ ...walkUp.sheet, version: live.version });
            setWalkUp(null);
          }
        : undefined,
    next: next[0],
    open: () =>
      next[0] && proposal
        ? inspect(
            {
              ...next[0],
              later: next.slice(1),
              ...(proposal.limit && { limit: proposal.limit }),
              ...(proposal.pitch && { pitch: proposal.pitch }),
              ...(proposal.evidence && { evidence: proposal.evidence }),
            },
            proposal.idea,
            proposal,
          )
        : inspect({}),
    guardOpening,
    cancelOpening: () => {
      generation.current++;
      // Close can run before React has painted the pending state.
      if (!active) parse.reset();
    },
    submit: async (input: string, previous?: string) => {
      if (!live?.origin || (!live.sceneContext?.evidence && !fieldQuestion(input, live)))
        return false;
      if (blocked || pending) return true;
      const current = guardOpening();
      const intent = await interpret(input, previous ? { idea: previous, intent: {} } : undefined);
      if (!current()) return true;
      if (!intent) return false;
      inspect(intent, input, undefined, previous);
      return true;
    },
    sheet: active && {
      ...active,
      undoReview:
        active.undo?.length && !prior && !blocked && !pending && active.version === live?.version
          ? () => {
              const old = active.undo!.at(-1)!;
              setSheet((current) =>
                current === active
                  ? { ...old, edit: active.edit + 1, undo: active.undo!.slice(0, -1) }
                  : current,
              );
            }
          : undefined,
      // Update the reviewed plan itself. Edits, undo and a previewed Move
      // all read this snapshot, and only explicit confirmation can spend it.
      expand: (expanded: NonNullable<Sheet["expanded"]>) => {
        if (pending || blocked || prior || active.version !== live?.version) return;
        setSheet((current) => (current === active ? { ...active, expanded } : current));
      },
      selectDelay: (
        selection: Pick<
          NonNullable<DispatchIdea["field"]>,
          "listener" | "approach" | "holdPosition"
        >,
      ) => {
        const field = active.intent.field;
        if (!field || pending || blocked || prior || active.version !== live?.version) return;
        const next = { ...field, ...selection };
        if (selection.listener) {
          next.scope = "individual";
          if (next.terms) next.terms = { ...next.terms, recipient: selection.listener };
        }
        const roster = sceneRoster(live);
        const aligned = alignSelection(field, next, {
          people: roster.people.map((p) => p.name),
          opponents: roster.opponents.map((p) => p.name),
        });
        setSheet((current) =>
          current === active
            ? {
                ...active,
                ...(selection.holdPosition !== undefined && { expanded: "delay" as const }),
                intent: { ...active.intent, field: aligned },
                undo: snapshot(active),
              }
            : current,
        );
      },
      // Only Back from this preview may reinstate the discussion. Escape,
      // a new submission, and encounter changes retire the return path.
      suspendRelay: (opened: DecoyPlan) => {
        const current = guardOpening();
        const layout = live?.sceneContext?.evacuation;
        const original = active.intent.field;
        setSheet(null);
        return (selection: DecoyPlan | null) => {
          if (!current() || !original || !layout) return;
          let restored = active;
          if (
            selection &&
            (selection.target !== opened.target || selection.skillId !== opened.skillId)
          ) {
            const destination = pickupAt(layout, selection.target).label;
            const field = alignSelection(original, {
              ...original,
              destination,
              relayMethod: selection.skillId,
              ...(original.terms && { terms: { ...original.terms, place: destination } }),
            });
            if (selection.skillId !== opened.skillId) {
              delete field.method;
              delete field.approach;
            }
            restored = {
              ...active,
              undo: snapshot(active),
              edit: active.edit + 1,
              intent: { ...active.intent, field },
            };
          }
          setSheet((other) => other ?? restored);
        };
      },
      walkUp: (label: string) => {
        if (!live || live.version !== active.version || pending || blocked || !active.intent.field)
          return;
        setWalkUp({ sheet: active, label, round: live.state.round });
        setSheet(null);
      },
      showAlternative: (plan: DispatchPlan | { field: NonNullable<DispatchIdea["field"]> }) => {
        if (
          !live ||
          (!("field" in plan) && !live.sceneContext?.evidence) ||
          active.version !== live.version ||
          pending ||
          blocked ||
          prior
        )
          return;
        setSheet((current) =>
          current === active
            ? {
                ...active,
                expanded: undefined,
                edit: active.edit + 1,
                intent:
                  "field" in plan || !active.intent.field?.limit
                    ? plan
                    : { ...plan, limit: active.intent.field.limit },
                pinned: false,
                undo: snapshot(active),
              }
            : current,
        );
      },
      retry: prior?.request.payload,
      stale: active.version !== live?.version || resolve.error instanceof EncounterChangedError,
      close: () => {
        // A reply can arrive after Escape. The identity check below
        // discards it, and resetting the observer unlocks the board.
        if (!resolve.isPending) {
          if (parse.isPending) parse.reset();
          setSheet(null);
        }
      },
      reply: async (
        answer: string,
        choices: Pick<OfficeDraft, "selected" | "followUp" | "offers" | "otherOptions"> = {},
      ) => {
        if (
          !answer.trim() ||
          pending ||
          blocked ||
          prior ||
          active.version !== live?.version ||
          resolve.error instanceof EncounterChangedError
        )
          return;
        const draft: OfficeDraft = {
          idea: active.idea,
          history: active.history?.slice(active.contextStart) ?? [],
          intent: active.intent,
          ...choices,
        };
        const intent = await interpret(answer, draft);
        if (!intent) return;
        setSheet((current) =>
          current === active
            ? {
                ...active,
                expanded: undefined,
                edit: active.edit + 1,
                intent,
                undo: snapshot(active, choices.selected, choices.followUp),
                before: draftFocus(draft, witness)?.plan,
                pinned: false,
                history: [...(active.history ?? []), active.idea],
                contextStart: reviewControl(answer)
                  ? (active.history?.length ?? 0) + 1
                  : (active.contextStart ?? 0),
                idea: answer.trim(),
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
                expanded: undefined,
                edit: active.edit + 1,
                undo: snapshot(active),
                before: undefined,
                history: active.idea ? [...(active.history ?? []), active.idea] : [],
                contextStart: active.idea ? (active.history?.length ?? 0) + 1 : 0,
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
          setProposal(
            next.length
              ? {
                  id: active.id,
                  next,
                  idea: active.idea,
                  history: active.history ?? [],
                  contextStart: active.contextStart ?? 0,
                  ...(active.intent.limit && { limit: active.intent.limit }),
                  evidence:
                    next[0]?.move === active.intent.move ||
                    active.intent.advice?.choices.some((c) => c.move === next[0]?.move)
                      ? active.intent.evidence
                      : undefined,
                  pitch:
                    next[0]?.move === active.intent.move ||
                    active.intent.advice?.choices.some((c) => c.move === next[0]?.move)
                      ? active.intent.pitch
                      : undefined,
                }
              : null,
          );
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
            history: active.history ?? [],
            contextStart: active.contextStart ?? 0,
          },
        );
      },
    },
  };
}
