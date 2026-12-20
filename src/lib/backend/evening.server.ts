import { z } from "zod";
import { readTurnProvenance, turnProvenanceDataIfAny } from "@/engine/ledger";
import type { Json } from "./types";

const snapshot = z.object({
  location: z.string().min(1),
  day: z.number().int(),
  minute: z.number().int(),
  cash: z.number().int(),
  seq: z.number().int().safe(),
  revision: z.number().int().nonnegative(),
  state: z.record(z.unknown()).nullable(),
  requestId: z.string().uuid().nullable(),
});

type EveningSnapshot = Omit<z.infer<typeof snapshot>, "state"> & { state: unknown };

function eveningError(error: { code: string; message: string }) {
  // Only these RPC exceptions are written for the player. Database errors
  // can include query details or the contents of a rejected snapshot.
  return new Error(
    error.code === "PT409" || error.code === "PT422"
      ? error.message
      : "The evening is unavailable. Refresh and try again.",
  );
}

/** userId must come from the server's authenticated session. */
export async function readEvening(userId: string, campaignId: string): Promise<EveningSnapshot> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("read_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
  });
  if (error) throw eveningError(error);
  const parsed = snapshot.safeParse(data);
  if (!parsed.success) throw new Error("The saved evening could not be read.");
  return parsed.data;
}

const recovery = z.discriminatedUnion("saved", [
  z.object({ snapshot, saved: z.literal(true), retry: z.null() }),
  z.object({ snapshot, saved: z.literal(false), retry: z.number().int().positive() }),
]);

/** Check the receipt and retire the interrupted attempt under the writer's lock. */
export async function recoverEvening(
  userId: string,
  campaignId: string,
  requestId: string,
  attempt: number,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("recover_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
    p_request_id: requestId,
    p_attempt: attempt,
  });
  if (error) throw eveningError(error);
  return recovery.parse(data);
}

/** Commit only a turn resolved by the server against its own readEvening result. */
export async function commitEvening(
  userId: string,
  campaignId: string,
  expected: EveningSnapshot,
  turn: {
    requestId: string;
    attempt: number;
    state: unknown;
    minutes: number;
    cost: number;
    summary: string;
    provenance?: unknown;
  },
): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { location, day, minute, cash, seq, revision } = expected;
  const { error } = await supabaseAdmin.rpc("commit_evening", {
    p_user_id: userId,
    p_campaign_id: campaignId,
    p_expected: { location, day, minute, cash, seq, revision },
    p_turn: {
      requestId: turn.requestId,
      attempt: turn.attempt,
      state: turn.state as Json,
      minutes: turn.minutes,
      cost: turn.cost,
      summary: turn.summary,
      provenance: turnProvenanceDataIfAny(readTurnProvenance(turn.provenance)),
    },
  });
  if (error) throw eveningError(error);
}
