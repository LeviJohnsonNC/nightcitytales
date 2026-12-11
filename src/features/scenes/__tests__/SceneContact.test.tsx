import { expect, it } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { composeWarehouseManifest, northHeywoodScene, readPersistentScene } from "@/engine";
import { SceneContact } from "../SceneContact";
function render(
  status: "ready" | "resolved",
  scene = northHeywoodScene(),
  location = "north_heywood",
  phase = "life",
  missionId?: string,
) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(
    ["scene", "c", location, phase],
    readPersistentScene({
      id: "s",
      campaign_id: "c",
      revision: status === "ready" ? 0 : 2,
      status,
      manifest: { version: 1, scene },
      encounter_id: status === "ready" ? null : "e",
      summary: status === "ready" ? null : "A previous narration.",
      ...(missionId
        ? { origin: { missionId }, result: { version: 1, manifest: { outcome: "delivered" } } }
        : {}),
    }),
  );
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <SceneContact campaignId="c" location={location} phase={phase} />
    </QueryClientProvider>,
  );
}
it("offers entry for a staged scene", () => {
  expect(render("ready")).toContain("Enter combat");
});
it("leaves the aftermath to the main narrative without repeating it or offering a respawn", () => {
  const html = render("resolved");
  expect(html).toBe("");
  expect(html).not.toContain("Enter combat");
});

it("shows the saved Warehouse result when the player returns in Life", () => {
  const warehouse = composeWarehouseManifest("campaign", "north_heywood");
  const missionId = "warehouse_manifest";
  const html = render("resolved", warehouse, "north_heywood", "life", missionId);
  expect(html).toContain("Warehouse Manifest aftermath");
  expect(html).toContain("You brought the manifest out through the loading door.");
  expect(html).not.toContain("Enter combat");
  expect(render("resolved", warehouse, "the_glen", "life", missionId)).toBe("");
  expect(render("resolved", warehouse, "north_heywood", "aftermath", missionId)).toBe("");
  expect(render("resolved", warehouse, "north_heywood", "life", "job-0000000f")).toBe("");
});
