import { useState } from "react";
import { Check, Store } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { leftIn, type CartLine, type KitSlot } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { ItemThumb } from "@/features/life/shop/ItemThumb";
import { Figure } from "./Figure";
import { eb } from "./says";
import { FullShelves } from "./FullShelves";
import { belongings, handPacked, pack, repack, slotName, swapsFor } from "./street";
import { whatItDoes, whatItHelps } from "./what";

const LEFT = 3;
/** What a slot is drawn as: the thing itself, not the box of rounds that came with it. */
const face = (lines: readonly CartLine[]) =>
  lines.find((l) => l.kind !== "ammunition") ?? lines[0]!;

/** Scene 13. Six places to put things, already full, and one purse. */
export function Carry() {
  const state = useChargenStore();
  const [slot, setSlot] = useState<KitSlot | null>(null);
  const [shelves, setShelves] = useState(false);
  const { slots, purse } = belongings(state);
  const left = leftIn(purse);

  const place = ({ id, name, in: what }: (typeof slots)[number]) => (
    <button
      key={id}
      type="button"
      className="card slot"
      data-empty={!what || undefined}
      aria-label={`${name}: ${what?.name ?? "nothing"}. Change it.`}
      onClick={() => setSlot(id)}
    >
      {what && (
        <ItemThumb
          kind={face(what.lines).kind}
          itemId={face(what.lines).itemId}
          className="slot-pic"
        />
      )}
      <span className="card-words">
        <span>{name}</span>
        <b>{what?.name ?? "Nothing"}</b>
      </span>
    </button>
  );
  const choose = (id: string) => {
    const patch = pack(state, slot!, id);
    if (!patch) return;
    state.patch(patch);
    setSlot(null);
  };

  return (
    <div className="carry">
      <div className="numbers-you">
        <div className="stat-column">{slots.slice(0, LEFT).map(place)}</div>
        <Figure close={false} />
        <div className="stat-column">{slots.slice(LEFT).map(place)}</div>
      </div>

      <div
        className="purse"
        data-missing={left < 0 || undefined}
        data-short={left < 0 || undefined}
      >
        <p role="status">
          <b>{eb(Math.abs(left))}</b> {left < 0 ? "too much" : "left in your pocket"}
        </p>
        <span>
          {handPacked(state) && (
            <button type="button" className="quiet" onClick={() => state.patch(repack(state))}>
              Pack it for me
            </button>
          )}
          <button type="button" className="quiet" onClick={() => setShelves(true)}>
            <Store aria-hidden /> The full shelves
          </button>
        </span>
      </div>

      <Dialog open={slot !== null} onOpenChange={(open) => !open && setSlot(null)}>
        {slot && (
          <DialogContent className="chair-sheet">
            <DialogTitle>{slotName(slot)}</DialogTitle>
            <DialogDescription>{eb(Math.max(0, left))} left in your pocket.</DialogDescription>
            <ul className="swaps">
              {swapsFor(state, slot).map((option) => {
                const { kind, itemId } = face(option.lines);
                return (
                  <li key={option.id}>
                    <button
                      type="button"
                      className="swap"
                      aria-pressed={option.on}
                      disabled={option.short > 0}
                      onClick={() => choose(option.id)}
                    >
                      <ItemThumb kind={kind} itemId={itemId} className="goods-pic" />
                      <span className="goods-words">
                        <b>{option.name}</b>
                        <small>{whatItDoes(itemId)}</small>
                        {whatItHelps(itemId) && (
                          <small className="goods-helps">{whatItHelps(itemId)}</small>
                        )}
                        {option.short > 0 ? (
                          <span className="goods-why">Needs {eb(option.short)} more</span>
                        ) : (
                          <span className="goods-price">{eb(option.cost)}</span>
                        )}
                      </span>
                      {option.on && <Check aria-hidden />}
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  className="swap swap-none"
                  aria-pressed={!slots.find((s) => s.id === slot)!.in}
                  onClick={() => choose("")}
                >
                  <b>Nothing</b>
                </button>
              </li>
            </ul>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={shelves} onOpenChange={setShelves}>
        <DialogContent
          className="chair-sheet goods-sheet"
          // Not into the box: that would bring a phone's keyboard up over the list.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          <DialogTitle>The full shelves</DialogTitle>
          <DialogDescription className="sr-only">
            Everything for sale tonight, on top of what's in your kit.
          </DialogDescription>
          <FullShelves />
        </DialogContent>
      </Dialog>
    </div>
  );
}
