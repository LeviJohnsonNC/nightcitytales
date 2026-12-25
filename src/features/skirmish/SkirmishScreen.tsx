/** The test fight: a place, whoever has come for the player, and nothing saved. */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { seededRng } from "@/engine";
import {
  CHARACTERS,
  SETUPS,
  SHELF,
  startSkirmish,
  type CharacterId,
  type GunId,
  type SetupId,
} from "@/engine/skirmish";
import { keep, remembered, SkirmishFight, useFightSound } from "./SkirmishFight";
import { Brief, Report } from "./SkirmishMemo";
import { placeOf } from "./skirmishPlaces";

/** A fight can be asked for again exactly: `/test-fight?seed=12&who=tech&fight=tower`. */
const asked = () => {
  const seed = Number(new URLSearchParams(location.search).get("seed") ?? "");
  return Number.isInteger(seed) && seed > 0 ? seed : null;
};
const somebody = (): CharacterId => {
  const id = new URLSearchParams(location.search).get("who") ?? remembered("skirmish-who");
  return CHARACTERS.find((c) => c === id) ?? "solo";
};
const somewhere = (): SetupId => {
  const id = new URLSearchParams(location.search).get("fight") ?? remembered("skirmish-fight");
  return SETUPS.find((s) => s === id) ?? "club";
};
const something = (): GunId | null => {
  const id = new URLSearchParams(location.search).get("gun");
  return SHELF.find((g) => g === id) ?? null;
};
const fresh = () => asked() ?? 1 + Math.floor(Math.random() * 1e6);

export function SkirmishScreen() {
  const [game, setGame] = useState<{ setup: SetupId; seed: number; key: number }>(() => ({
    setup: somewhere(),
    seed: fresh(),
    key: 0,
  }));
  const [started, setStarted] = useState(false);
  const [who, setWho] = useState(somebody);
  const [shelf, setShelf] = useState(something);
  const { sound, button } = useFightSound();
  /** The same person, somewhere else: the room behind the paperwork is the one picked. */
  const place = (setup: SetupId) => setGame((was) => ({ setup, seed: fresh(), key: was.key + 1 }));
  const begin = (setup: SetupId) => {
    sound.unlock();
    keep("skirmish-fight", setup);
    setGame((was) =>
      was.setup === setup && !started ? was : { setup, seed: fresh(), key: was.key + 1 },
    );
    setStarted(true);
  };
  /** Back to the file, with the room as it was. */
  const again = () => {
    setGame((was) => ({ ...was, seed: fresh(), key: was.key + 1 }));
    setStarted(false);
  };
  return (
    <main className="sk-screen">
      <h1 className="sr-only">Test fight</h1>
      <SkirmishFight
        key={game.key}
        as={`${who} ${shelf}`}
        open={() => {
          const rng = seededRng(game.seed);
          return { state: startSkirmish(game.setup, rng, who, shelf), rng };
        }}
        sound={sound}
        started={started}
        loading={placeOf(game.setup).when}
      >
        {(state) => <Report state={state} setup={game.setup} onAgain={begin} onFile={again} />}
      </SkirmishFight>
      {!started && (
        <Brief
          who={who}
          setup={game.setup}
          shelf={shelf}
          onShelf={setShelf}
          onPlace={place}
          onWho={(id) => {
            setWho(id);
            keep("skirmish-who", id);
          }}
          onBegin={begin}
        />
      )}
      <div className="sk-corner">
        {button}
        <Link to="/" className="sk-leave">
          Leave
        </Link>
      </div>
    </main>
  );
}
