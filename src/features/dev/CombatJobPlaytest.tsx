import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { GARAGE_LAYOUTS } from "@/engine";
import {
  startGaragePlaytest,
  startMeleePlaytest,
  startExtractionPlaytest,
  startRetrievalPlaytest,
  startWarehousePlaytest,
  type RetrievalPlaytestSite,
} from "./startWarehousePlaytest";

export type CombatPlaytest = "warehouse" | "garage" | "retrieval" | "extraction" | "melee";

export function CombatJobPlaytest({ job }: { job: CombatPlaytest }) {
  const garage = job === "garage";
  const retrieval = job === "retrieval";
  const extraction = job === "extraction";
  const melee = job === "melee";
  const [opponent, setOpponent] = useState<"weapon" | "brawling">("weapon");
  const [site, setSite] = useState<RetrievalPlaytestSite>("office");
  const [seed, setSeed] = useState<number>(GARAGE_LAYOUTS[0].seed);
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: () =>
      melee
        ? startMeleePlaytest(opponent)
        : retrieval
          ? startRetrievalPlaytest(site)
          : garage
            ? startGaragePlaytest(seed)
            : extraction
              ? startExtractionPlaytest(site)
              : startWarehousePlaytest(),
    onSuccess: (id) => void navigate({ to: "/play/$id", params: { id } }),
  });

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Link to="/combat" search={{}} className="text-sm text-neon-cyan underline">
        Battlefield harness
      </Link>
      <h1 className="font-display text-2xl font-bold">
        {melee
          ? "Close quarters"
          : retrieval
            ? "Generated fixer retrieval"
            : garage
              ? "Garage Holdout"
              : extraction
                ? "Person extraction"
                : "The Warehouse Manifest"}{" "}
        playtest
      </h1>
      <p className="text-sm text-muted-foreground">
        {melee
          ? "Compare Brawling, a melee weapon, and a pistol in the same service alley."
          : retrieval
            ? "Start a disposable Retrieval Playtest campaign in Life, then ask your fixer for work."
            : `Open the fixer’s offer in a new disposable campaign named ${garage ? "Garage Playtest" : extraction ? "Extraction Playtest" : "Warehouse Playtest"}.`}
      </p>
      {(retrieval || extraction) && (
        <label className="grid gap-2 text-sm">
          {extraction ? "Extraction site" : "Retrieval site"}
          <select
            disabled={start.isPending}
            value={site}
            onChange={(event) =>
              setSite(event.target.value === "warehouse" ? "warehouse" : "office")
            }
            className="w-fit border border-border bg-background px-3 py-2"
          >
            <option value="office">Office</option>
            <option value="warehouse">Warehouse</option>
          </select>
        </label>
      )}
      {melee && (
        <label className="grid gap-2 text-sm">
          Opponent
          <select
            disabled={start.isPending}
            value={opponent}
            onChange={(event) =>
              setOpponent(event.target.value === "brawling" ? "brawling" : "weapon")
            }
            className="w-fit border border-border bg-background px-3 py-2"
          >
            <option value="weapon">Melee weapon</option>
            <option value="brawling">Brawling</option>
          </select>
        </label>
      )}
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
