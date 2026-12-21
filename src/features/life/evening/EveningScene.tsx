import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { formatDuration, type GameClock } from "@/engine";
import { formatMoney } from "@/features/status/statusModel";
import { CityTurns } from "../CityTurns";
import { LifeComposer } from "../LifeComposer";
import { SceneHero } from "../SceneHero";
import { sceneArt } from "../sceneArt";
import { openingTurns } from "@/features/play/combatOps";
import { eveningTurnFn } from "./eveningTurn.server";
import type { EveningCommand as Command, EveningView } from "./types";
import "./evening.css";

export type EveningActivity = "idle" | "sending" | "uncertain";

type Props = {
  campaignId: string;
  locationKey: string;
  clock: GameClock;
  blocked: boolean;
  onActivity: (state: EveningActivity) => void;
  onClose: () => void;
};

const MAX_TEXT = 800;

type Attempt = { requestId: string; attempt: number };
type Submission = Attempt & { signature: string };

// Survive a tab reload without putting the draft, token or dialogue in storage.
function interrupted(key: string): Submission | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      typeof saved?.requestId === "string" &&
      /^[0-9a-f-]{36}$/.test(saved.requestId) &&
      Number.isSafeInteger(saved.attempt) &&
      saved.attempt >= 0
    )
      return { requestId: saved.requestId, attempt: saved.attempt, signature: "" };
  } catch {
    // Storage can be unavailable. The mounted scene still keeps its own request.
  }
  return null;
}

function remember(key: string, request: Attempt | null) {
  try {
    if (request) {
      const { requestId, attempt } = request;
      sessionStorage.setItem(key, JSON.stringify({ requestId, attempt }));
    } else sessionStorage.removeItem(key);
  } catch {
    // Never retry a write just because storage failed.
  }
}

// The preference is local to this campaign and browser. Server access
// is checked on every command, including a reload of a remembered choice.
function wantsPreview(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
function rememberPreview(key: string, enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // Private browsing may restrict storage. The open view still works.
  }
}

