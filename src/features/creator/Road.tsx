import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useChargenStore } from "@/features/chargen/store";
import { ACTS, furthest, PAGES, SCENES } from "./scenes";
import { goTo, isOf, startOver, useSeat } from "./seat";

/** Four acts, how far along, and a way back to anything already answered. */
export function Road() {
  const state = useChargenStore();
  const { page, photo, account } = useSeat();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const show = (next: boolean) => {
    setOpen(next);
    setSure(false);
  };
  const reach = PAGES.indexOf(furthest(state, isOf(photo, state)));
  // Hearing it read back is the last of the night it follows.
  const at = SCENES.findIndex((s) => s.id === (page === "end" ? "night" : page));
  const act = SCENES[at]?.act ?? 0;
  return (
    <Dialog open={open} onOpenChange={show}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="road"
          aria-label={`${ACTS[act]}. Scene ${at + 1} of ${SCENES.length}. Open the list.`}
        >
          {ACTS.map((name, i) => {
            const scenes = SCENES.filter((s) => s.act === i);
            const done = scenes.filter((s) => SCENES.indexOf(s) < at).length;
            return (
              <span key={name} className="road-act" style={{ flexGrow: scenes.length }}>
                <i style={{ width: `${(done / scenes.length) * 100}%` }} />
              </span>
            );
          })}
        </button>
      </DialogTrigger>
      <DialogContent className="chair-sheet">
        <DialogTitle>Where you are</DialogTitle>
        <DialogDescription>Go back to anything you have answered.</DialogDescription>
        <div className="road-list">
          {ACTS.map((name, i) => (
            <section key={name}>
              <h3>{name}</h3>
              <ul>
                {SCENES.filter((s) => s.act === i).map(({ id, name }) => (
                  <li key={id}>
                    {PAGES.indexOf(id) <= reach ? (
                      <button
                        type="button"
                        aria-current={id === page ? "step" : undefined}
                        onClick={() => {
                          show(false);
                          goTo(id);
                        }}
                      >
                        {name}
                      </button>
                    ) : (
                      <span>{name}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="road-out">
          {account && (
            <Link to="/roster" className="quiet">
              Leave it for now
            </Link>
          )}
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (!sure) return setSure(true);
              show(false);
              startOver();
            }}
          >
            {sure ? "Yes, forget all of this" : "Start over"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
