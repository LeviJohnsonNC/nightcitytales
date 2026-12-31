/** The home on its own, to furnish with play money (`/test-home`). It is kept in this browser. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import {
  HOME_PLANS,
  humanityAt,
  moveIn,
  NO_PETS,
  planOf,
  readHome,
  readPets,
  readyChoices,
  ROLE_PIECE_RANKS,
  rehouse,
  TEST_JOB_PAY,
  type CityView,
  type HomeRoom,
  type Wardrobe,
  readGuests,
  type KeptGuests,
  type KeptPets,
  type Ready,
} from "@/engine/homeRoom";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import { keep, remembered } from "@/features/skirmish/SkirmishFight";
import { CAST, faceOf } from "@/features/skirmish/skirmishCast";
import { AppearanceButton } from "../likeness/AppearanceButton";
import { MirrorButton } from "../likeness/MirrorButton";
import { useFittedFace } from "../play/people/drawnFace";
import { homeLooks, inMirror } from "../likeness/style";
import { reviewDweller, reviewWardrobe } from "../likeness/examples";
import { playerAppearance } from "../play/people/appearance";
import { readyDoes, slept } from "./homeWords";
import { dressed } from "./friends";
import { HomeView } from "./HomeView";
import { CityProjector } from "./CityProjector";
import type { Visiting } from "./stage/guests/guests";
import { HomeStage } from "./stage/stage";

const KEPT = "test-home";
const room = () => {
  try {
    return readHome(JSON.parse(remembered(KEPT) ?? "null")) ?? moveIn();
  } catch {
    return moveIn();
  }
};
/** Somewhere different outside each, to see them all. */
const VIEWS: Record<string, CityView> = {
  container: "sprawl",
  studio: "neon",
  two_bedroom: "water",
  corporate: "towers",
  upscale: "water",
  penthouse: "towers",
  cube: "stacks",
};
const LENT = [
  ["malorian_3516", "Malorian Arms 3516", "Lent for the look of it."],
  ["assault_rifle", "Assault Rifle", "In the game this says where it came from, and every shot."],
  ["shotgun", "Shotgun", null],
  ["heavy_melee", "Heavy Melee Weapon", null],
  ["heavy_pistol", "Heavy Pistol", null],
].map(([id, name, says]) => ({ id: id!, name: name!, says: says ?? null }));
const somebody = (): CharacterId =>
  CHARACTERS.find((c) => c === remembered("skirmish-who")) ?? "solo";

