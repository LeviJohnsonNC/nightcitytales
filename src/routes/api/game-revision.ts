import { createFileRoute } from "@tanstack/react-router";
import { gameRevision } from "@/lib/gameRevision";

// Query the running server independently. A cached tab can run an older client.
export const Route = createFileRoute("/api/game-revision")({
  server: {
    handlers: {
      GET: () =>
        Response.json({ revision: gameRevision }, { headers: { "Cache-Control": "no-store" } }),
    },
  },
});
