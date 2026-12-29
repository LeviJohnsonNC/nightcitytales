import { createFileRoute } from "@tanstack/react-router";
import { CreatePage } from "@/features/creator/CreatePage";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({
    meta: [
      { title: "Create a Character · Night City Tales" },
      {
        name: "description",
        content:
          "Sit down with a fixer, say who you are, and walk out into Night City with a face, a past and people who know you.",
      },
      { property: "og:title", content: "Create a Character · Night City Tales" },
      {
        property: "og:description",
        content:
          "Sit down with a fixer, say who you are, and walk out into Night City with a face, a past and people who know you.",
      },
    ],
  }),
  component: Create,
});

function Create() {
  const { user } = Route.useRouteContext();
  return <CreatePage userId={user.id} />;
}
