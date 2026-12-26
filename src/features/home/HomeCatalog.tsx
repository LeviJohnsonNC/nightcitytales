/** Everything that can be bought for the place, and everything it can be painted. */
import { Fragment, useEffect, useRef } from "react";
import { districtOfPlace, getPlace, PLACE_SHOPS } from "@/engine";
import {
  FLOOR_SURFACES,
  GOOD_CATEGORIES,
  ORDERED,
  piecesAt,
  piecesFrom,
  goodOf,
  WALL_SURFACES,
  type Category,
  type Good,
} from "@/engine/homeRoom";
import { colorName } from "./homeWords";
import { Colors } from "./HomeCard";
import type { HomeStage, Seen, Tinted, Tool } from "./stage/stage";

export type Shelf = Category | "wall" | "floor" | "boxes" | "town";
const SHELVES: readonly (readonly [Shelf, string])[] = [
  ["wall", "Walls"],
  ["floor", "Floors"],
  ...GOOD_CATEGORIES,
  ["town", "Around town"],
];
/** The places in the city that sell what cannot be ordered. */
const TOWN = PLACE_SHOPS.filter((s) => s.vendor === "home").map((s) => ({
  place: s.place,
  name: s.label,
  at: [getPlace(s.place)?.name, districtOfPlace(s.place)?.name].join(", "),
  goods: piecesAt(s.place),
}));
const LISTS = new Map(
  GOOD_CATEGORIES.map(([cat]) => [
    cat,
    ORDERED.filter((g) => g.cat === cat).sort((a, b) => a.price - b.price),
  ]),
);
const touch = window.matchMedia("(pointer: coarse)").matches;
const PLAIN: Tinted = { color: 0, second: 0, glow: 0 };

