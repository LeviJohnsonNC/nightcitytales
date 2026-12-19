import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { formatDuration, type GameClock } from "@/engine";
import { formatMoney } from "@/features/status/statusModel";
import { CityTurns } from "../CityTurns";
import { LifeComposer } from "../LifeComposer";
import { SceneHero } from "../SceneHero";
import { sceneArt } from "../sceneArt";
import { eveningTurnFn } from "./eveningTurn.server";
import type { EveningCommand as Command, EveningView } from "./types";
import "./evening.css";

type Props = {
  campaignId: string;
  locationKey: string;
  clock: GameClock;
  blocked: boolean;
  onBusy: (busy: boolean) => void;
  onClose: () => void;
};

const MAX_TEXT = 800;

export function EveningScene({ campaignId, locationKey, clock, blocked, onBusy, onClose }: Props) {
  const client = useQueryClient();
  const venue = sceneArt(locationKey).title;
  const [view, setView] = useState<EveningView>();
  const [draft, setDraft] = useState("");
  const [proposal, setProposal] = useState("");
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState<Command | null>(null);
  const scene = useRef<HTMLElement>(null);
  const active = useRef<string | null>(null);
  const retry = useRef<{ input: string; requestId: string } | null>(null);

  // Keep private exchanges out of the query cache. Only a saved turn changes
  // the clock and wallet. A retry of the same turn uses its original id.
  const run = useCallback(
    async (command: Command, current?: EveningView, text = "") => {
      if (active.current) return;
      const input = {
        campaignId,
        command,
        ...(current && { version: current.version }),
        ...(command === "say" && { text }),
        ...(current?.pending && { draft: current.pending.token }),
      };
      const signature = JSON.stringify(input);
      const requestId =
        retry.current?.input === signature ? retry.current.requestId : crypto.randomUUID();
      active.current = requestId;
      setFailed(false);
      setSending(command);
      onBusy(command !== "load");
      try {
        const next = await eveningTurnFn({ data: { ...input, requestId } });
        // Another tab may have moved this character while this one was asleep.
        // Never show a different room under the previous location's heading.
        const moved = next.venue !== venue;
        if (moved || (command !== "load" && !next.pending) || retry.current) {
          await Promise.all(
            ["life", "play", "campaign-phase", "scene"].map((key) =>
              client.invalidateQueries({ queryKey: [key, campaignId] }),
            ),
          );
        }
        if (active.current !== requestId) return;
        if (moved) throw new Error();
        retry.current = null;
        setView(next);
        setProposal(next.pending ? text : "");
        if (command !== "load") setDraft("");
      } catch {
        if (active.current !== requestId) return;
        retry.current = { input: signature, requestId };
        setFailed(true);
      } finally {
        if (active.current === requestId) {
          active.current = null;
          setSending(null);
          onBusy(false);
        }
      }
    },
    [campaignId, client, onBusy, venue],
  );

  useEffect(() => {
    scene.current?.focus();
    void run("load");
    return () => {
      active.current = null;
      onBusy(false);
    };
  }, [run, onBusy]);

  const busy = !!sending || blocked;
  const feedback = (
    <>
      {failed && (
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
      {view ? (
        <EveningPanel
          view={view}
          draft={draft}
          proposal={proposal}
          busy={busy}
          feedback={feedback}
          onDraft={setDraft}
          onSay={() => void run("say", view, draft.trim())}
          onConfirm={() => void run("confirm", view)}
          onChoice={(decision) => void run(decision, view)}
          onCancel={() => {
            const { pending: _, ...saved } = view;
            setView(saved);
            setProposal("");
            setFailed(false);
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
  const { pending, held, history, choice } = view;
  const latest = history.at(-1);
  const earlier = history.slice(-6, -1);
  return (
    <>
      <article className="life-passage" aria-label={view.venue}>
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
