import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronRight, Fingerprint, Plus, ScanLine } from "lucide-react";
import { partOf } from "@/engine/firstChrome";
import { firstChoice, itemName, type Choice } from "@/features/cyberware/model";
import { bookedPart, useClinicPin } from "@/features/cyberware/pin";
import { RosterPortrait } from "../RosterPortrait";
import { RIPPERDOC_RULES } from "@/engine/catalog";
import { SKIRMISH, type ChromeId } from "@/engine/skirmish/rules";
import { CHROME, INJURY } from "@/features/skirmish/skirmishGear";
import { MENDING, type LastingInjury } from "@/features/campaign/injury";
import { HardwareArt } from "./HardwareArt";
import { Meter } from "./Overview";
import type { Implant } from "./saved";
import type { SheetFile } from "./living";
import { injuryMarker, markersFor } from "./scan/projection";
import { Scanner } from "./scan/Scanner";
import "./cyberware.css";

const Studio = lazy(() => import("@/features/cyberware/Studio"));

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
  preview,
  day,
}: {
  current: Implant;
  items: Implant[];
  select: (id: string) => void;
  preview: (choice: Choice) => void;
  day: number | undefined;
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
        {day != null && (
          <div>
            <dt>Fitted</dt>
            <dd>Day {day}</dd>
          </div>
        )}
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
                <button
                  key={i}
                  type="button"
                  className="cs-slot-free"
                  aria-label={`Preview slot ${i + 1} · ${item.name}`}
                  onClick={() => preview(firstChoice(partOf(item.id), current.id))}
                >
                  <Plus aria-hidden />
                </button>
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

function InjuryReport({ injury }: { injury: LastingInjury }) {
  const { name, does } = INJURY[injury.part];
  return (
    <div className="cs-inspection cs-implant" aria-live="polite">
      <h2 className="cs-section">Lasting injury{injury.day > 0 && " / Day " + injury.day}</h2>
      <h3 className="cs-damaged">{name}</h3>
      <p>{does}</p>
      <dl className="cs-facts">
        <div>
          <dt>Treatment</dt>
          <dd>Ripperdoc</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{MENDING.cost} eb</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{MENDING.hours} hours</dd>
        </div>
      </dl>
    </div>
  );
}

export default function Cyberware({
  file,
  userId,
  initial,
}: {
  file: SheetFile;
  userId: string;
  initial: string | undefined;
}) {
  const { vitals: v, implants, unmatched, model } = file;
  const injury = file.live?.injury;
  const pin = useClinicPin(userId, file.data.character.id);
  const [choice, setChoice] = useState<Choice>();
  const live = file.live;
  const markers = useMemo(() => {
    const pins = markersFor(implants, model.traits);
    if (injury) pins.unshift(injuryMarker(injury.part, INJURY[injury.part].name, model.traits));
    return pins;
  }, [implants, model.traits, injury]);
  const [focal, setFocal] = useState<{ id: string } | null>(initial ? { id: initial } : null);
  const current =
    implants.find((i) => i.id === focal?.id) ??
    implants.find((i) => i.item_id === "neural_link") ??
    implants.find((i) => i.capacity) ??
    implants[0];
  const examining = injury && (focal?.id === "injury" || !current);
  const fitted = file.live?.cyberware.find((row) => row.id === current?.id);
  const [expanded, setExpanded] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const lab = useRef<HTMLDivElement>(null);
  const previous = useRef(expanded);
  useLayoutEffect(() => {
    if (previous.current === expanded) return;
    previous.current = expanded;
    const fill = expanded && matchMedia("(max-width: 860px)").matches;
    (fill ? lab : pane).current?.scrollIntoView({ block: "start" });
  }, [expanded]);
  useEffect(() => {
    if (!expanded) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Collapse before a surrounding sheet can close. An open dropdown or
      // portrait has focus in its own portal and handles its own Escape.
      if (
        e.target instanceof Node &&
        e.target !== document.body &&
        !pane.current?.closest(".cs")?.contains(e.target)
      )
        return;
      e.stopPropagation();
      e.preventDefault();
      setExpanded(false);
    };
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  }, [expanded]);
  function select(id: string) {
    setFocal({ id });
    if (inspector.current) inspector.current.scrollTop = 0;
    if (!expanded) pane.current?.scrollIntoView({ block: "start" });
  }
  function preview(wanted: Choice) {
    setExpanded(false);
    setChoice(wanted);
    pane.current?.scrollIntoView({ block: "start" });
  }
  if (choice)
    return (
      <Suspense fallback={<p role="status">Loading preview…</p>}>
        <Studio
          mode="sheet"
          pin={{
            ...pin,
            current: pin.current ? bookedPart(pin.current, live?.cyberware ?? implants) : null,
          }}
          initial={choice}
          photo={<RosterPortrait entry={file.data.character} />}
          who={{
            name: file.build.handle || file.build.name,
            placement: model.traits.placement ?? {},
            day: live?.campaign.day ?? 1,
            maximum: v.humanityMax ?? null,
            emp: v.emp,
          }}
          room={{
            installed: implants.map((r) => ({
              id: r.id,
              itemId: r.item_id,
              foundationId: r.foundational_for,
            })),
            cash: file.cash,
            humanity: live?.vitals.humanity_current ?? v.humanity ?? null,
            inventory: live?.inventory ?? [],
            waiting: !!live?.waiting,
            steady: !!live?.steady,
          }}
          inspect={(id) => {
            setChoice(undefined);
            select(id);
          }}
          leave={() => setChoice(undefined)}
        />
      </Suspense>
    );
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
      <div className="cs-lab" ref={lab}>
        <Scanner
          markers={markers}
          selected={examining ? "injury" : current?.id}
          look={model.traits}
          select={select}
          expanded={expanded}
          expand={() => setExpanded(!expanded)}
          focal={focal}
        />
        <div className="cs-reader" ref={inspector}>
          <button
            type="button"
            className="cs-try"
            onClick={() =>
              preview(
                pin.current
                  ? bookedPart(pin.current, live?.cyberware ?? implants)
                  : firstChoice(
                      current ? partOf(current.item_id) : "mind",
                      current?.capacity ? current.id : undefined,
                    ),
              )
            }
          >
            {pin.current ? (
              <>
                <Bookmark />
                Pinned · {itemName(pin.current.itemId)}
              </>
            ) : (
              <>
                <ScanLine />
                Preview cyberware
              </>
            )}
            <ChevronRight />
          </button>
          {examining && injury ? (
            <InjuryReport injury={injury} />
          ) : current ? (
            <Details
              current={current}
              items={implants}
              preview={preview}
              select={select}
              day={fitted?.source_character_cyberware_id ? undefined : fitted?.installed_day}
            />
          ) : (
            <div className="cs-inspection">
              <h2 className="cs-section">Cyberware</h2>
              <p>{unmatched.length ? "No mapped implants." : "No cyberware installed."}</p>
            </div>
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
            Anatomy credits ↗︎
          </a>
        </div>
      </div>
    </div>
  );
}
