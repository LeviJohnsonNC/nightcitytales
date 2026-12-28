/** Calling off a fight this game cannot go on with: one saved on the board it used to have, or
 * on a job it no longer has. Nobody is charged for it and the player is on their feet. */
import { callOffPayload } from "@/features/play/encounterModel";
import { saveEncounter, type CampaignVitals, type FullEncounter } from "@/lib/backend";

/** Ended the way every fight ends, in the one transaction with its receipt: a fight that began
 * from a saved place cannot be ended by changing its status alone (the database refuses). */
export const callOffFight = (
  { encounter }: Pick<FullEncounter, "encounter">,
  vitals: CampaignVitals,
): Promise<void> => saveEncounter(callOffPayload(encounter, vitals));
