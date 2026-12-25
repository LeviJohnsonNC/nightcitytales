import { createFileRoute } from "@tanstack/react-router";
import { HomeScreen } from "@/features/home/HomeScreen";

/** A home to furnish, on its own: no account, no campaign, no model call and only play money. */
export const Route = createFileRoute("/test-home")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test home · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: HomeScreen,
});
