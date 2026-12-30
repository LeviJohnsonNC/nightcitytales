import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";

/** A little practical demonstration on the seller's bench. Only the drawing
 * moves. All of the rules below it are the same ones in the item card. */
export function TestBench({ rabbit, named }: { rabbit: boolean; named: boolean }) {
  const [run, restart] = useState(0);
  const fill = useId();
  return (
    <div className="counter-bench">
      <svg
        key={run}
        viewBox="0 0 440 156"
        fill="none"
        role="img"
        aria-label={
          rabbit
            ? "The battery clicks in. Rabbit races along the counter and hits a coffee mug."
            : "The feet unfold and brace the panel. It shields either side."
        }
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
        {rabbit ? (
          <>
            <g className="nc-mug" stroke="#161321" strokeWidth="3">
              <path d="M381 79Q417 70 404 100L381 104" stroke="#eddbbc" strokeWidth="7" />
              <rect x="340" y="69" width="48" height="50" rx="6" fill="#e9c9a4" />
              <path d="M341 82H387V91H341" fill="#a24c34" stroke="none" />
              <ellipse cx="364" cy="69" rx="24" ry="5" fill="#432b1d" stroke="#f5e7ca" />
            </g>
            <g className="nc-rabbit">
              <ellipse cx="79" cy="120" rx="59" ry="5" fill="#090711" opacity=".8" />
              <g stroke="#1c1624" strokeWidth="3" strokeLinejoin="round">
                <path
                  d="M85 79L55 34 39 20 44 39 75 80M80 72L67 39 85 19 79 39 98 79"
                  fill="#ce6c37"
                />
                <path d="M32 103Q23 70 77 69Q113 66 133 100V110H28Z" fill="#f26135" />
                <path d="M89 70L103 75 124 104H114Z" stroke="none" fill="#f5d28b" />
                <path d="M111 90H130L135 100H110Z" fill="#44f4ff" />
                <path d="M32 79L22 65 30 58 37 71" stroke="#c89355" strokeWidth="5" />
                <rect
                  className="nc-cell"
                  x="54"
                  y="83"
                  width="34"
                  height="13"
                  rx="6"
                  fill="#ffd06c"
                />
                {[44, 104].map((x) => (
                  <g key={x}>
                    <circle cx={x} cy="106" r="15" fill="#161523" stroke="#080810" />
                    <circle cx={x} cy="106" r="9" fill="#a85c37" stroke="#dca269" />
                    <circle cx={x} cy="106" r="2" fill="#0b0a15" />
                  </g>
                ))}
              </g>
            </g>
            <path
              className="nc-spill"
              d="M346 56L330 38M367 48L363 28M384 52L394 32"
              stroke="#ffcb78"
              strokeWidth="4"
            />
          </>
        ) : (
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
        )}
      </svg>
      <button type="button" onClick={() => restart((n) => n + 1)}>
        <RotateCcw size={15} aria-hidden /> Replay
      </button>
      <p>
        {!named
          ? rabbit
            ? "A battery clicks into place. Rabbit races down the counter. A coffee mug never stood a chance."
            : "The panel locks upright between you and the targets. It works just as well from the other side."
          : rabbit
            ? "Marrow clips in the battery. The crawler bolts straight into his mug. “That’s the third one.”"
            : "Toggle sets it between you and the targets. He walks round to your side. “Now look who’s covered.”"}
      </p>
    </div>
  );
}
