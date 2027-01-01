import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowDown,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  Maximize,
  ScanLine,
} from "lucide-react";
import type { CyberwarePreview } from "@/engine/cyberwarePreview";
import { Overlay } from "./Overlay";
import type { FittingReceipt } from "./Fitted";
import { Projection } from "./Projection";
import { imagePath, type StudioProps } from "./model";

export function Scan({
  studio,
  plan,
  peek,
  setPeek,
  preview,
  details,
  receipt,
}: {
  studio: StudioProps;
  receipt: FittingReceipt | undefined;
  plan: CyberwarePreview;
  peek: boolean;
  setPeek: (before: boolean) => void;
  preview: (id: string) => void;
  details: () => void;
}) {
  const [compare, setCompare] = useState<"view" | "scan">();
  const { who } = studio;
  const room = receipt?.before ?? studio.room;
  const issue = plan.reason || ((!room.chair || plan.graft?.short) && plan.needsBase);
  const through = plan.item.id === "virtuality";
  const label = peek
    ? receipt
      ? "Before"
      : "Current"
    : receipt
      ? "Fitted"
      : plan.conflict
        ? "Conflict"
        : plan.reason
          ? "No room"
          : issue
            ? "Missing part"
            : "Preview";
  const [split, setSplit] = useState(48);
  const view = compare === "view";
  const layers = { room, who, plan, completed: !!receipt };
  const open = (where: "view" | "scan") => {
    setSplit(where === "view" ? 34 : 51);
    setCompare(where);
  };
  return (
    <section className="cw-scan" aria-label="Anatomical scan">
      <Projection
        {...layers}
        before={peek}
        labels
        {...(studio.mode === "sheet" && { inspect: studio.inspect })}
        {...(!receipt &&
          plan.needsBase &&
          plan.next && { showNext: () => preview(plan.next!.item.id) })}
      />
      <div className="cw-reticle" />
      {studio.mode === "sheet" ? (
        <button
          type="button"
          aria-label="Back to installed scan"
          onClick={studio.leave}
          className={
            "cw-scan-state " + (peek ? "cw-current" : issue ? "cw-missing" : "cw-proposed")
          }
        >
          <ArrowLeft />
          {label}
        </button>
      ) : (
        <div
          className={
            "cw-scan-state " +
            (peek || receipt ? "cw-current" : issue ? "cw-missing" : "cw-proposed")
          }
        >
          {receipt ? <CheckCircle2 /> : issue && !peek ? <AlertTriangle /> : <ScanLine />}
          {label}
        </div>
      )}
      <button
        className="cw-icon cw-enlarge"
        type="button"
        aria-label="Compare scans"
        onClick={() => open("scan")}
      >
        <Maximize />
      </button>
      <div className="cw-scan-actions">
        {through ? (
          <button className="cw-mini" type="button" onClick={() => open("view")}>
            <Eye />
            See through {who.name}’s eyes
          </button>
        ) : (
          <button
            type="button"
            className="cw-mini cw-hold"
            aria-label={
              receipt
                ? "Hold to compare with previous hardware"
                : "Hold to compare with current hardware"
            }
            aria-pressed={peek}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setPeek(true);
            }}
            onLostPointerCapture={() => setPeek(false)}
            onPointerUp={() => setPeek(false)}
            onPointerCancel={() => setPeek(false)}
            onBlur={() => setPeek(false)}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setPeek(true);
              }
            }}
            onKeyUp={() => setPeek(false)}
            onClick={(e) => {
              if (e.detail === 0) open("scan");
            }}
          >
            <Eye />
            {peek ? (receipt ? "Before fitting" : "Current hardware") : "Hold to compare"}
          </button>
        )}
        <button className="cw-mini cw-jump" type="button" onClick={details}>
          Details <ArrowDown />
        </button>
      </div>
      {compare && (
        <Overlay
          kind={view ? "cw-viewer" : "cw-comparison"}
          kicker={view ? "Virtuality / Lens demo" : "Anatomical scan / Comparison"}
          title={view ? `Through ${who.name}’s eyes` : plan.item.name}
          close={() => setCompare(undefined)}
        >
          <div className="cw-split">
            {view ? (
              <img src={imagePath("street")} alt="Rain over the city" />
            ) : (
              <Projection {...layers} before />
            )}
            <div className="cw-after" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
              {view ? (
                <img src={imagePath("overlay")} alt="A holographic koi swims over the railway" />
              ) : (
                <Projection {...layers} before={false} />
              )}
            </div>
            <div className="cw-rule" style={{ left: split + "%" }}>
              <ArrowLeftRight />
            </div>
            <b>{view ? "Street" : receipt ? "Before" : "Current"}</b>
            <b>{view ? "Virtuality" : receipt ? "Fitted" : plan.reason ? "Blocked" : "Preview"}</b>
            <input
              type="range"
              min={0}
              max={100}
              aria-label={
                view
                  ? "Street and Virtuality"
                  : receipt
                    ? "Before and after"
                    : "Current and proposed"
              }
              value={split}
              onChange={(e) => setSplit(e.target.valueAsNumber)}
            />
          </div>
          <footer>
            <ArrowLeftRight /> Drag or use the arrow keys{" "}
            {view && <span>Lens demo · A NET run also needs a cyberdeck and Interface Plugs.</span>}
          </footer>
        </Overlay>
      )}
    </section>
  );
}
