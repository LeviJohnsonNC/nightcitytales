/**
 * The Role-specific Lifepath as it lives in the chargen store and the
 * chargen_drafts row. Same persistence shape as the general Lifepath.
 */
import type { LifepathEntryRecord } from "@/engine";

export type RoleLifepath = {
  roleId: string | null;
  entries: Record<string, LifepathEntryRecord>;
};

export const emptyRoleLifepath = (): RoleLifepath => ({ roleId: null, entries: {} });

export function readRoleLifepath(raw: unknown, roleId: string | null): RoleLifepath {
  const base = emptyRoleLifepath();
  if (!raw || typeof raw !== "object") return { ...base, roleId };
  const value = raw as Partial<RoleLifepath>;
  // A different Role's answers never carry over.
  if (value.roleId && value.roleId !== roleId) return { ...base, roleId };
  return { roleId, entries: value.entries ?? base.entries };
}
