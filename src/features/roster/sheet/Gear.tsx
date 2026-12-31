import { useEffect, useRef, useState } from "react";
import { useMinWidth } from "@/hooks/use-min-width";
import { ChevronRight } from "lucide-react";
import { outfitOf, outfitPieces } from "@/engine/outfits";
import { outfitStill } from "@/features/creator/pictures";
import { ItemInfo } from "@/features/chargen/ItemInfo";
import { ITEM_FLAVOR } from "@/features/chargen/itemFlavor";
import { HardwareArt } from "./HardwareArt";
import { damaged, type KitLine, type SavedSheet } from "./saved";

const sections = [
  ["weapon", "Weapons"],
  ["armor", "Armor"],
  ["ammunition", "Ammunition"],
  ["gear", "Gear"],
  ["fashion", "Outfit"],
] as const;

type Piece = { line: KitLine; frame: SavedSheet["model"]["traits"]["frame"] };

function styleFor({ item }: KitLine) {
  if (item && "styleId" in item && outfitPieces(item.styleId).includes(item.id))
    return outfitOf(item.styleId);
  return null;
}

function GearArt({ line, frame, large = false }: Piece & { large?: boolean }) {
  const style = styleFor(line);
  if (style && line.item && "slot" in line.item)
    return (
      <span className="cs-outfit" data-piece={line.item.slot}>
        <img src={outfitStill(style.id, frame)} alt="" />
      </span>
    );
  return (
    <HardwareArt
      kind={line.kind}
      id={line.id}
      name={line.name}
      head={line.location === "head"}
      worn={damaged(line)}
      large={large}
    />
  );
}

function Inspection({ line, frame }: Piece) {
  const { item, kind, name, location, currentSp, count, cost } = line;
  const weapon = item && "damage" in item ? item : null;
  const armor = item && "sp" in item ? item : null;
  const notes =
    (item && ("notes" in item ? item.notes : null)) ||
    (item && "description" in item && item.description);
  const flavor = ITEM_FLAVOR[line.id];
  const style = styleFor(line);
  return (
    <div className="cs-inspection" aria-live="polite">
      <div className="cs-section">{location ?? kind}</div>
      <h3>{name}</h3>
      {line.broken && <p className="cs-damaged">Broken</p>}
      {damaged(line) && <p className="cs-damaged">Damaged armor</p>}
      {(kind !== "fashion" || style) && (
        <div className="cs-inspect-art">
          <GearArt line={line} frame={frame} large />
        </div>
      )}
      {flavor && <p className="cs-flavor">{flavor}</p>}
      <dl className="cs-facts">
        {weapon && (
          <>
            <div>
              <dt>Damage</dt>
              <dd>{weapon.damage}</dd>
            </div>
            <div>
              <dt>Skill</dt>
              <dd>{weapon.skill}</dd>
            </div>
            <div>
              <dt>Magazine</dt>
              <dd>
                {line.loaded != null && weapon.magazine != null
                  ? line.loaded + " / " + weapon.magazine + " loaded"
                  : (weapon.magazine ?? "—")}
              </dd>
            </div>
            <div>
              <dt>Rate of fire</dt>
              <dd>{weapon.rof}</dd>
            </div>
            <div>
              <dt>Hands</dt>
              <dd>{weapon.handsRequired}</dd>
            </div>
          </>
        )}
        {armor && (
          <>
            {armor.sp != null && (
              <div>
                <dt>Stopping power</dt>
                <dd>
                  {currentSp} / {armor.sp}
                </dd>
              </div>
            )}
            {armor.hp != null && (
              <div>
                <dt>Hit points</dt>
                <dd>{armor.hp}</dd>
              </div>
            )}
            <div>
              <dt>Penalty</dt>
              <dd>
                {armor.penalty ? `${armor.penalty.value} ${armor.penalty.stats.join("/")}` : "None"}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>Quantity</dt>
          <dd>{count}</dd>
        </div>
        {cost != null && (
          <div>
            <dt>Cost</dt>
            <dd>{cost} eb</dd>
          </div>
        )}
      </dl>
      {style && (
        <>
          <h4 className="cs-section">{style.name}</h4>
          <dl className="cs-facts">
            <div>
              <dt>Fits in</dt>
              <dd>{style.fits}</dd>
            </div>
            <div>
              <dt>Stands out</dt>
              <dd>{style.out}</dd>
            </div>
          </dl>
        </>
      )}
      {notes && <p>{notes}</p>}
      {item &&
        (kind === "weapon" || kind === "armor" || kind === "gear" || kind === "ammunition") && (
          <div className="cs-catalog">
            Catalogue details <ItemInfo kind={kind} item={item} />
          </div>
        )}
    </div>
  );
}

export function Gear({ file, initial }: { file: SavedSheet; initial: string | undefined }) {
  const { frame } = file.model.traits;
  const [selected, setSelected] = useState(initial);
  const split = useMinWidth(621);
  const picked = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!split && selected) {
      picked.current?.scrollIntoView({ block: "start" });
    }
  }, [split, selected]);
  const sectionsOnFile = sections
    .map(([kind, label]) => ({ label, lines: file.gear.filter((l) => l.kind === kind) }))
    .filter((s) => s.lines.length);
  const active =
    file.gear.find((line) => line.key === selected) ??
    (split ? sectionsOnFile[0]?.lines[0] : undefined);
  return (
    <div className="cs-gear cs-pane">
      <div className="cs-toolbar">
        <h2 className="cs-section">Loadout</h2>
        <span>{file.cash} eb</span>
      </div>
      {!sectionsOnFile.length ? (
        <p className="cs-empty">No gear on file.</p>
      ) : (
        <div className="cs-inventory">
          <div>
            {sectionsOnFile.map((group) => (
              <section key={group.label}>
                <h3 className="cs-group">{group.label}</h3>
                {group.lines.map((line) => (
                  <div key={line.key}>
                    <button
                      type="button"
                      className="cs-gear-line"
                      ref={active === line ? picked : undefined}
                      aria-pressed={split ? active === line : undefined}
                      aria-expanded={!split ? active === line : undefined}
                      onClick={() => setSelected(!split && active === line ? undefined : line.key)}
                    >
                      <GearArt line={line} frame={frame} />
                      <span>
                        {line.name}
                        {line.location && (
                          <small>
                            {line.worn === false ? "Carried · " : ""}
                            {line.location} {line.currentSp != null && `· ${line.currentSp} SP`}
                          </small>
                        )}
                      </span>
                      {line.count > 1 && <b>×{line.count}</b>}
                      <ChevronRight aria-hidden />
                    </button>
                    {!split && active === line && (
                      <div className="cs-inline-detail">
                        <Inspection line={active} frame={frame} />
                      </div>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </div>
          {split && active && (
            <div className="cs-side-detail">
              <Inspection line={active} frame={frame} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
