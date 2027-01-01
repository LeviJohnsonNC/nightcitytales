import type rules from "@/data/rules/roles.json";

const roleTabs = {
  netrunner: "Cyberdeck",
  exec: "Team",
  fixer: "Network",
  rockerboy: "Gigs",
  media: "Stories",
  lawman: "Service",
  nomad: "Garage",
  solo: "Armory",
  medtech: "Medkit",
  tech: "Workshop",
} as const satisfies Record<keyof typeof rules.roles, string>;

export type RoleTab = (typeof roleTabs)[keyof typeof roleTabs];
export function roleTabFor(role: string): RoleTab | undefined {
  return Object.hasOwn(roleTabs, role) ? roleTabs[role as keyof typeof roleTabs] : undefined;
}
