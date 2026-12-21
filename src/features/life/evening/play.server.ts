import {
  readEvening,
  commitEvening,
  commitEveningFight,
  readEveningFight,
  readRoller,
  recoverEvening,
} from "@/lib/backend/evening.server";
import { openFight, fightReport } from "./fight.server";
import { answerChoice, eveningSession, resolveEvening } from "./session";
import { liveEveningGM } from "./model.server";
import type { EveningCommand, EveningView } from "./types";

type Request = {
  campaignId: string;
  requestId: string;
  attempt?: number | undefined;
  command: EveningCommand;
  version?: string | undefined;
  text?: string | undefined;
};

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

// The authenticated user and the RPC owner check are both required.
export async function playEvening(
  userId: string,
  data: Request,
  key: string | undefined,
): Promise<EveningView> {
  const { campaignId, command, requestId, attempt = 0 } = data;
  if (command === "recover") {
    const { snapshot, ...recovery } = await recoverEvening(userId, campaignId, requestId, attempt);
    const restored = await withFight(campaignId, snapshot);
    return { ...eveningSession(restored).view, recovery };
  }
  const read = async () => withFight(campaignId, await readEvening(userId, campaignId));
  const snapshot = await read();
  const { view } = eveningSession(snapshot);
  if (command === "load" || snapshot.requestId === requestId) return view;
  if (view.version !== data.version) throw Error("This evening has moved on. Refresh first.");
  if (command === "say" && !data.text) throw Error("Your turn is empty.");
  const gm = liveEveningGM(userId, key);
  const dice = { roller: () => readRoller(userId, campaignId) };
  const { fight, ...turn } =
    command === "say"
      ? await resolveEvening(snapshot, gm, data.text!, undefined, dice)
      : await answerChoice(snapshot, gm, command === "nod", undefined, dice);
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
    const { action, reply, minutes, cost } = turn.state.history.at(-1)!;
    return { ...view, fight: { action, reply, minutes, cost } };
  }
  await commitEvening(userId, campaignId, snapshot, { requestId, attempt, ...turn });
  return eveningSession(await read()).view;
}
