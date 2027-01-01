import type { FittingRoom, CyberwarePreview } from "@/engine/cyberwarePreview";
import { HardwareArt } from "@/features/roster/sheet/HardwareArt";
import { imagePath, itemName, sideOf, type Person } from "./model";

type Tone = "current" | "proposed" | "missing";
type Region =
  | "neck"
  | "wrist"
  | "ear"
  | "chest"
  | "eyes"
  | "arm"
  | "hand"
  | "legs"
  | "feet"
  | "face"
  | "device";
type Spot = { x: number; y: number; size: number; rotate?: number; labelY?: number };

const backgrounds: Record<Region, [string, string]> = {
  neck: ["core", "0 0"],
  wrist: ["core", "100% 0"],
  ear: ["core", "0 100%"],
  chest: ["core", "100% 100%"],
  arm: ["limbs", "0 0"],
  hand: ["limbs", "100% 0"],
  legs: ["limbs", "0 100%"],
  feet: ["limbs", "100% 100%"],
  eyes: ["eyes", "center"],
  face: ["eyes", "center"],
  device: ["", "center"],
};
const ghosts: Record<string, string> = {
  chipware_socket: "left top",
  interface_plugs: "left bottom",
  braindance_recorder: "right top",
  kerenzikov: "right bottom",
};

function anatomy(plan: CyberwarePreview): Region {
  const { id, category } = plan.item;
  if (["mr_studd", "midnight_lady", "contraceptive_implant"].includes(id)) return "device";
  if (["interface_plugs", "skinwatch", "biomonitor"].includes(id)) return "wrist";
  if (
    ["neuralware"].includes(category) ||
    ["cybersnake", "audiovox", "gills", "sensor_array"].includes(id)
  )
    return "neck";
  if (category === "cyberaudio" || id === "emp_threading") return "ear";
  if (category === "cyberoptics") return "eyes";
  if (["techhair", "multioptic_mount", "shift_tacts", "nasal_filters", "vampyres"].includes(id))
    return "face";
  if (id.includes("foot")) return "feet";
  if (id === "jump_booster" || plan.strips.some((b) => b.itemId === "cyberleg" && b.targeted))
    return "legs";
  if (
    id.includes("hand") ||
    ["wolvers", "rippers", "scratchers", "subdermal_grip", "big_knucks", "slice_n_dice"].includes(
      id,
    )
  )
    return "hand";
  if (category === "cyberlimbs" || id === "artificial_shoulder_mount") return "arm";
  return "chest";
}

const positions: Record<Region, Spot> = {
  neck: { x: 62, y: 41, size: 35, rotate: -7, labelY: 37 },
  wrist: { x: 55, y: 63, size: 34, rotate: -3, labelY: 54 },
  ear: { x: 69, y: 42, size: 34, rotate: -13 },
  chest: { x: 57, y: 48, size: 42 },
  arm: { x: 59, y: 75, size: 40, rotate: 55, labelY: 61 },
  hand: { x: 53, y: 49, size: 45, rotate: 5 },
  legs: { x: 31, y: 37, size: 29 },
  feet: { x: 30, y: 54, size: 33 },
  eyes: { x: 29, y: 33, size: 29 },
  face: { x: 51, y: 33, size: 38 },
  device: { x: 50, y: 43, size: 76, labelY: 78 },
};
const mounts: Record<string, Spot> = {
  neural_link: { x: 68, y: 17, size: 19, labelY: 21 },
  braindance_recorder: { x: 44, y: 14, size: 27, rotate: -25, labelY: 33 },
  kerenzikov: { x: 64, y: 75, size: 32, rotate: 5, labelY: 68 },
  sandevistan: { x: 65, y: 75, size: 34, rotate: -34, labelY: 75 },
  skinwatch: { x: 40, y: 22, size: 28, rotate: 12, labelY: 15 },
  techhair: { x: 49, y: 18, size: 41, labelY: 35 },
  nasal_filters: { x: 50, y: 57, size: 18 },
  vampyres: { x: 51, y: 69, size: 24 },
  cyberarm: { x: 56, y: 31, size: 47, rotate: -31 },
  artificial_shoulder_mount: { x: 44, y: 16, size: 32, labelY: 32 },
  shoulder_cam: { x: 44, y: 16, size: 32, labelY: 32 },
  cyberleg: { x: 31, y: 42, size: 38 },
};

function Hardware({ id, spot, tone }: { id: string; spot: Spot; tone: Tone }) {
  const ghost = tone === "proposed" && ghosts[id];
  return (
    <div
      className={"cw-implant cw-" + tone}
      style={{
        left: spot.x + "%",
        top: spot.y + "%",
        width: spot.size + "%",
        transform: `translate(-50%,-50%) rotate(${spot.rotate ?? 0}deg)`,
      }}
    >
      {ghost ? (
        <i
          className="cw-ghost"
          style={{ backgroundImage: `url(${imagePath("ghosts")})`, backgroundPosition: ghost }}
        />
      ) : (
        <HardwareArt kind="cyberware" id={id} name={itemName(id)} large />
      )}
    </div>
  );
}

