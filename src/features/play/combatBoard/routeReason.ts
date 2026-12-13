import type { manifestRoutes, ManifestRouteKind } from "@/engine";

/** A disabled route should still say why. Time and turn gates take
 * precedence over the geometry of a board that may still be changing. */
export function routeReason(
  routes: ReturnType<typeof manifestRoutes> | null,
  kind: ManifestRouteKind,
  waiting: boolean,
  canMove: boolean,
) {
  if (waiting || !routes) return "Wait for your turn";
  const route = routes[kind];
  if (route?.cost === 0) return "Already here";
  if (!canMove) return "Move spent";
  if (route?.next) return null;
  if (route) return "Beyond this Move";
  return routes.blocked[kind]?.reason === "occupied" ? "Someone blocks the way" : "No open path";
}
