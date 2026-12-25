import { createFileRoute } from "@tanstack/react-router";
import { getPlace } from "@/engine";
import { PlaceFight } from "@/features/skirmish/PlaceFight";
import { SkirmishScreen } from "@/features/skirmish/SkirmishScreen";

/** The new fight, on its own: no account, no campaign, no model call and nothing saved. */
export const Route = createFileRoute("/test-fight")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test fight · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: () => {
    // `?at=` is a place in the city, and one of the game's own fights in it.
    const { search } = window.location;
    return getPlace(new URLSearchParams(search).get("at") ?? "") ? (
      <PlaceFight search={search} />
    ) : (
      <SkirmishScreen />
    );
  },
});
