/** The scene and the strip under their face, each on whatever is loaded where they stand. */
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import type { CampaignEvent, FullCharacter } from "@/lib/backend";
import { CardMark } from "./CardFace";
import { ClimbView } from "./ClimbView";
import { howFar } from "./climbWords";
import { useClimbing, type ClimbingNow } from "./useClimbing";

type Of = {
  campaign: { id: string };
  character: FullCharacter;
  events: readonly CampaignEvent[];
};

function useTheirPicture({ character }: FullCharacter): string | null {
  const painted = usePortraitUrl(character.portrait_path ?? null);
  const preset = character.portrait_id ? portraitById(character.portrait_id) : undefined;
  return painted ?? (preset ? portraitArt(preset).src : null) ?? null;
}

function Trouble({ now }: { now: ClimbingNow }) {
  if (!now.error) return <p className="climb-wait">Working out what that was worth…</p>;
  return (
    <p role="alert" className="climb-wait">
      What that was worth couldn't be written down. Nothing is lost.{" "}
      <button type="button" className="underline" onClick={now.retry}>
        Try again
      </button>
    </p>
  );
}

/** After a job. Nothing in it has to be pressed before they can leave. */
export function ClimbScene({ bundle, fold = false }: { bundle: Of; fold?: boolean }) {
  const now = useClimbing(bundle.campaign.id, bundle.events);
  const portrait = useTheirPicture(bundle.character);
  if (!now.climbing) return <Trouble now={now} />;
  const view = (
    <ClimbView
      climbing={now.climbing}
      portrait={portrait}
      busy={now.busy}
      error={now.error}
      onTake={now.take}
    />
  );
  if (!fold) return view;
  const { last, hand, climb } = now.climbing;
  return (
    <details className="after-panel">
      <summary>
        <span>
          Rank {climb.rank} {hand.owed.length > 0 && <strong> · Pick a card</strong>}
        </span>
        {last && <span>+{last.ip} IP</span>}
      </summary>
      <p>You can also choose cards from your character in Life.</p>
      {view}
    </details>
  );
}

/** Under their own face in Life: how far the next Rank is and what it would bring. */
export function ClimbStrip({ bundle }: { bundle: Of }) {
  const now = useClimbing(bundle.campaign.id, bundle.events);
  const portrait = useTheirPicture(bundle.character);
  const [open, setOpen] = useState(false);
  const { climbing } = now;
  if (!climbing) return null;
  const { climb, hand } = climbing;
  const owed = hand.owed.length;
  const share = climb.next
    ? (climb.points - climb.next.from) / (climb.next.at - climb.next.from)
    : 1;
  return (
    <>
      <button
        type="button"
        className="climb-strip"
        data-owed={owed > 0 || undefined}
        onClick={() => setOpen(true)}
      >
        <span className="climb-strip-top">
          <b>
            {owed
              ? owed === 1
                ? "A card to pick"
                : `${owed} cards to pick`
              : `Rank ${climb.rank}`}
          </b>
          {!owed && climb.next && <span>Rank {climb.next.rank}</span>}
        </span>
        {!owed && (
          <span className="climb-strip-bar" aria-hidden>
            <i style={{ width: `${Math.round(share * 100)}%` }} />
          </span>
        )}
        {!owed && hand.next && (
          <span className="climb-strip-cards">
            {hand.next.cards.map((card, i) => (
              <span key={card.id}>
                <CardMark id={card.id} />
                {card.name}
                {i === 0 && <span className="sr-only"> or </span>}
              </span>
            ))}
          </span>
        )}
        <span className="climb-strip-far">
          {owed ? "Two on the table. You take one." : howFar(climb)}
        </span>
        <ChevronRight aria-hidden className="climb-strip-more" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="climb-dialog">
          <DialogTitle className="sr-only">Getting better</DialogTitle>
          <DialogDescription className="sr-only">
            What you have, what you can pick now and what comes next.
          </DialogDescription>
          <ClimbView
            climbing={climbing}
            portrait={portrait}
            busy={now.busy}
            error={now.error}
            onTake={now.take}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
