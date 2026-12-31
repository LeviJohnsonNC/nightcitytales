import { createFileRoute } from "@tanstack/react-router";
import { RosterList } from "@/features/roster/RosterList";
import { RosterHeader } from "@/features/roster/RosterHeader";
import "@/features/roster/roster.css";

export const Route = createFileRoute("/_authenticated/roster")({
  head: () => ({
    meta: [
      { title: "Your Roster · Night City Tales" },
      {
        name: "description",
        content: "Every edgerunner you've made, saved to your account and ready to run.",
      },
      { property: "og:title", content: "Your Roster · Night City Tales" },
      {
        property: "og:description",
        content: "Every edgerunner you've made, saved to your account and ready to run.",
      },
    ],
  }),
  component: RosterPage,
});

function RosterPage() {
  const { user } = Route.useRouteContext();
  return (
    <main className="roster">
      <RosterHeader />
      <RosterList userId={user.id} />
    </main>
  );
}
