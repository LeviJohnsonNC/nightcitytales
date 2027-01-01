import type { ReactNode } from "react";
import { PlayerStrip } from "@/features/music/PlayerStrip";
import { cn } from "@/lib/utils";

/**
 * The final record of a closed campaign keeps its own map, sheet and player.
 * The playable return to Life uses LifeMast, just like the active job.
 */
export function CampaignHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  actions: ReactNode;
  className?: string | undefined;
}) {
  return (
    <header className={cn("lg:-mx-4 lg:border-b lg:border-border lg:px-4 lg:py-3", className)}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-[1_1_14rem]">
          <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
          {subtitle}
        </div>
        <div className="campaign-actions flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {actions}
        </div>
      </div>
      <PlayerStrip />
    </header>
  );
}
