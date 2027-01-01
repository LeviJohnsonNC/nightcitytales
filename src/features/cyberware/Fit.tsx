import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Fingerprint,
  Info,
  LockKeyhole,
  Plus,
  Stethoscope,
} from "lucide-react";
import { getCyberware, type CatalogCyberware } from "@/engine/catalog";
import { formatDuration } from "@/engine/clock";
import type { CyberwarePreview } from "@/engine/cyberwarePreview";
import { HardwareArt } from "@/features/roster/sheet/HardwareArt";
import { worthInAFight } from "@/features/skirmish/worthInAFight";
import { whatItHelps } from "@/features/creator/what";
import {
  baseName,
  countName,
  days,
  dosage,
  itemName,
  needsText,
  price,
  range,
  riskText,
  type StudioProps,
  type Strip,
} from "./model";
import { Overlay } from "./Overlay";

export function Art({
  item,
  large = false,
  lazy = false,
}: {
  item: CatalogCyberware;
  large?: boolean;
  lazy?: boolean;
}) {
  return <HardwareArt kind="cyberware" id={item.id} name={item.name} large={large} lazy={lazy} />;
}

type Props = {
  studio: StudioProps;
  plan: CyberwarePreview;
  preview: (id: string) => void;
  chooseBase: (base: Strip) => void;
  chooseKind: (kind: string) => void;
  browse: () => void;
  before: boolean;
};

export function Sockets({ studio, plan, chooseBase, browse, before }: Props) {
  const [detail, setDetail] = useState<CatalogCyberware>();
  const base =
    plan.strips.find((s) => s.existing && s.targeted) ?? plan.strips.find((s) => s.existing);
  if (!base || plan.procedure.quantity > 1 || plan.item.foundational || plan.strips.length > 1)
    return null;
  const current = base.existing!;
  return (
    <section className="cw-slots">
      <h4 className="cw-kicker">
        {baseName(plan, base, studio.who)}
        <i />
        <small>
          {current.used}{" "}
          {!before && base.used !== current.used && (
            <>
              → <b>{base.used}</b>
            </>
          )}{" "}
          / {base.slots.length} used
        </small>
      </h4>
      <div>
        {base.slots.map(({ row, number, proposed }) => {
          if (!row || (proposed && before))
            return (
              <button
                type="button"
                className="cw-empty"
                aria-label={`Browse options for free slot ${number}`}
                onClick={() => {
                  chooseBase(base);
                  browse();
                }}
                key={number}
              >
                <Plus />
              </button>
            );
          const item = getCyberware(row.itemId);
          if (proposed)
            return (
              <span
                key={number}
                role="img"
                aria-label={`${item.name} preview in slot ${number}`}
                className="cw-lit"
              >
                <Art item={item} />
              </span>
            );
          return (
            <button
              key={number}
              type="button"
              aria-label={`Slot ${number} · ${item.name}`}
              onClick={() => (studio.mode === "sheet" ? studio.inspect(row.id) : setDetail(item))}
            >
              <Art item={item} />
            </button>
          );
        })}
      </div>
      {detail && (
        <Details
          item={detail}
          chair={!!studio.room.chair}
          installed
          close={() => setDetail(undefined)}
        />
      )}
    </section>
  );
}

