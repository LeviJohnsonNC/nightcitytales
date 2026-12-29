import type { CSSProperties, ReactNode } from "react";
import { emsOf, useEms } from "./ems";

const wide = (ems: number) => ({ "--ems": ems.toFixed(3) }) as CSSProperties;

/** A name in marker along the bottom of a photograph, as big as it will go on one line. */
export function Scrawl({ children }: { children: string }) {
  const ems = useEms(children, "100px 'Caveat Brush'");
  return (
    <span className="scrawl" style={wide(ems)}>
      {children}
    </span>
  );
}

/** Their name across the top of the page: never broken in the middle, nor over three lines. */
export function BigName({ name, children }: { name: string; children?: ReactNode }) {
  const font = "800 100px Archivo";
  const whole = useEms(name, font);
  const ems = Math.max(whole * 0.55, ...name.split(/\s+/).map((word) => emsOf(word, font)));
  return (
    <div className="big-name" style={wide(ems)} data-with={children ? true : undefined}>
      <h2>{name}</h2>
      {children}
    </div>
  );
}
