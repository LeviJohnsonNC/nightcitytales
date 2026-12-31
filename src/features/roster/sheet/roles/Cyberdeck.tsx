import { useEffect, useState } from "react";
import { LockKeyhole, Pause, Play, Plus, Shield, Sword, Worm } from "lucide-react";
import { actionsFor, rules, validInterfaceRank } from "@/engine/netrun/afterHours";
import { testOdds, testProgram, type Program } from "@/engine/netrun/practice";
import { runnerKit } from "@/engine/netrun/live";
import { Keepsake, Readout, Stage } from "./Stage";
import { useReturnFocus, artwork, handle, rankOf, type Props } from "./stageModel";
import "./deck.css";

const chips = {
  sword: {
    name: "Sword",
    kind: "Attacker",
    Icon: Sword,
    info: "+" + rules.sword.attack + " Attack   /   " + rules.sword.dice + "d6 vs Black ICE",
    target: "to hit Hunter",
  },
  armor: {
    name: "Armor",
    kind: "Defender",
    Icon: Shield,
    info: "Absorbs up to " + rules.armor + " points of brain damage per bite",
    target: "chance Hunter lands a bite",
  },
  worm: {
    name: "Worm",
    kind: "Booster",
    Icon: Worm,
    info: "+" + rules.worm + " to Backdoor against passwords",
    target: "to beat the password",
  },
};

function isChip(id: string): id is Program {
  return Object.hasOwn(chips, id);
}
const training = rules.loadout.map((name) => name.toLowerCase()).filter(isChip);

function deckOnFile({ live, data, gear, model }: Props["file"]) {
  // Use the same inventory and program whitelist as the live reader. The
  // original sheet also accepts printed names from older starting packages.
  return live
    ? runnerKit(
        live.inventory
          .filter((i) => i.quantity > 0 && i.condition !== "broken")
          .map((i) => i.item_id),
        live.cyberware.map((i) => i.item_id),
      )
    : runnerKit(
        gear.filter((i) => i.count > 0).map((i) => i.id),
        [...data.cyberware.map((row) => row.item_id), ...model.implants.map((row) => row.item.id)],
      );
}

export function Cyberdeck({ file }: Props) {
  const kit = deckOnFile(file);
  const rank = rankOf(file);
  const active = kit.programs.filter(isChip);
  const [loan, setLoan] = useState(active.length === 0);
  const programs = loan ? training : active;
  const [slot, setSlot] = useState(() => Math.max(0, programs.indexOf("sword")));
  const [test, setTest] = useState<ReturnType<typeof testProgram>>();
  const trigger = useReturnFocus(!!test);
  const program = programs[slot];
  const chip = program ? chips[program] : undefined;
  const home = file.live?.firstHome ?? file.home;
  const valid = validInterfaceRank(rank);
  function run(program: Program) {
    setTest(testProgram(rank, program));
  }
  if (test)
    return (
      <ProgramTest result={test} back={() => setTest(undefined)} again={() => run(test.program)} />
    );
  const title = loan ? "Practice deck" : handle(file) + "’s deck";
  return (
    <Stage title={title} status={programs.length + " / " + rules.slots + " slots"}>
      <div className="rs-row">
        <span className="rs-kicker">
          Interface {rank}
          {valid && "   /   " + actionsFor(rank) + " NET actions"}
        </span>
        {active.length < training.length && (
          <button
            type="button"
            className="rs-quiet"
            onClick={() => {
              setLoan(!loan);
              setSlot(Math.max(0, (loan ? active : training).indexOf("sword")));
            }}
          >
            {loan ? "My loadout" : "Practice deck"}
          </button>
        )}
      </div>
      <div className="rs-scene rs-deck">
        <img
          className="rs-art"
          src={artwork("deck")}
          alt="Weathered cyberdeck with the yellow key tag clipped on"
        />
        <div className="rs-bay" role="group" aria-label="Cartridges">
          {Array.from({ length: rules.slots }, (_, i) => {
            const chip = programs[i];
            const Icon = chip ? chips[chip].Icon : Plus;
            return (
              <button
                type="button"
                key={i}
                aria-label={"Inspect " + (chip ? chips[chip].name : "open slot " + (i + 1))}
                aria-pressed={slot === i}
                data-filled={!!chip}
                data-active={slot === i}
                onClick={() => setSlot(i)}
              >
                <Icon />
              </button>
            );
          })}
        </div>
        {chip && (
          <div
            key={slot}
            className="rs-hologram"
            aria-hidden
            style={{ left: 21 + ((slot + 0.5) * 61) / rules.slots + "%" }}
          >
            <chip.Icon />
          </div>
        )}
        <Keepsake src={artwork("deck")} title="Key 204" point={[14, 83]} scale={3.65}>
          Your first place ·{" "}
          {[home.place ?? home.housing, home.location].filter(Boolean).join(" / ")}
        </Keepsake>
      </div>
      <div
        className="rs-slots"
        role="group"
        aria-label="Deck slots"
        style={{ gridTemplateColumns: "repeat(" + rules.slots + ",minmax(0,1fr))" }}
      >
        {Array.from({ length: rules.slots }, (_, i) => {
          const p = programs[i];
          const Icon = p ? chips[p].Icon : Plus;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={i === slot}
              aria-label={"Slot " + (i + 1) + ", " + (p ? chips[p].name : "empty")}
              onClick={() => setSlot(i)}
            >
              <Icon aria-hidden />
              <span>
                {String(i + 1).padStart(2, "0")}
                {p && <b>{chips[p].name}</b>}
              </span>
            </button>
          );
        })}
      </div>
      {chip && program ? (
        <Readout
          title={chip.name}
          tag={chip.kind}
          {...(valid && {
            action: "Test program",
            actionRef: trigger,
            onClick: () => run(program),
          })}
        >
          <p>{chip.info}</p>
          {valid && (
            <span className="rs-note">
              {testOdds(rank, program)}% {chip.target}
            </span>
          )}
        </Readout>
      ) : (
        <Readout title={"Slot " + (slot + 1)} tag="Open">
          <p>No program in this slot.</p>
        </Readout>
      )}
      {!valid && <p role="status">An Interface rank is needed to run a test.</p>}
      {loan && (
        <p className="rs-note">
          Practice chips only.{" "}
          {active.length
            ? active.length + " loaded on your sheet."
            : "No compatible programs on your sheet."}
        </p>
      )}
      {!!kit.missing.length && (
        <p className="rs-note">Needed for a live run · {kit.missing.join(" / ")}</p>
      )}
    </Stage>
  );
}

