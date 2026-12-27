import { SlidersHorizontal, X } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import type { useMapSettings } from "./mapSettings";

export function MapPreferences({
  settings: { options, update },
  animate,
}: {
  settings: ReturnType<typeof useMapSettings>;
  animate: boolean;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Map settings"
        title="Map settings"
        data-sound={options.sound || undefined}
      >
        <SlidersHorizontal />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          sideOffset={10}
          align="start"
          collisionPadding={10}
          className="nc-preferences"
          aria-label="Map settings"
        >
          <header>
            Map settings
            <Popover.Close aria-label="Close map settings">
              <X size={16} />
            </Popover.Close>
          </header>
          <label>
            3D detail
            <select
              aria-label="3D detail"
              value={options.quality}
              onChange={(e) => update({ quality: e.target.value as typeof options.quality })}
            >
              <option value="auto">Auto</option>
              <option value="saver">Saver</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>
            Cinematic travel
            <input
              type="checkbox"
              role="switch"
              checked={options.travel}
              onChange={(e) => update({ travel: e.target.checked })}
            />
          </label>
          {!animate && options.travel && <p>Travel is instant while motion is off.</p>}
          <label>
            Map sound
            <input
              type="checkbox"
              role="switch"
              checked={options.sound}
              onChange={(e) => update({ sound: e.target.checked })}
            />
          </label>
          {options.sound && (
            <label>
              Volume
              <input
                type="range"
                aria-label="Map volume"
                min={0}
                max={100}
                value={options.volume}
                onChange={(e) => update({ volume: Number(e.target.value) })}
              />
              <output>{options.volume}%</output>
            </label>
          )}
          <p className="nc-touch-tip">
            Double-tap the map to zoom in. Hold the second tap and drag up or down to zoom with one
            thumb.
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
