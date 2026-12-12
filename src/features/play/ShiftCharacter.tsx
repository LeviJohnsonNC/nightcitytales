import type { ShiftLook } from "./lastCallAppearance";

function Head({ look }: { look: ShiftLook }) {
  return (
    <>
      {look.head.map(([fill, d]) => (
        <path key={d} fill={fill} d={d} />
      ))}
    </>
  );
}

/** Insignia for the field radio. Leave actual character portraits alone. */
export function ShiftBadge({ look }: { look: ShiftLook }) {
  return (
    <svg
      width="100%"
      height="100%"
      style={{ width: "100%", height: "100%", opacity: 1 }}
      viewBox="0 0 36 42"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-shift={look.id}
    >
      <path fill="#0e1522" d="M0 0H36V42H0Z" />
      <path fill={look.seam} d="M0 29L16 0H36V42H0Z" />
      <path fill={look.color} d="M0 10L6 0H10L0 18ZM0 25L14 0H15L0 28ZM26 42L36 25V42Z" />
      <path fill="#141928" d="M-2 42L1 33L13 26L25 24L34 30L38 42Z" />
      <path fill={look.color} d="M2 33L14 27L5 35L2 42H0ZM15 38L24 30L32 32L26 34L21 41Z" />
      <g transform="translate(1 2)">
        <Head look={look} />
      </g>
    </svg>
  );
}

/** SVG stays immediately playable while Phaser loads. The crew are in
 * work clothes. A heavy shoulder and a flying scarf mark the opposition. */
export function ShiftDiagram({ look }: { look: ShiftLook }) {
  const heavy = look.id === "enforcer",
    watcher = look.id === "lookout",
    guard = look.id === "arc" || look.id === "cross" || look.id === "crest";
  return (
    <g
      data-shift={look.id}
      fill={look.color}
      stroke="#111927"
      strokeWidth={2}
      strokeLinejoin="round"
    >
      <path d="M-9 -22L9 -22L12 -3L5 -3L2 -13L-4 -14L-5 -3H-12Z" fill={look.seam} />
      <path d="M-8 -36L7 -37L10 -18H-9Z" />
      {heavy || watcher || guard || look.id === "runner" ? (
        <>
          {watcher && <path d="M4 -37L25 -32L17 -31L24 -23L5 -29Z" />}
          <path d="M-8 -34L-16 -25L-12 -22L-4 -28L2 -23L6 -29Z" fill={look.seam} />
          <path d="M-26 -32L-10 -30L-7 -23L-15 -24L-17 -28H-26Z" fill="#d4dfef" />
          {guard ? (
            <>
              <path d="M-4 -36L9 -39L14 -33L10 -23L3 -25Z" fill={look.seam} />
              <path
                d={
                  look.id === "arc"
                    ? "M-1 -34L9 -37L13 -33L11 -30Z"
                    : look.id === "cross"
                      ? "M1 -34L10 -29M1 -28L10 -35"
                      : "M3 -34L11 -36L9 -30L4 -28Z"
                }
                fill={look.color}
                stroke={look.color}
                strokeWidth={2.5}
              />
            </>
          ) : heavy ? (
            <path d="M-3 -37L11 -38L17 -25L8 -21L-2 -25Z" />
          ) : (
            <path d="M-1 -35L8 -36L11 -27L4 -26L1 -30Z" fill="#fff1dc" />
          )}
          {!guard && <path d="M1 -31L6 -28L11 -32L7 -25Z" fill="#fff1cc" stroke="none" />}
        </>
      ) : (
        <>
          <path d="M-7 -35L-12 -30L-14 -19H-10L-6 -26M7 -35L12 -30L14 -19H10L6 -26" />
          <path d="M-5 -34L-2 -21M4 -34L1 -21" stroke="#fbf5de" />
          {look.id === "kit" && <path d="M8 -19H20V-9H8Z" fill={look.seam} />}
          {look.id === "dispatcher" && <path d="M-4 -27H4V-20H-4Z" fill="#fffbe6" />}
        </>
      )}
      <g transform="translate(-12 -54) scale(.63)" stroke="none">
        <Head look={look} />
      </g>
    </g>
  );
}
