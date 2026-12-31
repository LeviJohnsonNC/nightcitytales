import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Copy, Download, Ellipsis, Printer, ScanFace } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AppearanceButton } from "@/features/likeness/AppearanceButton";
import { CharacterSheet } from "@/features/chargen/CharacterSheet";
import { RoleAbilityTrigger } from "@/features/chargen/RoleAbilityModal";
import { ROLE_ICON } from "@/features/skirmish/skirmishIcons";
import { downloadCharacterJson } from "@/features/chargen/characterExport";
import { getCharacter, saveCharacterLikeness } from "@/lib/backend";
import { startOrResumeAdventure } from "@/features/play/startAdventure";
import { useOpenAsDraft } from "./RosterList";
import { RosterPortrait } from "./RosterPortrait";
import { savedSheet } from "./sheet/saved";
import { SheetTabs } from "./sheet/SheetTabs";
import "./sheet/sheet.css";

export function CharacterDetail({ id, userId }: { id: string; userId: string }) {
  const { data, isPending, error } = useQuery({
    queryKey: ["character", id],
    queryFn: () => getCharacter(id),
  });
  const cache = useQueryClient();
  const edit = useOpenAsDraft(userId);
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: () => {
      if (!data) throw new Error("Character not loaded.");
      return startOrResumeAdventure(data.character);
    },
    onSuccess: (campaignId) => navigate({ to: "/play/$id", params: { id: campaignId } }),
  });
  const file = useMemo(() => data && savedSheet(data), [data]);
  const back = (
    <Link className="cs-back" to="/roster">
      <ArrowLeft aria-hidden />
      Roster
    </Link>
  );
  if (!data || !file || error) {
    return (
      <div className="cs-message">
        {back}
        <p role={isPending ? "status" : "alert"}>
          {isPending
            ? "Loading character…"
            : (error?.message ?? "That character no longer exists.")}
        </p>
      </div>
    );
  }
  const { state, build, sheet, model, role } = file;
  const { name, handle, roleAbility } = build;
  const RoleIcon = ROLE_ICON[data.character.role as keyof typeof ROLE_ICON];
  const busy = start.isPending || edit.isPending;
  return (
    <>
      <div className="cs no-print">
        <header className="cs-identity">
          <div className="cs-photo">
            <RosterPortrait key={id} entry={data.character} hero />
          </div>
          <div className="cs-actions">
            {back}
            <AppearanceButton
              model={model}
              onSave={async (profile) => {
                await saveCharacterLikeness(id, data.lifepath, profile);
                await Promise.all([
                  cache.invalidateQueries({ queryKey: ["character", id] }),
                  ...["life", "play", "fight"].map((key) =>
                    cache.invalidateQueries({ queryKey: [key] }),
                  ),
                ]);
              }}
            />
          </div>
          <div className="cs-intro">
            {handle && handle !== name && <div className="cs-handle">“{handle}”</div>}
            <h1
              data-size={
                name.length > 15
                  ? "long"
                  : name.length > 8
                    ? "medium"
                    : name.length > 5
                      ? "short"
                      : undefined
              }
            >
              {name}
            </h1>
            <RoleAbilityTrigger roleId={build.roleId} className="cs-role">
              <span>
                {RoleIcon && <RoleIcon aria-hidden />}
                {role}
              </span>
              {roleAbility && (
                <>
                  <i aria-hidden>/</i>
                  <b>
                    {roleAbility.name} &nbsp; Rank {roleAbility.rank}
                  </b>
                </>
              )}
            </RoleAbilityTrigger>
            <div className="cs-play">
              <button
                type="button"
                onClick={() => start.mutate()}
                disabled={busy}
                className="cs-start"
              >
                <span>{start.isPending ? "Starting…" : "Start Adventure"}</span>
                <ArrowRight aria-hidden />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="cs-more"
                  aria-label={`More actions for ${name}`}
                  disabled={busy}
                >
                  <Ellipsis aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="cs-menu" align="end" side="top">
                  <DropdownMenuItem onSelect={() => edit.mutate({ id })}>
                    <ScanFace aria-hidden />
                    Make them over
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => edit.mutate({ id, name: `${name} (copy)` })}>
                    <Copy aria-hidden />
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => window.print()}>
                    <Printer aria-hidden />
                    Print
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => downloadCharacterJson(state, build, sheet)}>
                    <Download aria-hidden />
                    Export JSON
                  </DropdownMenuItem>
                  <p>
                    Appearance changes this character in every adventure. Make them over opens a new
                    draft and keeps the original.
                  </p>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {edit.isPending && <p role="status">Opening a copy…</p>}
            {(start.error || edit.error) && (
              <p role="alert">{(start.error ?? edit.error)?.message}</p>
            )}
          </div>
        </header>

        <SheetTabs file={file} userId={userId} />
      </div>
      <div className="cs-print">
        <CharacterSheet
          state={state}
          build={build}
          sheet={sheet}
          improvementPoints={file.ip}
          cashOnHand={file.cash}
        />
      </div>
    </>
  );
}
