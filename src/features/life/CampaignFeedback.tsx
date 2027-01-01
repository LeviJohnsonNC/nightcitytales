import { useId, useRef, useState, type FormEvent } from "react";
import { campaignLog, formatCampaignLog } from "@/features/campaign/campaignLog";
import { submitCampaignFeedback } from "@/lib/backend";
import { gameRevision } from "@/lib/gameRevision";
import type { LogRow } from "@/lib/backend/logPages";

type Context = { campaignId: string; day: number; place: string | null; events: readonly LogRow[] };

function capture({ campaignId, day, place, events }: Context) {
  const entry = campaignLog(
    events.filter((row) => row.campaign_id === campaignId).sort((a, b) => a.seq - b.seq),
    { last: 1 },
  )[0];
  const excerpt = entry ? formatCampaignLog([entry]) : undefined;
  return {
    campaignId,
    day,
    place,
    interactionSeq: entry?.seq,
    // Leave room for an explicit truncation marker within the storage limit.
    excerpt:
      excerpt && excerpt.length > 6000
        ? Array.from(excerpt).slice(0, 5980).join("").trimEnd() + "\n[Excerpt shortened]"
        : excerpt,
  };
}

export function CampaignFeedback(context: Context) {
  const fieldId = useId();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<ReturnType<typeof capture>>();
  const [message, setMessage] = useState("");
  const [include, setInclude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const submissionId = useRef<string | undefined>(undefined);
  const sending = useRef(false);

  function toggle() {
    if (!open && !message && !include && !submissionId.current) setSnapshot(capture(context));
    setOpen(!open);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!snapshot || !message.trim() || sending.current) return;
    sending.current = true;
    setBusy(true);
    setStatus("");
    const { excerpt, ...metadata } = snapshot;
    try {
      submissionId.current ??= crypto.randomUUID();
      await submitCampaignFeedback({
        ...metadata,
        submissionId: submissionId.current,
        message: message.trim(),
        revision: gameRevision,
        interactionExcerpt: include ? excerpt : undefined,
      });
      submissionId.current = undefined;
      setMessage("");
      setInclude(false);
      setSnapshot(undefined);
      setOpen(false);
      setStatus("Feedback sent.");
    } catch {
      setStatus("Couldn’t send feedback. Your note is still here.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function edited() {
    submissionId.current = undefined;
    setStatus("");
  }

  return (
    <section className="my-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={formId}
        onClick={toggle}
        disabled={busy}
        className="min-h-11 text-sm text-muted-foreground underline underline-offset-4"
      >
        Send feedback
      </button>
      <form id={formId} hidden={!open} onSubmit={send} className="space-y-3">
        <label htmlFor={fieldId} className="block text-sm">
          What worked well, or what got in your way?
        </label>
        <textarea
          id={fieldId}
          className="w-full rounded border bg-background p-2 text-base"
          rows={3}
          required
          maxLength={2000}
          value={message}
          disabled={busy}
          onChange={(event) => {
            edited();
            setMessage(event.target.value);
          }}
        />
        <p className="text-sm text-muted-foreground">
          Your note goes to the game developer with the in-game day, location, game version and a
          reference to the latest saved interaction, if available.
        </p>
        {snapshot?.excerpt && (
          <>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={include}
                disabled={busy}
                onChange={(event) => {
                  edited();
                  setInclude(event.target.checked);
                }}
              />
              Include last interaction
            </label>
            {include && (
              <pre
                aria-label="Interaction to be shared"
                tabIndex={0}
                className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border p-2 text-xs"
              >
                {snapshot.excerpt}
              </pre>
            )}
          </>
        )}
        <button
          type="submit"
          disabled={busy || !message.trim()}
          className="min-h-11 rounded border px-3 text-sm disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </form>
      <p role="status" className="text-sm">
        {status}
      </p>
    </section>
  );
}
