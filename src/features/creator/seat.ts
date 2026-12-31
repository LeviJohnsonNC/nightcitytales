/**
 * Where the player is in the chair: the page, the Role they have turned to, the picture
 * on the file and the dice in the air. The character itself stays in the chargen store.
 *
 * On `/create` there is an account behind it: the draft and the picture are kept there
 * (`useDraftSync.ts`, `keepPicture.ts`) and `sitBack` opens them again. The test page keeps
 * both in its own tab and never touches that draft. Either way a page opened afresh is
 * somebody new: nobody is picked up again unless they were asked for.
 */
import { create } from "zustand";
import { unlockDiceSound } from "@/features/dice/fx";
import { nightOf, rollJobSeed, seededRng, type Pin, type SkillCheckResult } from "@/engine";
import { PORTRAIT_MOMENTS, type PortraitMoment } from "@/features/chargen/portraitPrompt";
import {
  appendRoll,
  draftPayload,
  useChargenStore,
  type ChargenState,
  type Sitting,
} from "@/features/chargen/store";
import type { KeptDraft } from "@/features/chargen/useDraftSync";
import { downloadPortrait } from "@/lib/backend";
import { faceNow, forgetWay, lookBasis, outfitNow, youOf } from "./answers";
import { decide, type Decision } from "./dice";
import { actOut, nightNow } from "./past";
import { clinicPicture, fixerPictures, outfitStill, THE_ROOM } from "./pictures";
import { CARDS } from "./readback";
import { ROLE_IDS } from "./roleCards";
import { filmLeft } from "./film";
import {
  answered,
  askOf,
  furthest,
  isPage,
  nextPin,
  PAGES,
  type PageId,
  type Showing,
} from "./scenes";
import { reopened } from "./oldDraft";
import { printed, undeveloped } from "./developPhoto";
import { chromeIn } from "./street";

/** A picture. Until somebody has painted it, it is only their shadow. */
export type Photo = Sitting & { src: string; painted: boolean };

type Seat = {
  page: PageId;
  /** The Role in the middle of the carousel, and whether they turned to it themselves. */
  front: string;
  turned: boolean;
  photo: Photo | null;
  /** The picture has just been taken and nobody has kept it yet. */
  looking: boolean;
  /** The painting that is on its way, if there is one, or why the last never came. */
  painting: Sitting | null;
  trouble: string | null;
  /** Dice in the air: what they will write once they land. */
  throwing: Decision | null;
  landed: boolean;
  /** The pin that is open on the board of people, or null for the board itself. */
  pin: Pin | null;
  /** What just happened in the bad night, until they have read it. */
  came: { result: SkillCheckResult | null; landed: boolean } | null;
  /** They have read what the bad night is, and gone back to it. */
  back: boolean;
  /** The card being read back. */
  card: number;
  /** Who is signed in, on the page that makes characters for keeps. Null on the test page. */
  account: string | null;
  /** On the way out with it: into the city, or onto the roster for another night. */
  leaving: "play" | "roster" | null;
  /** Why it could not be saved, the last time that was tried. */
  refused: string | null;
};
const EMPTY: Seat = {
  page: "meet",
  front: ROLE_IDS[0]!,
  turned: false,
  photo: null,
  looking: false,
  painting: null,
  trouble: null,
  throwing: null,
  landed: false,
  pin: null,
  came: null,
  back: false,
  card: 0,
  account: null,
  leaving: null,
  refused: null,
};
export const useSeat = create<Seat>(() => EMPTY);

