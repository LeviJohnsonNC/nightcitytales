import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getPlace } from "@/engine";
import { PlaceFight } from "@/features/skirmish/PlaceFight";
import { SkirmishScreen } from "@/features/skirmish/SkirmishScreen";

const Totentanz = lazy(() => import("@/features/skirmish/totentanz/Totentanz"));
const EmberAtRail = lazy(() => import("@/features/likeness/performance/EmberAtRail"));
const Study = lazy(() => import("@/features/likeness/performance/Study"));

/** The new fight, on its own: no account, no campaign, no model call and nothing saved. */
export const Route = createFileRoute("/test-fight")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test fight · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: () => {
    // `?at=` is a place in the city, and one of the game's own fights in it.
    const { search } = window.location;
    const params = new URLSearchParams(search);
    const lead = params.get("performance");
    if (lead === "ember" && params.get("standoff") === "totentanz")
      return (
        <Suspense fallback={<p role="status">Totentanz…</p>}>
          <EmberAtRail />
        </Suspense>
      );
    if (lead === "koa" || lead === "echo" || lead === "ember")
      return (
        <Suspense fallback={<p role="status">Loading comparison…</p>}>
          <Study key={lead} lead={lead} />
        </Suspense>
      );
    if (params.get("standoff") === "totentanz")
      return (
        <Suspense fallback={<p role="status">Totentanz…</p>}>
          <Totentanz />
        </Suspense>
      );
    return getPlace(params.get("at") ?? "") ? <PlaceFight search={search} /> : <SkirmishScreen />;
  },
});
