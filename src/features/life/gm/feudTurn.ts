/** Whoever wants the player dead getting to them: who walks in on a typed turn, and what each of
 * them is in the fight that follows (`engine/feud.ts`, `campaign/feud.ts`). No React in here. */
import { feudFighters, feudPlan, walksIn, type LifeFight, type PlanNow } from "@/engine";
import { goodAt, partnerKind } from "@/engine/stories/partner";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { comingNow, type Feud } from "@/features/campaign/feud";
import { hasTurned, upAndAbout } from "@/features/campaign/friendState";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { homeOf } from "@/features/campaign/home";
import { acquaintanceOf, keyOf } from "@/features/campaign/people";
import type { LifeBundle } from "../lifeBundleOps";
import { pendingFight } from "./gmFightOps";
import type { GmAsk } from "./schema";

const deadNames = ({ dead }: Pick<LifeBundle, "dead">) => dead.map((d) => d.name);

/** Everything about it that the turn needs, or null on every other turn there is. */
export function comingForGm(bundle: LifeBundle): GmAsk["coming"] | null {
  const { feud, clock, npcs } = bundle;
  const home = homeOf(bundle);
  const up = upAndAbout(npcs, clock.day).filter((n) => !hasTurned(n));
  const coming = comingNow(feud, {
    day: clock.day,
    at: bundle.campaign.location_key ?? "",
    home: home.here,
    busy: bundle.phase !== "life" || !!pendingFight(bundle.events),
    up: (key) => key === feud?.key || up.some((n) => keyOf(n) === key),
  });
  const sent = coming && feudFighters(feud!, coming, feud!.danger, deadNames(bundle));
  if (!coming || !sent) return null;
  const friend = up.find((n) => keyOf(n) === coming.friend?.key);
  return {
    n: coming.n,
    is: walksIn(feud!.name, coming, feud!.mark),
    against: sent.against.map((p) => ({ ...p, look: { ...p.look } })),
    beside: friend
      ? [
          {
            id: keyOf(friend),
            name: friend.name,
            kind: partnerKind(
              goodAt({
                id: keyOf(friend),
                role: castMemberFrom(friend)?.role ?? "met",
                good: goodAtOf(friend),
              }),
            ),
            look: { ...acquaintanceOf(friend)?.look },
          },
        ]
      : [],
    wants: coming.kind === "self" ? "kill" : "beat",
  };
}

/** What one of these is about, and what each of them fights as. Whoever wants them dead is that
 * wherever the player runs into them. */
export function feudPlanFor(
  bundle: Pick<LifeBundle, "dead"> & { feud: Feud | null },
  fight: LifeFight,
): PlanNow | null {
  const { feud } = bundle;
  const there = feud && fight.against.some((p) => p.id === feud.key);
  const coming = feud?.comings.find((c) => c.n === fight.feud);
  if (!feud || fight.story || (!coming && !there)) return null;
  const sent = feudFighters(feud, coming ?? { n: 1, kind: "self" }, feud.danger, deadNames(bundle));
  if (!sent) return null;
  const here = Object.entries(sent.as).filter(([id]) => fight.against.some((p) => p.id === id));
  return feudPlan(feud, Object.fromEntries(here), coming?.friend?.key);
}
