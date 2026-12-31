import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bandage,
  ChevronUp,
  Cpu,
  Cross,
  Fingerprint,
  House,
  Skull,
} from "lucide-react";
import { Memory } from "./Memory";
import { injuryName } from "@/features/campaign/injury";
import {
  skillLineKey,
  REPUTATION,
  STAT_DESCRIPTIONS,
  type SheetSkillLine,
  type StatKey,
} from "@/engine";
import { StatInfoModal } from "@/features/chargen/SheetInfo";
import { STAT_ICONS } from "@/features/chargen/statIcons";
import { HardwareArt } from "./HardwareArt";
import { damaged, type KitLine } from "./saved";
import type { SheetFile } from "./living";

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
    <button type="button" className="cs-equipped" data-damaged={damaged(line)} onClick={open}>
      <HardwareArt
        kind={line.kind}
        id={line.id}
        name={line.name}
        head={line.location === "head"}
        worn={damaged(line)}
      />
      <span>
        {line.name}
        <small>
          {item && "damage" in item ? (
            <>
              {item.damage} DMG{" "}
              {item.magazine != null && (
                <>
                  {" "}
                  &nbsp;/&nbsp; {line.loaded != null ? line.loaded + "/" : ""}
                  {item.magazine} MAG
                </>
              )}
            </>
          ) : (
            gear
              .filter(
                (g) => g.id === line.id && g.worn !== false && g.location && g.currentSp != null,
              )
              .sort((a, b) => b.location!.localeCompare(a.location!))
              .map((g, i) => (
                <span key={g.key} className={damaged(g) ? "cs-damaged" : undefined}>
                  {i > 0 && " / "}
                  {g.location} {g.currentSp} SP
                </span>
              ))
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
  file: SheetFile;
  pinned: SheetSkillLine[];
  skills: (id?: string) => void;
  gear: (id?: string) => void;
  lifepath: () => void;
  cyberware: (id?: string) => void;
}) {
  const { sheet, home, vitals: v } = file;
  const [explain, setExplain] = useState<StatKey | null>(null);
  const value = (key: StatKey) => (key === "emp" ? v.emp : (sheet.stats[key] ?? null));
  const weapon =
    file.gear.find((line) => line.kind === "weapon" && line.worn && !line.broken) ??
    file.gear.find((line) => line.kind === "weapon" && !line.broken);
  const injury = file.live?.injury;
  const armor =
    file.gear.find((line) => line.location === "body" && line.worn !== false) ??
    file.gear.find((line) => line.kind === "armor" && line.location && line.worn !== false);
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
          {injury ? (
            <button type="button" onClick={() => cyberware("injury")} className="cs-wound">
              <Bandage aria-hidden /> Injury <b>{injuryName(injury)}</b>
            </button>
          ) : (
            <button type="button" onClick={() => cyberware()}>
              <Cpu aria-hidden />
              Cyberware <b>{file.implants.length + file.unmatched.length}</b>
            </button>
          )}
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
                <b>
                  {k === "luck" && file.live && value(k) != null && file.live.luck !== value(k) ? (
                    <>
                      {file.live.luck}
                      <small className="cs-luck"> / {value(k)}</small>
                    </>
                  ) : (
                    (value(k) ?? "—")
                  )}
                </b>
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
                <b>
                  {file.live?.raised.has(skillLineKey(s.skillId, s.specialization)) && (
                    <>
                      <ChevronUp aria-hidden />
                      <span className="sr-only">Improved during this adventure </span>
                    </>
                  )}
                  {s.base ?? "—"}
                </b>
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
      <Memory file={file} />
      <section className="cs-home" aria-label="Home and finances">
        {home.image && <img src={home.image} alt="" />}
        <button type="button" className="cs-address" onClick={lifepath}>
          <span>
            <House aria-hidden />
            Home
          </span>
          <b>{home.location ?? home.housing}</b>
          {home.location && <small>{file.live && home.place ? home.place : home.housing}</small>}
        </button>
        <div>
          <button type="button" onClick={() => gear()}>
            Cash <b>{file.cash.toLocaleString("en-US")} eb</b>
          </button>
          <button type="button" title="Reputation" onClick={lifepath}>
            Rep <b>{file.live?.reputation.level ?? REPUTATION.startingValue}</b>
          </button>
          <button type="button" title="Improvement points" onClick={() => skills()}>
            IP <b>{file.ip}</b>
          </button>
        </div>
      </section>
    </div>
  );
}