export function HomeCatalog({
  stage,
  seen,
  shelf,
  onShelf,
}: {
  stage: HomeStage;
  seen: Seen;
  shelf: Shelf;
  onShelf: (shelf: Shelf) => void;
}) {
  const { tool, home } = seen;
  const held = tool.kind === "place" ? goodOf(tool.good) : undefined;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => void list.current?.scrollTo({ left: 0 }), [shelf]);
  // A wheel over a row that goes sideways goes sideways.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const go = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", go, { passive: false });
    return () => el.removeEventListener("wheel", go);
  }, []);
  return (
    <section className="hm-catalog" aria-label="Catalogue">
      <div className="hm-shelves" role="group" aria-label="What to look at">
        {(home.boxes.length > 0 || shelf === "boxes") && (
          <button
            type="button"
            aria-pressed={shelf === "boxes"}
            onClick={() => {
              onShelf("boxes");
              stage.drop();
            }}
          >
            Boxes ({home.boxes.length})
          </button>
        )}
        {SHELVES.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === shelf}
            onClick={() => {
              onShelf(id);
              stage.drop();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="hm-goods" ref={list}>
        {shelf === "boxes" ? (
          home.boxes.map((b) => {
            const g = goodOf(b.good)!;
            const on = tool.kind === "place" && tool.box === b.id;
            return (
              <div key={b.id} className="hm-good" data-on={on || undefined}>
                <button
                  type="button"
                  className="hm-take"
                  aria-pressed={on}
                  title={g.line}
                  onClick={() => (on ? stage.drop() : stage.unbox(b.id))}
                >
                  <Portrait stage={stage} good={g} colors={b} />
                  <span>{g.name}</span>
                  <b>Yours</b>
                </button>
              </div>
            );
          })
        ) : shelf === "wall" || shelf === "floor" ? (
          Object.entries(shelf === "wall" ? WALL_SURFACES : FLOOR_SURFACES).map(([id, s]) => {
            const on = tool.kind === "paint" && tool.finish.startsWith(`${id}/`);
            const text = on ? tool.finish : `${id}/${s.colors[0]}`;
            return (
              <div key={id} className="hm-good" data-on={on || undefined}>
                <button
                  type="button"
                  className="hm-take"
                  aria-pressed={on}
                  onClick={() => (on ? stage.drop() : stage.brushWith(shelf, text))}
                >
                  <Swatch stage={stage} what={shelf} text={text} />
                  <span>{s.name}</span>
                  <b data-poor={s.price > home.eurobucks || undefined}>
                    {s.price ? `${s.price}eb / m${shelf === "floor" ? "²" : ""}` : "Free"}
                  </b>
                </button>
              </div>
            );
          })
        ) : shelf === "town" ? (
          <Town stage={stage} seen={seen} />
        ) : (
          LISTS.get(shelf)!.map((g) => {
            const on = held?.id === g.id && tool.kind === "place" && tool.box === undefined;
            return (
              <Ware key={g.id} stage={stage} good={g} on={on} tool={tool} eb={home.eurobucks} />
            );
          })
        )}
      </div>
      <div className="hm-held">
        {held && tool.kind === "place" ? (
          <>
            <p>{held.line}</p>
            {tool.box === undefined && (
              <Colors good={held} now={tool} onPick={(c) => stage.tint(c)} />
            )}
          </>
        ) : tool.kind === "paint" ? (
          <Paints stage={stage} tool={tool} />
        ) : (
          <p>
            {shelf === "boxes"
              ? home.boxes.length
                ? "Everything you brought with you. Pick something and put it down."
                : "That's all of it unpacked."
              : shelf === "wall" || shelf === "floor"
                ? "Pick a finish, then hold it over the room to see it before you pay."
                : shelf === "town"
                  ? stage.playMoney
                    ? "In the game these are only sold in their own shops. Here you can try any of them."
                    : "Nobody will send you these. Each shop has its own, and different ones out every week."
                  : `Pick something and put it down where you like.${touch ? "" : " Hold Shift to place more than one."}`}
          </p>
        )}
      </div>
    </section>
  );
}

function Paints({ stage, tool }: { stage: HomeStage; tool: Extract<Tool, { kind: "paint" }> }) {
  const [id, now] = tool.finish.split("/") as [string, string];
  const s = (tool.what === "wall" ? WALL_SURFACES : FLOOR_SURFACES)[id];
  if (!s) return null;
  return (
    <>
      <p>
        {tool.what === "wall"
          ? touch
            ? "Tap a wall to do it."
            : "Click a wall to do it. Shift does one strip."
          : touch
            ? "Tap the floor to do it."
            : "Click the floor to do it. Shift does one square."}
      </p>
      <div className="hm-colors">
        <div role="group" aria-label={`${s.name}: color`}>
          <span aria-hidden>Color</span>
          {s.colors.map((hex) => (
            <button
              key={hex}
              type="button"
              className="hm-dot"
              style={{ "--dot": hex } as React.CSSProperties}
              aria-label={colorName(hex)}
              title={colorName(hex)}
              aria-pressed={now === hex}
              onClick={() => stage.brushWith(tool.what, `${id}/${hex}`)}
            />
          ))}
        </div>
      </div>
    </>
  );
}

/** One thing to buy, and what it costs. */
function Ware({
  stage,
  good,
  on,
  tool,
  eb,
}: {
  stage: HomeStage;
  good: Good;
  on: boolean;
  tool: Tool;
  eb: number;
}) {
  return (
    <div className="hm-good" data-on={on || undefined}>
      <button
        type="button"
        className="hm-take"
        aria-pressed={on}
        title={good.line}
        onClick={() => (on ? stage.drop() : stage.hold(good.id))}
      >
        <Portrait stage={stage} good={good} colors={on && tool.kind === "place" ? tool : PLAIN} />
        <span>{good.name}</span>
        <b data-poor={good.price > eb || undefined}>{good.price.toLocaleString("en-US")}eb</b>
      </button>
    </div>
  );
}

/** What the city's furniture shops have between them: what is theirs, and the shape of the rest. */
function Town({ stage, seen }: { stage: HomeStage; seen: Seen }) {
  const { tool, home } = seen;
  return TOWN.map(({ place, name, at, goods }) => {
    const had = new Set(piecesFrom(home, place));
    return (
      <Fragment key={place}>
        <div className="hm-shop">
          <strong>{name}</strong>
          <span>{at}</span>
          <b>
            {had.size} of {goods.length}
          </b>
        </div>
        {goods.map((g) => {
          const on = tool.kind === "place" && tool.box === undefined && tool.good === g.id;
          if (stage.playMoney)
            return (
              <Ware key={g.id} stage={stage} good={g} on={on} tool={tool} eb={home.eurobucks} />
            );
          const mine = had.has(g);
          return (
            <div key={g.id} className="hm-good" data-unseen={!mine || undefined}>
              <div className="hm-take" title={mine ? g.line : undefined}>
                <Portrait stage={stage} good={g} colors={PLAIN} />
                <span>{mine ? g.name : "Not found yet"}</span>
                {mine && <b>Yours</b>}
              </div>
            </div>
          );
        })}
      </Fragment>
    );
  });
}

/** Pictures are taken one a frame, so opening a shelf never stops the room. */
const queue: (() => void)[] = [];
let going = false;
const next = () => {
  const job = queue.shift();
  if (!job) return void (going = false);
  job();
  requestAnimationFrame(next);
};
const soon = (job: () => void) => {
  queue.push(job);
  if (!going) {
    going = true;
    requestAnimationFrame(next);
  }
  return () => {
    const i = queue.indexOf(job);
    if (i >= 0) queue.splice(i, 1);
  };
};
const TAKEN = new WeakMap<HomeStage, Map<string, HTMLCanvasElement>>();
const SIZE = 168;
function Picture({
  stage,
  id,
  take,
}: {
  stage: HomeStage;
  id: string;
  take: () => HTMLCanvasElement | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const how = useRef(take);
  useEffect(() => {
    how.current = take;
  });
  useEffect(() => {
    let album = TAKEN.get(stage);
    if (!album) TAKEN.set(stage, (album = new Map()));
    const show = (from: CanvasImageSource & { width: number; height: number }) => {
      const ctx = ref.current?.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, SIZE, SIZE);
      const side = Math.min(from.width, from.height);
      ctx.drawImage(from, 0, from.height - side, side, side, 0, 0, SIZE, SIZE);
    };
    const had = album.get(id);
    if (had) return show(had);
    return soon(() => {
      const picture = how.current();
      if (!picture) return;
      album.set(id, picture);
      show(picture);
    });
  }, [stage, id]);
  return <canvas ref={ref} width={SIZE} height={SIZE} aria-hidden />;
}
const Portrait = ({ stage, good, colors }: { stage: HomeStage; good: Good; colors: Tinted }) => (
  <Picture
    stage={stage}
    id={`${good.id}/${colors.color}/${colors.second}/${colors.glow}`}
    take={() => stage.portrait(good.id, colors, SIZE)}
  />
);
const Swatch = ({
  stage,
  what,
  text,
}: {
  stage: HomeStage;
  what: "wall" | "floor";
  text: string;
}) => <Picture stage={stage} id={`${what}/${text}`} take={() => stage.swatch(what, text)} />;
