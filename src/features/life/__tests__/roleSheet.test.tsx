/** The tile for what a Role Ability has to be told. Server-rendered, so the sheet is closed:
 * what is held here is who has one, and what it is called. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import roles from "@/data/rules/roles.json";
import { RoleSheet } from "../RoleSheet";
import type { LifeBundle } from "../lifeOps";

const render = (role: string) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RoleSheet
        bundle={
          {
            campaign: { id: "c", day: 4, minute: 600, location_key: "s1", role_state: null },
            character: {
              character: { role },
              stats: { body: 6 },
              skills: [],
              role_ability: { rank: 4 },
              roleAbility: { rank: 4 },
            },
          } as unknown as LifeBundle
        }
        narrate={async () => true}
      />
    </QueryClientProvider>,
  );

describe("the Role tile", () => {
  it("is there for the six Roles with something to set, under the ability's name", () => {
    const shown = Object.keys(roles.roles).filter((id) => render(id) !== "");
    expect(shown.sort()).toEqual(["exec", "media", "medtech", "nomad", "solo", "tech"]);
    expect(render("solo")).toContain("Combat Awareness");
  });
});
