import Totentanz from "@/features/skirmish/totentanz/Totentanz";
import { ember } from "./pilot";

/** Same unsaved encounter, choices, dice and handoff as the standard preview. */
export default function EmberAtRail() {
  return <Totentanz closeUp={ember} />;
}