/** Who else lives there. Here a day goes by with every night slept, and the stray is early. */
const PETS = "test-home-pets";
type Pets = { kept: KeptPets; day: number; seed: string; hour?: "day" | "night" };
const pets = (): Pets => {
  try {
    const was = JSON.parse(remembered(PETS) ?? "null");
    const day = Number(was?.day);
    if (Number.isInteger(day))
      return {
        kept: readPets(was.kept),
        day,
        seed: String(was.seed),
        hour: was.hour === "day" ? "day" : "night",
      };
  } catch {
    /* Nobody yet. */
  }
  const fresh = { kept: NO_PETS, day: 2, seed: Math.random().toString(36).slice(2) };
  keep(PETS, JSON.stringify(fresh));
  return fresh;
};
/** A few people who like whoever is living there, to try having them round. */
const GUESTS = "test-home-guests";
const FRIENDS = (
  [
    ['Teodora "Teo" Vasquez', "friend", 2],
    ["Sunny Okafor", "old_flame", 1],
    ["Kit Mwangi", "fixer", 1],
    ["Bern Halloran", "landlord", 1],
    ['Boro "Two-Thumbs" Kalinić', "ripperdoc", 3],
  ] as const
).map(([name, role, disposition]) => ({
  key: name,
  name,
  role,
  disposition,
  trusted: role === "friend",
}));
/** Evening or breakfast: there is no clock here, only a light switch. */
const when = ({ day, seed }: Pets, hour: string) => ({
  day,
  seed,
  minute: hour === "night" ? 19 * 60 : 8 * 60,
  visit: 1,
});
const visiting = (house: Pets): Visiting => {
  let kept: KeptGuests = readGuests(null);
  try {
    kept = readGuests(JSON.parse(remembered(GUESTS) ?? "null"));
  } catch {
    /* Nobody yet. */
  }
  return { kept, friends: dressed(FRIENDS), when: when(house, house.hour ?? "night"), open: true };
};
/** Whatever was still on its way to being kept, kept now. */
const write = (home: HomeRoom) => keep(KEPT, JSON.stringify(home));
/** Somebody with a bit of chrome in them, for a night to have something to do. */
const PLAY = { current: 32, max: 60 };
const CHROME = [14, 7, 7];
/** The Role of whoever is living there, at the Rank its piece is showing. */
function living(home: HomeRoom) {
  const role = somebody();
  const piece = [...home.items, ...home.boxes].find((it) => it.good === `r_${role}`);
  return { role, rank: ROLE_PIECE_RANKS[piece?.mark?.kind ?? 0]!, guns: true };
}
function wire(stage: HomeStage) {
  let later = 0;
  stage.kept = (home) => {
    window.clearTimeout(later);
    later = window.setTimeout(() => write(home), 300);
  };
  const house = pets();
  stage.company.kept = (kept) => {
    house.kept = kept;
    house.hour = stage.read().hour;
    keep(PETS, JSON.stringify(house));
  };
  stage.company.passed = (day) => {
    house.day = day;
    house.hour = "day";
    keep(PETS, JSON.stringify(house));
    stage.guests.now({ when: when(house, "day") });
  };
  stage.guests.kept = (kept) => keep(GUESTS, JSON.stringify(kept));
  // A few guns that have been about, for a rack to have something on it.
  stage.owns(LENT);
  return () => {
    window.clearTimeout(later);
    write(stage.home);
  };
}

