import { createFileRoute } from "@tanstack/react-router";
import { AfterHours } from "@/features/netrun/AfterHours";

export const Route = createFileRoute("/test-netrun")({
  ssr: false,
  head: () => ({
    meta: [{ title: "After Hours · Night City Tales" }, { name: "robots", content: "noindex" }],
  }),
  component: AfterHours,
});
