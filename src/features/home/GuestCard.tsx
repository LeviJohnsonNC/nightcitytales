/** Whoever has come round: who they are, how the evening is going, and asking somebody over in
 * the first place. */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Armchair,
  Coffee,
  DoorOpen,
  House,
  KeyRound,
  MessageSquare,
  Moon,
  Music,
  Phone,
  Soup,
  Sparkle,
  Tv,
  UsersRound,
  UserRound,
  X,
} from "lucide-react";
import { GOOD_EVENING, goodOf, likesOf, tasteWords, type Taste } from "@/engine/homeRoom";
import { FacePlate } from "@/features/cast/FacePlate";
import { gestures } from "./gestures";
import { available } from "./eveningChoices";
import { RoutineIcon } from "./RoutineIcon";
import { joinWords, personal, routineWords, traditionWords } from "./routineWords";
import { canShow } from "./homeActivity";
import { feels, IS, shortName } from "./guestWords";
import { sharedLabels } from "./stage/guests/plan";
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

function KeyBack({ stage, disabled }: { stage: HomeStage; disabled: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const spare = stage.guests.spare;
  if (!spare) return null;
  const name = shortName(spare.name);
  return (
    <div className="hm-spare">
      <p>
        <KeyRound aria-hidden /> {spare.lives ? `${name} lives here` : `${name} has your spare key`}
      </p>
      {confirm ? (
        <>
          <p>
            {spare.lives
              ? `${name} will move out and return the key.`
              : `${name} will leave and return the key.`}{" "}
            You can still ask them over.
          </p>
          <div className="hm-card-do">
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                stage.guests.takeBack(spare.key);
                setConfirm(false);
              }}
            >
              Take key back
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className="hm-text"
          disabled={disabled}
          onClick={() => setConfirm(true)}
        >
          {spare.lives ? "Ask to move out" : "Ask for the key back"}
        </button>
      )}
    </div>
  );
}

