import { useState } from "react";
import { Minus, Plus, Search } from "lucide-react";
import {
  canAddSkillEntry,
  getSkill,
  HOME_AREA,
  isAreaScoped,
  skillEntryKey,
  skillEntryLimits,
  SKILLS,
  specializationOptions,
  STAT_ORDER,
  validateSkillEntries,
  type SkillDefinition,
  type SkillEntry,
  type StatKey,
} from "@/engine";
import { AreaPicker, SpecializationPicker } from "@/features/chargen/SkillPickers";
import { taskOdds } from "@/features/chargen/skillTasks";
import { useChargenStore } from "@/features/chargen/store";
import { skillsNow } from "./past";

const METHOD = "complete_package";

/**
 * Every Skill there is, under the STAT it leans on, with a minus and a plus.
 *
 * The points are the ones the sayings spent. What the street taught them is on top of
 * those and is shown, but it is not points and cannot be moved.
 */
export function SkillTable() {
  const state = useChargenStore();
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();
  const entries = state.skills;
  const filed = skillsNow(state);
  const { pointsRemaining: left } = validateSkillEntries({ method: METHOD, entries });

  const set = (entry: SkillEntry, level: number) => {
    const key = skillEntryKey(entry);
    const others = entries.filter((e) => skillEntryKey(e) !== key);
    const kept = level > 0 ? { ...entry, level } : null;
    if (!entries.some((e) => skillEntryKey(e) === key))
      return state.patch({ skills: [...entries, { ...entry, level }] });
    state.patch({
      skills: kept ? entries.map((e) => (skillEntryKey(e) === key ? kept : e)) : others,
    });
  };

  /** One line of the sheet, and what a point either way would do to it. */
  const line = (entry: SkillEntry) => {
    const { canIncrease, canDecrease, increaseReason, decreaseReason } = skillEntryLimits({
      method: METHOD,
      entries,
      entry,
    });
    const has = entries.includes(entry);
    const start = canAddSkillEntry({ method: METHOD, entries, ...entry, level: 1 });
    const level =
      filed.find((e) => skillEntryKey(e) === skillEntryKey(entry))?.level ?? entry.level;
    const odds = taskOdds({ ...entry, level }, state.stats);
    const name = [getSkill(entry.skillId).name, entry.specialization].filter(Boolean).join(": ");
    return (
      <li key={skillEntryKey(entry)} data-has={level > 0 || undefined}>
        <span className="skill-name">
          <b>{name}</b>
          <small>
            {odds?.task}
            {getSkill(entry.skillId).doubleCost && <em> Costs double.</em>}
            {level > entry.level && <em> The street taught you {level - entry.level} of these.</em>}
          </small>
        </span>
        <span className="skill-odds">{odds && `${odds.percent}%`}</span>
        <button
          type="button"
          aria-label={`Less ${name}`}
          title={decreaseReason ?? undefined}
          disabled={!has || !canDecrease}
          onClick={() => set(entry, entry.level - 1)}
        >
          <Minus aria-hidden />
        </button>
        <strong>{level}</strong>
        <button
          type="button"
          aria-label={`More ${name}`}
          title={increaseReason ?? undefined}
          disabled={has ? !canIncrease : !start.allowed}
          onClick={() => set(entry, entry.level + 1)}
        >
          <Plus aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <>
      <div className="skill-top">
        <label className="skill-find">
          <Search aria-hidden />
          <input
            value={find}
            placeholder="Find a Skill"
            aria-label="Find a Skill"
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
        <p role="status" data-left={left > 0 || undefined}>
          <b>{left}</b> {left === 1 ? "point" : "points"} left
        </p>
      </div>
      <div className="skill-list">
        {STAT_ORDER.map((stat) => {
          const skills = SKILLS.filter(
            (skill) => skill.stat === stat && skill.name.toLowerCase().includes(wanted),
          ).sort((a, b) => a.name.localeCompare(b.name));
          if (!skills.length) return null;
          return (
            <section key={stat}>
              <h3>
                {stat.toUpperCase()} <b>{state.stats[stat as StatKey]}</b>
              </h3>
              <ul>
                {skills.flatMap((skill) => {
                  const lines = entries.filter((e) => e.skillId === skill.id).map(line);
                  if (skill.requiresSpecialization)
                    return [...lines, <Another key={`${skill.id}+`} skill={skill} add={set} />];
                  return lines.length
                    ? lines
                    : [line({ skillId: skill.id, specialization: null, level: 0 })];
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

/** A Skill that is really many: which martial art, which instrument, which part of town. */
function Another(props: {
  skill: SkillDefinition;
  add: (entry: SkillEntry, level: number) => void;
}) {
  const { skill, add } = props;
  const entries = useChargenStore((s) => s.skills);
  const [pick, setPick] = useState("");
  const what = (skill.specializationLabel ?? "kind").toLowerCase();
  const entry = { skillId: skill.id, specialization: pick.trim() || null, level: 1 };
  const { allowed, reason } = canAddSkillEntry({ method: METHOD, entries, ...entry });
  const options = specializationOptions(skill.id);
  const label = `${skill.name} ${what}`;
  return (
    <li className="skill-another">
      <span className="skill-name">
        <b>{skill.name}</b>
        <small>Add a {what}</small>
      </span>
      {isAreaScoped(skill.id) ? (
        <AreaPicker value={pick || HOME_AREA} onChange={setPick} suggested={[]} label={label} />
      ) : options ? (
        <SpecializationPicker
          skillId={skill.id}
          options={options}
          value={pick}
          onChange={setPick}
          taken={entries}
          label={label}
          placeholder="Pick one"
        />
      ) : (
        <input
          value={pick}
          maxLength={40}
          placeholder="Name it"
          aria-label={label}
          onChange={(e) => setPick(e.target.value)}
        />
      )}
      <button
        type="button"
        aria-label={`Add ${label}`}
        title={reason ?? undefined}
        disabled={!allowed}
        onClick={() => {
          add(entry, 1);
          setPick("");
        }}
      >
        <Plus aria-hidden />
      </button>
    </li>
  );
}
