import { useEffect, useRef } from "react";
import { fieldHeight, fieldMatrix, fieldWidth, securityField } from "./mapSecurity";
import type { Frame, View } from "./scene/camera";

export function SecuritySurface({
  view,
  frame,
  districts,
}: {
  view: View;
  frame: Frame;
  districts: ReadonlySet<string>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx)
      ctx.putImageData(new ImageData(securityField(districts), fieldWidth, fieldHeight), 0, 0);
  }, [districts]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      width={fieldWidth}
      height={fieldHeight}
      className="nc-security-surface"
      style={{
        transform: "matrix3d(" + fieldMatrix(view).join(",") + ")",
        opacity: frame.flat ? 0.42 : Math.min(0.34, view.dist * 0.035),
      }}
    />
  );
}
