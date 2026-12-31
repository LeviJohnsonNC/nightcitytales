import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Fingerprint, List } from "lucide-react";
import { RIPPERDOC_RULES } from "@/engine/catalog";
import { SKIRMISH, type ChromeId } from "@/engine/skirmish/rules";
import { CHROME } from "@/features/skirmish/skirmishGear";
import { HardwareArt } from "./HardwareArt";
import { Meter } from "./Overview";
import type { Implant, SavedSheet } from "./saved";
import { markersFor } from "./scan/projection";
import { Scanner } from "./scan/Scanner";
import "./cyberware.css";

const moves: Record<string, ChromeId> = SKIRMISH.kit.chrome as Record<string, ChromeId>;
function category(implant: Implant) {
  return RIPPERDOC_RULES.exclusiveGroups["speedware"]?.includes(implant.item_id)
    ? "Speedware"
    : implant.item.category;
}

function Details({
  current,
  items,
  select,
}: {
  current: Implant;
  items: Implant[];
  select: (id: string) => void;
}) {
  const { item, capacity, loss } = current;
  const parent = items.find((row) => row.id === current.foundational_for);
  const children = items.filter((row) => row.foundational_for === current.id);
  const slots = children.flatMap((row) => Array.from({ length: row.item.slotsUsed }, () => row));
  const move = moves[item.id];
  const [lead, ...rest] = (item.notes ?? "").split(/(?<=\.)\s+/);
  return (
    <div className="cs-inspection cs-implant" aria-live="polite" aria-atomic="true">
      <h2 className="cs-section">
        {category(current)} {current.side && " / " + current.side}
      </h2>
      <h3>{item.name}</h3>
      <div className="cs-inspect-art" key={`art-${current.id}`}>
        <HardwareArt kind="cyberware" id={item.id} name={item.name} large />
      </div>
      {move ? (
        <>
          <h4 className="cs-benefit">
            {move === "sandevistan"
              ? `+${SKIRMISH.chrome.sandevistan.actions} actions`
              : CHROME[move].label}
          </h4>
          <p>{CHROME[move].does}</p>
        </>
      ) : (
        <p>{lead}</p>
      )}
      <dl className="cs-facts">
        <div>
          <dt>Installation</dt>
          <dd>{item.install}</dd>
        </div>
        <div>
          <dt>Humanity loss</dt>
          <dd>{loss}</dd>
        </div>
      </dl>
      {capacity && (
        <section className="cs-options">
          <h4 className="cs-section">
            Option slots{" "}
            <span>
              {capacity.used} / {capacity.slots}
            </span>
          </h4>
          <div className="cs-sockets">
            {Array.from({ length: capacity.slots }, (_, i) => {
              const child = slots[i];
              return child ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => select(child.id)}
                  aria-label={`Slot ${i + 1} · ${child.item.name}`}
                >
                  <HardwareArt kind="cyberware" id={child.item_id} name={child.item.name} />
                </button>
              ) : (
                <span key={i} title="Available slot" />
              );
            })}
          </div>
        </section>
      )}
      {parent && <h4 className="cs-section">Installed in</h4>}
      {(parent ? [parent] : children).map((row) => (
        <button key={row.id} className="cs-attached" type="button" onClick={() => select(row.id)}>
          {parent && <HardwareArt kind="cyberware" id={row.item_id} name={row.item.name} />}
          <span>
            {row.item.name}
            <small>
              {row.capacity
                ? `${row.capacity.used} of ${row.capacity.slots} slots used`
                : category(row)}
            </small>
          </span>
          <ChevronRight aria-hidden />
        </button>
      ))}
      {(move || rest.length > 0) && (
        <details key={`rules-${current.id}`}>
          <summary>{move ? "Tabletop rules" : "More details"}</summary>
          <p>{move ? item.notes : rest.join(" ")}</p>
        </details>
      )}
    </div>
  );
}

export default function Cyberware({ file }: { file: SavedSheet }) {
  const { vitals: v, implants, unmatched, model } = file;
  const markers = useMemo(() => markersFor(implants, model.traits), [implants, model.traits]);
  const [focal, setFocal] = useState<{ id: string } | null>(null);
  const current =
    implants.find((i) => i.id === focal?.id) ??
    implants.find((i) => i.item_id === "neural_link") ??
    implants.find((i) => i.capacity) ??
    implants[0];
  const [expanded, setExpanded] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const installedList = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [expanded]);
  function select(id: string) {
    setFocal({ id });
    if (inspector.current) inspector.current.scrollTop = 0;
    if (installedList.current) installedList.current.open = false;
    if (!expanded) pane.current?.scrollIntoView({ block: "start" });
  }
  return (
    <div ref={pane} className="cs-chrome" data-expanded={expanded}>
      <div className="cs-toll">
        <div>
          <Fingerprint aria-hidden />
          Humanity <b>{v.humanity ?? "—"}</b>
          <small>/ {v.humanityMax ?? "—"}</small>
          <Meter value={v.humanity} max={v.humanityMax} />
        </div>
        <span>
          Empathy <b>{v.emp ?? "—"}</b>
        </span>
        <span>
          Humanity lost <b>{v.lost ?? "—"}</b>
        </span>
      </div>
      <div className="cs-lab">
        <Scanner
          markers={markers}
          selected={current?.id}
          look={model.traits}
          select={select}
          cartridge={current?.item_id === "sandevistan" || current?.item_id === "kerenzikov"}
          expanded={expanded}
          expand={() => setExpanded(!expanded)}
          focal={focal}
        />
        <div className="cs-reader" ref={inspector}>
          {current ? (
            <Details current={current} items={implants} select={select} />
          ) : (
            <div className="cs-inspection">
              <h2 className="cs-section">Cyberware</h2>
              <p>{unmatched.length ? "No mapped implants." : "No cyberware installed."}</p>
            </div>
          )}
          {markers.length > 0 && (
            <details ref={installedList} className="cs-installed">
              <summary>
                <List aria-hidden />
                Installed <span>{markers.length}</span>
              </summary>
              {markers.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  aria-pressed={m.id === current?.id}
                  onClick={() => select(m.id)}
                >
                  {m.name}
                  <ChevronRight aria-hidden />
                </button>
              ))}
            </details>
          )}
          {unmatched.length > 0 && (
            <div>
              <h3 className="cs-section">Also on file</h3>
              {unmatched.map((label, i) => (
                <p key={i}>{label}</p>
              ))}
            </div>
          )}
          <a className="cs-credit" target="_blank" rel="noreferrer" href="/models/scan.txt">
            Anatomy credits ↗
          </a>
        </div>
      </div>
    </div>
  );
}
