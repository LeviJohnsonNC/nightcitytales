import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  bindEvidence,
  composeAdventureScene,
  getBeat,
  generateJob,
  composeWarehouseManifest,
  composeEvacuation,
  LAST_CALL_SITES,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { usePlay } from "@/features/play/usePlay";
import { CombatComposer } from "@/features/play/combatBoard/CombatComposer";
import { DispatchDialog } from "@/features/play/combatBoard/DispatchDialog";
import { ProtectionDialog } from "@/features/play/combatBoard/Protection";
import { DecoyDialog } from "@/features/play/combatBoard/DecoyDialog";
import { FieldDialog } from "@/features/play/combatBoard/FieldDialog";

// Exercise the actual play hook, composer, router and draft state. No account,
// backend or writable campaign. Playwright rejects and records network writes.
const garage = location.search.includes("garage");
function dispatch() {
  const job = generateJob(37587);
  const scene = composeAdventureScene({
    identity: "dispatch",
    locationKey: "reclamation_zone",
    name: "Inquiry",
    facts: getBeat(job, "climax").scene,
    enemies: job.force!.members.map(({ key, name, profile }) => ({
      key,
      name,
      profile: profile.key,
    })),
  })!;
  scene.context!.evidence = bindEvidence(scene.layout.arena, scene.context!);
  return scene;
}
const live = sceneReviewEncounter(
  location.search.includes("office")
    ? dispatch()
    : garage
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
if (location.search.includes("near")) {
  live.data["player"]!.position = { x: 11, y: 13 };
  live.state.order
    .filter((id) => live.state.combatants[id]!.side === "hostile")
    .forEach((id, i) => {
      live.data[id]!.position = { x: 13, y: 13 + 2 * i };
    });
}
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
      {sheet && !play.fieldControls && play.bundle && (
        <DispatchDialog
          key={sheet.edit}
          sheet={sheet}
          bundle={play.bundle}
          onDoor={play.previewDoorClosure}
          remaining={play.luck.remaining}
          busy={pending}
        />
      )}
      {play.protection?.idea && (
        <ProtectionDialog
          live={live}
          controls={play.protection}
          reach={null}
          initial={play.protection.idea}
          close={play.protection.close}
          enabled={!pending}
          preview={() => {
            throw Error("Unexpected move");
          }}
        />
      )}
      {play.broadcast && play.bundle && (
        <DecoyDialog
          bundle={play.bundle}
          channel={play.broadcast}
          remaining={play.luck.remaining}
          busy={pending}
        />
      )}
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
