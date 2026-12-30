import { Check, Circle, CircleCheck } from "lucide-react";
import type { RosterEntry } from "@/lib/backend";
import { RosterPortrait } from "./RosterPortrait";
import { needsOpening } from "./rosterActivity";

export function CharacterCard({
  entry,
  role,
  selected,
  disabled,
  onSelect,
}: {
  entry: RosterEntry;
  role: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <label className="roster-card">
      <input
        type="radio"
        name="roster-character"
        className="sr-only"
        checked={selected}
        disabled={disabled}
        onChange={(event) => {
          onSelect();
          event.currentTarget.parentElement?.scrollIntoView({
            block: "nearest",
            inline: "nearest",
          });
        }}
      />
      <RosterPortrait entry={entry} />
      <span className="roster-caption">
        <span className="roster-card-name">{entry.name}</span>
        <span className="roster-role">{role}</span>
        {needsOpening(entry) ? (
          <span className="roster-pending">
            <Circle aria-hidden />
            Choose an opening
          </span>
        ) : !entry.campaign_id ? (
          <span className="roster-ready">
            <CircleCheck aria-hidden />
            Ready to begin
          </span>
        ) : null}
      </span>
      {selected && (
        <span className="roster-check">
          <Check aria-hidden strokeWidth={3.5} />
        </span>
      )}
    </label>
  );
}
