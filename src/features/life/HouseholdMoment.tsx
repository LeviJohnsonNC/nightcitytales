import type { Routine } from "@/engine/homeRoom";
import { shortName } from "@/features/home/guestWords";
import { RoutineIcon } from "@/features/home/RoutineIcon";
import { joinWords, routineWords } from "@/features/home/routineWords";

/** An invitation is part of the room. Drafting a reply is free, just like
 * choosing any other suggested action. It never sends or erases a draft. */
export function HouseholdMoment({
  moment,
  reply,
}: {
  moment: Routine;
  reply: ((words: string) => void) | undefined;
}) {
  const { doing, line } = routineWords(moment);
  const { name, kind, invite } = moment;
  return (
    <aside className="life-housemate" aria-label="At home">
      <RoutineIcon kind={kind} />
      <div>
        <p>
          <strong>{shortName(name)}</strong> {doing}.
        </p>
        {line && <q>{line}</q>}
      </div>
      {invite && reply && (
        <button type="button" onClick={() => reply(`I join ${name}.`)}>
          {joinWords[invite]}
        </button>
      )}
    </aside>
  );
}
