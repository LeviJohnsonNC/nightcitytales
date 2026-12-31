import { useState } from "react";
import {
  COMBAT_AWARENESS_OPTIONS,
  combatAwarenessValue,
  LEDGER_EVENTS,
  readAttackEventData,
  weaponProfile,
} from "@/engine";
import { practiceLanes, practiceShot } from "@/engine/rangePractice";
import { combatAwarenessAllocation, combatAwarenessFor } from "@/features/play/roleAbilityModel";
import { HardwareArt } from "../HardwareArt";
import { Inspect, Keepsake, Picks, Readout, Stage } from "./Stage";
import { useReturnFocus, artwork, type Props } from "./stageModel";
import { useRecords } from "./useRecords";

function Range({ lanes, back }: { lanes: ReturnType<typeof practiceLanes>; back: () => void }) {
  const [at, setAt] = useState(0);
  const [shot, setShot] = useState<ReturnType<typeof practiceShot>>();
  const lane = lanes[at]!;
  return (
    <Stage title="Test range" back={back} label="Back to bench">
      <div className="rs-scene rs-range">
        <strong>{lane.meters} m</strong>
        <svg viewBox="0 0 400 240" role="img" aria-label="Paper target">
          <path d="M144 0v24m112-24v24M104 23h192" stroke="#858491" strokeWidth="4" />
          <rect x="110" y="24" width="180" height="196" fill="#e4d9c4" />
          {[78, 64, 50, 36, 22, 8].map((r) => (
            <circle
              key={r}
              cx="200"
              cy="120"
              r={r}
              fill={r === 36 ? "#ca1844" : r === 50 ? "#11121a" : "none"}
              stroke={r <= 50 ? "#e4d9c4" : "#383436"}
              strokeWidth=".85"
            />
          ))}
          {shot && (
            <g transform={shot.roll.success ? "translate(200 120)" : "translate(106 113)"}>
              <circle r="9" fill="#111214" stroke="#39fcff" strokeWidth="2" />
              <path d="M0-15v30M-15 0h30" stroke="#39fcff" />
            </g>
          )}
        </svg>
        <strong>{shot ? (shot.roll.success ? "Hit" : "Miss") : lane.chance + "%"}</strong>
      </div>
      <Picks
        label="Distance"
        items={lanes.map((l) => l.meters + " m")}
        selected={at}
        change={(i) => {
          setAt(i);
          setShot(undefined);
        }}
      />
      <Readout
        title={lane.chance + "% hit"}
        tag={"DV " + lane.dv}
        action={shot ? "Fire again" : "Fire"}
        onClick={() => setShot(practiceShot(lane))}
      >
        <p>{shot ? shot.roll.formula : "Single shot  /  +" + lane.modifier}</p>
        {!!shot?.dice.length && (
          <p>
            Damage dice · {shot.dice.join(" + ")} = {shot.total}
          </p>
        )}
      </Readout>
      <p className="rs-note">
        Paper target. Skill base and assigned accuracy effects only. No time or ammo spent.
      </p>
    </Stage>
  );
}

function Service({ file }: Props) {
  const rows = useRecords(file, LEDGER_EVENTS.attack);
  const shots = (rows.data ?? [])
    .flatMap((event) => {
      const hit = readAttackEventData(event.data);
      return hit?.playerAttack ? [{ ...hit, id: event.id }] : [];
    })
    .reverse();
  if (rows.isLoading || rows.isError)
    return (
      <p role="status">{rows.isLoading ? "Reading combat log…" : "Combat log unavailable."}</p>
    );
  return shots.length ? (
    <ul className="rs-ledger">
      {shots.map((s) => (
        <li key={s.id}>
          <strong>{s.weapon ?? "Attack"}</strong> · {s.target} /{" "}
          {s.hit === null ? "Unconfirmed" : s.hit ? "Hit" : "Miss"}
          {s.throughArmor !== null && "   /   " + s.throughArmor + " through armor"}
        </li>
      ))}
    </ul>
  ) : (
    <p className="rs-note">No attacks recorded in this adventure.</p>
  );
}

