import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { playtestProfile, playtestRoles, type PlaytestRole } from "@/engine/playtestProfiles";
import { useState } from "react";
import { GARAGE_LAYOUTS, LAST_CALL_SITES } from "@/engine";
import {
  startGaragePlaytest,
  startLastCallPlaytest,
  startInquiryPlaytest,
  startMeleePlaytest,
  startExtractionPlaytest,
  startRentDeadlinePlaytest,
  startRetrievalPlaytest,
  startWarehousePlaytest,
  type RetrievalPlaytestSite,
} from "./startWarehousePlaytest";

export type CombatPlaytest =
  | "warehouse"
  | "garage"
  | "last-call"
  | "retrieval"
  | "extraction"
  | "inquiry"
  | "melee"
  | "rent"
  | "expiring-offer";

const PLAYTEST_TITLES: Record<CombatPlaytest, string> = {
  warehouse: "The Warehouse Manifest",
  garage: "Garage Holdout",
  "last-call": "Last Call",
  retrieval: "Generated fixer retrieval",
  extraction: "Person extraction",
  inquiry: "Quiet Inquiry",
  melee: "Close quarters",
  rent: "Rent deadline",
  "expiring-offer": "Expiring offer",
};

export function CombatJobPlaytest({ job }: { job: CombatPlaytest }) {
  const [role, setRole] = useState<PlaytestRole>("solo");
  const [venue, setVenue] = useState(0);
  const garage = job === "garage";
  const retrieval = job === "retrieval";
  const extraction = job === "extraction";
  const melee = job === "melee";
  const rent = job === "rent";
  const [opponent, setOpponent] = useState<"weapon" | "brawling">("weapon");
  const [site, setSite] = useState<RetrievalPlaytestSite>("office");
  const [seed, setSeed] = useState<number>(GARAGE_LAYOUTS[0].seed);
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: () => {
      switch (job) {
        case "inquiry":
          return startInquiryPlaytest(role);
        case "rent":
          return startRentDeadlinePlaytest();
        case "expiring-offer":
          return startRentDeadlinePlaytest({ expiringOffer: true });
        case "melee":
          return startMeleePlaytest(opponent);
        case "retrieval":
          return startRetrievalPlaytest(site);
        case "last-call":
          return startLastCallPlaytest(LAST_CALL_SITES[venue]!, role);
        case "garage":
          return startGaragePlaytest(seed);
        case "extraction":
          return startExtractionPlaytest(site);
        case "warehouse":
          return startWarehousePlaytest();
      }
    },
    onSuccess: (id) => void navigate({ to: "/play/$id", params: { id } }),
  });

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Link to="/combat" search={{}} className="text-sm text-neon-cyan underline">
        Battlefield harness
      </Link>
      <h1 className="font-display text-2xl font-bold">{PLAYTEST_TITLES[job]} playtest</h1>
      <p className="text-sm text-muted-foreground">
        {job === "last-call"
          ? "Start a disposable rescue Job in North Heywood. Three people are waiting for your signal."
          : job === "inquiry"
            ? "Open a fresh Reclamation Zone offer. Choose a lead, then decide how to handle the crew at dispatch."
            : job === "expiring-offer"
              ? "The retrieval offer closes at midnight. Try resting first in one save and accepting while wounded in another."
              : rent
                ? "Rent is due in two days. Each new save starts with the same wound, budget, and fixer offer. Rest first in one save and take the job while injured in another."
                : melee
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
      {job === "last-call" && (
        <label className="grid gap-2 text-sm">
          Venue
          <select
            disabled={start.isPending}
            value={venue}
            onChange={(e) => setVenue(Number(e.target.value))}
            className="w-fit border border-border bg-background px-3 py-2"
          >
            {LAST_CALL_SITES.map((s, i) => (
              <option key={s.recipe} value={i}>
                {s.venue} · {s.name}
              </option>
            ))}
          </select>
          <span className="text-muted-foreground">{LAST_CALL_SITES[venue]!.call}</span>
        </label>
      )}
      {(job === "inquiry" || job === "last-call") && (
        <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <legend className="font-mono mb-2 text-xs tracking-widest uppercase">
            Choose your runner · skill bases
          </legend>
          {playtestRoles.map((id) => {
            const build = playtestProfile(id);
            return (
              <button
                type="button"
                key={id}
                disabled={start.isPending}
                aria-pressed={id === role}
                onClick={() => setRole(id)}
                className="grid gap-1 p-3 text-left border border-slate-600 bg-slate-950/40 aria-pressed:border-teal-300 aria-pressed:bg-teal-400/10"
              >
                <strong className="text-teal-200">{build.name}</strong>
                <span className="text-sm">{build.focus}</span>
                <small className="font-mono">
                  Challenge {build.challenge} · Make a scene {build.scene}
                </small>
              </button>
            );
          })}
        </fieldset>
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
