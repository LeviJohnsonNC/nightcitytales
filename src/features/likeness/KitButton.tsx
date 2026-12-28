import { PauseRoom } from "./RoomBackdrop";
import { lazy, Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Appearance } from "../play/people/appearance";
import type { Shell } from "./equipment";
import "./appearance.css";

const Turntable = lazy(() => import("./Turntable"));
function Protection({ slot, piece }: { slot: string; piece: Shell | null }) {
  return (
    <div className="pc-protect">
      <dt>{slot}</dt>
      <dd>
        {piece?.name ?? "No outer armor"}{" "}
        {piece && (
          <span>
            {piece.sp} / {piece.max} SP
          </span>
        )}
      </dd>
      {piece && (
        <dd>
          <meter
            aria-label={slot + " armor condition"}
            min={0}
            max={piece.max}
            value={piece.sp}
            low={piece.max / 2}
            high={piece.max}
            optimum={piece.max}
          />
        </dd>
      )}
    </div>
  );
}
export function KitButton({ look, name }: { look: Appearance; name: string }) {
  const kit = look.kit;
  if (!kit) return null;
  const bag =
    kit.bag && { medtech_bag: "Medtech bag", tech_bag: "Tech bag", carryall: "Carryall" }[kit.bag];
  const items = [
    bag,
    kit.tools && "Tool pouch",
    kit.scanner && "Medscanner",
    kit.deck && "Cyberdeck",
    kit.radio && "Radio communicator",
    kit.glasses &&
      {
        virtuality_goggles: "Virtuality goggles",
        smart_glasses: "Smart glasses",
        mirrorshades: "Mirrorshades",
      }[kit.glasses],
    kit.mask && "Breathing mask",
    kit.shield && "Bulletproof shield",
  ].filter(Boolean);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="hm-icon"
          type="button"
          aria-label="Inspect equipment"
          title="Inspect equipment"
        >
          <ShieldCheck aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent className="pc-fit pc-loadout">
        <header>
          <DialogTitle>
            {name} <span>/ Equipment</span>
          </DialogTitle>
          <DialogDescription>
            Turn the figure to check your armor, weapons and gear.
          </DialogDescription>
        </header>
        <div className="pc-work">
          <PauseRoom />
          <Suspense fallback={<p role="status">Loading figure…</p>}>
            <Turntable look={look} />
          </Suspense>
          <dl className="pc-kit">
            <Protection slot="Body" piece={kit.body} />
            <Protection slot="Head" piece={kit.head} />
            <dt>Weapons</dt>
            {!kit.weapons.length ? (
              <dd>None carried</dd>
            ) : (
              kit.weapons.map((w, i) => (
                <dd key={w.id}>
                  {w.name}
                  <span>
                    {kit.weapons.slice(0, i).some((prev) => prev.mount === w.mount)
                      ? "Packed"
                      : { hip: "Holster", sling: "Back sling", sheath: "Belt" }[w.mount]}
                  </span>
                </dd>
              ))
            )}
            {items.length > 0 && (
              <>
                <dt>Gear</dt>
                <dd>{items.join(" · ")}</dd>
              </>
            )}
            {look.chrome && (
              <>
                <dt>Installed cyberware</dt>
                {look.chrome.installed.map((it, i) => (
                  <dd key={i}>
                    {it.name}
                    {it.side && <span>{it.side === "left" ? "Left" : "Right"}</span>}
                  </dd>
                ))}
              </>
            )}
            {kit.clothes.length > 0 && (
              <>
                <dt>Clothing</dt>
                <dd>{kit.clothes.join(" · ")}</dd>
              </>
            )}
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
