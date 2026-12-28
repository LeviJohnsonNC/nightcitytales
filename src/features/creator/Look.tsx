import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import {
  FACES,
  faceWorn,
  HAIR_COLORS,
  HAIRCUTS,
  MANNERS,
  OUTFITS,
  outfitOf,
  outfitTerms,
  type OutfitTerms,
} from "@/engine";
import type { Likeness } from "@/engine/likeness";
import { useChargenStore } from "@/features/chargen/store";
import { AppearanceButton } from "@/features/likeness/AppearanceButton";
import { SKIN } from "@/features/likeness/describe";
import { editorModel } from "@/features/likeness/profile";
import { faceNow, lookLike, mannerNow, outfitNow, swatch } from "./answers";
import { Figure, useStageState } from "./Figure";
import { outfitStill } from "./pictures";
import { useHeads } from "./useHeads";

const TABS = ["Clothes", "Hair", "Face", "Manner"] as const;
type Tab = (typeof TABS)[number];

const price = (terms: OutfitTerms): string => {
  switch (terms.kind) {
    case "yours":
      return "Already yours";
    case "paid":
      return "The company paid";
    case "purse":
      return `${terms.costs.toLocaleString("en-US")}eb of your own money`;
    case "locked":
      return `${terms.costs.toLocaleString("en-US")}eb. Come back rich`;
  }
};
const sentence = (words: string) => words[0]!.toUpperCase() + words.slice(1);

/** Scene 5. How you look, and then the first picture of you. */
export function Look() {
  const state = useChargenStore();
  const [tab, setTab] = useState<Tab>("Clothes");
  const [eyed, setEyed] = useState<string | null>(null);
  const down = useStageState() === "down";
  const face = faceNow(state);
  const outfit = outfitNow(state);
  const manner = MANNERS.find((m) => m.id === mannerNow(state))!;
  const shown = outfitOf(eyed ?? outfit)!;
  const change = (to: Parameters<typeof lookLike>[1]) => state.patch(lookLike(state, to));
  const wear = (next: Partial<Likeness>) => change({ face: next });
  const heads = useHeads(
    tab === "Hair"
      ? HAIRCUTS.map(({ id }) => ({ id, face: { ...face, hair: id } }))
      : tab === "Face"
        ? FACES.map(({ id, traits }) => ({ id, face: { ...face, ...traits } }))
        : [],
    !down,
  );
  const worn = faceWorn(face);
  // A row longer than the screen opens on what they have on.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current!;
    const on = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.clientWidth) / 2;
  }, [tab]);

  return (
    <div className="look" data-tab={tab} data-down={down || undefined}>
      <Figure close={tab === "Hair" || tab === "Face"} />

      <div className="look-says">
        {tab === "Clothes" && (
          <>
            <h2>{shown.name}</h2>
            <p>
              <small>Fits in</small> {sentence(shown.fits)}
            </p>
            <p>
              <small>Stands out</small> {sentence(shown.out)}
            </p>
            <p className="look-price">{price(outfitTerms(shown.id, state.roleId))}</p>
          </>
        )}
        {tab === "Hair" && (
          <>
            <h2>{HAIRCUTS.find((c) => c.id === face.hair)!.name}</h2>
            <Swatches
              label="Hair color"
              colors={[...HAIR_COLORS.natural, ...HAIR_COLORS.dyes].map((name) => ({
                name,
                hex: swatch(name),
              }))}
              on={face.color}
              pick={(color) => wear({ color })}
            />
          </>
        )}
        {tab === "Face" && (
          <>
            <h2>{worn?.name ?? "All your own"}</h2>
            <Swatches
              label="Skin"
              colors={SKIN.map((hex, i) => ({ name: `Skin ${i + 1}`, hex }))}
              on={face.skin}
              pick={(skin) => wear({ skin })}
            />
            {!down && (
              <AppearanceButton
                model={editorModel({ ...state, likeness: face })}
                label="Fine-tune"
                action="That's my face"
                onSave={({ traits, description }) => {
                  const now = useChargenStore.getState();
                  now.patch({
                    ...lookLike(now, { face: traits }),
                    selfDescription: description,
                  });
                }}
              />
            )}
          </>
        )}
        {tab === "Manner" && (
          <>
            <h2>{manner.name}</h2>
            <p>{manner.says}</p>
          </>
        )}
        {down && (tab === "Hair" || tab === "Face") && (
          <p className="look-price">Your device can't draw this. Pick by name.</p>
        )}
      </div>

      <div className="look-tabs" role="group" aria-label="What to change">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            data-stay
            onClick={() => {
              setTab(name);
              setEyed(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      <div ref={strip} className="look-strip" key={tab} role="group" aria-label={tab}>
        {tab === "Clothes" &&
          OUTFITS.map(({ id, name }) => {
            const locked = outfitTerms(id, state.roleId).kind === "locked";
            return (
              <button
                key={id}
                type="button"
                className="thumb"
                aria-pressed={outfit === id}
                aria-describedby={locked ? "look-locked" : undefined}
                onClick={() => {
                  setEyed(id);
                  if (!locked) change({ outfit: id });
                }}
              >
                <i
                  className="thumb-outfit"
                  data-locked={locked || undefined}
                  style={{ backgroundImage: `url(${outfitStill(id, face.frame)})` }}
                />
                {locked && <Lock aria-hidden />}
                <span>{name}</span>
              </button>
            );
          })}
        {tab === "Hair" &&
          HAIRCUTS.map(({ id, name }) => (
            <Head
              key={id}
              src={heads[id]}
              name={name}
              on={face.hair === id}
              pick={() => wear({ hair: id })}
            />
          ))}
        {tab === "Face" &&
          FACES.map(({ id, name, traits }) => (
            <Head
              key={id}
              src={heads[id]}
              name={name}
              on={worn?.id === id}
              pick={() => wear(traits)}
            />
          ))}
        {tab === "Manner" &&
          MANNERS.map(({ id, name, says }) => (
            <button
              key={id}
              type="button"
              className="manner"
              aria-pressed={manner.id === id}
              onClick={() => change({ manner: id })}
            >
              <b>{name}</b>
              <span>{says}</span>
            </button>
          ))}
      </div>
      <span id="look-locked" className="sr-only">
        You can't afford this yet
      </span>
    </div>
  );
}

function Head(props: { src: string | undefined; name: string; on: boolean; pick: () => void }) {
  const { src, name, on, pick } = props;
  return (
    <button type="button" className="thumb" aria-pressed={on} onClick={pick}>
      <i className="thumb-head">{src && <img src={src} alt="" />}</i>
      <span>{name}</span>
    </button>
  );
}

function Swatches(props: {
  label: string;
  colors: { name: string; hex: string }[];
  on: string;
  pick: (hex: string) => void;
}) {
  return (
    <div className="swatches" role="group" aria-label={props.label}>
      {props.colors.map(({ name, hex }) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          aria-pressed={props.on === hex}
          onClick={() => props.pick(hex)}
        >
          <i style={{ background: hex }} />
        </button>
      ))}
    </div>
  );
}
