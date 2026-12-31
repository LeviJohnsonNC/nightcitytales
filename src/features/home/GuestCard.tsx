/** Whoever has come round: who they are, how the evening is going, and asking somebody over in
 * the first place. */
import { useEffect, useRef } from "react";
import { DoorOpen, MessageSquare, Phone, Sparkle, UserRound, X } from "lucide-react";
import { GOOD_EVENING, likesOf, tasteWords, type Taste } from "@/engine/homeRoom";
import { FacePlate } from "@/features/cast/FacePlate";
import { feels, IS, shortName } from "./guestWords";
import type { Friend } from "./stage/guests/guests";
import type { HomeStage, Seen } from "./stage/stage";

const hang = (stage: HomeStage) => (el: HTMLElement | null) => void (stage.card = el);
const GOING = [
  "Only just got here",
  "Settling in",
  "Enjoying themselves",
  "Having a great time",
] as const;

function Who({ friend }: { friend: Friend }) {
  return (
    <div className="hm-guest-who">
      <FacePlate src={friend.face} name={friend.name} className="size-14 rounded-lg" />
      <div>
        <strong>{friend.name}</strong>
        <span>
          {IS[friend.role] ?? IS["met"]}. {feels(friend.disposition)}.
        </span>
      </div>
    </div>
  );
}
const likes = (known: readonly Taste[]) =>
  known.length ? `Likes ${known.map(tasteWords).join(", and ")}.` : null;

export function GuestCard({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const { guest } = seen;
  if (!guest) return null;
  if (guest === "door") {
    const friend = stage.guests.atDoor;
    if (!friend) return null;
    return (
      <div
        className="hm-card hm-pet"
        role="group"
        aria-label={`${friend.name} is at the door`}
        ref={hang(stage)}
      >
        <Who friend={friend} />
        <p className="hm-likes">{shortName(friend.name)} was passing, and knocked.</p>
        <div className="hm-card-do">
          <button type="button" onClick={() => stage.guests.letIn()}>
            <DoorOpen aria-hidden /> Let them in
          </button>
          <button type="button" onClick={() => stage.guests.notTonight()}>
            Not now
          </button>
        </div>
      </div>
    );
  }
  const about = stage.guests.about(guest);
  if (!about) return null;
  const { friend, guest: here, known, scene } = about;
  if (scene)
    return (
      <div className="hm-card hm-pet" role="group" aria-label={friend.name} ref={hang(stage)}>
        <div className="hm-guest-who">
          <FacePlate src={friend.face} name={friend.name} className="size-14 rounded-lg" />
          <div>
            <strong>{friend.name}</strong>
            <span>{scene.by === "door" ? "At the door" : "In the room"}</span>
          </div>
        </div>
        <div className="hm-card-do">
          <button type="button" onClick={() => stage.guests.talkTo(friend.key)}>
            <MessageSquare aria-hidden /> Talk
          </button>
        </div>
      </div>
    );
  const so = Math.min(GOOD_EVENING, here?.enjoyed.length ?? 0);
  const all = known?.likes.length === likesOf(friend).length;
  return (
    <div className="hm-card hm-pet" role="group" aria-label={friend.name} ref={hang(stage)}>
      <Who friend={friend} />
      <div className="hm-feels">
        <p>
          <span className="hm-paws" aria-hidden>
            {Array.from({ length: GOOD_EVENING }, (_, i) => (
              <Sparkle key={i} data-on={i < so || undefined} />
            ))}
          </span>
          {GOING[so]}
        </p>
        <p className="hm-likes">
          {likes(known?.likes ?? []) ?? "You don't know what they like yet."}
          {!all && known?.likes.length ? " There's something else, too." : ""}
        </p>
      </div>
      <div className="hm-card-do">
        <button type="button" onClick={() => stage.guests.talkTo(friend.key)}>
          <MessageSquare aria-hidden /> Talk
        </button>
        <button type="button" onClick={() => stage.guests.goodnight(friend.key)}>
          <DoorOpen aria-hidden /> Say goodbye
        </button>
      </div>
    </div>
  );
}

/** Whoever is here, and asking somebody who is not. */
export function GuestRow({
  stage,
  seen,
  onAsk,
}: {
  stage: HomeStage;
  seen: Seen;
  onAsk: () => void;
}) {
  if (!seen.guests.length && !seen.door && !stage.guests.book.length) return null;
  const pick = (guest: string) => {
    stage.mode("live");
    stage.set({ guest: seen.guest === guest ? null : guest, pet: null, picked: null });
  };
  return (
    <p className="hm-pets">
      {seen.door && (
        <button
          type="button"
          data-new
          aria-expanded={seen.guest === "door"}
          onClick={() => pick("door")}
        >
          <DoorOpen aria-hidden /> {seen.door} is at the door
        </button>
      )}
      {seen.guests
        .filter((g) => !g.going)
        .map((g) => (
          <button
            key={g.key}
            type="button"
            aria-expanded={seen.guest === g.key}
            onClick={() => pick(g.key)}
          >
            <UserRound aria-hidden /> {g.short}
          </button>
        ))}
      <button type="button" onClick={onAsk} disabled={seen.locked}>
        <Phone aria-hidden /> Ask somebody over
      </button>
    </p>
  );
}

/** Everybody who would come. */
export function GuestBook({ stage, onClose }: { stage: HomeStage; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <section className="hm-ready" aria-labelledby="hm-book" ref={box} tabIndex={-1}>
      <header>
        <div>
          <h2 id="hm-book">Ask somebody over</h2>
          <p>
            Anybody who likes you will come. Everybody likes different things in a home: watch what
            they walk over to.
          </p>
        </div>
        <button type="button" className="hm-icon" aria-label="Close" onClick={onClose}>
          <X aria-hidden />
        </button>
      </header>
      <ul tabIndex={0} aria-label="Who you could ask">
        {stage.guests.book.map(({ friend, no, likes: known }) => (
          <li key={friend.key} className="hm-guest">
            <Who friend={friend} />
            {known && likes(known.likes) && <p className="hm-likes">{likes(known.likes)}</p>}
            {no ? (
              <p className="hm-short">{no}</p>
            ) : (
              <button
                type="button"
                className="hm-text"
                onClick={() => {
                  if (!stage.guests.ask(friend.key)) onClose();
                }}
              >
                Ask <span className="sr-only">{friend.name} </span>over
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
