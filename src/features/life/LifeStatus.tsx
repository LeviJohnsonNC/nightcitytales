import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FacePlate } from "@/features/cast/FacePlate";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import type { FullCharacter } from "@/lib/backend";
import { woundBadge } from "./hud/hudModel";
import type { StatChip } from "@/features/play/mobileShell";

export function LifeStatus({
  character,
  wound,
  injury,
  chips,
  open,
  onOpenChange,
  children,
}: {
  character: FullCharacter["character"];
  wound: string | null;
  /** What a fight left them with until a ripperdoc sees to it. */
  injury?: string | undefined;
  chips: StatChip[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const generated = usePortraitUrl(character.portrait_path);
  const preset = character.portrait_id ? portraitById(character.portrait_id) : null;
  const portrait = generated ?? (preset ? portraitArt(preset).src : null);
  const badge = woundBadge(wound);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <div className="life-header-status">
        <div className="life-header-stats" role="group" aria-label="Resources">
          {chips.map(({ label, value }) => (
            <span
              key={label}
              className={
                (label === "HP" && badge) || label === "Overdue" || label === "Due today"
                  ? "life-hp-wounded"
                  : undefined
              }
            >
              <span>{label}</span> <strong>{value}</strong>
            </span>
          ))}
          {badge && <span className="life-hp-wounded">{badge.label}</span>}
          {injury && <span className="life-hp-wounded">{injury}</span>}
        </div>
        <SheetTrigger asChild>
          <button
            className="life-status-trigger"
            type="button"
            aria-label={`${character.name} — open full status`}
          >
            <FacePlate
              key={portrait}
              src={portrait}
              name={character.name}
              className="life-header-portrait"
            />
            <span className="life-status-name">{character.name}</span>
            <span className="life-header-role">{character.role}</span>
            <ChevronDown aria-hidden size={15} />
          </button>
        </SheetTrigger>
      </div>
      <SheetContent
        side="right"
        className="life-status-sheet w-full overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{character.name}</SheetTitle>
        </SheetHeader>
        <aside className="mt-4" aria-label="Character status">
          {children}
        </aside>
      </SheetContent>
    </Sheet>
  );
}
