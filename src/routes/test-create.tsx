import { createFileRoute } from "@tanstack/react-router";
import { CreatorScreen } from "@/features/creator/CreatorScreen";

/** The new character creation as far as it is built: no account, no campaign, no model call. */
export const Route = createFileRoute("/test-create")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test creator · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: CreatorScreen,
});
