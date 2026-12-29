import { useState } from "react";
import { Search } from "lucide-react";
import { leftIn } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { Goods } from "./Goods";
import { eb } from "./says";
import { haveOf, putBack, SHELVES, stockOn, take, type ShelfId, type Stock } from "./shelves";
import { belongings } from "./street";

/** Every single thing there is, shelf by shelf. Looking for something looks on all of them. */
export function FullShelves() {
  const state = useChargenStore();
  const [shelf, setShelf] = useState<ShelfId>("guns");
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();
  const left = leftIn(belongings(state).purse);
  const shown = wanted ? SHELVES : SHELVES.filter((s) => s.id === shelf);

  const row = (item: Stock) => {
    const { taken, packed } = haveOf(state, item);
    const got = take(state, item);
    const { kind, itemId } = item.goods[0]!;
    return (
      <Goods
        key={item.key}
        kind={kind}
        itemId={itemId}
        name={item.name}
        price={`${eb(item.cost)}${packed ? ". One's in your kit." : ""}`}
        count={taken}
        why={"why" in got ? got.why : null}
        less={() => state.patch(putBack(state, item))}
        more={() => "patch" in got && state.patch(got.patch)}
      />
    );
  };

  return (
    <>
      <div className="skill-top">
        <label className="skill-find">
          <Search aria-hidden />
          <input
            value={find}
            placeholder="Find something"
            aria-label="Find something"
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
        <p role="status" data-left={left < 0 || undefined}>
          <b>{eb(left)}</b> left
        </p>
      </div>
      <div className="shelf-tabs" role="group" aria-label="Shelves">
        {SHELVES.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={!wanted && shelf === id}
            onClick={() => {
              setShelf(id);
              setFind("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="skill-list" key={wanted ? "found" : shelf}>
        {shown.map(({ id, name }) => {
          const stock = stockOn(id, state).filter((s) => s.name.toLowerCase().includes(wanted));
          const under = [...new Set(stock.map((s) => s.under))];
          return under.map((heading) => (
            <section key={`${id} ${heading ?? ""}`}>
              {(heading || wanted) && <h3>{heading ?? name}</h3>}
              <ul className="goods-list">{stock.filter((s) => s.under === heading).map(row)}</ul>
            </section>
          ));
        })}
      </div>
    </>
  );
}
