import { Link } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import rolesData from "@/data/rules/roles.json";
import type { RosterEntry } from "@/lib/backend";
import { CharacterPortrait } from "./CharacterPortrait";
import { rosterActivity } from "./rosterActivity";

const ROLE_NAMES = rolesData.roles as unknown as Record<string, { name: string }>;

export function CharacterCard({
  entry,
  onStart,
  onRestart,
  onHistory,
  onDelete,
  busy,
  starting,
}: {
  entry: RosterEntry;
  onStart: () => void;
  onRestart: () => void;
  onHistory: () => void;
  onDelete: () => void;
  busy: boolean;
  starting: boolean;
}) {
  const role = ROLE_NAMES[entry.role]?.name ?? entry.role;
  const activity = rosterActivity(entry);
  const handle = entry.handle?.trim();
  const context = [role, entry.day && `Day ${entry.day}`, activity.location]
    .filter(Boolean)
    .join(" · ");
  const status = [activity.status, activity.wound, activity.played].filter(Boolean).join(" · ");
  const titleId = `roster-character-${entry.character_id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-sm border border-hairline/70 bg-surface/95 p-3 sm:grid-cols-[102px_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5"
    >
      <div className="row-span-2 self-start sm:row-span-1">
        <CharacterPortrait
          name={entry.name}
          handle={entry.handle}
          portraitId={entry.portrait_id}
          portraitPath={entry.portrait_path}
        />
      </div>
      <div className="min-w-0 space-y-1">
        <h2
          id={titleId}
          className="break-words font-display text-xl leading-tight font-bold tracking-tight text-text sm:text-2xl"
        >
          {entry.name}
          {handle && handle !== entry.name && (
            <span className="ml-2 text-sm font-medium tracking-normal text-text-muted">
              “{handle}”
            </span>
          )}
        </h2>
        <p className="text-xs font-medium text-cool">{context}</p>
        {activity.recap && (
          <p className="line-clamp-2 text-sm leading-snug text-text" title={activity.recap}>
            {activity.recap}
          </p>
        )}
        {status && <p className="text-xs leading-snug text-text-muted">{status}</p>}
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-1 pt-0.5 sm:col-start-3">
        <Button type="button" className="min-h-11" onClick={onStart} disabled={busy}>
          {starting ? "Opening…" : activity.action}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={`More actions for ${entry.name}`}
              disabled={busy}
            >
              <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to="/character/$id" params={{ id: entry.character_id }}>
                View character sheet
              </Link>
            </DropdownMenuItem>
            {entry.restart_available && entry.campaign_status === "active" && (
              <DropdownMenuItem onSelect={onRestart}>Restart at opening choices</DropdownMenuItem>
            )}
            {entry.has_history && (
              <DropdownMenuItem onSelect={onHistory}>Past adventures</DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onDelete} className="text-destructive">
              Delete character
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}
