/**
 * The STAT card: the one place a player reads a STAT, so it is worth pinning what it draws. The
 * number, the lit meter on the left edge, and the STAT's own icon large in the space to the
 * right. A card with no value yet lights nothing.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StatCard } from "../StatCard";

const BADGE = "absolute right-2 top-1/2 size-12 -translate-y-1/2 opacity-40";

describe("a STAT card", () => {
  it("puts the icon large on the right rather than beside the label", () => {
    const html = renderToStaticMarkup(<StatCard stat="int" value={6} />);
    expect(html).toContain("lucide-brain");
    expect(html).toContain(BADGE);
    // The label keeps its three letters and nothing else.
    expect(html).toMatch(/>INT</);
  });

  it("lights the edge from the value, and lights nothing without one", () => {
    expect(renderToStaticMarkup(<StatCard stat="body" value={2} />)).toContain("height:18%");
    expect(renderToStaticMarkup(<StatCard stat="ref" value={8} />)).toContain("height:100%");
    const empty = renderToStaticMarkup(<StatCard stat="ref" value={undefined} />);
    expect(empty).not.toContain("height:");
    expect(empty).toContain("—");
  });

  it("carries whatever the step puts under the number", () => {
    const html = renderToStaticMarkup(
      <StatCard stat="luck" value={5}>
        <span>row 4</span>
      </StatCard>,
    );
    expect(html).toContain("row 4");
  });
});
