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
import type { EveningCommand as Command, EveningTurnRow, EveningView } from "./types";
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
  /** The scene that turned into a fight, read before the board takes over. */
  const [leadIn, setLeadIn] = useState<EveningTurnRow | null>(null);
  const [failure, setFailure] = useState<"load" | "uncertain" | null>(null);
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState<Command | null>(null);
  const scene = useRef<HTMLElement>(null);
  const active = useRef<symbol | null>(null);
  const retry = useRef<Submission | null>(null);
  const storageKey = `nct:evening-check:${campaignId}:${locationKey}`;

  const run = useCallback(
    async (command: Command, current?: EveningView, text = ""): Promise<void> => {
      if (active.current) return;
      const recovering = command === "recover";
      const write = command !== "load" && !recovering;
      const previous = retry.current;
      if (recovering && !previous) return;
      const input = {
        campaignId,
        command,
        ...(write && current && { version: current.version }),
        ...(command === "say" && { text }),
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
      let check = false;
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
          // Saved, and initiative is rolled. Let the player read how it came to
          // this. If it is interrupted the board itself offers to continue.
          retry.current = null;
          remember(storageKey, null);
          setDraft("");
          locked = true;
          setLeadIn(next.fight);
          return;
        }
        const moved = next.venue !== venue;
        if (moved || recovering || write) await refresh();
        if (active.current !== operation) return;
        if (moved || (recovering && !recovery)) throw Error("Refresh the campaign.");
        // A missing receipt is conclusive only after the server has disabled
        // this attempt. Resend it only against the scene it was written for.
        const unchanged = current && next.version === current.version;
        const restore = recovery && !recovery.saved && unchanged;
        retry.current = restore ? { ...request, attempt: recovery.retry } : null;
        if (write || recovering) remember(storageKey, null);
        setFailure(null);
        setView(next);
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
        // Usually only the GM failed and nothing was saved. Find out unasked.
        check = write;
        // An encounter or phase change may have closed the evening entirely.
        if (recovering) await refresh().catch(() => undefined);
      } finally {
        if (active.current === operation) {
          active.current = null;
          setSending(null);
          onActivity(locked ? "uncertain" : "idle");
        }
      }
      if (check) await again.current("recover", current, text);
    },
    [campaignId, client, onActivity, storageKey, venue],
  );
  const again = useRef(run);
  useEffect(() => {
    again.current = run;
  }, [run]);

  /** Whoever beat the player to it acts now, so the board opens on their choice. */
  async function enterFight() {
    setSending("load");
    await openingTurns(campaignId).catch(() => undefined);
    await Promise.all(
      ["life", "play", "campaign-phase", "scene"].map((key) =>
        client.invalidateQueries({ queryKey: [key, campaignId] }),
      ),
    ).catch(() => undefined);
    setSending(null);
  }

  useEffect(() => {
    scene.current?.focus();
    retry.current = interrupted(storageKey);
    void run(retry.current ? "recover" : "load");
    return () => {
      active.current = null;
      onActivity("idle");
    };
  }, [run, onActivity, storageKey]);

  if (leadIn)
    return (
      <section className="life-evening" aria-label="Evening" ref={scene} tabIndex={-1}>
        <SceneHero locationKey={locationKey} clock={clock} />
        <article className="life-passage" aria-live="polite">
          <Exchange turn={leadIn} />
        </article>
        <button
          type="button"
          className="life-act evening-fight"
          disabled={!!sending}
          onClick={() => void enterFight()}
        >
          It’s a fight
        </button>
      </section>
    );

  // Never leave a stale offer, clock or composer beside an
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
          onClick={() => void run("recover", view, draft)}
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
      {notice && <p role="status">{notice}</p>}
      {view ? (
        <EveningPanel
          view={view}
          draft={draft}
          busy={busy}
          feedback={feedback}
          onDraft={(value) => {
            setNotice("");
            setDraft(value);
          }}
          onSay={() => void run("say", view, draft.trim())}
          onChoice={(decision) => void run(decision, view)}
        />
      ) : (
        feedback
      )}
    </section>
  );
}

