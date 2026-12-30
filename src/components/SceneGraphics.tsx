import { useId, useState, useSyncExternalStore } from "react";
import { Gauge, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { graphicsMode, setGraphicsMode, watchGraphics } from "@/lib/sceneGraphics";

const modes = {
  auto: ["Auto", "Adjust detail as you play."],
  performance: ["Performance", "Use softer shadows and fewer pixels."],
  quality: ["Quality", "Keep full detail, even if motion slows."],
} as const;

/** Change graphics without reopening either scene or touching a campaign. */
export function SceneGraphics({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const mode = useSyncExternalStore(watchGraphics, graphicsMode, () => "auto" as const);
  const id = useId();
  const label = `Graphics quality, ${modes[mode][0]}`;
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button type="button" className={className} aria-label={label} title={label}>
          <Gauge aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Graphics quality"
        align="end"
        collisionPadding={8}
        className="z-[120] max-h-[var(--radix-popover-content-available-height)] w-72 max-w-[calc(100vw-16px)] overflow-y-auto border-white/20 bg-[#100f16] p-3 text-[#fbf5ed]"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Graphics</h2>
          <button
            type="button"
            aria-label="Close graphics settings"
            className="grid size-10 place-items-center rounded hover:bg-white/10"
            onClick={() => setOpen(false)}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mb-2 text-xs text-stone-300">Apartment and combat on this device</p>
        <fieldset>
          <legend className="sr-only">Graphics quality</legend>
          {(["auto", "performance", "quality"] as const).map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 hover:bg-white/5 has-checked:bg-white/10 has-focus-visible:outline"
            >
              <input
                type="radio"
                name={id}
                checked={mode === value}
                onChange={() => setGraphicsMode(value)}
                className="size-4 shrink-0 accent-amber-300"
              />
              <span>
                <strong className="block text-sm">{modes[value][0]}</strong>
                <span className="block text-xs text-stone-300">{modes[value][1]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