export function EveningScene({
  campaignId,
  locationKey,
  clock,
  blocked,
  onActivity,
  onClose,
}: Props) {
  const client = useQueryClient();
  const venue = sceneArt(locationKey).title;
  const [view, setView] = useState<EveningView>();
  const [draft, setDraft] = useState("");
  const [proposal, setProposal] = useState("");
  const [failure, setFailure] = useState<"load" | "uncertain" | null>(null);
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState<Command | null>(null);
  const scene = useRef<HTMLElement>(null);
  const active = useRef<symbol | null>(null);
  const retry = useRef<Submission | null>(null);
  const preferenceKey = `nct:evening-preview:${campaignId}`;
  const storageKey = `nct:evening-check:${campaignId}:${locationKey}`;

  const run = useCallback(
    async (
      command: Command,
      current?: EveningView,
      text = "",
      preview = current ? current.reader === "expressive" : wantsPreview(preferenceKey),
    ) => {
      if (active.current) return;
      const recovering = command === "recover";
      const write = command !== "load" && !recovering;
      const previous = retry.current;
      if (recovering && !previous) return;
      const input = {
        campaignId,
        command,
        preview,
        ...(write && current && { version: current.version }),
        ...(command === "say" && { text }),
        ...(write && current?.pending && { draft: current.pending.token }),
      };
      const signature = JSON.stringify(input);
      const request =
        previous && (recovering || previous.signature === signature)
          ? previous
          : { signature, requestId: crypto.randomUUID(), attempt: 0 };
      if (write) {
        retry.current = request;
        remember(storageKey, request);
      }
      const operation = Symbol();
      active.current = operation;
      setSending(command);
      setNotice("");
      onActivity(recovering ? "uncertain" : write ? "sending" : "idle");
      let locked = false;
      const refresh = () =>
        Promise.all(
          ["life", "play", "campaign-phase", "scene"].map((key) =>
            client.invalidateQueries({ queryKey: [key, campaignId] }, { throwOnError: true }),
          ),
        );
      try {
        const { recovery, ...next } = await eveningTurnFn({
          data: { ...input, requestId: request.requestId, attempt: request.attempt },
        });
        if (active.current !== operation) return;
        if (next.fight) {
          // Saved, and initiative is rolled. Whoever beat the player acts now, so
          // the board opens on the player's own choice. If this is interrupted
          // the board itself offers to continue from the same saved order.
          retry.current = null;
          remember(storageKey, null);
          setDraft("");
          await openingTurns(campaignId).catch(() => undefined);
          await refresh().catch(() => undefined);
          return;
        }
        const moved = next.venue !== venue;
        if (moved || recovering || (write && !next.pending)) await refresh();
        if (active.current !== operation) return;
        if (moved || (recovering && !recovery)) throw Error("Refresh the campaign.");
        // A missing receipt is conclusive only after the server has disabled
        // this attempt. Reuse the signed preview only on its original version.
        const unchanged = current && next.version === current.version;
        // A revoked preview must never send its pending words in ordinary mode.
        const sameReader = current?.reader === next.reader;
        const restore = recovery && !recovery.saved && unchanged && sameReader;
        if (command === "load" || recovering)
          rememberPreview(preferenceKey, next.reader === "expressive");
        retry.current = restore ? { ...request, attempt: recovery.retry } : null;
        if (write || recovering) remember(storageKey, null);
        setFailure(null);
        if (restore && current?.pending) {
          setView({ ...next, pending: current.pending });
        } else {
          setView(next);
          setProposal(next.pending ? text : "");
        }
        if (recovery) {
          setNotice(
            recovery.saved
              ? "Your turn was saved."
              : current && !unchanged
                ? "Your turn wasn’t saved. The scene changed. Review your words before acting."
                : "Your turn wasn’t saved. You can try again.",
          );
          if (recovery.saved) setDraft("");
          else if (!unchanged) setDraft((draft) => draft || text);
        } else if (write) setDraft("");
      } catch {
        if (active.current !== operation) return;
        locked = command !== "load";
        setFailure(locked ? "uncertain" : "load");
        // An encounter or phase change may have closed the evening entirely.
        if (recovering) await refresh().catch(() => undefined);
      } finally {
        if (active.current === operation) {
          active.current = null;
          setSending(null);
          onActivity(locked ? "uncertain" : "idle");
        }
      }
    },
    [campaignId, client, onActivity, storageKey, venue, preferenceKey],
  );

  useEffect(() => {
    scene.current?.focus();
    retry.current = interrupted(storageKey);
    void run(retry.current ? "recover" : "load");
    return () => {
      active.current = null;
      onActivity("idle");
    };
  }, [run, onActivity, storageKey]);

  // Never leave a stale proposal, offer, clock or composer beside an
  // unknown write outcome. Checking reads the receipt without acting.
  if (failure === "uncertain" || sending === "recover")
    return (
      <section className="life-evening" aria-label="Evening" ref={scene} tabIndex={-1}>
        <p className="life-error" role="alert">
          {sending
            ? "Checking your saved turn…"
            : "We couldn’t verify whether your turn was saved. Check before acting again."}
        </p>
        <button
          type="button"
          className="life-act"
          disabled={!!sending}
          onClick={() => void run("recover", view, proposal)}
        >
          Check saved turn
        </button>
      </section>
    );

  const busy = !!sending || blocked;
  const feedback = (
    <>
      {failure === "load" && (
        <p role="alert" className="life-error">
          Couldn’t read the room.{" "}
          <button type="button" className="life-link" onClick={() => void run("load")}>
            Refresh the scene
          </button>
        </p>
      )}
      <CityTurns
        locationKey={locationKey}
        minute={clock.minute}
        seed={view?.history.length ?? 0}
        message={sending ? "Waiting for the room." : undefined}
        action={sending === "say" ? draft : undefined}
      />
    </>
  );

  return (
    <section className="life-evening" aria-label="Evening" ref={scene} tabIndex={-1}>
      <SceneHero locationKey={locationKey} clock={clock} />
      <div className="life-presence">
        {view ? <h2>{view.area}</h2> : <span />}
        <button
          type="button"
          className="life-link"
          onClick={onClose}
          disabled={sending !== null && sending !== "load"}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Life
        </button>
      </div>
      {view?.canPreview && (
        <div className="evening-preview">
          <button
            type="button"
            role="switch"
            aria-label="Experimental GM"
            aria-checked={view.reader === "expressive"}
            disabled={busy || !!view.pending || !!draft.trim()}
            onClick={() => void run("load", view, "", view.reader !== "expressive")}
          >
            <span className="evening-toggle" aria-hidden="true" />
            Experimental GM
            <strong>{view.reader === "expressive" ? "On" : "Off"}</strong>
          </button>
          <span>
            {view.pending || draft.trim()
              ? "Finish or cancel this turn to switch."
              : view.reader === "expressive"
                ? "Freeform activities and dialogue. Changes count in this campaign."
                : "Try freeform activities in this campaign’s evenings."}
          </span>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {view ? (
        <EveningPanel
          view={view}
          draft={draft}
          proposal={proposal}
          busy={busy}
          feedback={feedback}
          onDraft={(value) => {
            setNotice("");
            setDraft(value);
          }}
          onSay={() => void run("say", view, draft.trim())}
          onConfirm={() => void run("confirm", view)}
          onChoice={(decision) => void run(decision, view)}
          onCancel={() => {
            const { pending: _, ...saved } = view;
            setView(saved);
            setProposal("");
            setNotice("");
            retry.current = null;
            document.getElementById("life-intent")?.focus();
          }}
        />
      ) : (
        feedback
      )}
    </section>
  );
}

function Exchange({ turn }: { turn: EveningView["history"][number] }) {
  return (
    <div className="evening-exchange">
      <p className="evening-intent">{turn.action}</p>
      <p>{turn.reply}</p>
      <p className="evening-receipt">
        {turn.minutes ? formatDuration(turn.minutes) : "No time passed"}
        {turn.cost > 0 && <> · −{formatMoney(turn.cost)}</>}
      </p>
    </div>
  );
}

export function EveningPanel({
  view,
  draft,
  proposal,
  busy,
  feedback,
  onDraft,
  onSay,
  onConfirm,
  onChoice,
  onCancel,
}: {
  view: EveningView;
  draft: string;
  proposal: string;
  busy: boolean;
  feedback: ReactNode;
  onDraft: (value: string) => void;
  onSay: () => void;
  onConfirm: () => void;
  onChoice: (decision: "nod" | "decline") => void;
  onCancel: () => void;
}) {
  const { pending, held, history, choice, menu } = view;
  const latest = history.at(-1);
  const earlier = history.slice(-6, -1);
  return (
    <>
      <article className="life-passage" aria-label={view.venue} data-evening-reader={view.reader}>
        <p>{view.description}</p>
        <ul className="evening-people">
          {view.people.map(({ name, appearance }) => (
            <li key={name}>
              <strong>{name}</strong> {appearance}
            </li>
          ))}
        </ul>
        {!choice &&
          view.offer &&
          !latest?.reply.includes(view.offer) &&
          !pending?.reply.includes(view.offer) && <p className="evening-held">{view.offer}</p>}
        {!!menu?.length && (
          <p className="evening-held">
            Prices · {menu.map((i) => `${i.name} ${formatMoney(i.price)}`).join(" · ")}
          </p>
        )}
        {held.length > 0 && <p className="evening-held">On hand · {held.join(" · ")}</p>}
        {earlier.length > 0 && (
          <details>
            <summary>Earlier here</summary>
            {earlier.map((turn, index) => (
              <Exchange key={index} turn={turn} />
            ))}
          </details>
        )}
        <div aria-live="polite" aria-atomic="true">
          {latest && <Exchange turn={latest} />}
        </div>
        {choice && view.offer && !pending && (
          <div className="evening-choice" role="group" aria-label="Respond to the offer">
            {!latest?.reply.includes(view.offer) && <p>{view.offer}</p>}
            <p className="evening-receipt">
              Reply with a gesture ·{" "}
              {choice.minutes ? formatDuration(choice.minutes) : "No time passes"}
              {!!choice.cost && <> · Costs {formatMoney(choice.cost)}</>}
              {choice.observers.length > 0 && <> · In sight of {choice.observers.join(", ")}</>}
            </p>
            {draft.length ? (
              <p>Send or clear your words to reply with a gesture.</p>
            ) : (
              <div className="evening-decision">
                <button
                  className="life-act"
                  type="button"
                  disabled={busy}
                  onClick={() => onChoice("nod")}
                >
                  {choice.accept}
                  {!!choice.cost && <> · {formatMoney(choice.cost)}</>}
                </button>
                <button
                  className="life-link"
                  type="button"
                  disabled={busy}
                  onClick={() => onChoice("decline")}
                >
                  Decline
                </button>
              </div>
            )}
          </div>
        )}
      </article>
      <div className="life-turn-area">
        <div aria-live="polite">
          {pending && (
            <div className="evening-proposal">
              <p className="evening-private">
                {pending.confirm ? "Review before confirming" : "Nothing committed"}
              </p>
              <p className="evening-intent">{proposal}</p>
              <p>{pending.reply}</p>
              <div className="evening-decision">
                {pending.confirm &&
                  (draft.length > 0 ? (
                    <p>Send your changes or clear the text to confirm.</p>
                  ) : (
                    <button
                      type="button"
                      id="evening-confirm"
                      className="life-act"
                      disabled={busy}
                      onClick={onConfirm}
                    >
                      {pending.confirm}
                    </button>
                  ))}
                <button type="button" className="life-link" disabled={busy} onClick={onCancel}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
        {feedback}
        {draft.length > MAX_TEXT && (
          <p className="life-error" role="alert">
            Keep it to {MAX_TEXT} characters or less.
          </p>
        )}
        <LifeComposer
          draft={draft}
          onDraft={onDraft}
          busy={busy}
          suggestions={null}
          onAct={() => {
            if (draft.length <= MAX_TEXT) onSay();
          }}
        />
      </div>
    </>
  );
}
