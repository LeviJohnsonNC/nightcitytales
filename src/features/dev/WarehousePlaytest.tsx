import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { startWarehousePlaytest } from "./startWarehousePlaytest";

export function WarehousePlaytest() {
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: startWarehousePlaytest,
    onSuccess: (id) => void navigate({ to: "/play/$id", params: { id } }),
  });

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Link to="/combat" search={{}} className="text-sm text-neon-cyan underline">
        Battlefield harness
      </Link>
      <h1 className="font-display text-2xl font-bold">The Warehouse Manifest playtest</h1>
      <p className="text-sm text-muted-foreground">
        Open the fixer’s offer in a new disposable campaign. Each run creates a separate character
        named Warehouse Playtest on your roster.
      </p>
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