function Marker({
  spot,
  text,
  tone,
  onClick,
  right = false,
  eye = false,
}: {
  spot: Spot;
  text: string;
  tone: Tone;
  onClick?: () => void;
  right?: boolean;
  eye?: boolean;
}) {
  const { x, y } = spot;
  const tagY = spot.labelY ?? (y < 42 ? y + 14 : y - 10);
  const content = <>{text}</>;
  const style = { top: tagY + "%", ...(right ? { right: "4%" } : { left: "4%" }) };
  return (
    <div className={"cw-marker cw-" + tone}>
      <svg viewBox="0 0 1000 1250" preserveAspectRatio="none" fill="none" aria-hidden>
        <path
          d={`M${10 * x} ${12.5 * y} L${eye ? x * 10 + (right ? 60 : -60) : x * 10 + (right ? 95 : -95)} ${12.5 * tagY} H${right ? 882 : 118}`}
          stroke="currentColor"
          strokeWidth="2.8"
        />
        <circle
          cx={x * 10}
          cy={y * 12.5}
          r="14"
          stroke="currentColor"
          strokeWidth="2.8"
          fill="#030407aa"
        />
        <circle cx={x * 10} cy={y * 12.5} r="5" fill="currentColor" />
      </svg>
      {onClick ? (
        <button className="cw-tag" type="button" style={style} onClick={onClick}>
          {content}
        </button>
      ) : (
        <span className="cw-tag" style={style}>
          {content}
        </span>
      )}
    </div>
  );
}

function Fibers({ at }: { at: Spot }) {
  const x = at.x * 10,
    y = at.y * 12.5;
  return (
    <svg
      className="cw-fibers"
      viewBox="0 0 1000 1250"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden
    >
      <g transform={`translate(${x} ${y})`} stroke="currentColor">
        {[-10, 0, 10].map((i) => (
          <path
            key={i}
            transform={`translate(${i} 0)`}
            d="M0 0 C132 -192 24 -213 70 -287"
            strokeWidth={i ? 2 : 5}
          />
        ))}
        <path
          d="M0 0 Q-180 0 -225 102 T-557 225 M-15 42 Q10 161 -89 255 T-144 604 M56 2 Q159 137 236 107 T540 286 M-45 30 Q-299 -43 -304 97 T-600 106"
          strokeWidth="2.8"
        />
        <path
          d="M0 0 C132 -192 24 -213 70 -287"
          stroke="#ffaac8"
          strokeWidth="3"
          strokeDasharray="11 9"
        />
      </g>
    </svg>
  );
}

type ProjectionProps = {
  room: FittingRoom;
  plan: CyberwarePreview;
  who: Person;
  before: boolean;
  completed?: boolean;
  labels?: boolean;
  inspect?: (id: string) => void;
  showNext?: () => void;
};

function Eye({ left, tone, id }: { left: boolean; tone: Tone; id: string }) {
  const sign = left ? 1 : -1;
  const dash =
    tone === "missing"
      ? "10 10"
      : id === "anti_dazzle"
        ? "5 5"
        : id === "targeting_scope"
          ? "56 8"
          : "170 22 13 21";
  return (
    <svg
      className={"cw-iris cw-" + tone}
      viewBox="0 0 1122 1402"
      preserveAspectRatio="none"
      aria-hidden
    >
      <g
        transform={`translate(${left ? 800 : 330} 469)`}
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
      >
        <circle r="111" fill="currentColor" opacity=".2" />
        {[-35, -22, 0, 17, 37].map((j, i) => (
          <path
            key={j}
            d={`M${sign * 95} ${j} C${sign * 182} ${85 + j} ${sign * 202} ${-60 + j} ${sign * 351} ${-22 + j * 2}`}
            strokeWidth={i === 2 ? 4 : 2}
            opacity=".9"
          />
        ))}
        <circle r="122" opacity=".65" strokeWidth="2" />
        <circle r="111" strokeWidth="5" strokeDasharray={dash} />
        <circle r="95" strokeWidth="9" strokeDasharray="2 8" />
        <circle r="79" strokeWidth="4" strokeDasharray="95 8 40 12" />
        <circle r="63" strokeWidth="8" />
        <circle r="51" stroke="#ffd5e9" opacity=".83" strokeWidth="2" />
        {id === "virtuality" ? (
          <path d="M-34 -8L0 -36L34 -8L0 19ZM-34 6L0 33L34 6" stroke="#ffe6f6" strokeWidth="4" />
        ) : id === "low_light_infrared_uv" ? (
          <>
            <circle r="30" />
            <circle r="18" />
            <circle r="6" fill="white" />
          </>
        ) : id === "targeting_scope" || id === "image_enhance" ? (
          <path d="M-41 0H41M0 -41V41" strokeWidth="5" />
        ) : (
          <path d="M-31 -17L0 -34L31 -17V17L0 34L-31 17Z" strokeWidth="6" />
        )}
      </g>
    </svg>
  );
}