export function Armory({ file }: Props) {
  const weapons = file.gear.filter((i) => i.kind === "weapon" && i.count > 0);
  const [key, select] = useState<string>();
  const [page, setPage] = useState(0);
  const [range, setRange] = useState(false);
  const trigger = useReturnFocus(range);
  const line = weapons.find((i) => i.key === key) ?? weapons.find((i) => i.worn) ?? weapons[0];
  const item = line?.item && "damage" in line.item ? line.item : null;
  const custom = line?.id === "very_heavy_pistol";
  const profile = item ? weaponProfile(item.id) : null;
  const base = profile?.skillId
    ? file.skills.find((s) => s.skillId === profile.skillId)?.base
    : null;
  const effects = file.live ? combatAwarenessFor(file.live.campaign, file.data) : null;
  const assigned = file.live ? combatAwarenessAllocation(file.live.campaign) : {};
  const lanes = profile
    ? practiceLanes(
        profile,
        base ??
          (profile.statKey
            ? file.sheet.stats[profile.statKey as keyof typeof file.sheet.stats]
            : null) ??
          null,
        effects,
      )
    : [];
  if (range && lanes.length) return <Range lanes={lanes} back={() => setRange(false)} />;
  return (
    <Stage
      title="Weapon bench"
      status={line ? weapons.indexOf(line) + 1 + " / " + weapons.length : "Unarmed"}
    >
      <div className="rs-scene rs-mat">
        {custom ? (
          <>
            <img
              className="rs-art"
              src={artwork("endgame")}
              alt="Heavy pistol inlaid with an ivory chess rook"
            />
            <Keepsake title="Endgame · Grip" src={artwork("endgame")} point={[26, 58]} scale={2.45}>
              A rook cut in ivory. A matching piece sits beside the grip.
            </Keepsake>
            <Keepsake title="Magazine" src={artwork("endgame")} point={[67, 68]}>
              {line.loaded != null ? line.loaded + " loaded · " : ""}Capacity{" "}
              {item?.magazine ?? "unknown"}
            </Keepsake>
          </>
        ) : line ? (
          <div className="rs-item">
            <HardwareArt kind={line.kind} id={line.id} name={line.name} large />
          </div>
        ) : (
          <p className="rs-empty">No weapons in your kit.</p>
        )}
        {line && (
          <Inspect title={"Inspect " + line.name}>
            <div className="rs-closeup rs-mat">
              {custom ? (
                <img src={artwork("endgame")} alt="" />
              ) : (
                <div className="rs-item">
                  <HardwareArt kind={line.kind} id={line.id} name={line.name} large />
                </div>
              )}
            </div>
            {item && (
              <p>
                {item.skill} / {item.damage} / ROF {item.rof}
                {item.magazine !== null && "   /   Magazine " + item.magazine}
              </p>
            )}
          </Inspect>
        )}
      </div>
      {weapons.length > 1 && (
        <div className="rs-strip" role="group" aria-label="Weapons">
          {weapons.map((w) => (
            <button
              type="button"
              key={w.key}
              aria-pressed={w === line}
              onClick={() => {
                select(w.key);
                setPage(0);
              }}
            >
              {w.name}
            </button>
          ))}
        </div>
      )}
      <Picks
        label="Armory"
        items={["Inspect", "Service record", "Combat Awareness"]}
        selected={page}
        change={setPage}
      />
      {page === 0 && line && (
        <Readout
          title={line.name}
          tag={line.broken ? "Broken" : line.worn ? "Equipped" : custom ? "Endgame" : null}
          {...(lanes.length > 0 &&
            !line.broken && {
              action: "Test range",
              actionRef: trigger,
              onClick: () => setRange(true),
            })}
        >
          {item && (
            <p>
              {item.damage} DMG / {item.skill} / ROF {item.rof}
              {item.magazine != null &&
                "   /   " +
                  (line.loaded != null ? line.loaded + " of " : "") +
                  item.magazine +
                  " rounds"}
            </p>
          )}
        </Readout>
      )}
      {page === 1 && <Service file={file} />}
      {page === 2 && (
        <>
          <div className="rs-kicker">
            {effects
              ? effects.spent + " / " + effects.pool + " points assigned"
              : "Combat Awareness options"}
          </div>
          <ul className="rs-ledger">
            {COMBAT_AWARENESS_OPTIONS.map((option) => (
              <li key={option.id}>
                <strong>{option.name}</strong> · {assigned[option.id] ?? 0} pts
                {assigned[option.id] &&
                  "   /   " + combatAwarenessValue(option.id, assigned[option.id]!)}
                <p>{option.effect}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Stage>
  );
}
