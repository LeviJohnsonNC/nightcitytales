import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Dices } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { fixerShortName } from "@/features/chargen/interview";
import type { PortraitMoment } from "@/features/chargen/portraitPrompt";
import { useChargenStore } from "@/features/chargen/store";
import { skipAll } from "@/features/dice/cascade";
import { NCAmp } from "@/features/music/ncamp/NCAmp";
import { useGameMusic } from "@/features/music/useGameMusic";
import { useMinWidth } from "@/hooks/use-min-width";
import { ageNow, walkIn, youOf } from "./answers";
import { Carry } from "./Carry";
import { takePicture } from "./camera";
import { Chrome } from "./Chrome";
import { decide } from "./dice";
import { From } from "./From";
import { figureOfNow } from "./figureLook";
import { File, useStory } from "./File";
import { Filed } from "./Filed";
import { syncFixer } from "./fixerSync";
import { Home } from "./Home";
import { saidTo, sitterNow } from "./lines";
import { Look } from "./Look";
import { Loop } from "./Loop";
import { Meet } from "./Meet";
import { Night } from "./Night";
import { Numbers } from "./Numbers";
import { People } from "./People";
import { Darkroom, Photo, photoSays } from "./Photo";
import { nightOf } from "@/engine";
import { nightBeat, nightNow, originNow, wantNow } from "./past";
import { Pic } from "./Pic";
import {
  addressPicture,
  clinicPicture,
  fixerPictures,
  nightPicture,
  originPicture,
  rolePicture,
  THE_ROOM,
  wantPicture,
  wayPicture,
  type Picture,
} from "./pictures";
import { ReadBack } from "./ReadBack.tsx";
import { Road } from "./Road";
import { Role } from "./Role";
import { CARDS } from "./readback";
import { askOf, PAGES, SCENES, type PageId } from "./scenes";
import {
  askNow,
  isOf,
  showingNow,
  startOver,
  step,
  takeRole,
  throwDice,
  useSeat,
  within,
} from "./seat";
import { closeStage, theStage } from "./stage";
import { homeNow } from "./street";
import { Tray } from "./Tray";
import { Skills } from "./Skills";
import { Want } from "./Want";
import { Way } from "./Way";
import { Who } from "./Who";
import "@/features/chargen/interview.css";
import "./chair.css";
import "./past.css";
import "./street.css";

const PAGE: Record<Exclude<PageId, "file">, () => React.JSX.Element | null> = {
  meet: Meet,
  who: Who,
  role: Role,
  way: Way,
  look: Look,
  from: From,
  people: People,
  want: Want,
  numbers: Numbers,
  skills: Skills,
  night: Night,
  end: ReadBack,
  chrome: Chrome,
  carry: Carry,
  home: Home,
};

/** What is behind the page: the room it happens in, a blur of what is being picked, or where
 * whatever is being told happened. */
function useBehind(page: PageId): Picture & { blur?: boolean; plays?: string | null } {
  const state = useChargenStore();
  const { front, card, came } = useSeat();
  const { castPlan, roleId } = state;
  const { way, night } = youOf(state);
  const origin = originNow(state);
  const want = wantNow(state);
  const played = nightOf(nightNow(state)?.soFar.id ?? night?.id ?? "");
  const room: Picture = { src: fixerPictures(castPlan?.picks.fixer).venue ?? THE_ROOM() ?? "" };
  switch (page === "end" ? (CARDS[card] ?? "room") : page) {
    case "role":
      return { ...rolePicture(front), blur: true };
    case "way":
      return roleId && way ? { ...wayPicture(roleId, way), blur: true } : room;
    case "night":
      return played ? nightPicture(played, page === "end" ? 0 : nightBeat(state, !!came)) : room;
    case "you":
      return roleId ? rolePicture(roleId) : room;
    case "from":
      return page === "end" && origin ? originPicture(origin) : room;
    case "want":
      return page === "end" && want ? wantPicture(want) : room;
    case "chrome": {
      const { film, ...clinic } = clinicPicture();
      return { ...clinic, plays: film };
    }
    case "home":
      return { ...addressPicture(homeNow(state)), blur: true };
    default:
      return room;
  }
}

/**
 * The chair: one frame around every scene.
 *
 * The person across the table at the top, the scene in the middle, your file beside it,
 * and along the bottom the way back, the music, the dice, how far you have come and the
 * one lit button. The button never moves, and Enter presses it.
 */
