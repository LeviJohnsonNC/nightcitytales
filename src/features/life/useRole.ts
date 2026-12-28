/**
 * What a Role Ability has to be told: how a Solo divides their awareness, what a Tech or a
 * Medtech is good at, what a Nomad is driving, who works for an Exec, and what a Media runs.
 *
 * One key of the campaign's `role_state` each, which is what the checks, the trips and the
 * bench read. Null for a Role with nothing to set.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFaction, storyEvidence, type BelievabilityResult, type FactionId } from "@/engine";
import { lastStoryDayFor, publishStory, STORY_EVENT } from "@/features/campaign/publishing";
import {
  combatAwarenessAllocation,
  execTeam,
  liveMotorpool,
  liveRoleAbility,
  makerSpecialties,
  makerSpecialtyBudget,
  medicineDoses,
  medicineSpecialties,
  motorpoolSwapState,
  withAbilityState,
  type TeamMember,
} from "@/features/play/roleAbilityModel";
import {
  listCampaignEventsOfTypes,
  listCampaignTruths,
  updateCampaign,
  type Json,
} from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";

/** The abilities with something to set. The rest are played: the GM and the fight know them. */
const SET_BY_HAND = new Set([
  "combat_awareness",
  "maker",
  "medicine",
  "moto",
  "teamwork",
  "credibility",
]);

export function useRole(bundle: LifeBundle, narrate: (facts: string) => Promise<boolean>) {
  const queryClient = useQueryClient();
  const { campaign, character } = bundle;
  const ability = liveRoleAbility(character);
  const id = ability?.info.abilityId ?? "";
  const invalidate = () =>
    Promise.all(
      ["life", "play", "role-stories"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, campaign.id] }),
      ),
    );

  const save = useMutation({
    mutationFn: (state: Record<string, unknown>) =>
      updateCampaign(campaign.id, { role_state: withAbilityState(campaign, id, state) as Json }),
    onSuccess: invalidate,
  });

  // What a Media has found out, and when they last wrote about each lot of people. Read whole:
  // a story from before the newest rows of the ledger still counts as told.
  const media = useQuery({
    queryKey: ["role-stories", campaign.id],
    enabled: id === "credibility",
    queryFn: async () => {
      const [truths, stories] = await Promise.all([
        listCampaignTruths(campaign.id),
        listCampaignEventsOfTypes(campaign.id, [STORY_EVENT]),
      ]);
      return { days: truths.rows.map((row) => row.discovered_day), stories };
    },
  });
  const publish = useMutation({
    mutationFn: async (input: {
      factionId: FactionId;
      result: BelievabilityResult;
      pieces: number;
    }) => {
      const story = await publishStory({
        campaignId: campaign.id,
        factionId: input.factionId,
        rank: ability?.rank ?? 0,
        believed: input.result.believed,
        day: campaign.day,
        evidencePieces: input.pieces,
      });
      await invalidate();
      const { name } = getFaction(input.factionId);
      await narrate(
        `The player published a story about ${name}, on what they had found out themselves. ` +
          (story.believed
            ? `${story.impact?.audience ?? "People"} believed it: ${story.impact?.impact ?? "something changes"}. ${name} will work out who wrote it.`
            : "Nobody picked it up."),
      );
    },
  });

  if (!ability || !SET_BY_HAND.has(id)) return null;
  return {
    id,
    name: ability.info.abilityName,
    rank: ability.rank,
    busy: save.isPending || publish.isPending,
    error: ((save.error ?? publish.error) as Error | null)?.message ?? null,

    awareness: combatAwarenessAllocation(campaign),
    setAwareness: (allocation: Record<string, number>) => save.mutate({ allocation }),

    maker: makerSpecialties(campaign),
    makerPool: makerSpecialtyBudget(campaign, character)?.pool ?? 0,
    medicine: medicineSpecialties(campaign),
    doses: medicineDoses(campaign),
    /** Whatever else is under the key stays: a Tech's parts, a Medtech's doses. */
    setSpecialties: (specialties: Record<string, number>) =>
      save.mutate({
        ...((campaign.role_state as Record<string, object> | null)?.[id] ?? {}),
        specialties,
      }),

    motorpool: liveMotorpool(campaign, character),
    callFor: (vehicleId: string) => save.mutate(motorpoolSwapState(campaign, character, vehicleId)),

    team: execTeam(campaign, character),
    setTeam: (members: TeamMember[]) => save.mutate({ members }),

    evidenceOn: (factionId: FactionId) =>
      media.data
        ? storyEvidence({
            discoveredDays: media.data.days,
            lastStoryDay: lastStoryDayFor(media.data.stories, factionId),
          })
        : { pieces: 0, bonus: 0, publishable: false },
    publish: (input: { factionId: FactionId; result: BelievabilityResult; pieces: number }) =>
      publish.mutate(input),
  };
}

export type RoleControls = NonNullable<ReturnType<typeof useRole>>;
