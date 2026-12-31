import { useState, useId } from "react";
import {
  MAKER_SPECIALTIES,
  getSkill,
  LEDGER_EVENTS,
  planFabrication,
  readFabrication,
  type FabricationPlan,
} from "@/engine";
import { materialsKey, materialsOnHand } from "@/features/campaign/fabricating";
import { makerSpecialties } from "@/features/play/roleAbilityModel";
import { HardwareArt } from "../HardwareArt";
import { Inspect, Readout, Stage } from "./Stage";
import { rankOf, type Props } from "./stageModel";
import { useRecords } from "./useRecords";

const examples = ["grapple_gun", "techscanner", "techtool"].map((id) =>
  planFabrication("gear", id)!,
);

// Split the existing catalog illustration along the cable. All of the
// intermediate positions come from one slider, including on a touch screen.
function Grapple({ amount }: { amount: number }) {
  const id = useId();
  const paint = (name: string) => "url(#" + id + name + ")";
  const fraction = amount / 100;
  const drift = 87 * fraction;
  const art = "/images/gear/grapple_gun.webp";
  return (
    <svg
      className="rs-grapple"
      viewBox="0 0 720 405"
      role="img"
      aria-label="Grapple gun with a pull-apart view of the cable spool"
    >
      <defs>
        <clipPath id={id + "left"}>
          <rect width="357" height="352" />
        </clipPath>
        <clipPath id={id + "right"}>
          <rect x="357" width="171" height="352" />
        </clipPath>
        <linearGradient id={id + "steel"} x2="0" y2="1">
          {[
            "#263c49",
            "#f5feff",
            "#6e858e",
            "#231910",
            "#384452",
            "#0d151f",
            "#bcbeb1",
            "#0a131d",
          ].map((color, i) => (
            <stop key={i} offset={i / 7} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={id + "wire"} x2="0" y2="1">
          {["#4a1722", "#ff8a31", "#ffd989", "#ea581b", "#b22b22", "#3a1416", "#922f24"].map(
            (color, i) => (
              <stop key={i} offset={i / 6} stopColor={color} />
            ),
          )}
        </linearGradient>
      </defs>
      <image
        href={art}
        width="528"
        height="352"
        transform={"translate(" + (96 - drift) + " 26)"}
        clipPath={paint("left")}
      />
      <image
        href={art}
        width="528"
        height="352"
        transform={"translate(" + (96 + drift) + " 26)"}
        clipPath={paint("right")}
      />
      <g transform={"translate(453 156) scale(" + fraction + " 1) rotate(8)"} stroke="#101420">
        <path d="M-91 0H91" stroke="#7cfbff" strokeWidth="2" strokeDasharray="7 3" />
        {[-57, 62].map((x) => (
          <g key={x} transform={"translate(" + x + " 0)"}>
            <rect x="-6" y="-33" width="11" height="66" fill={paint("steel")} />
            <ellipse cx="6" rx="7" ry="33" fill="#1e3241" stroke="#acddf6" />
            <ellipse cx="6" rx="4" ry="21" stroke="#75fcff" fill="#05101e" />
          </g>
        ))}
        <rect x="-35" y="-29" width="73" height="58" fill={paint("wire")} />
        {Array.from({ length: 23 }, (_, i) => (
          <path
            key={i}
            d={"M" + (i * 3 - 32) + " -29 q-9 28 0 58"}
            stroke="#41111a"
            strokeWidth="1.4"
          />
        ))}
        {[-36, 36].map((x) => (
          <g key={x} transform={"translate(" + x + " 0)"}>
            <rect x="-4" y="-40" width="8" height="80" rx="2" fill={paint("steel")} />
            <ellipse cx="5" rx="7" ry="40" fill={paint("steel")} stroke="#c5e0e7" />
            <ellipse cx="6" rx="5" ry="24" fill="#10202b" />
          </g>
        ))}
        <path d="M-42 0h-9M43 0h10" stroke="#ffc474" strokeWidth="9" />
      </g>
      {amount > 60 && (
        <g>
          <path stroke="#ff0063" strokeWidth="2" fill="none" d="M450 158l34-90h72" />
          <circle cx="450" cy="158" r="6" fill="#ff0063" stroke="white" strokeWidth="2" />
          <path d="M483 51h139l-9 33H474Z" fill="#ff126a" />
          <text
            x="549"
            y="75"
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fontStyle="italic"
            fill="black"
          >
            CABLE SPOOL
          </text>
        </g>
      )}
    </svg>
  );
}

function Notes({ file, plan }: { plan: FabricationPlan } & Props) {
  const campaign = file.live?.campaign;
  const specialties = campaign ? makerSpecialties(campaign) : {};
  const kept = materialsOnHand(campaign?.role_state).includes(materialsKey(plan.kind, plan.itemId));
  return (
    <div className="rs-card">
      <dl className="rs-statgrid">
        <div>
          <dt>{getSkill(plan.skillId).name}</dt>
          <dd>DV {plan.dv}</dd>
        </div>
        <div>
          <dt>Bench time</dt>
          <dd>{plan.timeLabel}</dd>
        </div>
        <div>
          <dt>{plan.materialsCategory} parts</dt>
          <dd>{kept ? "On hand" : plan.materialsCost + " eb"}</dd>
        </div>
        <div>
          <dt>Retail</dt>
          <dd>{plan.itemPrice} eb</dd>
        </div>
      </dl>
      <h3>Maker specialties</h3>
      <ul className="rs-ledger">
        {MAKER_SPECIALTIES.map((s) => (
          <li key={s.id}>
            {s.name} · <strong>{specialties[s.id] ?? 0}</strong>
          </li>
        ))}
      </ul>
      <div className="rs-note">Plan only. Start a build in Life to spend materials and time.</div>
    </div>
  );
}

export function Workshop({ file }: Props) {
  const events = useRecords(file, LEDGER_EVENTS.fabrication);
  const history = (events.data ?? [])
    .flatMap((row) => {
      const result = readFabrication(row.data);
      const plan = result && planFabrication(result.kind, result.itemId);
      return plan && result ? [{ result, plan, id: row.id }] : [];
    })
    .reverse();
  const plans = new Map<string, FabricationPlan>();
  for (const plan of [...examples, ...history.map((h) => h.plan)])
    plans.set(materialsKey(plan.kind, plan.itemId), plan);
  const [selected, choose] = useState("");
  const [amount, setAmount] = useState(100);
  const plan = plans.get(selected) ?? examples[0]!;
  const key = materialsKey(plan.kind, plan.itemId);
  const entries = history.filter((h) => materialsKey(h.plan.kind, h.plan.itemId) === key);
  const isGrapple = plan.itemId === "grapple_gun";
  return (
    <Stage title="Maker’s bench" status={"Maker " + rankOf(file)}>
      <div className="rs-scene rs-blueprint">
        <div className="rs-sketch" aria-hidden>
          <HardwareArt kind={plan.kind} id={plan.itemId} name={plan.itemName} />
        </div>
        {isGrapple ? (
          <Grapple amount={amount} />
        ) : (
          <div className="rs-item">
            <HardwareArt kind={plan.kind} id={plan.itemId} name={plan.itemName} large />
          </div>
        )}
        {isGrapple && (
          <label className="rs-slider">
            Assembled
            <input
              type="range"
              value={amount}
              aria-label="Exploded view"
              onChange={(e) => setAmount(e.currentTarget.valueAsNumber)}
            />
            Exploded
          </label>
        )}
      </div>
      <div className="rs-strip rs-projects" role="group" aria-label="Projects">
        {[...plans].map(([k, p]) => (
          <button key={k} type="button" aria-pressed={k === key} onClick={() => choose(k)}>
            <HardwareArt kind={p.kind} id={p.itemId} name={p.itemName} />
            {p.itemName}
          </button>
        ))}
      </div>
      <div className="rs-row rs-with-action">
        <Readout
          title={plan.itemName}
          tag={entries.length ? (entries[0]!.result.built ? "Built" : "Retry") : "Blueprint"}
        >
          <p>
            Fabrication / DV {plan.dv} / {plan.timeLabel}
          </p>
        </Readout>
        <Inspect title={plan.itemName + " · View plans"} trigger="View plans" className="rs-go">
          <Notes file={file} plan={plan} />
        </Inspect>
      </div>
      {events.isError && <p role="status">Build records unavailable. Showing example plans.</p>}
      {entries.length > 0 && (
        <ul className="rs-ledger">
          {entries.map(({ result: r, id }) => (
            <li key={id}>
              <strong>{r.built ? "Built" : "Attempt failed"}</strong> · {plan.itemName}
              {r.total !== null && r.dv !== null ? "   /   " + r.total + " vs. DV " + r.dv : ""}
            </li>
          ))}
        </ul>
      )}
    </Stage>
  );
}
