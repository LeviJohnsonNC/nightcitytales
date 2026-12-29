/** A finished, legal draft using the same decisions as the creator. Loaded
 * only by Playwright through its replacement for getDraft. */
import { everyDoor, fixerCandidates, friendsOffered, seededRng } from "@/engine";
import { draftPayload, useChargenStore } from "@/features/chargen/store";
import { lookBasis, sitWith } from "@/features/creator/answers";
import { decide } from "@/features/creator/dice";
import { pinUp } from "@/features/creator/past";
import { ANSWERED } from "@/features/creator/scenes";
import { chromeIn, haveNone, moveIn, pack, putDown, repack } from "@/features/creator/street";

export function nightDraft(id: string, staticNight: boolean) {
  const role = staticNight ? "rockerboy" : "media";
  const fixer = "Ilsa Bräun",
    friend = "Wren Kovalenko";
  const state = useChargenStore.getState;
  let seed = 1;
  while (
    seed < 4000 &&
    (!fixerCandidates(seed).includes(fixer) || !friendsOffered(seed).includes(friend))
  )
    seed++;
  const rng = seededRng(seed);
  state().hydrate({ draftId: id, method: "complete_package", castPlan: { seed, picks: {} } });
  for (const page of ANSWERED) {
    state().patch(decide(page, state(), rng).patch);
    if (page === "meet") state().patch(sitWith(state(), fixer));
    if (page === "role") state().selectRole(role);
    if (page === "chrome") state().patch(haveNone(state()));
  }
  state().patch(pinUp(state(), "friend", friend));
  state().patch(repack(state()));
  const kit = pack(state(), "trade", staticNight ? "guitar" : "recorder");
  if (kit) state().patch(kit);
  const door = everyDoor(role).find(
    (d) => d.placeKey === "u2" && d.kind === (staticNight ? "studio_apartment" : "cargo_container"),
  )!;
  state().patch({
    ...moveIn(door),
    ...putDown(state(), staticNight ? "A toy" : "A recording"),
    handle: staticNight ? "Static" : "Relay",
    page: "file",
  });
  state().patch({
    sitting: {
      moment: "file",
      basis: lookBasis(state()),
      chrome: chromeIn(state()),
      painted: false,
    },
    portraitPath: "local",
  });
  return { id, state: draftPayload(state()) };
}
