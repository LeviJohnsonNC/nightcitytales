import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getPlace } from "@/engine";
import { PlaceFight } from "@/features/skirmish/PlaceFight";
import { SkirmishScreen } from "@/features/skirmish/SkirmishScreen";

const Totentanz = lazy(() => import("@/features/skirmish/totentanz/Totentanz"));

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
    if (params.get("standoff") === "totentanz")
      return (
        <Suspense fallback={<p role="status">Totentanz…</p>}>
          <Totentanz />
        </Suspense>
      );
    return getPlace(params.get("at") ?? "") ? <PlaceFight search={search} /> : <SkirmishScreen />;
  },
});