type Result = ReturnType<typeof testProgram>;
function ProgramTest({
  result,
  back,
  again,
}: {
  result: Result;
  back: () => void;
  again: () => void;
}) {
  const { program, log, check, rez, hp } = result;
  const chip = chips[program];
  const won = check.playerWon;
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFrame(100);
      setPlaying(false);
      return;
    }
    let last = performance.now(),
      id: number;
    function advance(now: number) {
      const delta = Math.max(0, now - last) / (slow ? 38 : 19);
      last = now;
      setFrame((n) => Math.min(100, n + delta));
      id = requestAnimationFrame(advance);
    }
    id = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(id);
  }, [playing, slow]);
  useEffect(() => {
    if (frame >= 100) setPlaying(false);
  }, [frame]);
  function play() {
    if (frame >= 100) setFrame(0);
    setPlaying(true);
  }
  const impact = frame >= 50;
  const summary =
    program === "sword"
      ? won
        ? "Hit for " + log.hit + " REZ"
        : "Miss"
      : program === "armor"
        ? won
          ? "Bite evaded"
          : log.damage
            ? log.damage + " damage through armor"
            : "Fully absorbed"
        : won
          ? "Password open"
          : "Rejected";
  return (
    <Stage title="Offline test" back={back} label="Back to deck">
      <div className="rs-scene rs-ice" data-program={program} data-won={impact && won}>
        <div className="rs-gridlines" />
        {program === "worm" ? (
          <LockKeyhole className="rs-vault" aria-hidden />
        ) : (
          <img className="rs-mask" src="/images/netrun/hunter.webp" alt="Hunter Black ICE" />
        )}
        <div
          className="rs-strike"
          style={{
            opacity: Math.min(1, frame / 12),
            transform:
              "rotate(" +
              (program === "sword" ? -21 : 0) +
              "deg) scaleX(" +
              Math.min(1, frame / 52) +
              ") translateY(" +
              (won ? 0 : 20) +
              "%)",
          }}
        >
          {program !== "sword" && <chip.Icon aria-hidden />}
        </div>
        <div className="rs-target">
          {program === "worm" ? "Password  /  DV " + rules.password : "Hunter  /  Black ICE"}
        </div>
        <div className="rs-impact" style={{ opacity: impact ? 1 : 0 }} aria-hidden>
          {summary}
        </div>
      </div>
      <div className="rs-row rs-timeline">
        <button
          type="button"
          onClick={() => (playing ? setPlaying(false) : play())}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={frame}
          aria-label="Replay position"
          onChange={(e) => {
            setPlaying(false);
            setFrame(e.currentTarget.valueAsNumber);
          }}
        />
        <button
          type="button"
          aria-label="Half speed"
          aria-pressed={slow}
          onClick={() => setSlow(!slow)}
        >
          {slow ? "0.5×" : "1×"}
        </button>
      </div>
      <Readout
        title={chip.name}
        tag={summary}
        action="Replay"
        onClick={() => {
          setFrame(0);
          setPlaying(true);
        }}
      >
        <p>
          {check.player.total} vs {check.enemy?.total ?? check.dv}
          {program === "sword" && "   /   Hunter REZ " + rules.hunter.rez + " → " + rez}
          {program === "armor" && "   /   Test HP " + rules.hp + " → " + hp}
        </p>
      </Readout>
      <div className="rs-row">
        <span className="rs-note">Practice only. No time or HP spent.</span>
        <button
          type="button"
          className="rs-quiet"
          onClick={() => {
            again();
            setFrame(0);
            setPlaying(true);
          }}
        >
          Roll again
        </button>
      </div>
      <details className="rs-card">
        <summary>Show rolls</summary>
        {log.rolls.map((roll, i) => (
          <p key={i}>{roll}</p>
        ))}
      </details>
    </Stage>
  );
}
