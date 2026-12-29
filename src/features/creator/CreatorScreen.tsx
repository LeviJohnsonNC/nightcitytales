import { useEffect, useState } from "react";
import { useChargenStore } from "@/features/chargen/store";
import { Chair } from "./Chair";
import { comeBack, keepNotes } from "./seat";

/** Character creation on its own, with no account behind it. Kept in this browser and nowhere else. */
export function CreatorScreen() {
  const [here, setHere] = useState(false);
  useEffect(() => {
    comeBack();
    const stop = keepNotes();
    setHere(true);
    return () => {
      stop();
      // The real creator uses the same store, and must not find this one's answers in it.
      useChargenStore.getState().reset();
    };
  }, []);
  return here ? <Chair /> : null;
}
