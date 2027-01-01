/** Home, in place of the scene: the player's own room, paid for with the campaign's own money.
 *
 * What is done to it is saved as it is done (`homeKeeper.ts`). The night is a real one, the
 * light outside is the clock's, and the story's text box is still there: a room is somewhere to
 * be, not a pause in the game. */
import { MirrorButton } from "../likeness/MirrorButton";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { House } from "lucide-react";
import { householdNow } from "./housemate";
import { districtOfPlace, formatLifeClock, formatTimeOfDay } from "@/engine";
import {
  askedOver,
  friendly,
  goodOf,
  occasions,
  lightAt,
  viewOver,
  wakeAt,
  type KeptPets,
} from "@/engine/homeRoom";
import { tune } from "@/features/broadcast/feed";
import { homeOf } from "@/features/campaign/home";
import { gunsOf } from "@/features/campaign/homeGiven";
import { couldGetReady, humanityIn } from "@/features/campaign/homeReady";
import { FlagKeeper } from "@/features/campaign/flagKeeper";
import { hasTurned, upAndAbout } from "@/features/campaign/friendState";
import { callersOf, flushGuests } from "@/features/campaign/homeGuests";
import type { LivedIn } from "@/features/campaign/homeRoom";
import { loadShopContext } from "@/features/campaign/shopping";
import { dwellerOf, visibleHurt } from "@/features/home/dweller";
import { dressed } from "@/features/home/friends";
import { shortName } from "@/features/home/guestWords";
import { HomeKeeper } from "@/features/home/homeKeeper";
import { HomeView } from "@/features/home/HomeView";
import { CityProjector } from "@/features/home/CityProjector";
import type { TripRequest } from "@/engine/mapTravel";
import { press, readyDoes, slept } from "@/features/home/homeWords";
import { HomeStage } from "@/features/home/stage/stage";
import { HomeSheet } from "./HomeSheet";
import { nextFor } from "./lifeApplyOps";
import { TalkAcross, type Talk } from "./TalkAcross";
import type { useLife } from "./useLife";
import { WorkshopSheet } from "./WorkshopSheet";
import type { HomeScene } from "./homeScene";

type Life = ReturnType<typeof useLife>;

