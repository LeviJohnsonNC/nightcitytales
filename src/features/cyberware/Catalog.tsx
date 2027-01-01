import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  LockKeyhole,
  Search,
  Trash2,
} from "lucide-react";
import { getCyberware, type CatalogCyberware } from "@/engine/catalog";
import { partOf } from "@/engine/firstChrome";
import { removedWith, type CyberwarePreview } from "@/engine/cyberwarePreview";
import { Overlay } from "./Overlay";
import { Art } from "./Fit";
import { countName, itemName, needsText, partName, price, spreadFor, type Creation } from "./model";

function status(plan: CyberwarePreview, creation: boolean) {
  if (plan.conflict) return "Conflict";
  if (plan.reason) return "No room";
  if (plan.chip) return "Chipware";
  if ((!creation || plan.graft?.short) && plan.needsBase) return needsText(plan);
  if (plan.short) return price(plan.short) + " short";
  if (creation && plan.forecast?.riskChance) return "Humanity too low";
  return null;
}
type Shop = {
  catalog: CatalogCyberware[];
  creation: boolean;
  get: (id: string) => CyberwarePreview;
  pick: (id: string) => void;
};

export function Tray({
  catalog,
  get,
  pick,
  creation,
  itemId,
  fitted,
  shortcuts,
  browse,
  manage,
}: Shop & {
  itemId: string;
  fitted: boolean;
  shortcuts: ReactNode;
  browse: () => void;
  manage?: (() => void) | undefined;
}) {
  const { items, before, after, multiple } = spreadFor(itemId, catalog);
  const set = items.map(get);
  const current = get(itemId);
  const base = current.strips.find((b) => b.targeted && b.existing);
  const slot = base?.slots.find((s) => s.proposed)?.number;
  const label =
    !fitted && base && slot && current.procedure.quantity === 1
      ? "Option slot " + String(slot).padStart(2, "0")
      : partName(partOf(itemId));
  return (
    <section className="cw-tray" aria-label="Nearby options">
      <div className="cw-tray-nav">
        <h3 className="cw-kicker">
          {label}
          <i />
        </h3>
        {shortcuts}
        {manage && (
          <button type="button" className="cw-link" onClick={manage}>
            <Layers />
            Your build
          </button>
        )}
        <button type="button" className="cw-link" onClick={browse}>
          <Search />
          All chrome
        </button>
        {multiple && (
          <div>
            <button
              className="cw-icon"
              aria-label="Previous options"
              type="button"
              onClick={() => pick(before)}
            >
              <ChevronLeft />
            </button>
            <button
              className="cw-icon"
              aria-label="Next options"
              type="button"
              onClick={() => pick(after)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="cw-tiles">
        {set.map((plan) => {
          const { item } = plan;
          const reason = status(plan, creation);
          const installed = fitted && itemId === item.id;
          return (
            <button
              type="button"
              key={item.id}
              className="cw-tile"
              aria-pressed={item.id === itemId}
              onClick={() => pick(item.id)}
              aria-label={`Preview ${item.name} · ${reason ?? price(plan.cost)}`}
              data-blocked={!installed && !!reason}
              data-long={item.name.length > 24 || (reason?.length ?? 0) > 22}
            >
              <Art item={item} />
              <span>
                {item.name}
                <small>
                  {installed ? (
                    "Fitted"
                  ) : reason ? (
                    <>
                      <LockKeyhole />
                      {reason.startsWith("Needs ") && reason.length > 22 ? "Needs parts" : reason}
                    </>
                  ) : (
                    price(plan.cost) + (plan.needsBase || plan.procedure.quantity > 1 ? " set" : "")
                  )}
                </small>
              </span>
              {item.id === itemId && (
                <i>
                  <Check />
                </i>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Catalog({
  catalog,
  get,
  pick,
  creation,
  close,
  filter,
}: Shop & { close: () => void; filter: string | null }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(filter ?? "");
  const [available, setAvailable] = useState(false);
  const needle = query.trim().toLocaleLowerCase();
  const rows = catalog
    .filter(
      (c) =>
        (!category || c.category === category) &&
        [c.name, c.category, c.id.replaceAll("_", " "), c.requires && itemName(c.requires)].some(
          (label) => label?.toLowerCase().includes(needle),
        ),
    )
    .map((c) => get(c.id))
    .filter((p) => !available || !status(p, creation));
  return (
    <Overlay
      kind="cw-catalog"
      kicker={creation ? "The chair" : "Cyberware"}
      title="All chrome"
      close={close}
    >
      <div className="cw-filters">
        <label>
          <Search />
          <input
            type="search"
            aria-label="Search cyberware"
            placeholder={`Search ${catalog.length} items…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {[...new Set(catalog.map((i) => i.category))].sort().map((cat) => (
            <option value={cat} key={cat}>
              {cat}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
          />{" "}
          Fits now
        </label>
      </div>
      <Results
        key={query + category + String(available)}
        rows={rows}
        creation={creation}
        pick={pick}
      />
    </Overlay>
  );
}

// The browser's lazy image margin can include this entire scroll pane.
// Keep every button searchable and tabbable, but load the cutouts just ahead
// of the scroll position. Scrolling should never recompute the fitting plans.
function Results({
  rows,
  creation,
  pick,
}: Pick<Shop, "creation" | "pick"> & { rows: CyberwarePreview[] }) {
  const list = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(() =>
    typeof IntersectionObserver === "undefined" ? null : new Set<string>(),
  );
  useEffect(() => {
    const root = list.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const ids: string[] = [];
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || !(target instanceof HTMLButtonElement)) continue;
          observer.unobserve(target);
          ids.push(target.value);
        }
        if (ids.length) setLoaded((seen) => new Set([...(seen ?? []), ...ids]));
      },
      { root, rootMargin: "160px 0px" },
    );
    root.querySelectorAll("button").forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [rows]);
  return (
    <div ref={list} className="cw-list">
      {!rows.length && <p>No matches. Try another name or category.</p>}
      {rows.map((plan) => {
        const { item, procedure } = plan;
        const reason = status(plan, creation);
        return (
          <button
            key={item.id}
            value={item.id}
            type="button"
            className="cw-line"
            onClick={() => pick(item.id)}
          >
            {!loaded || loaded.has(item.id) ? (
              <Art item={item} />
            ) : (
              <i aria-hidden className="cw-thumbnail" />
            )}
            <span>
              {countName(item, procedure.quantity)}
              <small className={reason ? "cw-missing" : ""}>
                {plan.fittedCount > 0 && plan.fittedCount + " fitted · "}
                {reason ?? item.install + " · " + item.category}
              </small>
            </span>
            <b>
              {price(plan.reason ? procedure.cost : plan.cost)}
              {plan.needsBase && <small>full set</small>}
            </b>
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
}

export function Build({
  studio,
  close,
  preview,
}: {
  studio: Creation;
  close: () => void;
  preview: (id: string) => void;
}) {
  const [taking, setTaking] = useState<string>();
  const rows = studio.room.installed;
  const remove = taking ? removedWith(rows, taking) : [];
  return (
    <Overlay
      title={taking ? "Take this out?" : "Your build"}
      kicker="First chrome"
      close={close}
      kind="cw-build"
    >
      <div className="cw-list">
        {!rows.length && <p>Nothing fitted yet. Choose an implant to preview its full set.</p>}
        {taking ? (
          <>
            <p>
              Everything below will come out together, including any options that need the missing
              hardware.
            </p>
            {remove.map((r) => (
              <div className="cw-line" key={r.id}>
                <Art item={getCyberware(r.itemId)} />
                {itemName(r.itemId)}
              </div>
            ))}
          </>
        ) : (
          [...new Set(rows.map((r) => r.itemId))].map((id) => {
            const item = getCyberware(id);
            const count = rows.filter((r) => r.itemId === id).length;
            return (
              <div className="cw-line" key={id}>
                <Art item={item} />
                <button type="button" className="cw-link" onClick={() => preview(id)}>
                  {countName(item, count)}
                </button>
                <button
                  type="button"
                  className="cw-mini"
                  onClick={() => setTaking(id)}
                  aria-label={"Remove " + item.name}
                >
                  <Trash2 />
                  Remove
                </button>
              </div>
            );
          })
        )}
      </div>
      <footer>
        {taking ? (
          <>
            <button className="cw-mini" type="button" onClick={() => setTaking(undefined)}>
              Keep it
            </button>
            <button
              className="cw-primary"
              type="button"
              onClick={() => {
                studio.remove(taking);
                setTaking(undefined);
              }}
            >
              Remove {remove.length} {remove.length === 1 ? "piece" : "pieces"}
            </button>
          </>
        ) : (
          <button type="button" className="cw-mini" onClick={close}>
            Back to preview
          </button>
        )}
      </footer>
    </Overlay>
  );
}
