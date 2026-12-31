import { useState } from "react";
import {
  MEDICAL_DRUGS,
  MEDICINE_SPECIALTIES,
  speedhealAmount,
  SYNTHESIS_DV,
  SYNTHESIS_MATERIALS_COST,
  synthesisDoses,
  unlockedDrugs,
} from "@/engine";
import {
  medicineDoses,
  medicineSkills,
  medicineSpecialties,
} from "@/features/play/roleAbilityModel";
import { Inspect, Keepsake, Picks, Readout, Stage } from "./Stage";
import { artwork, rankOf, type Props } from "./stageModel";

export function Medkit({ file }: Props) {
  const run = file.live?.campaign;
  const doses = run ? medicineDoses(run) : {};
  const points = run ? medicineSpecialties(run) : {};
  const skills = run ? medicineSkills(run) : {};
  const drugs = unlockedDrugs(points["pharmaceuticals"] ?? 0);
  const [selected, select] = useState<string>();
  const [section, show] = useState(0);
  const drug =
    MEDICAL_DRUGS.find((d) => d.id === selected) ??
    MEDICAL_DRUGS.find((d) => doses[d.id]) ??
    MEDICAL_DRUGS.find((d) => d.id === "speedheal")!;
  const count = doses[drug.id] ?? 0;
  const medical = skills["medical_tech"] ?? 0;
  const canMake = drugs.some((d) => d.id === drug.id);
  const speedheal =
    drug.id === "speedheal" && file.sheet.stats.body != null && file.sheet.stats.will != null;
  const src = artwork("trauma");
  return (
    <Stage title="Trauma case" status={"Medicine " + rankOf(file)}>
      <div className="rs-scene">
        <img
          src={src}
          className="rs-art"
          alt="An orange field case with a folded crane taped inside the lid"
        />
        <Keepsake src={src} title="Thanks, Doc" point={[53, 25]} scale={2.55}>
          A note in crayon. A paper crane folded from a scrap of mint green paper.
        </Keepsake>
        <button
          type="button"
          className="rs-pin"
          style={{ left: "36%", top: "49%" }}
          aria-label="Inspect surgical tools"
          onClick={() => show(1)}
        >
          <span />
        </button>
        <button
          type="button"
          className="rs-pin"
          style={{ left: "63%", top: "64%" }}
          aria-label="Inspect pharmaceutical synthesis"
          onClick={() => show(2)}
        >
          <span />
        </button>
        <button
          type="button"
          className="rs-pin"
          style={{ left: "76%", top: "51%" }}
          aria-label="Inspect Speedheal"
          onClick={() => {
            show(0);
            select("speedheal");
          }}
        >
          <span />
        </button>
      </div>
      <Picks
        items={["Pharmaceuticals", "Surgery", "Synthesis"]}
        selected={section}
        change={show}
        label="Trauma case"
      />
      {section === 1 ? (
        <>
          <Readout
            title="Skills"
            tag={"Surgery " + (skills["surgery"] ?? 0) + "  /  Medical Tech " + medical}
          />
          <dl className="rs-statgrid">
            {MEDICINE_SPECIALTIES.map((s) => (
              <div key={s.id}>
                <dt>{s.name}</dt>
                <dd>{points[s.id] ?? 0} pts</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <>
          <div className="rs-strip" role="group" aria-label="Pharmaceuticals">
            {MEDICAL_DRUGS.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={d === drug}
                onClick={() => select(d.id)}
              >
                {d.name} ×{doses[d.id] ?? 0}
              </button>
            ))}
          </div>
          {section === 0 ? (
            <div className="rs-row rs-with-action">
              <Readout title={drug.name} tag={count + " " + (count === 1 ? "dose" : "doses")}>
                <p>
                  {speedheal
                    ? "BODY + WILL  /  " +
                      speedhealAmount(file.sheet.stats) +
                      " HP before the HP limit"
                    : drug.effect}
                </p>
              </Readout>
              <Inspect title={drug.name + " · Field notes"} className="rs-go" trigger="Inspect">
                <div className="rs-closeup">
                  <img src={src} alt="" style={{ width: "260%", left: "-138%", top: "-95%" }} />
                </div>
                <p>{drug.effect}</p>
                <p>
                  {count} on hand · {canMake ? "Formula unlocked" : "Formula locked"}
                </p>
              </Inspect>
            </div>
          ) : (
            <Readout title={drug.name} tag={canMake ? "Formula unlocked" : "Formula locked"}>
              <p>
                DV {SYNTHESIS_DV} / {SYNTHESIS_MATERIALS_COST} eb in materials
                {canMake && "   /   " + synthesisDoses(medical) + " per batch"}
              </p>
              <p>
                {canMake
                  ? "Medical Tech " + medical
                  : "Specialize in Pharmaceuticals to unlock formulas in Life."}
              </p>
            </Readout>
          )}
        </>
      )}
    </Stage>
  );
}
