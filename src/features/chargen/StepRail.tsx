import { cn } from "@/lib/utils";
import { type ChargenStep, type StepDefinition } from "./steps";
import type { StepStatus } from "./validation";

const STATUS_STYLES: Record<StepStatus, string> = {
  locked: "border-border/60 text-muted-foreground/60",
  "in progress": "border-border text-foreground",
  valid: "border-accent/70 text-foreground",
  "has errors": "border-destructive/80 text-foreground",
};

const STATUS_DOT: Record<StepStatus, string> = {
  locked: "bg-muted-foreground/40",
  "in progress": "bg-muted-foreground",
  valid: "bg-accent",
  "has errors": "bg-destructive",
};

export function StepRail({
  steps,
  current,
  statuses,
  onSelect,
}: {
  steps: StepDefinition[];
  current: ChargenStep;
  statuses: Record<ChargenStep, StepStatus>;
  onSelect: (step: ChargenStep) => void;
}) {
  return (
    <nav aria-label="Character creation steps" className="space-y-1">
      <p className="px-2 pb-2 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
        The interview
      </p>
      <ol className="space-y-1">
        {steps.map((step) => {
          const status = statuses[step.id];
          const active = step.id === current;
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full items-start gap-3 border-l-2 px-3 py-2 text-left transition-colors hover:bg-card lg:py-1.5",
                  STATUS_STYLES[status],
                  active && "bg-card",
                )}
              >
                <span className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                  {String(step.index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold leading-snug tracking-tight">
                      {step.title}
                    </span>
                    <span
                      aria-hidden
                      className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[status])}
                    />
                  </span>
                  {/* Beside the page the list has to fit under the file without
                      scrolling, so only the open step and one that needs
                      something say more than their name. */}
                  <span
                    className={cn(
                      "block text-pretty text-xs leading-snug text-muted-foreground",
                      !active && status !== "has errors" && "lg:hidden",
                    )}
                  >
                    {status === "has errors" ? "Something here needs an answer" : step.blurb}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