/** The Roles in this character's own order, the same after a reload. */
export function rolesDealt(seed: number): string[] {
  const rng = seededRng((seed ^ 0x201e5) >>> 0);
  const order = [...ROLE_IDS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Whether the picture on the file is of who is standing there now. */
export const isOf = (photo: Photo | null, state: ChargenState): boolean =>
  photo !== null && photo.basis === lookBasis(state);

/** Whether the picture will do for the file: them with all of it in, or the last of the film. */
const filed = (photo: Photo | null, state: ChargenState): boolean =>
  !!photo &&
  isOf(photo, state) &&
  ((photo.moment === "file" && photo.chrome === chromeIn(state)) ||
    (photo.painted && filmLeft(state.portraitGenerations) === 0));

/** What the page has up, for the button and for whoever is across the table. */
export function showingNow(state: ChargenState, seat: Seat): Showing {
  const photographed = isOf(seat.photo, state);
  return {
    role: seat.front,
    photographed,
    morning: photographed && seat.photo?.moment !== "door",
    filed: filed(seat.photo, state),
    developing: seat.painting !== null,
    pin: seat.pin,
    came: seat.came !== null,
    back: seat.back,
    card: seat.card,
    account: !!seat.account,
  };
}
export const askNow = () => {
  const state = useChargenStore.getState();
  const seat = useSeat.getState();
  return askOf(seat.page, state, showingNow(state, seat));
};

/** Somebody nobody has met yet. On an account they take over the draft that is there. */
export function sitDown(account: string | null = null, draftId: string | null = null) {
  const seed = rollJobSeed();
  useChargenStore.getState().hydrate({
    draftId,
    method: "complete_package",
    castPlan: { seed, picks: {} },
  });
  useSeat.setState({ ...EMPTY, account, front: rolesDealt(seed)[0]! });
}
export const startOver = () =>
  sitDown(useSeat.getState().account, useChargenStore.getState().draftId);

/** Whoever was begun under this id, on the page they were left on, or a new face at the door. */
export async function sitBack(
  account: string,
  draftId: string,
  draft: KeptDraft | null,
): Promise<void> {
  sitDown(account, draftId);
  if (!draft) return;
  const state = { ...reopened(draft.state, rollJobSeed()), draftId: draft.id };
  const { sitting, portraitPath, roleId } = state;
  const photo =
    sitting && portraitPath
      ? { ...sitting, src: await onFile(portraitPath, sitting, state) }
      : null;
  useChargenStore.getState().hydrate(state);
  useSeat.setState({ photo, ...(roleId && { front: roleId, turned: true }) });
  goTo(isPage(state.page) ? state.page : furthest(state, isOf(photo, state)));
}
/** The print before anybody has painted it: them against the light, wherever they are sitting. */
export const latent = (
  state: ChargenState,
  moment: PortraitMoment,
  figure: HTMLCanvasElement | null = null,
): Promise<string> =>
  undeveloped({
    room:
      moment === "file"
        ? clinicPicture().src
        : (fixerPictures(state.castPlan?.picks.fixer).venue ?? THE_ROOM()),
    figure,
    still: outfitStill(outfitNow(state), faceNow(state).frame),
  });
/** The picture as it was kept. One that will not come down is no reason to have it taken again. */
const onFile = (
  path: string,
  { painted, moment }: { painted: boolean; moment: PortraitMoment },
  state: ChargenState,
): Promise<string> =>
  painted
    ? downloadPortrait(path)
        .then(printed)
        .catch(() => latent(state, moment))
    : latent(state, moment);

export function goTo(page: PageId) {
  const { photo, front, throwing, landed, page: from } = useSeat.getState();
  // Walking away from dice in the air does not call them back.
  if (throwing && !landed) useChargenStore.getState().patch(throwing.patch);
  const state = useChargenStore.getState();
  // A page past an answer that has since been taken back is not there yet.
  const reach = PAGES.indexOf(furthest(state, isOf(photo, state)));
  const end = PAGES.indexOf("end");
  const to = PAGES[Math.min(reach, PAGES.indexOf(page))]!;
  if (state.page !== to) state.patch({ page: to });
  useSeat.setState({
    page: to,
    looking: false,
    throwing: null,
    landed: false,
    front: page === "role" && state.roleId ? state.roleId : front,
    pin: nextPin(state),
    came: null,
    back: false,
    refused: null,
    // Coming back to the end of the story, it has been read.
    card: page === "end" && PAGES.indexOf(from) > end ? CARDS.length : 0,
  });
}
/** On to the next page or back to the last. Reading back turns its own cards first. */
export const step = (by: 1 | -1) => {
  const { page, card } = useSeat.getState();
  if (page === "end" && card + by >= 0 && card + by <= CARDS.length)
    return useSeat.setState({ card: card + by });
  const at = PAGES.indexOf(page) + by;
  if (PAGES[at]) goTo(PAGES[at]);
};

/** What the lit button does without leaving the page. False when there is nothing left but to go on. */
export function within(): boolean {
  const { page, pin, came } = useSeat.getState();
  const state = useChargenStore.getState();
  if (page === "people") {
    const next = nextPin(state);
    if (!next && !pin) return false;
    useSeat.setState({ pin: next });
    return true;
  }
  if (page === "numbers" && !answered(page, state, true) && youOf(state).numbers?.by === "dice") {
    throwDice(decide(page, state, Math.random));
    return true;
  }
  if (came) {
    useSeat.setState({ came: null });
    return true;
  }
  if (page === "night" && !useSeat.getState().back && !youOf(state).night?.turns.length) {
    useSeat.setState({ back: true });
    return true;
  }
  return false;
}

/** Put dice in the air. A scene with nothing left to throw has only something to write. */
export function throwDice(thrown: Decision) {
  useSeat.setState({ throwing: null, landed: false, looking: false });
  if (!thrown.dice.length) return useChargenStore.getState().patch(thrown.patch);
  unlockDiceSound();
  // A fresh tray, so the same dice thrown twice are thrown twice.
  requestAnimationFrame(() => useSeat.setState({ throwing: thrown }));
}

/** Do something in the bad night. It has happened from here on, whatever the die looks like. */
export function act(pick: number) {
  const store = useChargenStore.getState();
  const night = nightOf(nightNow(store)!.soFar.id)!;
  const { result, patch } = actOut(store, night, pick, Math.random);
  if (result) {
    unlockDiceSound();
    appendRoll("The bad night", result);
  }
  store.patch(patch);
  useSeat.setState({ came: { result, landed: !result } });
}
/** The die in the bad night has stopped. */
export const actLanded = () =>
  useSeat.setState(({ came }) => ({ came: came && { ...came, landed: true } }));

/** Take the Role in the middle. A different one brings its own three ways. */
export function takeRole() {
  const store = useChargenStore.getState();
  const { front } = useSeat.getState();
  if (store.roleId === front) return;
  store.selectRole(front);
  store.patch(forgetWay(useChargenStore.getState()));
}

/** A picture out of this browser's own notes, or nothing if it is not one. */
function readPhoto(raw: unknown): Photo | null {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const { src, basis } = v;
  if (typeof src !== "string" || !src.startsWith("data:image/") || typeof basis !== "string")
    return null;
  const moment = PORTRAIT_MOMENTS.find((m) => m === v["moment"]) ?? PORTRAIT_MOMENTS[0];
  const chrome = typeof v["chrome"] === "string" ? v["chrome"] : "";
  return { src, basis, moment, chrome, painted: v["painted"] === true };
}

const KEY = "nct.test-create.v1";
/** What was left in this tab, or a new face at the door. */
export function comeBack() {
  sitDown();
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as
      (Partial<Seat> & { draft?: Partial<ChargenState> }) | null;
    if (!saved?.draft?.castPlan) return;
    useChargenStore.getState().hydrate(reopened(saved.draft, saved.draft.castPlan.seed));
    const { photo, front, turned, page } = saved;
    useSeat.setState({
      ...EMPTY,
      photo: readPhoto(photo),
      front: ROLE_IDS.find((id) => id === front) ?? ROLE_IDS[0]!,
      turned: turned === true,
    });
    if (isPage(page)) goTo(page);
  } catch {
    sitDown();
  }
}

/** Keep every answer as it is given, and hand the store back clean on the way out. */
export function keepNotes(): () => void {
  let due: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    clearTimeout(due);
    due = undefined;
    const { page, front, turned, photo } = useSeat.getState();
    const draft = draftPayload(useChargenStore.getState());
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ page, front, turned, photo, draft }));
    } catch {
      // A browser that keeps nothing still lets them play it through.
    }
  };
  const soon = () => (due ??= setTimeout(write, 300));
  const flush = () => due && write();
  const stops = [useChargenStore.subscribe(soon), useSeat.subscribe(soon)];
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", flush);
  return () => {
    flush();
    stops.forEach((stop) => stop());
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", flush);
  };
}