function Exchange({ turn }: { turn: EveningTurnRow }) {
  return (
    <div className="evening-exchange">
      <p className="evening-intent">{turn.action}</p>
      <div className="evening-prose">
        {turn.reply
          .split(/\n{2,}/)
          .filter((paragraph) => paragraph.trim())
          .map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
      </div>
      {turn.rolls?.map((r, index) => (
        <details key={index} className="evening-roll">
          <summary>
            <span aria-hidden="true">◆ </span>
            {r.skill} {r.total} against {r.against} {r.theirs} ·{" "}
            {r.success ? "it works" : "it doesn’t"}
          </summary>
          <p>
            You: {r.formula}
            <br />
            {r.against}: {r.theirFormula}
          </p>
        </details>
      ))}
      <p className="evening-receipt">
        {turn.minutes ? formatDuration(turn.minutes) : "No time passed"}
        {turn.cost > 0 && <> · −{formatMoney(turn.cost)}</>}
      </p>
    </div>
  );
}

function Room({ view }: { view: EveningView }) {
  const { description, people, menu } = view;
  return (
    <>
      <p>{description}</p>
      <ul className="evening-people">
        {people.map(({ name, appearance }) => (
          <li key={name}>
            <strong>{name}</strong> {appearance}
          </li>
        ))}
      </ul>
      {!!menu?.length && (
        <p className="evening-held">
          Prices · {menu.map((i) => `${i.name} ${formatMoney(i.price)}`).join(" · ")}
        </p>
      )}
    </>
  );
}

export function EveningPanel({
  view,
  draft,
  busy,
  feedback,
  onDraft,
  onSay,
  onChoice,
}: {
  view: EveningView;
  draft: string;
  busy: boolean;
  feedback: ReactNode;
  onDraft: (value: string) => void;
  onSay: () => void;
  onChoice: (decision: "nod" | "decline") => void;
}) {
  const { held, history, choice, offer } = view;
  const latest = history.at(-1);
  const earlier = history.slice(-6, -1);
  return (
    <>
      <article className="life-passage" aria-label={view.venue}>
        {/* What just happened leads. The room is only read once, on the way in. */}
        <div aria-live="polite" aria-atomic="true">
          {latest ? <Exchange turn={latest} /> : <Room view={view} />}
        </div>
        {choice && (
          <div
            className="evening-choice"
            role="group"
            aria-label={choice.roll ? "Make the roll" : "Respond to the offer"}
          >
            {offer && !latest?.reply.includes(offer) && <p>{offer}</p>}
            <div className="evening-decision">
              <button
                className="life-act"
                type="button"
                disabled={busy || draft.length > 0}
                onClick={() => onChoice("nod")}
              >
                {choice.accept}
                {choice.chance !== undefined && <> · {choice.chance}%</>}
                {!!choice.cost && <> · {formatMoney(choice.cost)}</>}
              </button>
              <button
                className="life-link"
                type="button"
                disabled={busy || draft.length > 0}
                onClick={() => onChoice("decline")}
              >
                {choice.roll ? "Let it go" : "Decline"}
              </button>
              <p>{choice.roll ? "Or do something else." : "Or answer in your own words."}</p>
            </div>
          </div>
        )}
        {held.length > 0 && <p className="evening-held">On hand · {held.join(" · ")}</p>}
        {latest && (
          <details>
            <summary>The room, who’s here and prices</summary>
            <Room view={view} />
          </details>
        )}
        {earlier.length > 0 && (
          <details>
            <summary>Earlier here</summary>
            {earlier.map((turn, index) => (
              <Exchange key={index} turn={turn} />
            ))}
          </details>
        )}
      </article>
      <div className="life-turn-area">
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
