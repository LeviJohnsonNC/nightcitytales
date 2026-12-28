import { useChargenStore } from "@/features/chargen/store";
import { wayOf } from "./answers";
import { Photo } from "./Photo";
import { ROLE_NAME } from "./roleCards";
import { Story } from "./File";

/** After the last scene that is built: who they are so far. */
export function End() {
  const state = useChargenStore();
  return (
    <div className="end">
      <div className="end-photo" aria-hidden>
        <Photo caption={state.handle.trim()} />
      </div>
      <div className="end-name">
        <h2>{state.handle.trim()}</h2>
        <p>
          {ROLE_NAME[state.roleId ?? ""]}. {wayOf(state)?.name}.
        </p>
      </div>
      <div className="end-words">
        <Story />
        <p className="end-next">
          That's act one. Your past, your numbers and your chrome aren't built yet.
        </p>
      </div>
    </div>
  );
}
