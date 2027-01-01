import { useLayoutEffect, useRef } from "react";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import type { SheetFile } from "../living";

export type Props = { file: SheetFile };
export const artwork = (name: string) => "/images/sheet/roles/" + name + ".webp";
export const handle = (file: SheetFile) =>
  file.build.handle?.trim() || file.build.name || file.role;
export const rankOf = (file: SheetFile) => liveRoleAbility(file.data)?.rank ?? 0;

/** Replacing the whole view removes the focused control. Restore it on
 * return without stealing focus when the user first selects the Role tab. */
export function useReturnFocus(open: boolean) {
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return trigger;
}
