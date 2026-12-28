/**
 * Where the player is in the chair: the page, the Role they have turned to, the picture
 * on the file and the dice in the air. The character itself stays in the chargen store.
 *
 * The test page keeps both in this browser under its own key. It never touches the
 * draft `/create` keeps, and there is no account behind it.
 */
import { create } from "zustand";
import { rollJobSeed, seededRng } from "@/engine";
import { PORTRAIT_MOMENTS, type PortraitMoment } from "@/features/chargen/portraitPrompt";
import { draftPayload, useChargenStore, type ChargenState } from "@/features/chargen/store";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";
import { forgetWay, lookBasis } from "./answers";
import type { Decision } from "./dice";
import { ROLE_IDS } from "./roleCards";
import { askOf, furthest, isPage, PAGES, type PageId } from "./scenes";

/** Who was standing there when a picture was taken, and on which side of the bad night. */
export type Sitting = { basis: string; moment: PortraitMoment };
/** A picture. Until somebody has painted it, it is only what the camera saw. */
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

export const askNow = () => {
  const state = useChargenStore.getState();
  const seat = useSeat.getState();
  return askOf(seat.page, state, {
    role: seat.front,
    photographed: isOf(seat.photo, state),
    developing: seat.painting !== null,
  });
};

/** Somebody nobody has met yet. */
export function sitDown() {
  const seed = rollJobSeed();
  useChargenStore.getState().reset();
  useChargenStore.setState({
    method: "complete_package",
    castPlan: { seed, picks: {} },
  });
  useSeat.setState({ ...EMPTY, front: rolesDealt(seed)[0]! });
}

export function goTo(page: PageId) {
  const state = useChargenStore.getState();
  const { photo, front } = useSeat.getState();
  // A page past an answer that has since been taken back is not there yet.
  const reach = PAGES.indexOf(furthest(state, isOf(photo, state)));
  useSeat.setState({
    page: PAGES[Math.min(reach, PAGES.indexOf(page))]!,
    looking: false,
    throwing: null,
    landed: false,
    front: page === "role" && state.roleId ? state.roleId : front,
  });
}
export const step = (by: 1 | -1) => {
  const at = PAGES.indexOf(useSeat.getState().page) + by;
  if (PAGES[at]) goTo(PAGES[at]);
};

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
  return { src, basis, moment, painted: v["painted"] === true };
}

const KEY = "nct.test-create.v1";
/** What was left on this browser, or a new face at the door. */
export function comeBack() {
  sitDown();
  try {
    const saved = JSON.parse(remembered(KEY) ?? "null") as
      (Partial<Seat> & { draft?: Partial<ChargenState> }) | null;
    if (!saved?.draft?.castPlan) return;
    useChargenStore.getState().hydrate(saved.draft);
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
    keep(KEY, JSON.stringify({ page, front, turned, photo, draft }));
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