export function GuestCard({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const { guest } = seen;
  const [house, setHouse] = useState(false);
  const [sharing, setSharing] = useState(false);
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
  const routine = stage.guests.routine?.key === guest ? stage.guests.routine : undefined;
  const offer = routine && routineWords(routine);
  const privateTime = routine?.kind === "shower" || routine?.kind === "doze";
  const spend = !privateTime && scene?.by !== "door" && (
    <button
      type="button"
      disabled={seen.locked || seen.dark || seen.doing === "sleep"}
      onClick={() => setSharing(true)}
    >
      <UsersRound aria-hidden /> Spend time together
    </button>
  );
  if (sharing) {
    const options = [
      ["coffee", Coffee],
      ["dinner", Soup],
      ["sit", Armchair],
      ["watch", Tv],
      ["dance", Music],
    ] as const;
    const heats = seen.home.items.some((it) => goodOf(it.good)?.uses?.includes("cook"));
    return (
      <div
        className="hm-card hm-pet hm-together"
        role="group"
        aria-label={friend.name}
        ref={hang(stage)}
      >
        <button type="button" className="hm-with" onClick={() => setSharing(false)}>
          <ArrowLeft aria-hidden /> With {shortName(friend.name)}
        </button>
        <div className="hm-plan">
          {options.map(([activity, Icon]) => {
            if (!canShow(seen.home, activity)) return null;
            return (
              <button
                type="button"
                disabled={seen.locked}
                key={activity}
                onClick={() => stage.guests.share(guest, activity)}
              >
                <Icon aria-hidden />{" "}
                {activity === "dinner" && heats ? "Cook dinner for two" : sharedLabels[activity]}
              </button>
            );
          })}
          {gestures.map(
            ([kind, label, Icon]) =>
              available({ kind, keys: [guest] }, stage.guests.company) && (
                <button
                  key={kind}
                  type="button"
                  disabled={seen.locked}
                  onClick={() => stage.guests.together({ kind, keys: [guest] })}
                >
                  <Icon aria-hidden />
                  {label}
                </button>
              ),
          )}
        </div>
      </div>
    );
  }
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
          {spend}
        </div>
      </div>
    );
  const offers = stage.guests.offers(guest);
  const spare = stage.guests.spare?.key === guest && stage.guests.spare;
  const name = shortName(friend.name);
  const seat = seen.home.items.find((it) => it.id === known?.seat);
  const status =
    spare && spare.lives
      ? "Lives here."
      : here?.until
        ? "Staying for breakfast."
        : spare
          ? "Has a spare key."
          : null;
  if (house)
    return (
      <div
        className="hm-card hm-pet hm-together"
        role="group"
        aria-label={friend.name}
        ref={hang(stage)}
      >
        <button type="button" className="hm-with" onClick={() => setHouse(false)}>
          <ArrowLeft aria-hidden /> Back
        </button>
        <Who friend={friend} />
        {offers.includes("stay") && (
          <div className="hm-plan">
            <p>There’s room to crash here tonight. {name} can stay through breakfast.</p>
            <button
              type="button"
              disabled={seen.locked}
              onClick={() => stage.guests.offer(guest, "stay")}
            >
              <Moon aria-hidden /> Offer to stay over
            </button>
          </div>
        )}
        {offers.includes("key") && (
          <div className="hm-plan">
            <p>
              {name} can let themselves in on future evenings. Get your key back any time from the
              guest list.
            </p>
            <button
              type="button"
              disabled={seen.locked}
              onClick={() => stage.guests.offer(guest, "key")}
            >
              <KeyRound aria-hidden /> Give spare key
            </button>
          </div>
        )}
        {offers.includes("move") && (
          <div className="hm-plan">
            <p>
              Make this {name}’s home too. They’ll be here when you return. Your bills stay the
              same.
            </p>
            <button
              type="button"
              disabled={seen.locked}
              onClick={() => stage.guests.offer(guest, "move")}
            >
              <House aria-hidden /> Invite to move in
            </button>
          </div>
        )}
        {spare && spare.lives && (
          <div className="hm-ours">
            {stage.guests.usual.length > 0 && (
              <>
                <h3>Our traditions</h3>
                {stage.guests.usual.map((k) => (
                  <p key={k}>
                    <RoutineIcon kind={k} /> {traditionWords[k]}
                  </p>
                ))}
              </>
            )}
            <h3>{name}’s things</h3>
            {stage.guests.personalItems.map((k) => (
              <div key={k}>
                <strong>{personal[k].name}</strong> {personal[k].detail}
              </div>
            ))}
          </div>
        )}
        {spare && <KeyBack stage={stage} disabled={seen.locked} />}
      </div>
    );
  const so = Math.min(GOOD_EVENING, here?.enjoyed.length ?? 0);
  const all = known?.likes.length === likesOf(friend).length;
  return (
    <div
      className="hm-card hm-pet hm-together"
      role="group"
      aria-label={friend.name}
      ref={hang(stage)}
    >
      <Who friend={friend} />
      {(status || seat || known?.mug) && (
        <p className="hm-at-home">
          {status} {seat && `Always takes the ${goodOf(seat.good)?.name.toLowerCase()}.`}{" "}
          {known?.mug && "Has a mug here."}
        </p>
      )}
      {routine && offer && (
        <div className="hm-offer">
          <p>
            <RoutineIcon kind={routine.kind} /> {name} {offer.doing}.
          </p>
          {offer.line && <q>{offer.line}</q>}
          {routine.invite && (
            <div className="hm-card-do">
              <button
                type="button"
                disabled={seen.locked || seen.dark || seen.doing === "sleep"}
                onClick={() => stage.guests.joinRoutine(guest)}
              >
                {joinWords[routine.invite]}
              </button>
              <button
                type="button"
                disabled={seen.locked}
                onClick={() => stage.guests.passRoutine(guest)}
              >
                Not now
              </button>
            </div>
          )}
        </div>
      )}
      {!(spare && spare.lives) && (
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
            {likes(known?.likes ?? []) ?? "Watch what catches their eye."}
            {!all && known?.likes.length ? " There's something else, too." : ""}
          </p>
        </div>
      )}
      <div className="hm-card-do">
        {!privateTime && (
          <button type="button" onClick={() => stage.guests.talkTo(friend.key)}>
            <MessageSquare aria-hidden /> Talk
          </button>
        )}
        <button type="button" onClick={() => stage.guests.goodnight(friend.key)}>
          <DoorOpen aria-hidden /> {spare && spare.lives ? "Ask for space" : "Say goodbye"}
        </button>
        {spend}
        {(offers.length > 0 || spare) && (
          <button type="button" className="hm-house" onClick={() => setHouse(true)}>
            <House aria-hidden />{" "}
            {offers.includes("move")
              ? "Move in"
              : offers.includes("key") && offers.includes("stay")
                ? "Stay over or give key"
                : offers.includes("stay")
                  ? "Stay over"
                  : spare && spare.lives
                    ? "Life together"
                    : "Spare key"}
          </button>
        )}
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
  onAsk: (panel: "book" | "together") => void;
}) {
  if (
    !seen.guests.length &&
    !seen.door &&
    !stage.guests.book.length &&
    !stage.guests.spare &&
    !stage.guests.leftOut
  )
    return null;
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
            data-new={
              (stage.guests.routine?.key === g.key && !!stage.guests.routine.invite) || undefined
            }
            title={
              stage.guests.routine?.key === g.key
                ? `${g.short} ${routineWords(stage.guests.routine).doing}.`
                : undefined
            }
            aria-expanded={seen.guest === g.key}
            onClick={() => pick(g.key)}
          >
            {stage.guests.routine?.key === g.key ? (
              <RoutineIcon kind={stage.guests.routine.kind} />
            ) : (
              <UserRound aria-hidden />
            )}{" "}
            {g.short}
          </button>
        ))}
      {(seen.guests.some((g) => !g.going) || stage.guests.leftOut || stage.guests.occasion) && (
        <button type="button" onClick={() => onAsk("together")} disabled={seen.locked || seen.dark}>
          <UsersRound aria-hidden /> Together
        </button>
      )}
      <button type="button" onClick={() => onAsk("book")} disabled={seen.locked}>
        <Phone aria-hidden /> Ask somebody over
      </button>
    </p>
  );
}

/** Everybody who would come. */
export function GuestBook({
  stage,
  onClose,
  celebrate,
}: {
  stage: HomeStage;
  onClose: () => void;
  celebrate: () => void;
}) {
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
      {stage.guests.book.some((b) => !b.no) && (
        <button className="hm-text hm-party" type="button" onClick={celebrate}>
          <UsersRound aria-hidden /> Invite friends for a toast
        </button>
      )}
      <KeyBack stage={stage} disabled={stage.read().locked} />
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
