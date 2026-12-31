import { useState } from "react";
import { Pin, Search, TrendingUp } from "lucide-react";
import { getSkill, type SheetSkillLine } from "@/engine";
import { SkillInfo } from "@/features/chargen/SheetInfo";
import { SpendIpCard } from "../SpendIpCard";
import { PIN_LIMIT } from "./saved";
import type { SheetFile } from "./living";

export function Skills({
  inPlay,
  file,
  pins,
  toggle,
  initial,
}: {
  inPlay: boolean;
  file: SheetFile;
  pins: SheetSkillLine[];
  toggle: (key: string) => void;
  initial: string | undefined;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(initial);
  const [sort, setSort] = useState("Category");
  const [spend, setSpend] = useState(false);
  const filtered = file.skills.filter((s) =>
    [s.name, s.stat, s.category].some((str) =>
      str.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  if (sort === "Base") filtered.sort((a, b) => (b.base ?? -1) - (a.base ?? -1));
  if (sort === "Name") filtered.sort((a, b) => a.name.localeCompare(b.name));
  const shortcut = sort === "Category" && !search ? initial : undefined;
  const current = filtered.find((s) => s.key === shortcut);
  if (current) {
    // An overview shortcut opens the selected skill above the full list.
    filtered.splice(filtered.indexOf(current), 1);
    filtered.unshift(current);
  }
  return (
    <div className="cs-skills cs-pane">
      <div className="cs-toolbar">
        <h2 className="cs-section">Skills</h2>
        {(!inPlay && file.ip > 0) || spend ? (
          <button
            type="button"
            className="cs-cta"
            aria-expanded={spend}
            onClick={() => setSpend(!spend)}
          >
            <TrendingUp aria-hidden /> {spend ? "Close training" : `Spend IP · ${file.ip}`}
          </button>
        ) : (
          <span>{file.ip} IP</span>
        )}
      </div>
      {spend && (
        <SpendIpCard
          character={file.data}
          improvementPoints={file.ip}
          {...(file.live && { campaignId: file.live.campaign.id, stats: file.sheet.stats })}
        />
      )}
      <div className="cs-search">
        <label>
          <Search aria-hidden />
          <input
            type="search"
            placeholder="Find a skill or attribute"
            aria-label="Find a skill or attribute"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select aria-label="Sort skills" value={sort} onChange={(e) => setSort(e.target.value)}>
          {["Category", "Base", "Name"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="cs-pinhint" role="status">
        <Pin aria-hidden />
        {pins.length} / {PIN_LIMIT} pinned
        <span>
          {pins.length === PIN_LIMIT
            ? `The next pin replaces ${pins.at(-1)?.name}.`
            : "Pins appear on your Overview."}
        </span>
      </div>
      <div className="cs-skill-head">
        <span>Skill</span>
        <span>Stat</span>
        <span>Level</span>
        <span>Base</span>
      </div>
      {filtered.map((s, i) => {
        const pinned = pins.some((p) => p.key === s.key);
        const open = selected === s.key;
        const focused = s.key === shortcut;
        return (
          <div key={s.key}>
            {sort === "Category" &&
              (focused ||
                filtered[i - 1]?.category !== s.category ||
                filtered[i - 1]?.key === shortcut) && (
                <h3 className="cs-group">{focused ? "From Overview" : s.category}</h3>
              )}
            <div className="cs-skill" data-open={open}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setSelected(open ? undefined : s.key)}
              >
                <span>
                  {s.name} {s.doubleCost && <small> ×2</small>}
                </span>
                <span>
                  {s.stat.toUpperCase()} {s.statValue ?? "—"}
                </span>
                <span>{s.level}</span>
                <b>{s.base ?? "—"}</b>
              </button>
              <button
                type="button"
                aria-pressed={pinned}
                title={`${pinned ? "Unpin" : "Pin"} ${s.name}`}
                aria-label={`Pin ${s.name}`}
                onClick={() => toggle(s.key)}
              >
                <Pin aria-hidden />
              </button>
            </div>
            {open && (
              <div className="cs-definition">
                <p>{getSkill(s.skillId).description ?? s.category}</p>
                <SkillInfo skillId={s.skillId} />
              </div>
            )}
          </div>
        );
      })}
      {!filtered.length && (
        <p className="cs-empty">
          {file.skills.length ? "No skills match this search." : "No skills recorded yet."}
        </p>
      )}
      {file.unknownSkills.length > 0 && !search && (
        <section>
          <h3 className="cs-group">Also on file</h3>
          {file.unknownSkills.map((s) => (
            <p key={s.id}>
              {s.skill_id} · Level {s.level}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
