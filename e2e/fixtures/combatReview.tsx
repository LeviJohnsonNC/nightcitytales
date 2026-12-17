import { useState } from "react";
import { CombatDialogs } from "@/features/play/combatBoard/CombatDialogs";
import { reviewOffice } from "@/features/play/__tests__/reviewOffice";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  battlefieldFor,
  composeWarehouseManifest,
  composeEvacuation,
  LAST_CALL_SITES,
} from "@/engine";
import { reachableTiles, tileOf } from "@/engine/grid";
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

const live = sceneReviewEncounter(
  location.search.includes("office")
    ? reviewOffice()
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
const arena = battlefieldFor(live);
const reach = location.search.includes("routes")
  ? reachableTiles({
      arena,
      cover: live.cover,
      from: tileOf(arena, live.data["player"]!.position),
      allowance: live.data["player"]!.move,
      occupied: live.state.order
        .filter((id) => id !== "player")
        .map((id) => live.data[id]!.position),
    })
  : null;
function Review() {
  const play = usePlay("review");
  const { sheet, pending } = play.dispatchPlan;
  const [open, setOpen] = useState(true);
  const composer = (
    <CombatComposer
      review={play.reviewCombat}
      commit={async () => {
        location.hash = "confirmed";
        return true;
      }}
      busy={pending}
    />
  );
  return (
    <div className="max-w-xl mx-auto p-6">
      {location.search.includes("panel") ? (
        <>
          <button onClick={() => setOpen(true)}>Reopen composer</button>
          <CombatDialogs
            dossierNpc={null}
            setDossier={() => {}}
            panel={open ? "improvise" : null}
            setPanel={(panel) => setOpen(!!panel)}
            cancelReview={play.cancelReview}
            improvisation={composer}
            journal={null}
          />
        </>
      ) : (
        composer
      )}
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
      {play.dispatchPlan.resumeReview && (
        <button onClick={play.dispatchPlan.resumeReview}>{play.dispatchPlan.resumeLabel}</button>
      )}
      {sheet && play.fieldControls && (
        <FieldDialog
          key={sheet.edit}
          sheet={sheet}
          live={live}
          busy={pending}
          controls={play.fieldControls}
          reach={reach}
          previewStop={() => {
            if (!reach) throw Error("Unexpected move");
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
