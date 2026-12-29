import { useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bookmark, Pencil, ScrollText, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { leftIn } from "@/engine";
import { CharacterSheet } from "@/features/chargen/CharacterSheet";
import { HANDLE_LONGEST, suggestHandles } from "@/features/chargen/handleSuggestions";
import { assembledFromState, buildFromState } from "@/features/chargen/sheetModel";
import { useChargenStore } from "@/features/chargen/store";
import { wayOf } from "./answers";
import { BigName } from "./Name";
import { originNow, wantNow } from "./past";
import { Photo } from "./Photo";
import { Crowd } from "./ReadBack.tsx";
import { ROLE_NAME } from "./roleCards";
import { eb } from "./says";
import { useSeat } from "./seat";
import { asSaved, belongings, chromeNow, homeNow, shelfNow } from "./street";
import { drawnAs, Thing } from "./Thing";

/** Another handle, typed, or one of five thought up from everything they have said. */
function Rename({ ideas, done }: { ideas: boolean; done: () => void }) {
  const state = useChargenStore();
  const [handle, setHandle] = useState(state.handle);
  const five = useMutation({ mutationFn: () => suggestHandles(state, ROLE_NAME[state.roleId!]) });
  return (
    <form
      className="rename"
      onSubmit={(e) => {
        e.preventDefault();
        if (!handle.trim()) return;
        state.patch({ handle: handle.trim() });
        done();
      }}
    >
      <input
        value={handle}
        maxLength={HANDLE_LONGEST}
        aria-label="Handle"
        autoComplete="off"
        onChange={(e) => setHandle(e.target.value)}
      />
      {ideas && (
        <div className="handle-ideas" aria-live="polite">
          {five.data?.map((idea) => (
            <button
              key={idea}
              type="button"
              className="quiet"
              aria-pressed={handle === idea}
              onClick={() => setHandle(idea)}
            >
              {idea}
            </button>
          ))}
          <button
            type="button"
            className="quiet"
            disabled={five.isPending}
            onClick={() => five.mutate()}
          >
            <Sparkles aria-hidden />
            {five.isPending ? "Thinking…" : five.data ? "Five more" : "Five ideas"}
          </button>
          {five.error && <p role="alert">Nothing came to mind. Try again.</p>}
        </div>
      )}
      <button type="submit" className="quiet" disabled={!handle.trim()}>
        That's the one
      </button>
    </form>
  );
}

/** Scene 15. All of them on one page, and the way out. */
export function Filed({ later }: { later: (() => void) | undefined }) {
  const state = useChargenStore();
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const { leaving, refused } = useSeat();
  const { slots, purse } = belongings(state);
  const door = homeNow(state);
  const whole = asSaved(state);
  const sheet = assembledFromState(whole);
  const chrome = [...new Set(chromeNow(state).map((l) => l.itemId))];
  const things = [
    ...new Map(chrome.map((itemId) => [drawnAs(itemId), { kind: "cyberware", itemId }])).values(),
    ...slots.flatMap((s) => s.in?.lines.find((l) => l.kind !== "ammunition") ?? []),
    ...shelfNow(state),
  ];
  const part = (id: string, title: string, what: ReactNode) => (
    <section data-part={id}>
      <h3>{title}</h3>
      {what}
    </section>
  );
  return (
    <div className="you-are filed">
      <div className="you-are-top">
        <span className="you-are-photo" aria-hidden>
          <Photo />
        </span>
        <div>
          <BigName name={state.handle.trim()}>
            <button type="button" aria-label="Change your handle" onClick={() => setNaming(true)}>
              <Pencil aria-hidden />
            </button>
          </BigName>
          <p>
            {ROLE_NAME[state.roleId ?? ""]}
            <br />
            {wayOf(state)?.name}
          </p>
          <p className="you-are-from">{originNow(state)?.name}</p>
        </div>
      </div>
      {part("people", "Your people", <Crowd named />)}
      {part(
        "things",
        chrome.length ? "In you and on you" : "On you",
        <span className="filed-things" role="img" aria-label="What you're carrying">
          {things.map((t, i) => (
            <Thing key={i} kind={t.kind} itemId={t.itemId} />
          ))}
        </span>,
      )}
      <dl className="filed-facts" data-part="facts">
        <div>
          <dt>Home</dt>
          <dd>{door.place}</dd>
        </div>
        <div>
          <dt>In your pocket</dt>
          <dd>{eb(leftIn(purse))}</dd>
        </div>
        <div>
          <dt>What you want</dt>
          <dd>{wantNow(state)?.name}</dd>
        </div>
      </dl>
      {refused && <p role="alert">{refused}</p>}
      <div className="filed-more">
        <button type="button" className="plate" onClick={() => setOpen(true)}>
          <ScrollText aria-hidden /> Every number
        </button>
        {later && (
          <button type="button" className="plate" disabled={!!leaving} onClick={later}>
            <Bookmark aria-hidden />
            {leaving === "roster" ? "Saving…" : "Save for later"}
          </button>
        )}
      </div>
      <Dialog open={naming} onOpenChange={setNaming}>
        <DialogContent className="chair-sheet">
          <DialogTitle>What do they call you?</DialogTitle>
          <DialogDescription>
            It's on everything after this. Last chance to change it.
          </DialogDescription>
          <Rename ideas={!!later} done={() => setNaming(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="chair-sheet filed-sheet">
          <DialogTitle>Every number</DialogTitle>
          <DialogDescription className="sr-only">
            The whole of the character sheet.
          </DialogDescription>
          <CharacterSheet state={whole} build={buildFromState(whole)} sheet={sheet} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
