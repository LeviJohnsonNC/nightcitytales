import { createFileRoute } from "@tanstack/react-router";
import { CharacterDetail } from "@/features/roster/CharacterDetail";

export const Route = createFileRoute("/_authenticated/character/$id")({
  head: () => ({
    meta: [
      { title: "Character Sheet · Night City Tales" },
      {
        name: "description",
        content:
          "Check your edgerunner’s stats, inspect cyberware and gear, and revisit their Lifepath.",
      },
      { property: "og:title", content: "Character Sheet · Night City Tales" },
      {
        property: "og:description",
        content:
          "Check your edgerunner’s stats, inspect cyberware and gear, and revisit their Lifepath.",
      },
    ],
  }),
  component: CharacterPage,
});

function CharacterPage() {
  const { id } = Route.useParams();
  const { user } = Route.useRouteContext();
  return (
    <main>
      <CharacterDetail key={id} id={id} userId={user.id} />
    </main>
  );
}
