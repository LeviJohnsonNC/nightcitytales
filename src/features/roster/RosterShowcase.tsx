import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import rolesData from "@/data/rules/roles.json";
import type { RosterEntry } from "@/lib/backend";
import { CharacterCard } from "./CharacterCard";
import { RosterPortrait } from "./RosterPortrait";
import { rosterActivity } from "./rosterActivity";

const ROLE_NAMES = rolesData.roles as unknown as Record<string, { name: string }>;

function roleLabel(entry: RosterEntry) {
  const role = ROLE_NAMES[entry.role]?.name ?? entry.role;
  const handle = entry.handle?.trim();
  return handle && handle !== entry.name ? `${role} (${handle})` : role;
}

type Action = (entry: RosterEntry) => void;

export function RosterShowcase({
  entries,
  busy,
  starting,
  onStart,
  onRestart,
  onHistory,
  onDelete,
}: {
  entries: RosterEntry[];
  busy: boolean;
  starting: boolean;
  onStart: Action;
  onRestart: Action;
  onHistory: Action;
  onDelete: Action;
}) {
  const [selection, select] = useState<string>();
  // The roster is already ordered by recent play. Keep the player's choice across refetches.
  const entry = entries.find((row) => row.character_id === selection) ?? entries[0]!;
  const activity = rosterActivity(entry);
  const context = [entry.day && `Day ${entry.day}`, activity.locationName]
    .filter(Boolean)
    .join(" · ");
  const status = [activity.status, activity.wound, activity.played].filter(Boolean).join(" · ");

  return (
    <section aria-label="Character selection">
      <div className="roster-stage">
        <div key={entry.character_id} className="roster-portrait">
          <RosterPortrait hero entry={entry} />
        </div>
        <div className="roster-copy">
          <div aria-live="polite" aria-atomic="true">
            <div key={entry.character_id} className="roster-story">
              <div className="roster-title">
                <h2
                  data-length={
                    entry.name.length > 14 ? "long" : entry.name.length > 7 ? "medium" : undefined
                  }
                >
                  {entry.name}
                </h2>
                <span className="roster-role">{roleLabel(entry)}</span>
              </div>
              {context && (
                <p className="roster-location" title={activity.location ?? undefined}>
                  {context}
                </p>
              )}
              {activity.recap && (
                <p className="roster-recap" title={activity.recap}>
                  {activity.recap}
                </p>
              )}
              {status && <p className="roster-status">{status}</p>}
            </div>
          </div>
          <div className="roster-actions">
            <button
              type="button"
              className="roster-play"
              onClick={() => onStart(entry)}
              disabled={busy}
            >
              <span key={entry.character_id}>{starting ? "Opening…" : activity.action}</span>
              <ArrowRight aria-hidden />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="roster-more"
                  aria-label={`More actions for ${entry.name}`}
                  disabled={busy}
                >
                  <MoreHorizontal aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to="/character/$id" params={{ id: entry.character_id }}>
                    View character sheet
                  </Link>
                </DropdownMenuItem>
                {entry.restart_available && entry.campaign_status === "active" && (
                  <DropdownMenuItem onSelect={() => onRestart(entry)}>
                    Restart at opening choices
                  </DropdownMenuItem>
                )}
                {entry.has_history && (
                  <DropdownMenuItem onSelect={() => onHistory(entry)}>
                    Past adventures
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => onDelete(entry)} className="text-destructive">
                  Delete character
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      <CharacterStrip entries={entries} selected={entry.character_id} select={select} busy={busy} />
    </section>
  );
}

function CharacterStrip({
  entries,
  selected,
  select,
  busy,
}: {
  entries: RosterEntry[];
  selected: string;
  select: (id: string) => void;
  busy: boolean;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  useEffect(() => {
    const node = strip.current!;
    function measure() {
      setLeft(node.scrollLeft > 1);
      setRight(node.scrollLeft + node.clientWidth < node.scrollWidth - 1);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, [entries.length]);

  function scroll(direction: number) {
    const node = strip.current!;
    node.scrollBy({ left: direction * node.clientWidth * 0.8 });
  }

  return (
    <div className="roster-strip">
      <button
        type="button"
        className="roster-prev"
        aria-label="Previous characters"
        disabled={!left}
        onClick={() => scroll(-1)}
      >
        <ChevronLeft aria-hidden />
      </button>
      <div className="roster-cards" ref={strip} role="radiogroup" aria-label="Characters">
        {entries.map((row) => (
          <CharacterCard
            key={row.character_id}
            entry={row}
            role={roleLabel(row)}
            selected={row.character_id === selected}
            disabled={busy}
            onSelect={() => select(row.character_id)}
          />
        ))}
      </div>
      <button
        type="button"
        className="roster-next"
        aria-label="More characters"
        disabled={!right}
        onClick={() => scroll(1)}
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
