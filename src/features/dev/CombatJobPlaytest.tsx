import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { GARAGE_LAYOUTS } from "@/engine";
import { startGaragePlaytest, startWarehousePlaytest } from "./startWarehousePlaytest";

export function CombatJobPlaytest({ job }: { job: "warehouse" | "garage" }) {
  const garage = job === "garage";
  const [seed, setSeed] = useState<number>(GARAGE_LAYOUTS[0].seed);
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: () => (garage ? startGaragePlaytest(seed) : startWarehousePlaytest()),
    onSuccess: (id) => void navigate({ to: "/play/$id", params: { id } }),
  });

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Link to="/combat" search={{}} className="text-sm text-neon-cyan underline">
        Battlefield harness
      </Link>
      <h1 className="font-display text-2xl font-bold">
        {garage ? "Garage Holdout" : "The Warehouse Manifest"} playtest
      </h1>
      <p className="text-sm text-muted-foreground">
        Open the fixer’s offer in a new disposable campaign. Each run creates a separate character
        named {garage ? "Garage Playtest" : "Warehouse Playtest"} on your roster.
      </p>
      {garage && (
        <label className="grid gap-2 text-sm">
          Garage layout
          <select
            disabled={start.isPending}
            value={seed}
            onChange={(event) => setSeed(Number(event.target.value))}
            className="w-fit border border-border bg-background px-3 py-2"
          >
            {GARAGE_LAYOUTS.map((layout) => (
              <option value={layout.seed} key={layout.seed}>
                {layout.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <Button disabled={start.isPending} onClick={() => start.mutate()}>
        {start.isPending ? "Setting up the campaign…" : "Create test campaign"}
      </Button>
      {start.error && (
        <p role="alert" className="text-sm text-destructive">
          {start.error.message}
        </p>
      )}
    </main>
  );
}
