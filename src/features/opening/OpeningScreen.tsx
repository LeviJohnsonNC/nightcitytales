import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Check, RotateCcw } from "lucide-react";
import { Descent } from "./descent/Descent";
import { leaveDescentAudio, liveDescentAudio } from "./descent/descentAudio";
import { justSkipped, savedHome, skipDescent } from "./descent/descentClock";
import { buildDescentFacts, type DescentFacts } from "./descent/descentFacts";
import { DoorArt } from "./DoorArt";
import { warmDoors } from "./doorPicture";
import { useNightScene } from "./nightPictures";
import { LandingBackdrop } from "./LandingBackdrop";
import { useOpening } from "./useOpening";
import "./opening.css";

// WebKit still sends a mouse down after a cancelled touch pointer down.
// A second tap on Skip must leave focus on the newly announced passage.
function keepReading(event: React.MouseEvent) {
  if (justSkipped(event)) event.preventDefault();
}

function Retry({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="night-failed">
      <p role="alert">{message || "The connection dropped."}</p>
      <button type="button" onClick={retry}>
        <RotateCcw aria-hidden size={16} />
        Try again
      </button>
    </div>
  );
}

/** The creator finished both writes. Only the first read needs another try. */
export function OpeningInterrupted({ facts, retry }: { facts: DescentFacts; retry: () => void }) {
  return (
    <main className="night-scene">
      <LandingBackdrop facts={facts} />
      <div className="night-content">
        <div className="night-copy">
          <p className="night-phase">Night one</p>
          <h1>{facts.placeName ?? "Night City"}</h1>
        </div>
        <div className="night-notice">
          <Retry
            message="Your character is saved. We couldn’t open the campaign."
            retry={() => {
              skipDescent();
              retry();
            }}
          />
        </div>
      </div>
    </main>
  );
}

/** Four actions are live together. Keep the picture and selected intent
 * under the player's eyes until the first real Life turn is in cache. */
export function OpeningStage({
  open,
  quick = false,
  facts = open.bundle ? buildDescentFacts(open.bundle) : null,
}: {
  open: ReturnType<typeof useOpening>;
  quick?: boolean;
  facts?: DescentFacts | null;
}) {
  const { opening, choose, choosing, taken, chooseError, error, retry } = open;
  const heading = useRef<HTMLHeadingElement>(null);
  const scene = useNightScene(leaveDescentAudio);
  const notice = useRef<HTMLDivElement>(null);
  const character = open.character?.character;
  const busy = choosing || !!chooseError;

  useLayoutEffect(() => {
    if (opening) heading.current?.focus({ preventScroll: true });
  }, [opening]);
  useEffect(() => {
    if (choosing && taken) liveDescentAudio()?.door();
  }, [choosing, taken]);

  useEffect(() => {
    if (chooseError || error) notice.current?.scrollIntoView({ block: "nearest" });
  }, [chooseError, error]);
  useEffect(() => {
    if (!opening || busy) return;
    const key = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      if (event.repeat) {
        if (event.key === "Enter" || event.key === " ") event.preventDefault();
        return;
      }
      if (!/^[1-4]$/.test(event.key)) return;
      if (
        event.target instanceof Element &&
        event.target.closest("textarea,input,[contenteditable=true],[role=dialog]")
      )
        return;
      const door = opening.doors[Number(event.key) - 1];
      if (!door) return;
      event.preventDefault();
      choose(door.choice);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, opening, choose]);

  const name = facts?.name ?? (character?.handle?.trim() || character?.name);
  const role = facts?.role ?? character?.role;
  const failure = chooseError ?? error;
  return (
    <main
      ref={scene}
      className="night-scene"
      data-quick={quick || undefined}
      onPointerDownCapture={keepReading}
      onMouseDownCapture={keepReading}
    >
      <LandingBackdrop facts={facts} />
      <div className="night-content">
        <div className="night-copy">
          <p className="night-phase">
            Night one{" "}
            {name && (
              <>
                <i />
                <span>
                  {name}
                  {role && (
                    <>
                      {" "}
                      <b>/</b> {role}
                    </>
                  )}
                </span>
              </>
            )}
          </p>
          {opening && (
            <>
              <h1
                ref={heading}
                tabIndex={-1}
                aria-describedby={quick ? undefined : "night-passage"}
              >
                {quick ? "What do you do first?" : opening.title}
              </h1>
              {!quick && (
                <article id="night-passage" className="night-passage">
                  {opening.paragraphs.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </article>
              )}
            </>
          )}
        </div>
        <div className="night-actions">
          {opening && (
            <section aria-label="What do you do first?" className="night-options">
              {opening.doors.map((door, i) => {
                const selected = door.choice === taken;
                return (
                  <button
                    key={door.choice}
                    type="button"
                    disabled={busy}
                    className="night-choice"
                    data-choice={door.choice}
                    data-taken={selected || undefined}
                    aria-keyshortcuts={String(i + 1)}
                    onClick={(event) => {
                      if (event.detail && justSkipped(event)) return;
                      choose(door.choice);
                    }}
                  >
                    <kbd aria-hidden>{i + 1}</kbd>
                    <DoorArt door={door} role={character?.role ?? null} />
                    <span className="night-choice-copy">
                      <strong>{door.label}</strong>
                      <small>{door.line}</small>
                    </span>
                    {selected ? (
                      <Check className="night-arrow" aria-hidden />
                    ) : (
                      <ChevronRight className="night-arrow" aria-hidden />
                    )}
                  </button>
                );
              })}
            </section>
          )}
          <div ref={notice} className="night-notice">
            {failure ? (
              <Retry message={failure.message} retry={retry} />
            ) : !opening || choosing ? (
              <p role="status">
                {choosing
                  ? taken
                    ? "Saving your choice…"
                    : "Opening your campaign…"
                  : quick
                    ? "Loading your choices…"
                    : "Writing your opening…"}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      {facts?.placeName && <p className="night-address">{facts.placeName}</p>}
    </main>
  );
}

/** One descent at most, including when the player retries the writing. */
export function OpeningScreen({
  campaignId,
  quick = false,
}: {
  campaignId: string;
  quick?: boolean;
}) {
  const open = useOpening(campaignId, quick);
  const [landed, setLanded] = useState(false);
  const facts = useMemo(
    () => (open.bundle ? buildDescentFacts(open.bundle) : savedHome(campaignId)),
    [campaignId, open.bundle],
  );
  useEffect(() => {
    if (open.error) setLanded(true);
  }, [open.error]);
  useEffect(() => {
    if (open.bundle?.plan && !open.bundle.continued && !quick) warmDoors(open.bundle.plan.doors);
  }, [open.bundle, quick]);
  if (!quick && !landed && !open.restored && !open.error && !open.bundle?.continued) {
    return (
      <Descent
        facts={facts}
        ready={!!open.opening}
        paragraph={open.opening?.paragraphs[0]}
        onDone={() => setLanded(true)}
      />
    );
  }
  return <OpeningStage open={open} quick={quick} facts={facts} />;
}