function Optics({
  plan,
  who,
  before,
  labels,
  inspect,
  room,
  completed,
  showNext,
}: ProjectionProps) {
  const showMissing = !room.chair && plan.needsBase;
  return (
    <>
      {plan.strips.map((base) => {
        const side = sideOf(plan, base, who);
        if (!side || (!base.existing && before)) return null;
        const left = side === "left";
        const sideLabel = left ? "Left" : "Right";
        const justFitted = completed && !before && base.targeted;
        const tone: Tone =
          before || !base.targeted || justFitted
            ? "current"
            : showMissing
              ? base.existing
                ? "current"
                : "missing"
              : "proposed";
        const existing = base.slots.find((s) => s.row && !s.proposed)?.row;
        const label =
          justFitted && !plan.item.foundational
            ? sideLabel + " · " + plan.item.name
            : tone === "missing"
              ? sideLabel + " · Missing"
              : tone === "current" && existing
                ? sideLabel + " · " + itemName(existing.itemId)
                : sideLabel + " eye";
        return (
          <div key={base.id} data-eye={side}>
            <Eye
              left={left}
              tone={tone}
              id={
                tone === "proposed" || justFitted ? plan.item.id : (existing?.itemId ?? base.itemId)
              }
            />
            {labels && (
              <Marker
                spot={{ x: left ? 76 : 24, y: 40, size: 0, labelY: 53 }}
                text={label}
                tone={tone}
                right={left}
                eye
                {...(base.existing && inspect && { onClick: () => inspect(base.id) })}
                {...(tone === "missing" && showNext && { onClick: showNext })}
              />
            )}
          </div>
        );
      })}
    </>
  );
}

/** A projection is illustrative. Never derive a placement or a slot from a picture. */
export function Projection(props: ProjectionProps) {
  const { room, plan, before, labels, inspect, who } = props;
  const region = anatomy(plan);
  const [file, pos] = backgrounds[region];
  const at = mounts[plan.item.id] ?? positions[region];
  const legs = region === "legs" || region === "feet";
  const side = plan.strips.find((s) => s.targeted);
  const left = side && sideOf(plan, side, who) === "left";
  const paired = plan.procedure.quantity > 1;
  const missing = !room.chair && plan.needsBase;
  const tone = props.completed ? "current" : missing ? "missing" : "proposed";
  const focus = legs && left && !paired ? { ...at, x: 69 } : at;
  const active = !before && !plan.reason;
  const fitted = room.installed.filter((row) =>
    region === "neck"
      ? ["neural_link", "sandevistan", "kerenzikov"].includes(row.itemId)
      : region === "wrist" && row.itemId === "skinwatch",
  );
  return (
    <div className="cw-plate" data-region={region}>
      <div
        className="cw-film"
        style={
          file ? { backgroundImage: `url(${imagePath(file)})`, backgroundPosition: pos } : undefined
        }
      />
      {region === "eyes" ? (
        <Optics {...props} />
      ) : (
        <>
          {fitted.map((row) => {
            const spot = mounts[row.itemId]!;
            const warn = plan.conflict?.conflict.id === row.id && !before;
            if (active && row.itemId === plan.item.id) return null;
            return (
              <div key={row.id}>
                <Hardware id={row.itemId} spot={spot} tone="current" />
                {labels && (
                  <Marker
                    spot={
                      plan.item.id === "braindance_recorder" && row.itemId === "neural_link"
                        ? { ...spot, labelY: 21 }
                        : spot
                    }
                    right={
                      region === "wrist" ||
                      (plan.item.id === "braindance_recorder" && row.itemId === "neural_link")
                    }
                    text={itemName(row.itemId)}
                    tone={warn ? "missing" : "current"}
                    {...(inspect && { onClick: () => inspect(row.id) })}
                  />
                )}
              </div>
            );
          })}
          {active && (
            <>
              {!props.completed && !missing && region !== "device" && <Fibers at={focus} />}
              <Hardware id={plan.item.id} spot={focus} tone={tone} />
              {legs && paired && <Hardware id={plan.item.id} spot={{ ...at, x: 69 }} tone={tone} />}
              {labels && (
                <Marker
                  spot={focus}
                  text={missing && plan.next ? "Needs " + plan.next.item.name : plan.item.name}
                  {...(missing && props.showNext && { onClick: props.showNext })}
                  tone={tone}
                  right={legs && focus.x < 50}
                />
              )}
            </>
          )}
          {labels && !before && plan.conflict && (
            <Marker
              spot={{ x: 71, y: 67, size: 0, labelY: 57 }}
              text="Speedware limit"
              tone="missing"
            />
          )}
        </>
      )}
    </div>
  );
}
