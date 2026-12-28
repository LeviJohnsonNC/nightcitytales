/** Letting go of somebody who is still on one of the jobs the game used to have.
 *
 * There is no screen for those any more and nobody to run them, so the job falls through the
 * moment the campaign is opened: any fight on it is over, they are back in Life where they
 * stood, and one line says why. Whatever it had already cost or paid stays as it was. */
import { BATTLEFIELD_PLAYTEST, DEFAULT_START, phaseOf } from "@/engine";
import {
  appendCampaignEvent,
  setCampaignPhase,
  updateCampaign,
  updateEncounter,
  type CampaignScreenRow,
} from "@/lib/backend";
import { isOpenRun } from "./lifeJob";

export const FELL_THROUGH =
  "The job falls through. Word comes down the line that the client has pulled it: no hard feelings, and no fee. Whatever you were in the middle of is somebody else's problem now, and you're free for other work.";

/** Whether the job they are on is one nobody runs. The fight the test page starts is not a
 * job, and is left alone until it is over. */
export const onOldJob = (row: CampaignScreenRow) =>
  row.status === "active" &&
  phaseOf(row.phase) === "job" &&
  !(row.current_mission_id === BATTLEFIELD_PLAYTEST.id && row.encounters.length > 0) &&
  !isOpenRun({ campaign: row, missions: row.mission_progress });

/** The row as it stands afterwards. */
export async function letGoOfOldJob(
  id: string,
  row: CampaignScreenRow,
): Promise<CampaignScreenRow> {
  if (!onOldJob(row)) return row;
  for (const fight of row.encounters) await updateEncounter(fight.id, { status: "resolved" });
  // The line first: a failure after it leaves them on the job, and the next look finishes it.
  if (row.current_mission_id !== BATTLEFIELD_PLAYTEST.id)
    await appendCampaignEvent({
      campaign_id: id,
      type: "life_narration",
      summary: FELL_THROUGH,
      data: { at: row.location_key ?? DEFAULT_START, actions: [] },
    });
  await updateCampaign(id, { current_mission_id: null, ip_awarded: null });
  await setCampaignPhase(id, "life");
  return { ...row, phase: "life", current_mission_id: null, encounters: [] };
}
