import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { composeWarehouseManifest, composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { usePlay } from "@/features/play/usePlay";
import { CombatComposer } from "@/features/play/combatBoard/CombatComposer";
import { FieldDialog } from "@/features/play/combatBoard/FieldDialog";

// Exercise the actual play hook, composer, router and draft state. No account,
// backend or writable campaign. Playwright rejects and records network writes.
const garage = location.search.includes("garage");
const live = sceneReviewEncounter(
  garage
    ? composeEvacuation(
        "closing",
        "north_heywood",
        LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
      )
    : composeWarehouseManifest("warehouse-shutter", "north_heywood", 4),
);
live.origin = { version: 1 };
live.state.order = ["player", ...live.state.order.filter((k) => k !== "player")];
live.state.activeIndex = 0;
const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: false } },
});
cache.setQueryData(["play", "review"], {
  encounter: live,
  campaign: { id: "review", phase: "job", role_state: {}, status: "active" },
  character: {
    character: { name: "Red", role: "solo" },
    stats: { cool: 5, int: 5, tech: 5, move: 6, luck: 5, emp: 5, dex: 6 },
    skills: [],
    gear: [],
  },
  vitals: { hp_current: 40, hp_max: 40, wound_state: "none", luck_current: 5 },
  inventory: [],
  events: [],
  cyberware: [],
  reputation: { level: 0 },
  mission: { id: "fixture" },
  runtime: null,
  beat: null,
});
function Review() {
  const play = usePlay("review");
  const { sheet, pending } = play.dispatchPlan;
  return (
    <div className="max-w-xl mx-auto p-6">
      <CombatComposer
        review={play.reviewCombat}
        commit={async () => {
          location.hash = "confirmed";
          return true;
        }}
        busy={pending}
      />
      {sheet && play.fieldControls && (
        <FieldDialog
          key={sheet.edit}
          sheet={sheet}
          live={live}
          busy={pending}
          controls={play.fieldControls}
          reach={null}
          previewStop={() => {
            throw Error("Unexpected move");
          }}
        />
      )}
    </div>
  );
}
export function SceneReview() {
  return (
    <QueryClientProvider client={cache}>
      <Review />
    </QueryClientProvider>
  );
}
