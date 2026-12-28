import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Lock, RotateCcw, RotateCw } from "lucide-react";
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
import { previewSize } from "@/features/likeness/previewSurface";
import { editorModel } from "@/features/likeness/profile";
import { faceNow, lookLike, mannerNow, outfitNow, swatch } from "./answers";
import { figureOfNow } from "./figureLook";
import { outfitStill } from "./pictures";
import { theStage, type StageState } from "./stage";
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

/** The camera leaves air over a standing figure, so its picture is taller than its place. */
const HEADROOM = 1.24;
/** Any shape of screen, inside the pixels the preview allows itself. */
function fullLength(width: number, height: number) {
  const scale = Math.min(
    Math.max(1.22, devicePixelRatio),
    Math.sqrt((1024 * 1152) / Math.max(1, width * height)),
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}

function useStageState(): StageState {
  const stage = theStage();
  return useSyncExternalStore(
    (notify) => stage?.watch(notify) ?? (() => {}),
    () => stage?.state ?? "down",
  );
}

/** Them, standing there. Drag to turn; clothes and hair change on them as they are picked. */
function Figure({ close }: { close: boolean }) {
  const state = useChargenStore();
  const pane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const status = useStageState();
  const outfit = outfitNow(state);
  const [wearing, setWearing] = useState(outfit);
  const look = figureOfNow(state);
  const key = JSON.stringify(look);

  useEffect(() => {
    const stage = theStage();
    const node = pane.current!;
    if (!stage || status === "down") return;
    node.prepend(stage.canvas);
    const fit = () => {
      const { width, height } = close
        ? previewSize(node.clientWidth, node.clientHeight, devicePixelRatio, true)
        : fullLength(node.clientWidth, node.clientHeight * HEADROOM);
      stage.size(width, height);
    };
    stage.zoom(close);
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(node);
    return () => resize.disconnect();
  }, [close, status]);

  useEffect(() => {
    void theStage()?.dress(JSON.parse(key));
  }, [key]);

  useEffect(() => {
    theStage()?.canvas.setAttribute("aria-label", `You, in ${outfitOf(outfit)?.name}`);
    if (outfit === wearing) return;
    setWearing(outfit);
    theStage()?.twirl();
  }, [outfit, wearing]);

  // It stands still while something covers it, and once nobody is here to look.
  useEffect(() => {
    const stage = theStage();
    if (!stage) return;
    const covered = () => stage.rest(document.body.hasAttribute("data-scroll-locked"));
    covered();
    const watch = new MutationObserver(covered);
    watch.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    return () => {
      watch.disconnect();
      stage.rest(true);
      stage.canvas.remove();
    };
  }, []);

  const turn = (by: number) => theStage()?.turn(by);
  return (
    <div className="figure" data-state={status} data-close={close || undefined}>
      <div
        ref={pane}
        className="figure-pane"
        onPointerDown={(e) => {
          if (status !== "up") return;
          drag.current = { x: e.clientX, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from || from.id !== e.pointerId) return;
          turn((e.clientX - from.x) * 0.7);
          drag.current = { x: e.clientX, id: e.pointerId };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {status !== "up" && (
          <img
            className="figure-still"
            src={outfitStill(outfit, faceNow(state).frame)}
            alt={status === "down" ? `${outfitOf(outfit)?.name}, on somebody your build` : ""}
          />
        )}
      </div>
      {status === "up" && (
        <div className="figure-turn">
          <button type="button" aria-label="Turn left" onClick={() => turn(-45)}>
            <RotateCw aria-hidden />
          </button>
          <button type="button" aria-label="Turn right" onClick={() => turn(45)}>
            <RotateCcw aria-hidden />
          </button>
        </div>
      )}
      {status === "warming" && (
        <p className="figure-note" role="status">
          Standing up…
        </p>
      )}
    </div>
  );
}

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