export function AtHome({
  life,
  home: found,
  scene,
  watched,
  talk,
  onMap,
  planning,
  viewSwitch,
}: {
  life: Life;
  home: LivedIn;
  scene: HomeScene | undefined;
  watched: (seq: number) => void;
  planning: boolean;
  onMap: (
    button: HTMLButtonElement,
    depart: (req: TripRequest) => Promise<void>,
    address: string | null,
    bearing: number,
  ) => void;
  talk: Talk;
  viewSwitch: ReactNode;
}) {
  const bundle = life.bundle!;
  const id = bundle.campaign.id;
  const { clock, vitals } = bundle;
  const district = districtOfPlace(homeOf(bundle).at)?.key;
  const edition = useMemo(
    () => tune(bundle.sheet, clock, district),
    [bundle.sheet, clock, district],
  );
  const hurt = visibleHurt(vitals);
  const dweller = useMemo(
    () => ({
      ...dwellerOf(bundle.character, bundle.inventory, bundle.cyberware),
      injury: bundle.injury?.part ?? null,
      hurt,
    }),
    [bundle.character, bundle.inventory, bundle.cyberware, bundle.injury, hurt],
  );
  const [stage, setStage] = useState<HomeStage | null>(null);
  const [safe, setSafe] = useState(true);
  const [bench, setBench] = useState(false);
  // What the guns have been through is only read for a rack to say it.
  const [rack, setRack] = useState(false);
  const been = useQuery({
    queryKey: ["shop", id],
    queryFn: () => loadShopContext(id),
    enabled: rack,
  });
  const keeper = useRef<HomeKeeper | null>(null);
  const pets = useRef<FlagKeeper<KeptPets> | null>(null);
  const [to, setTo] = useState<{ name: string; key: string } | null>(null);
  // The room is drawn once and outlives many renders; it asks about the game as it is by then.
  const now = useRef(life);
  useEffect(() => void (now.current = life));

  // Nobody is being spoken to once they have gone home.
  const visitor =
    to &&
    (bundle.guests.here.some((g) => g.key === to.key) ||
      scene?.people.some((p) => p.key === to.key))
      ? to
      : null;

  const { npcs, homeVisit, closer } = bundle;
  const friends = useMemo(
    () =>
      dressed(
        friendly(callersOf(upAndAbout(npcs, clock.day).filter((n) => !hasTurned(n)))).map((c) => ({
          ...c,
          trusted: closer.some((p) => p.key === c.key && !p.cold && p.step !== "know"),
        })),
      ),
    [npcs, clock.day, closer],
  );
  const routines = !life.held && (!bundle.guests.kept.spare?.lives || !!householdNow(bundle));
  const visiting = useMemo(
    () => ({
      friends,
      routines,
      address: found.at,
      occasions: occasions(bundle.events),
      answered:
        scene && (scene.answered || scene.sequence || scene.table)
          ? { seq: scene.seq, kept: bundle.guests.kept, passed: scene.answered === "passed" }
          : undefined,
      scene: scene && {
        seq: scene.seq,
        ...(scene.sequence && { sequence: scene.sequence }),
        ...(scene.table && { table: scene.table }),
        ...(scene.lines && { lines: scene.lines }),
        ...(scene.action && { action: scene.action }),
        ...(scene.reply && { reply: scene.reply }),
        watched,
        people: dressed(scene.people).map((friend, i) => ({
          friend,
          by: scene.people[i]!.by,
          speaking: scene.people[i]!.speaking,
        })),
      },
      when: { day: clock.day, minute: clock.minute, visit: homeVisit, seed: id },
      // Nobody drops in on somebody in the middle of something.
      open:
        bundle.phase === "life" &&
        !bundle.job &&
        !bundle.story &&
        !life.held &&
        !scene?.people.length,
    }),
    [
      friends,
      routines,
      bundle.guests.kept,
      found.at,
      bundle.events,
      scene,
      watched,
      homeVisit,
      clock.day,
      clock.minute,
      id,
      bundle.phase,
      bundle.job,
      bundle.story,
      life.held,
    ],
  );
  useEffect(() => {
    if (stage && keeper.current?.accept(found)) stage.replace(found.room);
  }, [stage, found]);
  useEffect(() => stage?.guests.now(visiting), [stage, visiting]);

  // Repairs and purchases can change what is worn without leaving the room.
  const equipped = JSON.stringify([dweller.look, dweller.hurt, dweller.injury]);
  const lastKit = useRef(equipped);
  useEffect(() => {
    if (!stage || lastKit.current === equipped) return;
    lastKit.current = equipped;
    void stage.be(dweller, true);
  }, [stage, equipped, dweller]);
  useEffect(() => stage?.company.today(clock.day), [stage, clock.day]);
  useEffect(() => stage?.hour(lightAt(clock.minute)), [stage, clock.minute]);
  useEffect(() => stage?.lock(life.busy || life.held), [stage, life.busy, life.held]);
  useEffect(
    () => stage?.owns(gunsOf(bundle.inventory, been.data)),
    [stage, bundle.inventory, been.data],
  );
  useEffect(() => keeper.current?.balance(vitals.eurobucks), [vitals.eurobucks]);

  const wire = (stage: HomeStage) => {
    const { home } = now.current;
    const begin = (found: LivedIn) =>
      new HomeKeeper(found, {
        save: home.save,
        note: home.note,
        saved: home.saved,
        purse: (eb) => stage.purse(eb),
        safe: setSafe,
        behind: (why) =>
          void now.current.home.again().then((found) => {
            if (!found) return;
            keeper.current = begin(found);
            stage.replace(found.room);
            setSafe(true);
            stage.tell(
              why === "short"
                ? "That money has gone on something else. This is how the place stands."
                : "Somebody has been in here since. This is how the place stands.",
              true,
            );
          }),
      });
    keeper.current = begin(found);
    stage.kept = (room) => keeper.current?.change(room);
    const kept = (pets.current = new FlagKeeper((p) => now.current.home.pets(p)));
    stage.company.kept = (p) => kept.change(p);
    stage.guests.kept = (g) => now.current.home.guests(g);
    stage.guests.news = (what, { key }) =>
      void flushGuests(id)
        .then(() => now.current.home.visit(key, what))
        .catch(() => stage.tell("That wasn't written down. The visit still happened.", true));
    stage.guests.shared = (name, activity) =>
      void now.current.home
        .shared(name, activity)
        .catch(() => stage.tell("The moment couldn't be saved to your journal.", true));
    stage.guests.talking = ({ key, name }) => setTo({ key, name: shortName(name) });
    stage.refuse = (use) =>
      use !== "sleep"
        ? null
        : now.current.held
          ? "Not yet. Something is waiting on you."
          : now.current.busy
            ? "Give it a second."
            : null;
    // A Tech's bench is the bench.
    stage.begun = (use) => {
      if (use !== "build") return;
      void keeper.current?.done();
      setBench(true);
    };
    stage.night = async () => {
      if (!(await keeper.current!.flush()) || !(await kept.flush()) || !(await flushGuests(id)))
        return null;
      // What is waiting for them, as they lie down.
      const next = nextFor(now.current.bundle!);
      if (next) stage.tell(next);
      const night = await now.current.home.sleep();
      const { up } = night;
      stage.tell(`Day ${up.day}, ${formatTimeOfDay(up.minute)}.${slept(night)}`);
      return lightAt(up.minute);
    };
    stage.prepare = async (_, request) => {
      if (!(await keeper.current!.flush())) throw new Error("Not saved yet. Try again.");
      if (now.current.busy || now.current.held)
        throw new Error("Not yet. Something is waiting on you.");
      const { ready, found } = await now.current.home.getReady(request);
      return found ?? readyDoes(ready);
    };
    // Whatever was bought is one line in the record, once they have stopped.
    let mode = stage.read().mode;
    const racked = () => setRack(stage.read().home.items.some((it) => goodOf(it.good)!.shows));
    racked();
    const off = stage.watch(() => {
      racked();
      const was = mode;
      mode = stage.read().mode;
      if (was === "decorate" && mode === "live") void keeper.current?.done();
    });
    const hidden = () => {
      if (!document.hidden) return;
      void keeper.current?.flush();
      void kept.flush();
      void flushGuests(id);
    };
    document.addEventListener("visibilitychange", hidden);
    setStage(stage);
    return () => {
      off();
      document.removeEventListener("visibilitychange", hidden);
      void keeper.current?.done();
      void kept.flush();
      void flushGuests(id);
      setStage(null);
    };
  };
  const saveHome = async () =>
    (await keeper.current?.flush()) === true &&
    (await pets.current?.flush()) !== false &&
    (await flushGuests(id));
  const { onSay } = talk;
  return (
    <HomeView
      key={id}
      broadcast={edition}
      planning={planning}
      make={(canvas, still) =>
        new HomeStage(
          canvas,
          found.room,
          dweller,
          lightAt(clock.minute),
          still,
          viewOver(district),
          false,
          { kept: bundle.pets.kept, day: clock.day, seed: id },
          { kept: bundle.guests.kept, ...visiting },
        )
      }
      wire={wire}
      beside={() => (
        <p className="hm-clock">
          {safe ? formatLifeClock(clock) : <span role="status">Saving…</span>}
        </p>
      )}
      tools={(stage, seen) => (
        <>
          {seen.mode === "live" && (
            <CityProjector
              stage={stage}
              disabled={!seen.ready || seen.doing === "sleep" || seen.dark}
              planning={planning}
              from={bundle.campaign.location_key}
              favorites={bundle.favoritePlaces}
              minute={clock.minute}
              onPlan={(button, address, bearing) =>
                onMap(
                  button,
                  async (request) => {
                    if (!(await saveHome()))
                      throw new Error("Your apartment hasn’t saved yet. Try again.");
                    await now.current.depart(request);
                  },
                  address,
                  bearing,
                )
              }
            />
          )}
          <MirrorButton stage={stage} name={bundle.character.character.name} resident={dweller} />
          <HomeSheet
            life={life}
            trigger={
              <button
                type="button"
                className="hm-icon"
                aria-label="Moving house, and what you eat"
                title="Moving house, and what you eat"
                onClick={() => void keeper.current?.done()}
              >
                <House aria-hidden />
              </button>
            }
          />
        </>
      )}
      does={(_, seen) => ({
        choices: couldGetReady(seen.home, bundle),
        ready: bundle.home.ready,
        had: bundle.home.had,
        humanity: humanityIn(seen.home, vitals, bundle.cyberware, seen.pets),
      })}
      viewSwitch={viewSwitch}
      help={(seen) =>
        seen.doing === "sleep"
          ? `Sleeping until ${formatTimeOfDay(wakeAt(clock).minute)}. ${press()} the floor to stay up.`
          : null
      }
      foot={
        <>
          <WorkshopSheet bundle={bundle} open={bench} onOpenChange={setBench} />
          <TalkAcross
            talk={{
              ...talk,
              // The Game Master is told what is in the room, and what there is to spend.
              onSay: async (text) => {
                // Whoever they have just asked over is here by the time anybody answers.
                for (const { key } of askedOver(text, visiting.friends)) stage?.guests.comeNow(key);
                const kept = await saveHome();
                const about = stage?.read().guests ?? [];
                const said =
                  visitor &&
                  about.length > 1 &&
                  about.some((g) => g.key === visitor.key) &&
                  !text.includes(visitor.name)
                    ? `(To ${visitor.name}) ${text}`
                    : text;
                if (!kept || !(await onSay(said, visitor?.key))) return false;
                if (!life.home.answeredAfter(life.narration?.event.seq ?? -1))
                  stage?.guests.spokenTo(visitor?.key);
                setTo(null);
                return true;
              },
            }}
            to={visitor}
            ask="Say or do something…"
            label="Say or do something at home"
          />
        </>
      }
    />
  );
}