function Requirements({ studio, plan, preview, chooseBase, chooseKind, before }: Props) {
  const { item, breakdown, procedure, graft, requires } = plan;
  const chair = !!studio.room.chair;
  const existing = plan.strips.filter((b) => b.existing && b.itemId !== item.id);

  const selectable = existing.length > 1 && procedure.quantity === 1 && !item.foundational;
  return (
    <section className="cw-needs">
      <h4 className="cw-kicker">
        What you need
        <i />
        {procedure.quantity > 1 && <small>Paired</small>}
      </h4>
      {plan.alternatives.length > 0 && (
        <div role="group" className="cw-kinds" aria-label="Choose a foundation">
          {plan.alternatives.map((kind) => (
            <button
              type="button"
              key={kind}
              aria-pressed={plan.next?.item.id === kind}
              onClick={() => chooseKind(kind)}
            >
              {itemName(kind)}
            </button>
          ))}
        </div>
      )}
      {existing.map((base) => {
        const at = base.existing!;
        const child = base.slots.find((s) => s.row && !s.proposed)?.row;
        const choose = selectable && !base.tooSmall;
        return (
          <button
            key={base.id}
            type="button"
            className="cw-line"
            disabled={!choose}
            onClick={() => chooseBase(base)}
            {...(selectable && { "aria-pressed": base.targeted })}
          >
            <Art item={getCyberware(base.itemId)} />
            <span>
              {baseName(plan, base, studio.who)}
              <small>
                {child && itemName(child.itemId) + " · "}
                {at.free} of {at.slots} free
              </small>
            </span>
            <b className={base.tooSmall ? "cw-missing" : "cw-current"}>
              {base.tooSmall
                ? "No room"
                : base.targeted
                  ? choose
                    ? "Selected"
                    : "Fitted"
                  : "Spare"}
            </b>
            {choose ? <ChevronRight /> : base.targeted && <CheckCircle2 className="cw-current" />}
          </button>
        );
      })}
      {requires && (
        <div className="cw-line">
          <Art item={getCyberware(requires.itemId)} />
          <span>{itemName(requires.itemId)}</span>
          <b className="cw-current">Fitted</b>
        </div>
      )}
      {graft && (
        <p className={graft.short ? "cw-missing" : "cw-current"}>
          {itemName(graft.itemId)} · {graft.short ? graft.short + " more needed" : "Fitted"}
        </p>
      )}
      {breakdown.map((step) => {
        const pre = step.item.id !== item.id;
        const missing = pre && !chair;
        const base = step.rows.length === 1 && plan.strips.find((b) => b.id === step.rows[0]!.id);
        const label = base ? baseName(plan, base, studio.who) : countName(step.item, step.quantity);
        return (
          <button
            className="cw-line"
            key={step.item.id}
            type="button"
            disabled={!pre}
            onClick={() => preview(step.item.id)}
          >
            <Art item={step.item} />
            <span>
              {label}
              <small className={missing ? "cw-missing" : ""}>
                {missing
                  ? "Missing · fit first"
                  : step.brought
                    ? `${step.brought} on hand`
                    : step.quantity > 1
                      ? price(step.item.cost) + " each"
                      : step.item.install}
                {chair
                  ? ` · −${step.flat} Humanity`
                  : step.item.slotsUsed > 0
                    ? ` · ${step.item.slotsUsed} slot${step.item.slotsUsed === 1 ? "" : "s"}${step.quantity > 1 ? " each" : ""}`
                    : ""}
              </small>
            </span>
            <b className={missing ? "cw-missing" : ""}>{price(step.cost)}</b>
            {pre && <ArrowUpRight />}
          </button>
        );
      })}
      {plan.strips.some((b) => b.targeted) && (
        <div className="cw-usage">
          {plan.strips
            .filter((b) => b.targeted)
            .map((b) => (
              <span
                key={b.id}
                role="img"
                aria-label={`${baseName(plan, b, studio.who)} · ${before ? (b.existing?.used ?? 0) : b.used} of ${b.slots.length} slots used`}
              >
                {b.slots.map((s) => (
                  <i
                    key={s.number}
                    data-slot={
                      s.proposed ? (!before ? "preview" : "free") : s.row ? "used" : "free"
                    }
                  />
                ))}
              </span>
            ))}
          {slotSummary(plan)}
        </div>
      )}
      <div className="cw-total">
        <span>{chair ? "Set total" : plan.chip ? "Parts total" : "Full cost"}</span>
        <strong>{price(plan.cost)}</strong>
        {chair ? (
          <span>−{plan.forecast?.best.loss} Humanity</span>
        ) : (
          !plan.chip && (
            <span>
              {plan.steps.length} {plan.steps.length === 1 ? "procedure" : "procedures"}
            </span>
          )
        )}
      </div>
    </section>
  );
}

function slotSummary({ item, strips, procedure }: CyberwarePreview) {
  const provided = item.foundational ? strips.find((base) => base.targeted)?.slots.length : 0;
  if (provided) return provided + (provided === 1 ? " slot provided" : " slots provided");
  if (!item.slotsUsed) return "No slot needed";
  return `${item.slotsUsed} slot${item.slotsUsed === 1 ? "" : "s"}${procedure.quantity > 1 ? " each" : ""}`;
}

function Facts({ plan, creation }: { plan: CyberwarePreview; creation: boolean }) {
  const { item, procedure: p, forecast: f } = plan;
  return (
    <dl className="cw-facts">
      <div>
        <dt>
          <Stethoscope />
          Installation
        </dt>
        <dd>
          {item.install}{" "}
          {(item.slotsUsed > 0 || item.foundational) && <small> · {slotSummary(plan)}</small>}
        </dd>
      </div>
      {!creation && (
        <div>
          <dt>
            <Clock3 />
            Procedure
          </dt>
          <dd>
            {formatDuration(p.procedureMinutes)}{" "}
            <small>
              {p.recoveryDays ? " + " + days(p.recoveryDays) + " recovery" : " · no recovery"}
            </small>
          </dd>
        </div>
      )}
      <div>
        <dt>
          <Banknote />
          Price
        </dt>
        <dd>
          {price(p.cost)} <small>{p.brought ? " · yours" : " · surgery included"}</small>
        </dd>
      </div>
      <div>
        <dt>
          <Fingerprint />
          Humanity loss
        </dt>
        <dd>
          {creation ? item.humanityLoss : dosage(plan)}
          {!creation && f && f.worst.loss > 0 && (
            <small> · {range(f.best.loss, f.worst.loss)}</small>
          )}
        </dd>
      </div>
    </dl>
  );
}

