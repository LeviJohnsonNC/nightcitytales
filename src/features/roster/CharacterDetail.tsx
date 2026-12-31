import { useMemo, useState } from "react";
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
import { PrintSheet } from "./sheet/PrintSheet";
import { Identity } from "./sheet/Identity";
import { livingSheet, type SheetFile } from "./sheet/living";
import { readAdventure } from "./sheet/readAdventure";
import { downloadCharacterJson } from "@/features/chargen/characterExport";
import { getCharacter, saveCharacterLikeness } from "@/lib/backend";
import { startOrResumeAdventure } from "@/features/play/startAdventure";
import { useOpenAsDraft } from "./RosterList";
import { savedSheet } from "./sheet/saved";
import { SheetTabs } from "./sheet/SheetTabs";
import "./sheet/sheet.css";

export function CharacterDetail({ id, userId }: { id: string; userId: string }) {
  const { data, isPending, error } = useQuery({
    queryKey: ["character", id],
    queryFn: () => getCharacter(id),
  });
  const run = useQuery({
    queryKey: ["character", id, "adventure"],
    queryFn: () => readAdventure(id),
    retry: false,
  });
  const [savedOnly, setSavedOnly] = useState<string>();
  const cache = useQueryClient();
  const edit = useOpenAsDraft(userId);
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: () => {
      if (!data) throw new Error("Character not loaded.");
      if (run.data) return Promise.resolve(run.data.campaign.id);
      return startOrResumeAdventure(data.character);
    },
    onSuccess: (campaignId) => navigate({ to: "/play/$id", params: { id: campaignId } }),
  });
  const saved = useMemo(() => data && savedSheet(data), [data]);
  const active = run.data;
  const file = useMemo<SheetFile | null | undefined>(
    () => (saved && active && savedOnly !== id ? livingSheet(saved, active) : saved),
    [saved, active, savedOnly, id],
  );
  const back = (
    <Link className="cs-back" to="/roster">
      <ArrowLeft aria-hidden />
      Roster
    </Link>
  );
  if (!data || !file || !saved || error || run.isPending) {
    return (
      <div className="cs-message">
        {back}
        <p role={isPending || run.isPending ? "status" : "alert"}>
          {isPending || run.isPending
            ? "Loading character…"
            : (error?.message ?? "That character no longer exists.")}
        </p>
      </div>
    );
  }
  const {
    model,
    build: { name },
  } = file;
  const busy = start.isPending || edit.isPending;
  return (
    <>
      <div className="cs no-print">
        <Identity
          file={file}
          back={back}
          {...(active && { switchView: () => setSavedOnly(file.live ? id : undefined) })}
          status={
            run.isError ? (
              <p role="alert">
                {active
                  ? "Adventure refresh failed."
                  : "Adventure unavailable. Showing saved character."}{" "}
                <button type="button" className="cs-retry" onClick={() => void run.refetch()}>
                  Retry
                </button>
              </p>
            ) : undefined
          }
          actions={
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
          }
        >
          <div className="cs-play">
            <button
              type="button"
              onClick={() => start.mutate()}
              disabled={busy}
              className="cs-start"
            >
              <span>{start.isPending ? "Opening…" : active ? "Continue" : "Start Adventure"}</span>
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
                <DropdownMenuItem
                  onSelect={() => downloadCharacterJson(saved.state, saved.build, saved.sheet)}
                >
                  <Download aria-hidden />
                  {active ? "Export saved character JSON" : "Export JSON"}
                </DropdownMenuItem>
                <p>
                  {active && "Copies and JSON use the saved character. "}Appearance changes this
                  character in every adventure. Make them over opens a new draft and keeps the
                  original.
                </p>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {edit.isPending && <p role="status">Opening a copy…</p>}
          {(start.error || edit.error) && (
            <p role="alert">{(start.error ?? edit.error)?.message}</p>
          )}
        </Identity>

        <SheetTabs key={file.live?.campaign.id ?? id} file={file} userId={userId} />
      </div>
      <PrintSheet file={file} />
    </>
  );
}
