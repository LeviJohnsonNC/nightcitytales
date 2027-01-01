import { useState } from "react";
import { Activity, Brain, Ear, Eye, Footprints, Hand, ScanFace } from "lucide-react";
import { asInstalled, type BodyPart } from "@/engine/firstChrome";
import { useChargenStore } from "@/features/chargen/store";
import { profileOf } from "@/features/likeness/profile";
import { Frame } from "@/features/cyberware/Frame";
import { firstChoice, partName, selectedBase } from "@/features/cyberware/model";
import Studio from "@/features/cyberware/Studio";
import { youOf } from "./answers";
import { chromeNow, putIn, takeOut, weigh } from "./street";

export default function FirstChrome({ part, close }: { part: BodyPart; close: () => void }) {
  const state = useChargenStore();
  const [area, onPart] = useState(part);
  const Icon = {
    mind: Brain,
    eyes: Eye,
    ears: Ear,
    arms: Hand,
    legs: Footprints,
    skin: ScanFace,
    inside: Activity,
  }[area];
  const { spare, toll } = weigh(state);
  const name = state.handle.trim() || state.name || "First night";
  const chair = { roleId: state.roleId!, way: youOf(state).way };
  return (
    <Frame
      mode="creation"
      title="First chrome"
      crumb="The chair"
      close={close}
      eyebrow={name + " / " + chair.roleId}
      caption={
        <>
          <Icon />
          {partName(area)}
        </>
      }
      detail={<p>“I’ll show you the whole set before I touch a thing.”</p>}
    >
      <Studio
        mode="creation"
        initial={firstChoice(part)}
        onPart={onPart}
        leave={close}
        who={{
          name,
          placement: profileOf(state).traits.placement ?? {},
          maximum: toll.humanityBefore,
          emp: toll.emp,
        }}
        room={{
          chair,
          installed: asInstalled(chromeNow(state)),
          cash: spare,
          humanity: toll.humanityCurrent,
        }}
        put={(choice) => {
          const next = putIn(state, choice.itemId, selectedBase(choice), choice.foundationKind);
          if ("why" in next) return next.why;
          state.patch(next.patch);
          return null;
        }}
        remove={(id) => state.patch(takeOut(state, id))}
      />
    </Frame>
  );
}