export function HomeScreen() {
  const [model, setModel] = useState(() =>
    typeof window === "undefined"
      ? undefined
      : reviewDweller(new URLSearchParams(window.location.search)),
  );
  const [moves, setMoves] = useState(0);
  const [ready, setReady] = useState<Ready | null>(null);
  const [human, setHuman] = useState(PLAY.current);
  const now = useRef(human);
  useEffect(() => void (now.current = human));
  const nights = (stage: HomeStage) => {
    stage.prepare = async (r) => {
      setReady(r);
      return readyDoes(r);
    };
    stage.night = async () => {
      const { rank } = stage.read().standing;
      const { night } = humanityAt(rank, { ...PLAY, current: now.current }, CHROME);
      setHuman(now.current + night);
      if (night)
        stage.tell(slept({ mended: 0, back: night, humanity: now.current + night }).trim());
      stage.company.dayPasses();
      return "day";
    };
    return wire(stage);
  };
  // Everything comes along in boxes, as it does in the game.
  const next = useRef<string | null>(null);
  const start = () => {
    const initial = room();
    const wardrobe = reviewWardrobe(new URLSearchParams(window.location.search));
    const home = wardrobe ? { ...initial, wardrobe } : initial;
    if (next.current) {
      const moved = rehouse(home, next.current, "");
      next.current = null;
      write(moved);
      return moved;
    }
    return home;
  };
  return (
    <HomeView
      key={moves}
      make={(canvas, still) => {
        const home = start();
        const house = pets();
        return new HomeStage(
          canvas,
          home,
          model
            ? { ...model.outfits, injury: model.injury, manner: CAST[model.role].manner }
            : CAST[somebody()],
          house.hour ?? "night",
          still,
          VIEWS[home.plan],
          true,
          house,
          visiting(house),
        );
      }}
      wire={nights}
      does={(_, seen) => ({
        choices: readyChoices(seen.home, living(seen.home)),
        ready,
        had: false,
        humanity: humanityAt(seen.standing.rank, { ...PLAY, current: human }, CHROME),
      })}
      beside={(stage) => (
        <button type="button" className="hm-text" onClick={() => stage.paid()}>
          + a job's pay
          <span className="sr-only"> ({TEST_JOB_PAY}eb of play money)</span>
        </button>
      )}
      tools={(stage, seen) => (
        <>
          {seen.mode === "live" && (
            <CityProjector
              stage={stage}
              disabled={!seen.ready || seen.doing === "sleep" || seen.dark}
              minute={seen.hour === "day" ? 720 : 1260}
            />
          )}
          {model && (
            <AppearanceButton
              model={model}
              action="Try at home"
              onSave={async ({ traits, description }) => {
                const look = { ...model.look, likeness: traits };
                const outfits = homeLooks(
                  playerAppearance(model.name, look),
                  model.rows,
                  model.implants,
                  model.role,
                );
                await stage.be({
                  ...outfits,
                  injury: model.injury,
                  manner: CAST[model.role].manner,
                });
                setModel({
                  ...model,
                  look,
                  traits,
                  description,
                  appearance: outfits.look,
                  outfits,
                });
              }}
            />
          )}
          {model && (
            <MirrorButton
              stage={stage}
              name={model.name}
              resident={{ ...model.outfits, injury: model.injury }}
            />
          )}
          <Who
            model={model}
            wardrobe={seen.home.wardrobe}
            onChoose={() => setModel(undefined)}
            stage={stage}
            onMove={(id) => {
              next.current = id;
              setMoves((n) => n + 1);
            }}
          />
          <button
            type="button"
            className="hm-icon"
            onClick={() => {
              stage.hour(seen.hour === "night" ? "day" : "night");
              const house = { ...pets(), hour: stage.read().hour };
              keep(PETS, JSON.stringify(house));
              stage.guests.now({ when: when(house, house.hour) });
            }}
            aria-label={seen.hour === "night" ? "Make it day" : "Make it night"}
            title={seen.hour === "night" ? "Make it day" : "Make it night"}
          >
            {seen.hour === "night" ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
        </>
      )}
      leave={
        <Link to="/" className="hm-icon hm-leave">
          Leave
        </Link>
      }
    />
  );
}

function Who({
  model,
  wardrobe,
  stage,
  onMove,
  onChoose,
}: {
  onChoose: () => void;
  model: ReturnType<typeof reviewDweller>;
  wardrobe: Wardrobe | undefined;
  stage: HomeStage;
  onMove: (plan: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(somebody);
  const look = useMemo(() => model && inMirror(model.outfits, wardrobe), [model, wardrobe]);
  const custom = useFittedFace(look);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", away);
    };
  }, [open]);
  return (
    <div className="hm-who" ref={box}>
      <button
        type="button"
        className="hm-icon"
        aria-expanded={open}
        aria-label={`Who lives here: ${model?.name ?? CAST[who].name}`}
        title="Who lives here"
        onClick={() => setOpen(!open)}
      >
        {model && !custom ? (
          <b>{model.name.charAt(0)}</b>
        ) : (
          <img src={custom ?? faceOf(who)} alt="" width={40} height={46} />
        )}
      </button>
      {open && (
        <fieldset className="hm-cast">
          <legend>Who lives here</legend>
          {CHARACTERS.map((id) => (
            <label key={id} title={CAST[id].name}>
              <input
                type="radio"
                name="who"
                className="sr-only"
                checked={!model && id === who}
                onChange={() => {
                  keep("skirmish-who", id);
                  onChoose();
                  setWho(id);
                  void stage.be(CAST[id]);
                }}
              />
              <img src={faceOf(id)} alt={CAST[id].name} width={56} height={64} />
            </label>
          ))}
          <div className="hm-which">
            <span id="hm-which">Which home</span>
            <select
              aria-labelledby="hm-which"
              value={stage.home.plan}
              onChange={(e) => {
                setOpen(false);
                onMove(e.target.value);
              }}
            >
              {Object.keys(HOME_PLANS).map((id) => (
                <option key={id} value={id}>
                  {planOf(id).name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="hm-text hm-over-again"
            onClick={() => {
              setOpen(false);
              stage.startOver();
            }}
          >
            Start over with a bare room
          </button>
        </fieldset>
      )}
    </div>
  );
}
