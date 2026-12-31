import { injuryName } from "@/features/campaign/injury";
import { REPUTATION } from "@/engine";
import { RosterPortrait } from "../RosterPortrait";
import { LifeStory } from "./Lifepath";
import type { KitLine } from "./saved";
import type { SheetFile } from "./living";
import "./print.css";

function specification({ item, location, currentSp, cost, loaded }: KitLine) {
  if (item && "damage" in item)
    return [
      item.skill,
      item.damage,
      item.magazine != null && `Mag ${loaded != null ? loaded + "/" : ""}${item.magazine}`,
      `ROF ${item.rof}`,
      `Hands ${item.handsRequired}`,
    ]
      .filter(Boolean)
      .join(" · ");
  if (item && "sp" in item)
    return [
      location,
      item.sp != null && `SP ${currentSp}/${item.sp}`,
      item.hp != null && `HP ${item.hp}`,
      item.penalty && `${item.penalty.value} ${item.penalty.stats.join("/")}`,
    ]
      .filter(Boolean)
      .join(" · ");
  return cost != null ? `${cost} eb` : null;
}

/** A complete, ink-friendly record for both browser print and the menu.
 * No interactive controls or offscreen canvases are needed to print it. */
export function PrintSheet({ file }: { file: SheetFile }) {
  const { build, sheet, vitals: v, gear, home } = file;
  const { name, handle, roleAbility } = build;
  const { plan } = sheet.finance;
  return (
    <div className="cs-print">
      <div className="cp-id">
        <RosterPortrait entry={file.data.character} />
        <div>
          <small>
            Night City Tales /{" "}
            {file.live
              ? `Day ${file.live.campaign.day} · ${file.live.tally.jobsFinished} ${file.live.tally.jobsFinished === 1 ? "job" : "jobs"}`
              : "Character sheet"}
          </small>
          <h1>
            {name}
            {handle && handle !== name && ` “${handle}”`}
          </h1>
          <strong>{file.role}</strong>
          {roleAbility && ` / ${roleAbility.name} · Rank ${roleAbility.rank}`}
        </div>
        <div>
          <p>
            Cash <b>{file.cash} eb</b>
          </p>
          <p>
            Reputation <b>{file.live?.reputation.level ?? REPUTATION.startingValue}</b>
          </p>
          <p>
            Improvement points <b>{file.ip}</b>
          </p>
        </div>
      </div>
      <div className="cp-row">
        <span>
          HP{" "}
          <b>
            {v.hp ?? "—"} / {v.hpMax ?? "—"}
          </b>
        </span>
        <span>
          Seriously wounded <b>{v.wounded ?? "—"}</b>
        </span>
        <span>
          Death save <b>{v.deathSave ?? "—"}</b>
        </span>
        <span>
          Humanity{" "}
          <b>
            {v.humanity ?? "—"} / {v.humanityMax ?? "—"}
          </b>
        </span>
        {file.live?.injury && (
          <span>
            Injury <b>{injuryName(file.live.injury)}</b>
          </span>
        )}
        <span>
          Humanity lost <b>{v.lost ?? "—"}</b>
        </span>
      </div>
      <div className="cp-stats">
        {sheet.statOrder.map((k) => (
          <div key={k}>
            {k.toUpperCase()}{" "}
            <b>
              {k === "luck" && file.live && sheet.stats[k] != null && file.live.luck + " / "}
              {(k === "emp" ? v.emp : sheet.stats[k]) ?? "—"}
            </b>
          </div>
        ))}
      </div>
      <div className="cp-columns">
        <h2>Skills</h2>
        <table>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Stat</th>
              <th>Level</th>
              <th>Base</th>
            </tr>
          </thead>
          <tbody>
            {file.skills.map((s) => (
              <tr key={s.key}>
                <td>
                  {s.name}
                  {s.doubleCost && " ×2"}
                </td>
                <td>
                  {s.stat.toUpperCase()} {s.statValue ?? "—"}
                </td>
                <td>{s.level}</td>
                <td>
                  <b>{s.base ?? "—"}</b>
                </td>
              </tr>
            ))}
            {file.unknownSkills.map((s) => (
              <tr key={s.id}>
                <td>{s.skill_id}</td>
                <td>—</td>
                <td>{s.level}</td>
                <td>—</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="cp-kit">
          <h2>Gear</h2>
          {gear.map((line) => (
            <div className="cp-line" key={line.key}>
              <b>
                {line.name}
                {line.count > 1 && ` ×${line.count}`}
              </b>
              <span>
                {line.broken && "Broken · "}
                {specification(line)}
              </span>
            </div>
          ))}
          {!gear.length && <p>No gear on file.</p>}
        </div>
        <h2>Cyberware</h2>
        {file.implants.map((m) => {
          const base = file.implants.find((b) => b.id === m.foundational_for);
          return (
            <div className="cp-line" key={m.id}>
              <b>
                {m.item.name}
                {m.side && ` · ${m.side}`}
              </b>
              <span>
                {m.item.install} · {m.loss} HL
              </span>
              {base && (
                <p>
                  In {base.item.name} {base.side}
                </p>
              )}
              {m.capacity && (
                <p>
                  {m.capacity.used} / {m.capacity.slots} slots used
                </p>
              )}
            </div>
          );
        })}
        {file.unmatched.map((name, i) => (
          <p key={i}>{name}</p>
        ))}
        {!file.implants.length && !file.unmatched.length && <p>No cyberware installed.</p>}
        <h2>Home</h2>
        <p>
          {[home.housing, home.place, home.location]
            .filter((s, i, a) => s && a.indexOf(s) === i)
            .join(" · ")}
        </p>
        <p>
          Rent {home.rent} eb / {plan.rentPeriod}
        </p>
        <p>
          {home.lifestyle} · {sheet.finance.lifestyleCost} eb / {plan.lifestyleCostPeriod}
        </p>
      </div>
      <LifeStory file={file} print />
      <div className="cp-notes">
        <span>Critical injuries</span>
        <span>Addictions</span>
      </div>
    </div>
  );
}
