import { backendClient } from "./client";

type Feedback = {
  campaignId: string;
  submissionId: string;
  message: string;
  day: number;
  place: string | null;
  revision: string | undefined;
  interactionSeq: number | undefined;
  interactionExcerpt: string | undefined;
};

export async function submitCampaignFeedback(feedback: Feedback) {
  const { error } = await backendClient.rpc("submit_campaign_feedback", {
    p_campaign_id: feedback.campaignId,
    p_submission_id: feedback.submissionId,
    p_message: feedback.message,
    p_game_day: feedback.day,
    ...(feedback.place != null && { p_place_key: feedback.place }),
    ...(feedback.revision != null && { p_game_revision: feedback.revision }),
    ...(feedback.interactionSeq != null && { p_interaction_seq: feedback.interactionSeq }),
    ...(feedback.interactionExcerpt != null && {
      p_interaction_excerpt: feedback.interactionExcerpt,
    }),
  });
  if (error) throw error;
}
