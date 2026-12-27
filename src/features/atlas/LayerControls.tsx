import { layerIcons, layerPrompts } from "./layerStyle";
import { normalize, type Entry } from "./directory";
import { layerNames, layers, type ActiveLayers, type Layer, type LayerNote } from "./mapLayers";
import { coverage, type Coverage } from "./mapSecurity";

const quiet = {
  street: "No word of a market or event right now.",
  contacts: "No reported sightings or known haunts yet.",
  security: "No districts in range.",
  business: "No businesses in range.",
  personal: "No personal stops in range.",
  jobs: "No active job.",
};

export function LayerBar({
  active,
  disabled,
  onToggle,
}: {
  active: Layer[];
  disabled: boolean;
  onToggle: (layer: Layer) => void;
}) {
  return (
    <div className="nc-layers" role="group" aria-label="Map layers">
      {layers.map((layer) => {
        const Icon = layerIcons[layer];
        return (
          <button
            key={layer}
            type="button"
            disabled={disabled}
            data-layer={layer}
            aria-pressed={active.includes(layer)}
            aria-label={layerNames[layer]}
            title={layerNames[layer] + " · " + layerPrompts[layer]}
            onClick={() => onToggle(layer)}
          >
            <Icon aria-hidden />
            <span>{layerNames[layer]}</span>
          </button>
        );
      })}
    </div>
  );
}

function SecurityKey({
  area,
  onArea,
}: {
  area: Coverage | null;
  onArea: (value: Coverage) => void;
}) {
  return (
    <div className="nc-coverage" role="group" aria-label="Filter by district security">
      {Object.values(coverage).map((item) => (
        <button
          type="button"
          key={item.label}
          aria-pressed={area === item}
          onClick={() => onArea(item)}
        >
          <i style={{ background: item.color }} />
          {item.label}
        </button>
      ))}
    </div>
  );
}

function stockMatch(note: LayerNote, query: string) {
  const term = normalize(query);
  return (term && note.stock?.filter((item) => normalize(item).includes(term))) || [];
}

/** Keep the reason for a match visible next to the trip duration. */
export function LayerSummary({
  notes,
  entry,
  query,
}: {
  notes: LayerNote[];
  entry: Entry;
  query: string;
}) {
  const words = normalize(query)
    .split(" ")
    .filter((word) => word && !entry.keywords.includes(word));
  return (
    <>
      {notes.map((note, i) => {
        const { layer, title, detail } = note;
        const matches = stockMatch(note, query);
        // A person's name can occur in an older entry. Show the line
        // that earned this result even when a more recent one exists.
        const fact = words.length
          ? note.facts?.find((line) => {
              const text = normalize(line);
              return words.every((word) => text.includes(word));
            })
          : undefined;
        if (fact)
          return (
            <small key={i} data-layer={layer} className="nc-reason nc-found">
              {fact}
            </small>
          );
        return (
          <small data-layer={layer} className="nc-reason" key={i}>
            <em>{matches.length ? matches.slice(0, 2).join(" · ") : title}</em>
            {detail && detail !== "City signal" && normalize(detail) !== normalize(entry.name) && (
              <> · {detail}</>
            )}
          </small>
        );
      })}
    </>
  );
}

function Readout({ note, query }: { note: LayerNote; query: string }) {
  const { title, detail, layer, stock } = note;
  const Icon = layerIcons[layer];
  const found = stockMatch(note, query);
  return (
    <div className="nc-readout" data-layer={layer}>
      <Icon aria-hidden />
      <div>
        <h3>{layerNames[layer]}</h3>
        <strong>{title}</strong>
        {detail && <p>{detail}</p>}
        {stock &&
          (stock.length ? (
            <>
              {found.length > 0 && (
                <p className="nc-stock-match">
                  {found.slice(0, 3).join(" · ")}
                  {found.length > 3 && " +" + (found.length - 3)}
                </p>
              )}
              <details>
                <summary>Regular stock · {stock.length}</summary>
                <ul>
                  {found.map((item) => (
                    <li key={item}>
                      <mark>{item}</mark>
                    </li>
                  ))}
                  {stock
                    .filter((item) => !found.includes(item))
                    .map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                </ul>
              </details>
            </>
          ) : (
            <p>Check the current selection in person.</p>
          ))}
      </div>
    </div>
  );
}

export function LayerDetails({
  entry,
  overlay,
  query,
}: {
  entry: Entry;
  overlay: ActiveLayers;
  query: string;
}) {
  const here = (overlay.notes.get(entry.key) ?? []).filter((n) => !n.personal);
  const district = entry.isDistrict
    ? []
    : (overlay.notes.get(entry.district.key)?.filter((n) => n.layer === "security") ?? []);
  return (
    <>
      {[...here, ...district].map((note, i) => (
        <Readout note={note} query={query} key={entry.key + i} />
      ))}
    </>
  );
}

export function LayerOverview({
  overlay,
  count,
  constrained,
  onArea,
  query,
}: {
  overlay: ActiveLayers;
  count: number;
  constrained: boolean;
  onArea: (value: Coverage) => void;
  query: string;
}) {
  const first = overlay.active[0]!;
  const single = overlay.active.length === 1;
  const quietTab =
    overlay.personal?.tab === "favorites"
      ? "Save an address with the star to find it here."
      : overlay.personal?.tab === "history"
        ? "No memories to show yet."
        : overlay.personal?.tab === "intel"
          ? "Visit a place to learn more about it."
          : null;
  const term = normalize(query);
  const unplaced = overlay.unplaced.filter(({ title, detail }) =>
    normalize(title + " " + (detail ?? "")).includes(term),
  );
  const empty = !count && !unplaced.length;
  return (
    <>
      {overlay.active.includes("security") && <SecurityKey area={overlay.area} onArea={onArea} />}
      {unplaced.map((note, i) => (
        <Readout key={i} note={note} query={query} />
      ))}
      <div className="nc-layer-count" role="status">
        {empty
          ? constrained || overlay.area !== null
            ? "No matches for this trip."
            : single
              ? (quietTab ?? quiet[first])
              : "No leads on these layers."
          : count
            ? count + (count === 1 ? " location" : " locations") + " · By travel time"
            : "No confirmed destination"}
      </div>
    </>
  );
}