export function Fit(props: Props) {
  const { plan, studio } = props;
  const { item, conflict, procedure } = plan;
  const [more, setMore] = useState(false);
  const text = worthInAFight(item.id) ?? item.notes ?? whatItHelps(item.id);
  const missing = (!studio.room.chair || !!plan.graft?.short) && plan.needsBase;
  const status = conflict
    ? "Conflict"
    : plan.reason
      ? "No room"
      : plan.chip
        ? "Chipware"
        : missing
          ? needsText(plan)
          : procedure.quantity > 1
            ? "Paired " + (item.category === "cyberoptics" ? "optics" : "set")
            : item.foundational
              ? "Foundation"
              : "Compatible";
  const detailed =
    plan.needsBase ||
    procedure.quantity > 1 ||
    plan.strips.length > 1 ||
    !!plan.graft ||
    !!plan.requires ||
    plan.chip ||
    !item.install ||
    item.install === "N/A";
  return (
    <>
      <h2
        className="cw-heading"
        data-mixed={item.name.includes("ß")}
        data-long={item.name.length > 22}
      >
        {item.name}
      </h2>
      <button
        type="button"
        className="cw-about"
        onClick={() => setMore(true)}
        aria-label={"Details for " + item.name}
      >
        <Art item={item} large />
        <span>
          <b className={plan.reason || missing ? "cw-missing" : "cw-current"}>
            {plan.reason ? <LockKeyhole /> : missing ? <AlertTriangle /> : <CheckCircle2 />}
            {status}
            {plan.fittedCount > 0 && " · " + plan.fittedCount + " fitted"}
            <Info />
          </b>
          {text}
        </span>
      </button>
      {plan.reason ? (
        <section className="cw-block">
          <h4 className="cw-kicker">
            Why it won't fit
            <i />
          </h4>
          {conflict && (
            <div className="cw-line">
              <Art item={getCyberware(conflict.conflict.itemId)} />
              <span>
                {itemName(conflict.conflict.itemId)}
                <small>Already fitted</small>
              </span>
              <LockKeyhole />
            </div>
          )}
          <p>{plan.reason}</p>
        </section>
      ) : detailed ? (
        <Requirements {...props} />
      ) : (
        <Facts plan={plan} creation={!!studio.room.chair} />
      )}
      {plan.chip && (
        <p className="cw-hint">
          Loose chipware has no surgical procedure.{" "}
          {plan.needsBase ? "You can preview the missing hardware here." : ""}
        </p>
      )}
      {more && (
        <Details
          item={item}
          chair={!!studio.room.chair}
          prerequisite={plan.prerequisite}
          close={() => setMore(false)}
        />
      )}
    </>
  );
}

/** Keep the odds beside the action even if the parts list needs scrolling. */
export function Chance({ plan, odds }: { plan: CyberwarePreview; odds: () => void }) {
  const f = plan.forecast;
  if (!f || f.best.loss === f.worst.loss) return null;
  return (
    <button
      type="button"
      className="cw-chance"
      data-risk={!!(f.empChance || f.riskChance)}
      onClick={odds}
    >
      {f.empChance || f.riskChance ? <AlertTriangle /> : <Fingerprint />}
      {riskText(f)} <ChevronRight />
    </button>
  );
}

function Details({
  item,
  chair,
  installed = false,
  prerequisite,
  close,
}: {
  item: CatalogCyberware;
  chair: boolean;
  installed?: boolean;
  prerequisite?: string | null;
  close: () => void;
}) {
  const fight = worthInAFight(item.id);
  const perk = whatItHelps(item.id);
  return (
    <Overlay
      title={item.name}
      kicker={item.category + (installed ? " / Fitted" : " / Details")}
      close={close}
      kind="cw-info"
    >
      <div className="cw-info-body">
        <Art item={item} large />
        {fight && (
          <p>
            <b>In a fight</b> {fight}
          </p>
        )}
        {perk && <p>{perk}</p>}
        <p>{item.notes}</p>
        <p>
          {price(item.cost)} each · {chair ? item.humanityLoss : (item.humanityLossDice ?? 0)}{" "}
          Humanity per piece
        </p>
        {prerequisite && <p className="cw-missing">{prerequisite}</p>}
      </div>
    </Overlay>
  );
}
