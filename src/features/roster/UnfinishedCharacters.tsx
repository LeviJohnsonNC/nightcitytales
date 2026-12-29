import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Trash2, UserRound } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import rolesData from "@/data/rules/roles.json";
import type { ChargenState } from "@/features/chargen/store";
import { SCENES } from "@/features/creator/scenes";
import { deleteDraft, listDrafts, type ChargenDraft } from "@/lib/backend";

const ROLE_NAMES = rolesData.roles as unknown as Record<string, { name: string }>;
const DRAFTS = ["chargen-drafts"];

/**
 * Everybody begun and never finished. New Character always starts somebody new, so this is the
 * only way back to any of them, and where one that is not wanted is thrown away.
 */
export function UnfinishedCharacters() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: DRAFTS, queryFn: listDrafts });
  const forget = useMutation({
    mutationFn: deleteDraft,
    onSettled: () => queryClient.invalidateQueries({ queryKey: DRAFTS }),
  });
  if (!data?.length) return null;
  return (
    <div className="grid gap-2.5">
      {forget.isError && (
        <p role="alert" className="text-sm text-destructive">
          That one wouldn&apos;t go. Try again.
        </p>
      )}
      {data.map((draft) => (
        <Unfinished
          key={draft.id}
          draft={draft}
          busy={forget.isPending}
          onForget={() => forget.mutate(draft.id)}
        />
      ))}
    </div>
  );
}

/** The unfinished dossier strip: narrow, smoked, and deliberately unresolved. */
function Unfinished(props: { draft: ChargenDraft; busy: boolean; onForget: () => void }) {
  const { draft, busy, onForget } = props;
  const state = (draft.state ?? {}) as Partial<ChargenState>;
  const scene = SCENES.find((s) => s.id === state.page);
  const roleName = state.roleId ? (ROLE_NAMES[state.roleId]?.name ?? state.roleId) : null;
  const called = state.handle?.trim() || state.name?.trim();
  const them = called || "this one";

  return (
    <section
      className="relative flex animate-[fade-in_.5s_both] items-center gap-3 overflow-hidden border border-hairline/70 bg-[linear-gradient(90deg,color-mix(in_oklab,var(--color-surface)_70%,transparent),color-mix(in_oklab,var(--color-ground)_86%,transparent))] px-4 py-3 backdrop-blur-md motion-reduce:animate-none sm:gap-4"
      style={{ animationDelay: "60ms" }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[linear-gradient(180deg,transparent,var(--color-neon-purple),transparent)]"
      />
      <div className="relative flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden bg-surface-raised/40">
        <UserRound className="h-7 w-7 text-text-dim/50" aria-hidden />
        <span
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,color-mix(in_oklab,var(--color-ground)_92%,transparent))]"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-mono text-[9px] uppercase tracking-[0.34em] text-accent">Unfinished</p>
        <p className="truncate font-display text-base font-bold text-text">
          {called || "Nobody yet"}
        </p>
        <p className="truncate font-mono text-[10px] uppercase tracking-[0.18em] text-text-dim">
          {[roleName, scene?.name].filter(Boolean).join(" · ")}
        </p>
      </div>

      <AlertDialog>
        <AlertDialogTrigger
          disabled={busy}
          aria-label={`Throw away ${them}`}
          className="grid size-11 shrink-0 place-items-center text-text-dim transition-colors hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <Trash2 className="size-4" aria-hidden />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Throw away {them}?</AlertDialogTitle>
            <AlertDialogDescription>
              Everything you&apos;ve said about them so far goes with them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep them</AlertDialogCancel>
            <AlertDialogAction onClick={onForget}>Throw away</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Link
        to="/create"
        search={{ draft: draft.id }}
        aria-label={`Finish ${them}`}
        className="grid min-h-11 shrink-0 place-items-center border border-accent/60 px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-accent transition-colors hover:bg-accent/15 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Finish
      </Link>
    </section>
  );
}
