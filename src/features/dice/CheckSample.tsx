/** The style guide exercises the campaign card with a local, repeatable scene. */
import { useRef, useState } from "react";
import { getDV } from "@/engine/checkDV";
import { luckRemaining } from "@/engine/luck";
import type { Campaign, CampaignVitals, FullCharacter } from "@/lib/backend";
import { useRollDetails } from "@/features/life/useRollDetails";
import { LifeCheckCard, LifeCheckResult } from "@/features/life/LifeCheckCard";
import { describePendingCheck, type CheckRoll } from "@/features/play/checkPrompt";
import { previewPendingCheck, rollPendingCheck } from "@/features/play/rollCheck";

const character = {
  character: { name: "Vega", role: "nomad" },
  stats: { int: 6, ref: 6, dex: 6, tech: 7, cool: 6, will: 6, luck: 7, move: 6, body: 6, emp: 6 },
  skills: [{ skill_id: "basic_tech", level: 6, specialization: null }],
  roleAbility: { rank: 4 },
} as unknown as FullCharacter;
const pool = luckRemaining(null, { luck: 7 });
const sample = {
  campaign: { id: "style", role_state: {}, location_key: null } as Campaign,
  character,
  vitals: { wound_state: "none", luck_current: pool } as CampaignVitals,
  cyberware: [],
  inventory: [],
};
const gate = {
  skillId: "basic_tech",
  intent: "Does the service-gate reader have power?",
  dv: getDV("Everyday"),
};
const rival = {
  skillId: "basic_tech",
  intent: "Can you bypass the gate before the guard locks it?",
  opposition: { npcName: "Security", skillId: "basic_tech", statValue: 7, skillLevel: 6 },
};

export function CheckSample() {
  const [mode, setMode] = useState("9");
  const [reset, setReset] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [landed, setLanded] = useState<CheckRoll | null>(null);
  const detailsFor = useRollDetails();
  const result = useRef<HTMLDivElement>(null);
  const attempt = `${mode}-${reset}`;
  const versus = mode === "opposed";
  const pending = describePendingCheck(
    { id: "style", beat_id: null, data: versus ? rival : gate },
    character,
  )!;
  const input = { ...sample, pending };
  const line = versus
    ? landed?.result.success
      ? "The gate slides open."
      : "The guard locks you out."
    : landed?.result.success
      ? "The indicator’s dead. The reader’s still live."
      : "The light stays dark. You can’t tell if the reader has power.";
  return (
    <div id="glass-rolls" className="my-6 min-w-0">
      {landed ? (
        <LifeCheckResult
          disclosure={detailsFor(attempt)}
          roll={landed}
          intent={pending.intent}
          skillName={pending.skillName}
          status={null}
          outcome={line}
          recovery={null}
          summaryRef={result}
          luckLeft={pool - landed.luckSpent}
        />
      ) : (
        <LifeCheckCard
          disclosure={detailsFor(attempt)}
          key={attempt}
          pending={pending}
          busy={false}
          luckRemaining={pool}
          odds={(luckSpend) => previewPendingCheck({ ...input, luckSpend })}
          roll={(luckSpend) => {
            setRolling(true);
            const faces = versus ? [9, 9] : mode.split(",").map(Number);
            return rollPendingCheck(
              { ...input, luckSpend },
              mode === "random" ? undefined : () => (faces.shift()! - 0.5) / 10,
            );
          }}
          onLanded={(rolled, focus) => {
            setRolling(false);
            setLanded(rolled);
            if (focus) requestAnimationFrame(() => result.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-sm">
        <label htmlFor="sample-roll">Demo roll</label>
        <select
          id="sample-roll"
          disabled={rolling}
          value={mode}
          className="h-11 rounded-sm border border-hairline bg-surface p-2"
          onChange={(e) => {
            setMode(e.target.value);
            setReset((i) => i + 1);
            setLanded(null);
          }}
        >
          <option value="9">As pictured · 9</option>
          <option value="1,1">Natural 1 · subtract 1</option>
          <option value="10,6">Natural 10 · add 6</option>
          <option value="opposed">Opposed · 9 vs 9</option>
          <option value="random">Random</option>
        </select>
        <button
          type="button"
          className="min-h-11 px-2 text-cool"
          disabled={rolling}
          onClick={() => {
            setLanded(null);
            setReset((i) => i + 1);
          }}
        >
          Reset demo
        </button>
      </div>
    </div>
  );
}
