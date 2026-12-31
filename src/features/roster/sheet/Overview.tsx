import { useState } from "react";
import { Activity, ArrowUpRight, Cpu, Cross, Fingerprint, House, Skull } from "lucide-react";
import { REPUTATION, STAT_DESCRIPTIONS, type SheetSkillLine, type StatKey } from "@/engine";
import { StatInfoModal } from "@/features/chargen/SheetInfo";
import { STAT_ICONS } from "@/features/chargen/statIcons";
import { HardwareArt } from "./HardwareArt";
import type { KitLine, SavedSheet } from "./saved";

export function Meter({
  value,
  max,
  wound,
}: {
  value: number | undefined;
  max: number | undefined;
  wound?: number | undefined;
}) {
  const pct = (n: number) => (max ? Math.min(100, Math.max(0, (n / max) * 100)) + "%" : "0%");
  return (
    <div className="cs-meter" aria-hidden>
      <div>
        <span style={{ width: pct(value ?? 0) }} />
      </div>
      {wound != null && <i style={{ left: pct(wound) }} />}
    </div>
  );
}

function Equipped({ line, gear, open }: { line: KitLine; gear: KitLine[]; open: () => void }) {
  const item = line.item;
  return (
    <button type="button" className="cs-equipped" onClick={open}>
      <HardwareArt kind={line.kind} id={line.id} name={line.name} />
      <span>
        {line.name}
        <small>
          {item && "damage" in item ? (
            <>
              {item.damage} DMG {item.magazine != null && <> &nbsp;/&nbsp; {item.magazine} MAG</>}
            </>
          ) : (
            gear
              .filter((g) => g.id === line.id && g.location && g.currentSp != null)
              .sort((a, b) => b.location!.localeCompare(a.location!))
              .map((g) => `${g.location} ${g.currentSp} SP`)
              .join("  /  ") || line.location
          )}
        </small>
      </span>
    </button>
  );
}

export function Overview({
  file,
  pinned,
  skills,
  gear,
  lifepath,
  cyberware,
}: {
  file: SavedSheet;
  pinned: SheetSkillLine[];
  skills: (id?: string) => void;
  gear: (id?: string) => void;
  lifepath: () => void;
  cyberware: () => void;
}) {
  const { sheet, home, vitals: v } = file;
  const [explain, setExplain] = useState<StatKey | null>(null);
  const value = (key: StatKey) => (key === "emp" ? v.emp : (sheet.stats[key] ?? null));
  const weapon = file.gear.find((line) => line.kind === "weapon");
  const armor =
    file.gear.find((line) => line.location === "body") ??
    file.gear.find((line) => line.kind === "armor" && line.location);
  return (
    <div className="cs-overview">
      <section className="cs-vitals" aria-label="Vitals">
        <div className="cs-bars">
          <div className="cs-hp">
            <h2>
              <Activity aria-hidden />
              Hit points <b>{v.hp ?? "—"}</b>
              <small>/ {v.hpMax ?? "—"}</small>
            </h2>
            <Meter value={v.hp} max={v.hpMax} wound={v.wounded} />
          </div>
          <div>
            <h2>
              <Fingerprint aria-hidden />
              Humanity <b>{v.humanity ?? "—"}</b>
              <small>/ {v.humanityMax ?? "—"}</small>
            </h2>
            <Meter value={v.humanity} max={v.humanityMax} />
          </div>
        </div>
        <div className="cs-conditions">
          <span>
            <Cross aria-hidden />
            Seriously wounded <b>{v.wounded ?? "—"}</b>
          </span>
          <span>
            <Skull aria-hidden />
            Death save <b>{v.deathSave ?? "—"}</b>
          </span>
          <button type="button" onClick={cyberware}>
            <Cpu aria-hidden />
            Cyberware <b>{file.data.cyberware.length}</b>
          </button>
        </div>
        {v.risk && <p className="cs-risk">Humanity is at or past the cyberpsychosis threshold.</p>}
      </section>
      <section>
        <h2 className="cs-section">Attributes</h2>
        <div className="cs-stats">
          {sheet.statOrder.map((k) => {
            const Icon = STAT_ICONS[k];
            return (
              <button
                key={k}
                type="button"
                title={STAT_DESCRIPTIONS[k]?.name}
                onClick={() => setExplain(k)}
              >
                <Icon aria-hidden />
                {k}
                <b>{value(k) ?? "—"}</b>
              </button>
            );
          })}
        </div>
        {explain && (
          <StatInfoModal
            open
            stat={explain}
            roleId={file.build.roleId}
            value={value(explain)}
            onOpenChange={(open) => {
              if (!open) setExplain(null);
            }}
          />
        )}
      </section>
      <div className="cs-summary">
        <section>
          <h2>
            <button type="button" className="cs-section" onClick={() => skills()}>
              Pinned skills <ArrowUpRight aria-hidden />
            </button>
          </h2>
          <div className="cs-top-skills">
            {pinned.map((s) => (
              <button key={s.key} type="button" onClick={() => skills(s.key)}>
                <span>{s.name}</span>
                <b>{s.base ?? "—"}</b>
              </button>
            ))}
            {!pinned.length && (
              <button type="button" onClick={() => skills()}>
                Choose skills to pin <ArrowUpRight aria-hidden />
              </button>
            )}
          </div>
        </section>
        <section>
          <h2>
            <button type="button" className="cs-section" onClick={() => gear()}>
              Equipped <ArrowUpRight aria-hidden />
            </button>
          </h2>
          {weapon && <Equipped line={weapon} gear={file.gear} open={() => gear(weapon.key)} />}
          {armor && <Equipped line={armor} gear={file.gear} open={() => gear(armor.key)} />}
          {!weapon && !armor && <p>No weapon or worn armor on file.</p>}
        </section>
      </div>
      <section className="cs-home" aria-label="Home and finances">
        {home.image && <img src={home.image} alt="" />}
        <button type="button" className="cs-address" onClick={lifepath}>
          <span>
            <House aria-hidden />
            Home
          </span>
          <b>{home.location ?? home.housing}</b>
          {home.location && <small>{home.housing}</small>}
        </button>
        <div>
          <button type="button" onClick={() => gear()}>
            Cash <b>{file.cash} eb</b>
          </button>
          <button type="button" title="Starting reputation" onClick={lifepath}>
            Rep <b>{REPUTATION.startingValue}</b>
          </button>
          <button type="button" title="Improvement points" onClick={() => skills()}>
            IP <b>{file.ip}</b>
          </button>
        </div>
      </section>
    </div>
  );
}
