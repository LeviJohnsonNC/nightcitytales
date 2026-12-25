/** Which way the game's fights are fought.
 *
 * The old board, its rules and its tests are all still here, and a fight that was started on
 * them is finished on them. To go back for good, turn this off. To go back in one browser,
 * open the game once with `?fights=old` on the end of its address (`?fights=new` undoes it). */
const NEW_FIGHTS = true;
const KEY = "nct-fights";

export function newFights(): boolean {
  if (typeof window === "undefined") return NEW_FIGHTS;
  try {
    const said = new URLSearchParams(window.location.search).get("fights");
    if (said === "old" || said === "new") window.localStorage.setItem(KEY, said);
    const kept = window.localStorage.getItem(KEY);
    return kept ? kept === "new" : NEW_FIGHTS;
  } catch {
    return NEW_FIGHTS;
  }
}
