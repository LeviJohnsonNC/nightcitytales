import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";

/** A little practical demonstration on the seller's bench. Only the drawing
 * moves. All of the rules below it are the same ones in the item card. */
export function TestBench({ named }: { named: boolean }) {
  const [run, restart] = useState(0);
  const fill = useId();
  return (
    <div className="counter-bench">
      <svg
        key={run}
        viewBox="0 0 440 156"
        fill="none"
        role="img"
        aria-label={"The feet unfold and brace the panel. It shields either side."}
      >
        <defs>
          <linearGradient id={fill} x2="0" y2="1">
            <stop stopColor="#373047" />
            <stop offset="1" stopColor="#120e19" />
          </linearGradient>
          <pattern id={fill + "p"} width="13" height="20" patternUnits="userSpaceOnUse">
            <path d="M0 0h13v20" stroke="#dae2ff" strokeOpacity=".1" />
          </pattern>
        </defs>
        <path d="M0 0h440v156H0z" fill={`url(#${fill})`} />
        <path d="M0 0h440v156H0z" fill={`url(#${fill}p)`} />
        <path d="M0 108H440V156H0Z" fill="#34262c" />
        <path d="M0 108H440M0 132H440" stroke="#f0945c" opacity=".55" />
        <path d="M0 140h440" strokeDasharray="22 4" stroke="#aa6335" strokeWidth="5" />
        <>
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(220 0) scale(${side} 1)`}>
              <path
                className="nc-lane-arrow"
                d="M204 66H100M110 58L100 66 110 74"
                stroke="#78e4ff"
                strokeWidth="3"
              />
              <path d="M94 116H52" stroke="#38525d" strokeWidth="8" />
            </g>
          ))}
          <g className="nc-brace">
            <path d="M161 38H279L305 114H135Z" stroke="#15121b" strokeWidth="6" fill="#546271" />
            <rect
              x="141"
              y="31"
              width="158"
              height="86"
              rx="6"
              fill="#256570"
              stroke="#15121b"
              strokeWidth="4"
            />
            <path d="M144 39H296" stroke="#f5b744" strokeWidth="7" />
            <path d="M153 51H187V98H153Z" fill="#dfcdb3" />
            <path d="M160 60H180" stroke="#33303c" strokeWidth="5" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g transform={`translate(0 ${54 + i * 9})`} key={i}>
                <path d="M198 0H273" stroke="#dbe9db" strokeWidth="2" />
                <circle cx="282" cy="0" r="3" fill={i < 3 ? "#f5b744" : "#e3cbaa"} />
              </g>
            ))}
            <path d="M138 110h21m122 0h21" stroke="#edb137" strokeWidth="8" />
          </g>
        </>
      </svg>
      <button type="button" onClick={() => restart((n) => n + 1)}>
        <RotateCcw size={15} aria-hidden /> Replay
      </button>
      <p>
        {named
          ? "Toggle sets it between you and the targets. He walks round to your side. “Now look who’s covered.”"
          : "The panel locks upright between you and the targets. It works just as well from the other side."}
      </p>
    </div>
  );
}