export function Chair({
  leave,
  unsaved = false,
}: {
  /** Out of the chair with whoever they have made, where there is an account to keep them on. */
  leave?: (to: "play" | "roster") => void;
  /** The last answer could not be kept. */
  unsaved?: boolean;
}) {
  useGameMusic();
  const state = useChargenStore();
  const seat = useSeat();
  const { page, photo, looking, painting, trouble, throwing, landed, turned, leaving } = seat;
  const wide = useMinWidth(1000);
  const photographed = isOf(photo, state);
  const showing = showingNow(state, seat);
  const ask = askOf(page, state, showing);
  const line = saidTo(page, state, { ...showing, turned, looking });
  const sitting = sitterNow(page, state);
  const sitter = sitting ? findNpc(sitting) : undefined;
  // The end of the story and the end of all of it have the whole table to themselves.
  const whole = page === "end" || page === "file";
  const behind = useBehind(page);

  const [taking, setTaking] = useState(false);
  const [sure, setSure] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const busy = taking || leaving !== null;
  const scene = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(0);

  // A new page is read from its top, and a press meant for the last one is not for it.
  const first = useRef(true);
  useEffect(() => {
    opened.current = performance.now();
    setSure(false);
    if (first.current) first.current = false;
    else heading.current?.focus({ preventScroll: true });
  }, [page]);

  // Each pin has a new question, even though all four share a page.
  useEffect(() => {
    scene.current?.scrollTo(0, 0);
  }, [page, seat.pin]);

  // The figure is warmed up while the scenes before it are being played.
  const warm = page === "role" || page === "way";
  const figure = warm ? JSON.stringify(figureOfNow(state)) : null;
  useEffect(() => {
    if (!figure) return;
    const start = setTimeout(() => void theStage()?.dress(JSON.parse(figure)), 1200);
    return () => clearTimeout(start);
  }, [figure]);
  useEffect(() => closeStage, []);

  /** Show what is missing rather than saying no. */
  const nudge = () => {
    const missing = scene.current?.querySelector<HTMLElement>("[data-missing]");
    if (!missing) return;
    missing.classList.remove("nudged");
    void missing.offsetWidth;
    missing.classList.add("nudged");
    (missing.matches("input, button")
      ? missing
      : missing.querySelector<HTMLElement>("input, button")
    )?.focus({ preventScroll: true });
  };

  const hold = useCallback(async (moment: PortraitMoment) => {
    setTaking(true);
    await takePicture(moment).finally(() => setTaking(false));
  }, []);

  const press = useCallback(() => {
    const now = useSeat.getState();
    if ((now.throwing && !now.landed) || now.came?.landed === false) return skipAll();
    if (performance.now() - opened.current < 350) return;
    if (!askNow().ready) return nudge();
    const store = useChargenStore.getState();
    if (now.page === "who") store.patch(walkIn(store, { age: ageNow(store) }));
    if (now.page === "role") takeRole();
    if (within()) return;
    if (now.page === "look" && !isOf(now.photo, store)) return void hold("door");
    if (now.page === "night" && !showingNow(store, now).morning) return void hold("morning");
    if (now.page === "carry" && !showingNow(store, now).filed) return void hold("file");
    if (now.page === "file") {
      if (leave) return void leave("play");
      return sure ? startOver() : setSure(true);
    }
    step(1);
  }, [sure, hold, leave]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || e.isComposing || e.repeat) return;
      if (document.body.hasAttribute("data-scroll-locked")) return;
      const at = e.target as HTMLElement | null;
      const on = at?.closest<HTMLElement>("button, a, summary, [role=dialog]");
      // Enter picks what it is on; on something already picked, it moves on.
      if (on && (on.getAttribute("aria-pressed") !== "true" || on.dataset["stay"] !== undefined))
        return;
      e.preventDefault();
      press();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const roll = () => {
    if (whole || (throwing && !landed)) return skipAll();
    throwDice(decide(page, useChargenStore.getState(), Math.random));
  };

  // On a phone the new line shows for a moment, low down; beside the scene it just appears.
  const story = useStory();
  const written = story.at(-1)?.line;
  const [note, setNote] = useState<string | null>(null);
  const was = useRef(page);
  useEffect(() => {
    const forward = PAGES.indexOf(page) > PAGES.indexOf(was.current);
    was.current = page;
    if (!forward || !written || page === "end") return setNote(null);
    setNote(written);
    const clear = setTimeout(() => setNote(null), 3600);
    return () => clearTimeout(clear);
    // Only leaving a page writes a line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  // A painting that turns up while they are somewhere else says so.
  const hung = photo?.painted ? photo.src : null;
  const seen = useRef(hung);
  useEffect(() => {
    if (seen.current === hung) return;
    seen.current = hung;
    if (!hung || useSeat.getState().looking) return;
    setNote("Your picture's ready.");
    const clear = setTimeout(() => setNote(null), 3600);
    return () => clearTimeout(clear);
  }, [hung]);

  const Scene = page === "file" ? null : PAGE[page];
  const film = fixerPictures(sitting).face;
  const corner = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (page !== "meet" || !film) return;
    const face = corner.current?.querySelector("video");
    const card = scene.current?.querySelector("video");
    // Reduced motion leaves both players without a source.
    if (!card?.src || !face?.src) return;
    return syncFixer(card, face);
  }, [page, film]);

  const name = SCENES.find((s) => s.id === page)?.name ?? "Your story, read back";
  return (
    <div className="chair" data-page={page}>
      <div className="behind" aria-hidden>
        {behind.src && (
          <span key={behind.src} data-blur={behind.blur || undefined}>
            <Pic of={behind} sizes={behind.blur ? "50vw" : "100vw"} />
            {behind.plays && <Loop src={behind.plays} />}
          </span>
        )}
      </div>

      <header className="say">
        {sitter && (
          <span ref={corner} className="say-face">
            <img src={npcArtwork(sitter)?.src} alt={fixerShortName(sitter.name)} />
            {film && <Loop src={film} />}
          </span>
        )}
        <p key={line.key} className="cg-say" aria-live="polite">
          {line.text}
        </p>
      </header>

      {!wide && page !== "meet" && !whole && (
        <>
          <button
            type="button"
            className="corner"
            data-trouble={!!trouble || undefined}
            aria-label={`Your file. ${photoSays(photographed && !!photo?.painted, state.handle, !!painting)}. ${trouble ?? ""}`}
            onClick={() => setFileOpen(true)}
          >
            <Photo bare />
          </button>
          {note && (
            <p key={note} className="corner-note" aria-hidden>
              {note}
            </p>
          )}
        </>
      )}

      <main
        ref={scene}
        className="scene"
        key={page}
        // A page about all of them may be taller than a phone, with little on it to stop at.
        tabIndex={page === "file" || (page === "end" && seat.card === CARDS.length) ? 0 : undefined}
      >
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          {name}
        </h1>
        {Scene ? <Scene /> : <Filed later={leave && (() => leave("roster"))} />}
      </main>

      {wide && !whole && (
        <aside className="file" aria-label="Your file">
          <File />
        </aside>
      )}

      {throwing && <Tray thrown={throwing} />}
      {looking && photo && (
        <div className="develop">
          <i className="flash" />
          <Photo />
          <Darkroom
            // Before the door they can still change how they look. After it, it is the same them.
            again={
              page === "look"
                ? () => useSeat.setState({ photo: null, painting: null, looking: false })
                : () => void hold(photo.moment)
            }
          />
        </div>
      )}

      {unsaved && (
        <p className="unsaved" role="alert">
          Your answers aren't saving. Check your connection.
        </p>
      )}

      <nav className="dock" aria-label="Scene">
        <Road />
        <button
          type="button"
          className="tool back"
          aria-label="Back"
          disabled={page === "meet"}
          onClick={() => (looking ? useSeat.setState({ looking: false }) : step(-1))}
        >
          <ChevronLeft aria-hidden />
        </button>
        <div className="music">
          <NCAmp compact={!wide} rise />
        </div>
        <button
          type="button"
          className="tool dice"
          aria-label="Let the dice decide this scene"
          title="Let the dice decide this scene"
          disabled={whole}
          onClick={roll}
        >
          <Dices aria-hidden />
        </button>
        <button
          type="button"
          className="go"
          aria-disabled={!ask.ready || busy}
          onClick={() => !busy && press()}
        >
          {taking
            ? "Hold still…"
            : leaving === "play"
              ? "The city is waking up…"
              : sure
                ? "Yes, start over"
                : ask.label}
        </button>
      </nav>

      <Dialog open={fileOpen} onOpenChange={setFileOpen}>
        <DialogContent className="chair-sheet">
          <DialogTitle className="sr-only">Your file</DialogTitle>
          <DialogDescription className="sr-only">
            Your picture, and what you have said about yourself.
          </DialogDescription>
          <File />
        </DialogContent>
      </Dialog>
    </div>
  );
}
