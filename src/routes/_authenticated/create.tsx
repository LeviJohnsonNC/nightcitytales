import { createFileRoute, redirect } from "@tanstack/react-router";
import { CreatePage } from "@/features/creator/CreatePage";

/**
 * Whoever is in the chair is named in the address, so a reload is the same chair. Coming here
 * without a name is somebody new, under a name of their own.
 */
export const Route = createFileRoute("/_authenticated/create")({
  validateSearch: (search): { draft?: string } =>
    typeof search["draft"] === "string" ? { draft: search["draft"] } : {},
  beforeLoad: ({ search }) => {
    if (!search.draft)
      throw redirect({ to: "/create", search: { draft: crypto.randomUUID() }, replace: true });
  },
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
  const { draft = "" } = Route.useSearch();
  return <CreatePage key={draft} userId={user.id} draftId={draft} />;
}
