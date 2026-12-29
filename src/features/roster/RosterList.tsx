import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { draftPayload } from "@/features/chargen/store";
import {
  deleteCharacter,
  getCharacter,
  getCharacterHome,
  listRoster,
  restartAdventureAtOpening,
  saveDraft,
  type Json,
  type RosterEntry,
} from "@/lib/backend";
import { startingHome } from "@/features/campaign/newCampaign";
import { disarmDescent } from "@/features/opening/descent/descentClock";
import { AdventureHistory } from "./AdventureHistory";
import { ROSTER_RECAP_EVENTS } from "./rosterActivity";
import { draftStateFromCharacter } from "./characterState";
import { startOrResumeAdventure } from "@/features/play/startAdventure";
import { CharacterCard } from "./CharacterCard";
import { UnfinishedCharacters } from "./UnfinishedCharacters";

/** Opens the creator on a draft made from an existing character. */
export function useOpenAsDraft(userId: string) {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name?: string }) => {
      const full = await getCharacter(id);
      if (!full) throw new Error("That character no longer exists.");
      const state = draftStateFromCharacter(full, name);
      return (await saveDraft(userId, draftPayload(state) as unknown as Json)).id;
    },
    onSuccess: (draft) => navigate({ to: "/create", search: { draft } }),
  });
}

function EmptyRoster() {
  return (
    <section className="space-y-4 border border-hairline/70 bg-surface/50 p-6 backdrop-blur-md">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">No edgerunners yet</h2>
        <p className="mt-1 max-w-prose text-sm text-text-muted">
          Sit down across from a fixer and tell them who you are. You can pick everything yourself
          or let the dice pick it, and you can leave halfway and come back.
        </p>
      </div>
      <Button asChild>
        <Link to="/create">Create your first character</Link>
      </Button>
    </section>
  );
}

export function RosterList({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [pendingDelete, setPendingDelete] = useState<RosterEntry | null>(null);
  const [pendingRestart, setPendingRestart] = useState<RosterEntry | null>(null);
  const [history, setHistory] = useState<RosterEntry | null>(null);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["roster", userId],
    queryFn: () => listRoster(ROSTER_RECAP_EVENTS),
  });

  const start = useMutation({
    mutationFn: (entry: RosterEntry) =>
      startOrResumeAdventure({ id: entry.character_id, name: entry.name, handle: entry.handle }),
    onSuccess: (campaignId) => navigate({ to: "/play/$id", params: { id: campaignId } }),
  });

  const restart = useMutation({
    mutationFn: async (entry: RosterEntry) => {
      if (!entry.campaign_id) throw new Error("This character has no active adventure.");
      const home = await getCharacterHome(entry.character_id);
      if (!home.readable) throw new Error("Your saved home could not be read. Try again.");
      return restartAdventureAtOpening(
        entry.character_id,
        entry.campaign_id,
        startingHome(home.placeKey),
      );
    },
    onSuccess: async (campaignId, entry) => {
      disarmDescent();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["roster"] }),
        queryClient.invalidateQueries({ queryKey: ["campaign-phase", entry.campaign_id] }),
        queryClient.invalidateQueries({ queryKey: ["campaign-phase", campaignId] }),
      ]);
      setPendingRestart(null);
      await navigate({ to: "/play/$id", params: { id: campaignId } });
    },
  });

  const remove = useMutation({
    mutationFn: deleteCharacter,
    onSuccess: () => {
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["roster"] });
    },
  });

  return (
    <div className="space-y-4">
      {remove.error && (
        <p role="alert" className="text-sm text-destructive">
          {remove.error.message}
        </p>
      )}
      {start.error && (
        <p role="alert" className="text-sm text-destructive">
          {start.error.message}
        </p>
      )}

      {isPending ? (
        <p role="status" className="text-sm text-text-muted">
          Loading roster…
        </p>
      ) : null}
      {error && !data ? (
        <div className="space-y-2 rounded-sm border border-hairline bg-surface p-4">
          <p role="alert" className="text-sm text-text">
            Couldn’t load your roster. Try again.
          </p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {data?.length === 0 && <EmptyRoster />}
      {data && data.length > 0 && (
        <div className="grid gap-2.5">
          {data.map((entry) => (
            <CharacterCard
              key={entry.character_id}
              entry={entry}
              onStart={() => start.mutate(entry)}
              busy={start.isPending || restart.isPending || remove.isPending}
              starting={start.isPending && start.variables?.character_id === entry.character_id}
              onRestart={() => {
                restart.reset();
                setPendingRestart(entry);
              }}
              onHistory={() => setHistory(entry)}
              onDelete={() => {
                remove.reset();
                setPendingDelete(entry);
              }}
            />
          ))}
        </div>
      )}
      <UnfinishedCharacters />

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {pendingDelete?.name}&apos;s character sheet and every
              adventure.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep character</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => pendingDelete && remove.mutate(pendingDelete.character_id)}
              disabled={remove.isPending}
            >
              Delete character
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingRestart !== null}
        onOpenChange={(open) => {
          if (!open && !restart.isPending) setPendingRestart(null);
        }}
      >
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (restart.isPending) event.preventDefault();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Restart {pendingRestart?.name}&apos;s adventure?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll go straight to the four opening choices. If you&apos;ve already started
              playing, that run moves to Past adventures and your first night starts from your saved
              character sheet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {restart.error && (
            <p role="alert" className="text-sm text-destructive">
              {restart.error.message}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restart.isPending}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              disabled={restart.isPending}
              onClick={() => pendingRestart && restart.mutate(pendingRestart)}
            >
              {restart.isPending ? "Opening choices…" : "Restart at opening choices"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AdventureHistory entry={history} onClose={() => setHistory(null)} />
    </div>
  );
}
