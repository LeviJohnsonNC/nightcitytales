import { useEffect, useRef, useState } from "react";
import {
  ArrowUpFromLine,
  Armchair,
  Camera,
  Check,
  ChefHat,
  Clapperboard,
  Coffee,
  CookingPot,
  GlassWater,
  Leaf,
  MessagesSquare,
  Music2,
  Pause,
  PawPrint,
  Play,
  Plus,
  Sparkles,
  Spade,
  SprayCan,
  Tv,
  UserRound,
  UsersRound,
  Wine,
  X,
  type LucideIcon,
} from "lucide-react";
import { GUESTS_MOST, type Cue, type Occasion } from "@/engine/homeRoom";
import { shortName } from "./guestWords";
import { activityName, available, occasionName } from "./eveningChoices";
import type { HomeStage, Seen } from "./stage/stage";
import { gestures } from "./gestures";
import "./together.css";

const activities: [Cue["kind"], string, LucideIcon][] = [
  ["coffee", "Make coffee", Coffee],
  ["dinner", "Share dinner", CookingPot],
  ["cards", "Deal cards", Spade],
  ["watch", "Watch TV", Tv],
  ["sit", "Sit together", Armchair],
  ["talk", "Have a chat", MessagesSquare],
  ["dance", "Dance", Music2],
  ["introduce", "Introduce everyone", UsersRound],
  ["photo", "Take a photo", Camera],
];
const chores: [Cue["kind"], string, LucideIcon][] = [
  ["cook", "Cook together", ChefHat],
  ["wash", "Wash dishes", GlassWater],
  ["tidy", "Tidy up", SprayCan],
  ["water", "Water plants", Leaf],
];
export function Together({
  stage,
  seen,
  celebrate,
  onClose,
}: {
  stage: HomeStage;
  seen: Seen;
  celebrate: boolean;
  onClose: () => void;
}) {
  const { guests } = stage;
  const context = guests.company;
  const { table, people, routine, occasions } = context;
  const inside = people.filter(
    (p) =>
      !p.door &&
      !(p.key === routine?.key && (routine.kind === "shower" || routine.kind === "doze")),
  );
  const book = guests.book.filter((b) => !b.no);
  const [party, setParty] = useState(celebrate);
  const [chosen, setChosen] = useState(() => inside.slice(0, GUESTS_MOST).map((p) => p.key));
  const [occasion, choose] = useState<Occasion>(occasions[0] ?? "friends");
  const [error, fail] = useState("");
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const prior = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true });
    };
  }, [onClose]);
  const choices = [...inside, ...(party ? book.map((b) => b.friend) : [])];
  const keys = chosen.filter((k) => choices.some((p) => p.key === k));
  const away = keys.some((k) => book.some((b) => b.friend.key === k));
  const busy = seen.locked || seen.dark || seen.doing === "sleep";
  const labels = keys.map((k) => shortName(choices.find((p) => p.key === k)!.name));
  function go(cue: Cue) {
    if (guests.together(cue)) onClose();
    else fail("There’s no clear spot for that right now.");
  }
  const buttons = (options: typeof activities) =>
    options
      .filter(([kind]) => available({ kind, keys }, context))
      .map(([kind, label, Icon]) => (
        <button
          type="button"
          key={kind}
          disabled={busy || (kind === "photo" && (guests.gathering || guests.privateMoment))}
          onClick={() => go({ kind, keys })}
        >
          <Icon aria-hidden />
          {label}
        </button>
      ));
  const switching = table?.kind === "watch";
  const active = guests.gathering
    ? seen.playing?.title
    : table &&
      (table.paused ? "TV paused" : activityName[table.kind]) +
        " with " +
        table.people.map((p) => shortName(p.name)).join(" and ");
  const tasks = buttons(chores);
  const changing = !!guests.occasion;
  const personal = keys.length === 1 ? buttons(gestures) : [];
  return (
    <section className="hm-ready hm-evening" aria-labelledby="hm-together" ref={box} tabIndex={-1}>
      <header>
        <div>
          <h2 id="hm-together">Together</h2>
          <p>
            {active ??
              (labels.length
                ? "You and " + labels.join(" and ")
                : "Make time for the people you know.")}
          </p>
        </div>
        <button type="button" className="hm-icon" onClick={onClose} aria-label="Close">
          <X aria-hidden />
        </button>
      </header>
      <div className="hm-evening-body">
        {table && !guests.gathering && (
          <div className="hm-pair">
            {switching && (
              <button
                type="button"
                disabled={busy}
                onClick={() => go({ kind: table.paused ? "resume" : "pause", keys: [] })}
              >
                {table.paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                {table.paused ? "Resume show" : "Pause show"}
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => go({ kind: "stand", keys: [] })}>
              <ArrowUpFromLine aria-hidden /> Get up
            </button>
          </div>
        )}
        {changing ? (
          <div className="hm-toast-pending">
            <p>Waiting for everybody to arrive.</p>
            <button type="button" onClick={() => guests.cancelToast()}>
              Cancel toast
            </button>
          </div>
        ) : (
          <div className="hm-pair hm-which">
            <button
              type="button"
              aria-pressed={!party}
              onClick={() => {
                setParty(false);
                fail("");
              }}
            >
              <Clapperboard aria-hidden />
              At home
            </button>
            <button
              type="button"
              aria-pressed={party}
              onClick={() => {
                setParty(true);
                fail("");
              }}
            >
              <Sparkles aria-hidden />
              Celebrate
            </button>
          </div>
        )}
        {!!choices.length && (
          <fieldset>
            <legend>{party ? "Guest list" : "Who’s joining you?"}</legend>
            <div className="hm-company">
              {choices.map(({ key, name }) => {
                const yes = keys.includes(key);
                const away = book.some((b) => b.friend.key === key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={yes}
                    disabled={!yes && keys.length >= GUESTS_MOST}
                    onClick={() => {
                      setChosen(yes ? keys.filter((k) => k !== key) : [...keys, key]);
                      fail("");
                    }}
                  >
                    {yes ? (
                      <Check aria-hidden />
                    ) : away ? (
                      <Plus aria-hidden />
                    ) : (
                      <UserRound aria-hidden />
                    )}
                    {shortName(name)}
                    {away && <small>Invite</small>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        {party && !changing ? (
          <fieldset>
            <legend>Raise a glass to</legend>
            <div className="hm-pair">
              {occasions.map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={occasion === id}
                  onClick={() => choose(id)}
                >
                  {occasionName[id]}
                </button>
              ))}
            </div>
            {choices.length ? (
              <button
                type="button"
                className="hm-start"
                disabled={busy || !keys.length}
                onClick={() => {
                  if (guests.celebrate(keys, occasion)) onClose();
                  else fail("Check who’s here and how much room you have.");
                }}
              >
                <Wine aria-hidden />
                {away ? "Invite and toast" : "Raise a glass"}
              </button>
            ) : (
              <p>Nobody’s free right now.</p>
            )}
          </fieldset>
        ) : (
          <>
            {keys.length > 0 && <div className="hm-pair">{buttons(activities)}</div>}
            {personal.length > 0 && (
              <fieldset>
                <legend>With {labels[0]}</legend>
                <div className="hm-pair">{personal}</div>
              </fieldset>
            )}
            {(tasks.length > 0 || context.pets.length > 0) && (
              <fieldset>
                <legend>Around the place</legend>
                <div className="hm-pair">
                  {tasks}
                  {context.pets.map((p) => (
                    <button
                      key={p.kind}
                      type="button"
                      disabled={busy}
                      onClick={() => go({ kind: "pet", keys, pet: p.kind })}
                    >
                      <PawPrint aria-hidden />
                      Play with {p.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}
        {!!error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
