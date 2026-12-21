import { createFileRoute } from "@tanstack/react-router";
import { ChargenWizard } from "@/features/chargen/ChargenWizard";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({
    meta: [
      { title: "Create a Character · Night City Tales" },
      {
        name: "description",
        content:
          "Roll up a new Cyberpunk RED edgerunner step by step, then turn them loose on Night City. Saved straight to your roster.",
      },
      { property: "og:title", content: "Create a Character · Night City Tales" },
      {
        property: "og:description",
        content:
          "Roll up a new Cyberpunk RED edgerunner step by step, then turn them loose on Night City. Saved straight to your roster.",
      },
    ],
  }),
  component: CreatePage,
});

function CreatePage() {
  const { user } = Route.useRouteContext();
  return (
    <main className="creator-page mx-auto max-w-[112rem] px-6 py-10 2xl:px-8 2xl:py-8">
      <ChargenWizard userId={user.id} />
    </main>
  );
}
