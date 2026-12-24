import { createFileRoute } from "@tanstack/react-router";
import { SkirmishScreen } from "@/features/skirmish/SkirmishScreen";

/** The new fight, on its own: no account, no campaign, no model call and nothing saved. */
export const Route = createFileRoute("/test-fight")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test fight · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: SkirmishScreen,
});
