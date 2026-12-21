import {
  readEvening,
  commitEvening,
  commitEveningFight,
  readEveningFight,
  recoverEvening,
} from "@/lib/backend/evening.server";
import { openFight, fightReport } from "./fight.server";
import { respondToOffer, eveningSession, resolveEvening, type Pending } from "./session";
import { liveEveningGM } from "./model.server";
import type { EveningCommand, EveningView } from "./types";

type Request = {
  campaignId: string;
  requestId: string;
  attempt?: number | undefined;
  command: EveningCommand;
  version?: string | undefined;
  draft?: string | undefined;
  text?: string | undefined;
};

// The authenticated user and the RPC owner check are both required.
// A local preference can request this reader, never authorize it.
export function previewAccess(userId: string, command: EveningCommand, requested = false) {
  const allowed = process.env["EVENING_PREVIEW_USER_ID"]?.trim().toLowerCase();
  // "*" opens the reader to every signed-in player; campaign ownership still applies.
  const canPreview = !!allowed && (allowed === "*" || allowed === userId.toLowerCase());
  if (requested && !canPreview && command !== "load" && command !== "recover")
    throw Error("The experimental GM is no longer available. Refresh the evening.");
  return { canPreview, enhanced: canPreview && requested };
}

const encoder = new TextEncoder();
function bytes(text: string) {
  return encoder.encode(text);
}
async function signingKey() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw Error("Evening service unavailable.");
  return crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}
// An editable proposal carries no authority beyond this campaign, receipt
// version and session of play. The server re-prices even a valid proposal.
export async function sealDraft(scope: string, pending: Pending) {
  const value = JSON.stringify({ until: Date.now() + 15 * 60_000, pending });
  const mac = await crypto.subtle.sign(
    "HMAC",
    await signingKey(),
    bytes("evening-v1/" + scope + "/" + value),
  );
  return btoa(String.fromCharCode(...new Uint8Array(mac))) + "." + value;
}
export async function openDraft(scope: string, token: string): Promise<Pending> {
  const i = token.indexOf(".");
  const value = token.slice(i + 1);
  if (
    i !== 44 ||
    !(await crypto.subtle.verify(
      "HMAC",
      await signingKey(),
      Uint8Array.from(atob(token.slice(0, i)), (s) => s.charCodeAt(0)),
      bytes("evening-v1/" + scope + "/" + value),
    ))
  )
    throw Error("Refresh the scene to continue.");
  const { until, pending } = JSON.parse(value);
  if (until <= Date.now()) throw Error("The offer expired. Ask again.");
  return pending;
}
/** A saved evening that opened a fight is only complete with its receipt. */
async function withFight<T extends { state: unknown }>(campaignId: string, snapshot: T) {
  const tension = (snapshot.state as { tension?: { stage?: unknown; fight?: unknown } } | null)
    ?.tension;
  const fight =
    tension?.stage === "fight" && typeof tension.fight === "string"
      ? await readEveningFight(campaignId, tension.fight)
      : null;
  return { ...snapshot, seed: campaignId, fight: fight && fightReport(fight) };
}

export async function playEvening(
  userId: string,
  data: Request,
  key: string | undefined,
  enhanced = false,
): Promise<EveningView> {
  const { campaignId, command, requestId, attempt = 0 } = data;
  if (command === "recover") {
    const { snapshot, ...recovery } = await recoverEvening(userId, campaignId, requestId, attempt);
    const restored = await withFight(campaignId, snapshot);
    return { ...eveningSession(restored, undefined, enhanced).view, recovery };
  }
  const read = async () => withFight(campaignId, await readEvening(userId, campaignId));
  const snapshot = await read();
  const { view } = eveningSession(snapshot, undefined, enhanced);
  if (command === "load" || snapshot.requestId === requestId) return view;
  if (view.version !== data.version) throw Error("This evening has moved on. Refresh first.");

  const scope = [userId, campaignId, view.version, enhanced ? "expressive" : "ordinary"].join("/");
  const prior = data.draft ? await openDraft(scope, data.draft) : null;
  if (command === "confirm" && (!prior?.confirm || data.text)) throw Error("Nothing to confirm.");
  if (command === "say" && !data.text) throw Error("Your turn is empty.");
  const direct = command === "nod" || command === "decline";
  if (direct && (data.draft !== undefined || data.text !== undefined))
    throw Error("Finish editing first.");
  const outcome = direct
    ? respondToOffer(snapshot, command === "nod", undefined, enhanced)
    : await resolveEvening(
        snapshot,
        liveEveningGM(userId, key, enhanced),
        command === "confirm"
          ? { approve: prior! }
          : { text: data.text!, ...(prior ? { prior } : {}) },
      );
  if ("pending" in outcome) {
    if (eveningSession(await read(), undefined, enhanced).view.version !== view.version)
      throw Error("The scene changed. Ask again.");
    const pending = outcome.pending;
    return {
      ...view,
      pending: {
        reply: pending.draft.feedback,
        token: await sealDraft(scope, pending),
        confirm: pending.confirm,
      },
    };
  }
  const { fight, ...turn } = outcome;
  if (fight) {
    // The turn, the scene and initiative are one write. Its guards are the
    // evening's own, so a reply that arrives after travel or another fight
    // changes nothing. The evening cannot be read again until this one ends.
    turn.state.tension!.fight = requestId;
    await commitEveningFight(
      userId,
      campaignId,
      snapshot,
      { requestId, attempt, ...turn },
      await openFight(userId, campaignId, turn.state),
    );
    return { ...view, fight: true };
  }
  await commitEvening(userId, campaignId, snapshot, { requestId, attempt, ...turn });
  return eveningSession(await read(), undefined, enhanced).view;
}
