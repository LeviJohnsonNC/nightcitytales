import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useChargenStore } from "@/features/chargen/store";
import { ACTS, furthest, isPage, PAGES, SCENES, type PageId } from "./scenes";
import { goTo, isOf, useSeat } from "./seat";

/** Four acts, how far along, and a way back to anything already answered. */
export function Road() {
  const state = useChargenStore();
  const { page, photo } = useSeat();
  const [open, setOpen] = useState(false);
  const reach = PAGES.indexOf(furthest(state, isOf(photo, state)));
  const at = page === "end" ? PAGES.indexOf("end") : SCENES.findIndex((s) => s.id === page);
  const act = SCENES[at]?.act ?? 0;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="road"
          aria-label={`${ACTS[act]}. Scene ${Math.min(at + 1, SCENES.length)} of ${SCENES.length}. Open the list.`}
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
                {SCENES.filter((s) => s.act === i).map((scene) => {
                  const built = isPage(scene.id);
                  const open = built && PAGES.indexOf(scene.id as PageId) <= reach;
                  return (
                    <li key={scene.id}>
                      {open ? (
                        <button
                          type="button"
                          aria-current={scene.id === page ? "step" : undefined}
                          onClick={() => {
                            setOpen(false);
                            goTo(scene.id as PageId);
                          }}
                        >
                          {scene.name}
                        </button>
                      ) : (
                        <span>{scene.name}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
