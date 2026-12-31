import { useId } from "react";
import type { Marker, View } from "./projection";

/** The small speedware cartridge is visible in situ during inspection. */
function Cartridge() {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id}>
          {[
            "#172035",
            "#98a2b7",
            "#394557",
            "#111325",
            "#060716",
            "#323043",
            "#c4cddd",
            "#555d76",
            "#1b1b30",
          ].map((color, i) => (
            <stop key={color} offset={i / 8} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`} stroke="#adb7c6" strokeWidth=".6">
        <rect x="-7" y="-51" width="14" height="102" rx="3" />
        {[-48, -44, 44, 48].map((y) => (
          <rect key={y} x="-8" y={y - 1} width="16" height="2" fill="#b88952" stroke="#ffdc99" />
        ))}
        <path d="M-12 -40 H12 L16 -33 V33 L12 40 H-12 L-16 33 V-33 Z" />
        <rect x="-9.6" y="-31" width="19.2" height="62" rx="5" fill="#171225" stroke="#b3a8b2" />
        <rect x="-4.5" y="-26" width="9" height="52" rx="4" />
        <path d="M0 -23v46" stroke="#ff056b" strokeWidth="6" strokeLinecap="round" />
        <path
          d="M0 -22v44"
          stroke="#fff4fa"
          strokeWidth="1.6"
          strokeLinecap="round"
          style={{ filter: "drop-shadow(0 0 3px #ff0062)" }}
        />
        {[-35, 35].map((y) => (
          <circle key={y} cy={y} r="1.8" fill="#090919" />
        ))}
        {[-14, 14].map((x) => (
          <path
            key={x}
            d={`M${x} -26v52`}
            stroke="#242433"
            strokeWidth="2.3"
            strokeDasharray="3 1.8"
          />
        ))}
      </g>
    </>
  );
}

/** The junction sits at the nape, with contacts above the first spinal lead. */
function Junction() {
  return (
    <g strokeLinejoin="round">
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d="M-12 -9 L-22 -13 L-24 -26 L-18 -31 L-8 -31 L-3 -26 L-5 -13 Z"
            fill="#141c29"
            stroke="#8c9cb7"
            strokeWidth="1.1"
          />
          <path
            d="M-17 -14 L-20 -24 L-17 -27 H-11 L-7 -23"
            fill="none"
            stroke="#b2c4d6"
            strokeWidth="1.6"
          />
          <path d="M-18 -12 L-6 -18 M-7 -28 L-7 -24" stroke="#e09e67" strokeWidth="1.1" />
        </g>
      ))}
      <circle r="17" fill="#242339" stroke="#e4eff9" strokeWidth="1.2" />
      <circle r="14.5" fill="none" stroke="#f4b77e" strokeWidth="2.6" strokeDasharray="2 4" />
      <circle r="12" fill="#410b31" stroke="#ff1676" strokeWidth="2" />
      <circle r="8.7" fill="#fb2068" stroke="#ffe3ff" />
    </g>
  );
}

function Wrist() {
  return (
    <g transform="rotate(7)">
      <path d="M-27 -6 Q0 -14 27 -6 L27 7 Q0 0 -27 7Z" stroke="#c6d9ec" fill="#1b2638" />
      <rect x="-19" y="-12" width="38" height="23" rx="4" fill="#1c2433" stroke="#b3c5d1" />
      <rect x="-16" y="-9" width="32" height="17" rx="3" fill="#45052a" stroke="#ff2685" />
      <path
        d="M-13 1H-8L-5 -4 L-2 4L2 -6L5 3L8 0H13"
        stroke="#ff9eb7"
        strokeWidth="2"
        fill="none"
      />
    </g>
  );
}

function Lens() {
  return (
    <g strokeWidth="1.3">
      <circle r="18" fill="#091324" stroke="#abb9cf" />
      <circle r="15" fill="#2e3447" stroke="#ca9352" strokeDasharray="3 2" />
      <circle r="11" fill="#53103b" stroke="#ff0070" />
      <circle r="7" fill="#f90c82" stroke="#ffe6ff" />
      <circle r="4" fill="#390723" />
    </g>
  );
}

// Positions along the spinal bundles, in mm from the selected implant.
// The branches wrap forward around the shoulders as the scan rotates.
function Leads({ view, neck }: { view: View; neck: boolean }) {
  const wires = [-1, 1].map((side) => {
    function p(x: number, y: number, z: number) {
      return `${side * view.c * x + view.s * z} ${y}`;
    }
    const bundle = neck
      ? `M0 0 Q${p(24, -13, 5)} ${p(45, -42, 24)} M0 8 C${p(5, 52, 1)} ${p(10, 55, -20)} ${p(3, 147, -35)} M0 10 C${p(9, 61, 4)} ${p(62, 61, 11)} ${p(91, 90, 26)}`
      : `M0 3 C${p(31, -15, 3)} ${p(51, -2, 8)} ${p(70, -34, 21)} Q${p(94, -67, 22)} ${p(148, -58, 54)}
      M0 14 C${p(47, 25, 0)} ${p(86, -17, 15)} ${p(111, -7, 24)} Q${p(139, 2, 28)} ${p(180, -21, 51)}
      M0 6 C${p(24, 13, 0)} ${p(45, 39, 5)} ${p(68, 39, 7)} Q${p(94, 46, 10)} ${p(114, 91, 26)}
      M0 -21 C${p(28, -39, 0)} ${p(40, -54, 3)} ${p(21, -104, 33)}`;
    const veins = neck
      ? `M0 1 Q${p(42, -3, 1)} ${p(52, -29, 36)} M0 7 Q${p(6, 64, 1)} ${p(67, 83, 1)} M0 5 Q${p(27, 19, 1)} ${p(34, 51, 11)} M0 21 Q${p(4, 97, -19)} ${p(15, 139, -20)}`
      : `M0 -35 Q${p(17, -89, 27)} ${p(8, -140, 32)}
       M0 13 Q${p(22, 25, 0)} ${p(62, 4, 5)} T${p(140, 4, 21)}
       M0 23 Q${p(86, 95, 9)} ${p(52, 138, 31)}
       M0 13 Q${p(29, 60, 9)} ${p(31, 115, 19)}
       M0 36 L${p(6, 113, 14)} M0 -29 Q${p(25, -68, 11)} ${p(10, -89, 31)}
       M0 -12 Q${p(13, -8, 2)} ${p(77, -53, 19)} M0 11 Q${p(62, 13, 9)} ${p(142, 49, 39)}
       M0 -7 C${p(68, -15, 9)} ${p(73, -58, 21)} ${p(114, -48, 40)}`;
    return (
      <g key={side}>
        <path d={bundle} stroke="#ff005c" strokeWidth="4.5" opacity=".53" />
        <path d={bundle} stroke="#ffe0ec" strokeWidth="1.15" />
        <path d={veins} stroke="#ff93c8" strokeWidth=".87" />
      </g>
    );
  });
  return (
    <g className="cs-nerve" fill="none" strokeLinecap="round">
      {wires}
    </g>
  );
}

export function ImplantOverlay({ marker, view }: { marker: Marker; view: View }) {
  const { at, yaw } = marker.site;
  const { x, y } = view.point(at);
  if (marker.category === "injury") {
    return (
      <g transform={`translate(${x} ${y}) scale(${view.scale})`} stroke="#ffb540" fill="none">
        <circle r="68" strokeWidth="4" strokeDasharray="1.5 4" />
        <circle r="57" strokeWidth="2" strokeDasharray="72 17.54" fill="#ff780033" />
        <path d="M-84 0h39M84 0H45M0 -84v39M0 84V45" strokeWidth="2" />
      </g>
    );
  }
  const width = 0.28 + 0.72 * Math.abs(view.c * Math.cos(yaw) + view.s * Math.sin(yaw));
  const cartridge = marker.itemId === "sandevistan" || marker.itemId === "kerenzikov";
  const neck = marker.itemId === "neural_link";
  if (marker.itemId === "techhair") return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${view.scale})`}>
      {(neck || cartridge) && <Leads view={view} neck={neck} />}
      <g transform={`scale(${width} 1)`}>
        {cartridge ? (
          <Cartridge />
        ) : neck ? (
          <Junction />
        ) : marker.itemId === "skinwatch" ? (
          <Wrist />
        ) : marker.category === "cyberoptics" ? (
          <Lens />
        ) : (
          <g className="cs-nerve" fill="none" stroke="#ff509c" strokeWidth="1.5">
            <circle r="21" strokeDasharray="21 5" />
            <circle r="25" strokeDasharray="1 5" />
          </g>
        )}
      </g>
    </g>
  );
}
