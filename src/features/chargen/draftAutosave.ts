/**
 * The creator's autosave, without React: one debounced save at a time.
 *
 * Saves used to be fired from each timer as it went off, so two could be in
 * flight at once and land out of order, and a save that started before the
 * first returned had no draft id yet and inserted a second draft. Each save now
 * waits for the one before it, and uses the id that one was given.
 *
 * It can also be paused, which filing the character does: `save_character`
 * deletes the draft, and a debounced save landing after it upserted the same id
 * and brought the draft back, so the roster showed a draft of a character
 * already on file and the next /create resumed it.
 */
export type DraftAutosaveDeps<S> = {
  /** The state to save, read at the moment the save runs. */
  read: () => S;
  draftIdOf: (state: S) => string | null;
  /** Write the draft; resolves to its id. */
  write: (state: S, draftId: string | undefined) => Promise<{ id: string }>;
  /** Called once, with the id a new draft was given. */
  adopt: (id: string) => void;
  /** Whether the last save landed. */
  report: (saved: boolean) => void;
  debounceMs: number;
};

export type DraftAutosave = {
  /** An edit happened: save it once the debounce is out. */
  schedule: () => void;
  /** Save a waiting edit now. Does nothing while paused. */
  flush: () => void;
  /** The same on the way out, as it stands now: by the time a save already sent has landed,
   * somebody else may be here. */
  leave: () => void;
  /** Stop saving, and resolve once any save already sent has landed. */
  pause: () => Promise<void>;
  resume: () => void;
};

export function createDraftAutosave<S>(deps: DraftAutosaveDeps<S>): DraftAutosave {
  let queue: Promise<void> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let paused = false;
  let given: string | undefined;

  const save = (left?: S) => {
    queue = queue.then(async () => {
      if (paused) return;
      const state = left ?? deps.read();
      try {
        const { id } = await deps.write(state, deps.draftIdOf(state) ?? given);
        given = id;
        if (!left && !deps.draftIdOf(deps.read())) deps.adopt(id);
        deps.report(true);
      } catch {
        deps.report(false);
      }
    });
  };

  const cancel = (): boolean => {
    if (!timer) return false;
    clearTimeout(timer);
    timer = null;
    return true;
  };

  return {
    schedule() {
      if (paused) return;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        save();
      }, deps.debounceMs);
    },
    flush() {
      if (cancel() && !paused) save();
    },
    leave() {
      if (cancel() && !paused) save(deps.read());
    },
    async pause() {
      paused = true;
      cancel();
      await queue;
    },
    resume() {
      paused = false;
    },
  };
}
