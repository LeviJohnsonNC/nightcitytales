/** A kind of home to pick from: what it looks like, how big it is, and what it costs. */
import { homePrice, housingById } from "@/engine";
import { planFor, planOf } from "@/engine/homeRoom";
import { cn } from "@/lib/utils";

const eb = (n: number) => `${n.toLocaleString("en-US")}eb`;

export function HomeKind({
  housingId,
  selected,
  onPick,
  buy = false,
}: {
  housingId: string;
  selected: boolean;
  onPick: () => void;
  /** Say what it would cost to own, too. */
  buy?: boolean;
}) {
  const housing = housingById(housingId);
  const id = planFor(housingId);
  if (!housing || !id) return null;
  const plan = planOf(id);
  const price = buy ? homePrice(housingId) : null;
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={cn(
        "flex flex-col overflow-hidden border bg-card text-left transition-colors",
        selected ? "border-ember" : "border-hairline hover:border-ember/60",
      )}
    >
      <img
        src={`/images/homes/${id}.webp`}
        alt=""
        width={640}
        height={400}
        loading="lazy"
        className="aspect-[16/10] w-full bg-background object-cover"
      />
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-sm font-bold leading-tight text-foreground">{housing.name}</span>
        <span className="font-mono text-xs tabular-nums text-ember">
          {housing.rent ? `${eb(housing.rent)} a month` : "No rent"}
          {price !== null && ` · ${eb(price)} to own`}
        </span>
        <span className="text-xs leading-snug text-text-dim">
          {plan.width * plan.depth} m². {plan.line}
        </span>
      </span>
    </button>
  );
}
