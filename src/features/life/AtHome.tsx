/** Home, in place of the scene: the player's own room, paid for with the campaign's own money.
 *
 * What is done to it is saved as it is done (`homeKeeper.ts`). The night is a real one, the
 * light outside is the clock's, and the story's text box is still there: a room is somewhere to
 * be, not a pause in the game. */
import { MirrorButton } from "../likeness/MirrorButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { House } from "lucide-react";
import { districtOfPlace, formatLifeClock, formatTimeOfDay } from "@/engine";
import { goodOf, lightAt, viewOver, wakeAt } from "@/engine/homeRoom";
import { homeOf } from "@/features/campaign/home";
import { gunsOf } from "@/features/campaign/homeGiven";
import { couldGetReady, humanityIn } from "@/features/campaign/homeReady";
import { PetKeeper } from "@/features/campaign/homePet";
import type { LivedIn } from "@/features/campaign/homeRoom";
import { loadShopContext } from "@/features/campaign/shopping";
import { dwellerOf } from "@/features/home/dweller";
import { HomeKeeper } from "@/features/home/homeKeeper";
import { keepPicture } from "@/features/home/homePicture";
import { HomeView } from "@/features/home/HomeView";
import { press, readyDoes, slept } from "@/features/home/homeWords";
import { HomeStage } from "@/features/home/stage/stage";
import { HomeSheet } from "./HomeSheet";
import { TalkAcross, type Talk } from "./TalkAcross";
import type { useLife } from "./useLife";
import { WorkshopSheet } from "./WorkshopSheet";

type Life = ReturnType<typeof useLife>;

export function AtHome({
  life,
  home: found,
  talk,
  onClose,
}: {
  life: Life;
  home: LivedIn;
  talk: Talk;
  onClose: () => void;
}) {
  const bundle = life.bundle!;
  const id = bundle.campaign.id;
  const { clock, vitals } = bundle;
  const dweller = useMemo(
    () => ({
      ...dwellerOf(bundle.character, bundle.inventory, bundle.cyberware),
      injury: bundle.injury?.part ?? null,
      hurt: 1 - vitals.hp_current / Math.max(1, vitals.hp_max),
    }),
    [
      bundle.character,
      bundle.inventory,
      bundle.cyberware,
      bundle.injury,
      vitals.hp_current,
      vitals.hp_max,
    ],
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
  const pets = useRef<PetKeeper | null>(null);
  // The room is drawn once and outlives many renders; it asks about the game as it is by then.
  const now = useRef(life);
  useEffect(() => void (now.current = life));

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
    const kept = (pets.current = new PetKeeper((p) => now.current.home.pets(p)));
    stage.company.kept = (p) => kept.change(p);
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
      if (!(await keeper.current!.flush()) || !(await kept.flush())) return null;
      const night = await now.current.home.sleep();
      const { up } = night;
      stage.tell(`Day ${up.day}, ${formatTimeOfDay(up.minute)}.${slept(night)}`);
      return lightAt(up.minute);
    };
    stage.prepare = async ({ id }) => {
      if (!(await keeper.current!.flush())) throw new Error("Not saved yet. Try again.");
      const { ready, found } = await now.current.home.getReady(id);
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
    };
    document.addEventListener("visibilitychange", hidden);
    setStage(stage);
    return () => {
      off();
      document.removeEventListener("visibilitychange", hidden);
      keepPicture(id, found.at, stage.picture());
      void keeper.current?.done();
      void kept.flush();
      setStage(null);
    };
  };
  const { onSay } = talk;
  return (
    <HomeView
      make={(canvas, still) =>
        new HomeStage(
          canvas,
          found.room,
          dweller,
          lightAt(clock.minute),
          still,
          viewOver(districtOfPlace(homeOf(bundle).at)?.key),
          false,
          { kept: bundle.pets.kept, day: clock.day, seed: id },
        )
      }
      wire={wire}
      beside={() => (
        <p className="hm-clock">
          {safe ? formatLifeClock(clock) : <span role="status">Saving…</span>}
        </p>
      )}
      tools={(stage) => (
        <>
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
      leave={
        <button type="button" className="hm-icon hm-leave" onClick={onClose}>
          Leave
        </button>
      }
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
              onSay: async (text) =>
                (await keeper.current?.flush()) !== false &&
                (await pets.current?.flush()) !== false &&
                onSay(text),
            }}
            ask="Say or do something…"
            label="Say or do something at home"
          />
        </>
      }
    />
  );
}
