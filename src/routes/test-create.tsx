import { createFileRoute } from "@tanstack/react-router";
import { CreatorScreen } from "@/features/creator/CreatorScreen";

/** Character creation for anybody to try. Nothing is kept but in this browser; for somebody signed in, the picture is painted. */
export const Route = createFileRoute("/test-create")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Test creator · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: CreatorScreen,
});
