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

export function ImplantOverlay({
  marker,
  view,
  cartridge,
}: {
  marker: Marker;
  view: View;
  cartridge: boolean;
}) {
  const { at } = marker.site;
  const { x, y } = view.point(at);
  const scale = view.scale * (cartridge ? 1 : 0.68);
  const width =
    0.28 + 0.72 * Math.abs(view.c * Math.cos(marker.site.yaw) + view.s * Math.sin(marker.site.yaw));
  return (
    <g transform={`translate(${x} ${y}) scale(${scale * width} ${scale})`}>
      <g className="cs-nerve" fill="none" strokeLinecap="round">
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path
              d="M0 1 C23 -9 59 -15 91 -62 L135 -78 M0 16 C42 23 71 -12 107 -10 S152 -28 182 -42 M0 9 Q16 30 66 47 T114 102 M0 -30 Q43 -52 57 -103"
              stroke="#ff005c"
              strokeWidth="4.7"
              opacity=".48"
            />
            <path
              d="M0 1 C23 -9 59 -15 91 -62 L135 -78 M0 16 C42 23 71 -12 107 -10 S152 -28 182 -42 M0 9 Q16 30 66 47 T114 102 M0 -30 Q43 -52 57 -103"
              stroke="#ffe0ec"
              strokeWidth="1.1"
            />
            <path
              d="M0 -35 Q42 -89 18 -141 M0 13 Q22 25 62 4 T140 4 M0 23 Q86 95 52 138 M0 13 Q29 60 31 115 M0 36 L6 113 M0 -29 Q49 -40 61 -88 M0 -12 Q13 -8 77 -53 M22 19 Q62 13 142 49 M91 -62 Q103 -85 104 -91"
              stroke="#ff93c8"
              strokeWidth=".83"
            />
          </g>
        ))}
      </g>
      {cartridge && <Cartridge />}
    </g>
  );
}
