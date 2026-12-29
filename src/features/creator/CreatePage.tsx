import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MAP_PICTURE } from "@/features/atlas/mapWarp";
import { useChargenStore } from "@/features/chargen/store";
import { useDraftSync } from "@/features/chargen/useDraftSync";
import { Descent } from "@/features/opening/descent/Descent";
import { armDescent, carryHome, disarmDescent } from "@/features/opening/descent/descentClock";
import { factsForHome, type DescentFacts } from "@/features/opening/descent/descentFacts";
import { warmHome } from "@/features/opening/descent/windows";
import { homeNow, shelfThingNow } from "./street";
import { Chair } from "./Chair";
import { putOnFile, type Gone } from "./saveOps";
import { sitBack, sitDown, useSeat } from "./seat";

/** Character creation, for keeps: the draft and the picture live on the account. */
export function CreatePage({ userId, draftId }: { userId: string; draftId: string }) {
  const navigate = useNavigate();
  const { opened, unsaved, again } = useDraftSync(userId, draftId, (draft) =>
    sitBack(userId, draftId, draft),
  );
  const leaving = useSeat((s) => s.leaving);
  const [home, setHome] = useState<DescentFacts | null>(null);
  const filed = useSeat((s) => s.page === "file");
  useEffect(() => {
    if (!filed) return;
    new Image().src = MAP_PICTURE.src;
    warmHome(homeNow(useChargenStore.getState()));
  }, [filed]);

  const leave = async (to: Gone["to"]) => {
    if (useSeat.getState().leaving) return;
    useSeat.setState({ leaving: to, refused: null });
    // The way down is timed from this press, so the seconds the city takes to open are part of it.
    if (to === "play") armDescent();
    try {
      const state = useChargenStore.getState();
      const { placeKey, kind } = homeNow(state);
      const address = factsForHome({
        key: placeKey,
        kind,
        name: state.name,
        handle: state.handle,
        role: state.roleId,
        shelf: shelfThingNow(state) ?? null,
      });
      const gone = await putOnFile(to, () => setHome(address));
      if (!gone.opens) disarmDescent();
      else carryHome(gone.id, address);
      const params = { id: gone.id };
      await (gone.to === "play"
        ? navigate({ to: "/play/$id", params })
        : navigate({ to: "/character/$id", params }));
      sitDown();
    } catch (error) {
      disarmDescent();
      setHome(null);
      const refused = error instanceof Error ? error.message : "It wouldn't save. Try again.";
      useSeat.setState({ leaving: null, refused });
    }
  };

  if (opened === "loading") return <p className="chair-wait">Finding your chair…</p>;
  if (opened === "failed")
    return (
      <div className="chair-wait" role="alert">
        <p>Your file wouldn't open. Nothing on it has been touched.</p>
        <button type="button" onClick={again}>
          Try again
        </button>
        <button type="button" onClick={() => void navigate({ to: "/create" })}>
          Start somebody new
        </button>
      </div>
    );
  if (leaving === "play") return <Descent facts={home} saving={!home} />;
  return <Chair leave={(to) => void leave(to)} unsaved={unsaved} />;
}
