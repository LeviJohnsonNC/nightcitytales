/** One of the game's own fights with no game round it: any place, anybody in it, and nothing
 * saved. `/test-fight?at=g6&fight=The bouncer:fists,The second bouncer:pistol&crowd=few`, and
 * everything `/scene-review` takes to say where. `who` is a Role, `guns` and `chrome` are
 * catalog ids, `carry` is anything else they own (`smoke_ammo:2,bulletproof_shield`), and
 * there is `sp`, `rounds`, `seed`, and `kill=1` for somebody who means it. `rank`, `luck` and
 * the Skills a fight asks about (`evasion`, `stealth`, `persuasion`) are numbers.
 *
 * The room, the people, the character's sheet becoming what they fight with, and the page at
 * the end are the shipping code. Only the campaign is made up. */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Aftermath } from "./CampaignFight";
import { resume } from "./fightState";
import { lifeCast } from "./lifeCast";
import { madeUp } from "./reviewFight";
import { SkirmishFight, useFightSound } from "./SkirmishFight";

export function PlaceFight({ search }: { search: string }) {
  const [game, setGame] = useState(() => ({ key: 0, ...madeUp(new URLSearchParams(search)) }));
  const { sound, button } = useFightSound();
  const { live, saved, rng, where, key } = game;
  return (
    <main className="sk-screen" onPointerDown={() => sound.unlock()}>
      <h1 className="sr-only">Fight: {where}</h1>
      <SkirmishFight
        key={key}
        open={() => ({ state: resume(live, saved), rng, cast: lifeCast(live, game.equipment) })}
        room={live}
        sound={sound}
        loading={where}
      >
        {(state) => (
          <Aftermath
            state={state}
            fight={{ live, saved }}
            where={where}
            onOver={() => setGame({ key: key + 1, ...madeUp(new URLSearchParams(search)) })}
          />
        )}
      </SkirmishFight>
      <div className="sk-corner">
        {button}
        <Link to="/" className="sk-leave">
          Leave
        </Link>
      </div>
    </main>
  );
}
