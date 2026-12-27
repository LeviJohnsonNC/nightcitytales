/** The card for one of the big jobs: what it is about now, where there is something to be
 * had, what they know, and who they have met. Every line is the engine's and all of it is
 * something the player has found out already (`storyCard`). */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Ready } from "@/engine/homeRoom";
import { FacePlate } from "@/features/cast/FacePlate";
import { useDrawnFace } from "@/features/play/people/drawnFace";
import { cn } from "@/lib/utils";
import { JobLabel, JobOver, JobReady, JobShell } from "./JobShell";
import type { storyCard } from "./lifeStory";

export type StoryOnScreen = NonNullable<ReturnType<typeof storyCard>>;
type Person = StoryOnScreen["people"][number];

/** How much of what they know is on the card before they ask for the rest. */
const NEWEST = 4;
const NOTICED = {
  some: "Somebody has noticed you asking.",
  "a lot": "A lot of people know what you are asking about.",
};

function Met({ person }: { person: Person }) {
  const { name, card, look, id, state } = person;
  const face = useDrawnFace(id, name, look);
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <FacePlate
        src={face}
        name={name}
        className={cn("size-12", state && "opacity-50 grayscale")}
      />
      <span className="min-w-0">
        <span className={cn("block font-bold leading-tight", state === "dead" && "line-through")}>
          {name}
        </span>
        <span className="block text-xs leading-snug text-muted-foreground">
          {state === "dead" ? "Dead." : state ? "Out of it." : card}
        </span>
      </span>
    </li>
  );
}

/** Who is with them, or who might be. */
function Along({
  story: { partner, couldAsk },
  faces,
  cash,
  busy,
  onAsk,
}: Pick<Parameters<typeof StoryCard>[0], "story" | "faces" | "cash" | "busy" | "onAsk">) {
  const [open, setOpen] = useState(false);
  if (partner)
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        <FacePlate src={faces(partner.id)} name={partner.name} className="size-12" />
        <span className="min-w-0">
          <JobLabel>With you</JobLabel>
          <span className="block font-bold leading-tight">{partner.name}</span>
          <span className="block text-xs text-muted-foreground">{partner.does}.</span>
        </span>
      </div>
    );
  if (!couldAsk.length) return null;
  return (
    <div>
      <Button
        size="sm"
        variant="outline"
        className="h-auto min-h-8 whitespace-normal py-1 text-left"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Bring somebody along
      </Button>
      {open && (
        <ul className="mt-2 divide-y divide-border/50">
          {couldAsk.map((who) => (
            <li key={who.id} className="flex items-center gap-2.5 py-2">
              <FacePlate src={faces(who.id)} name={who.name} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-tight">{who.name}</span>
                <span className="block text-xs text-muted-foreground">{who.does}.</span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                disabled={busy || who.asks > cash}
                aria-label={`Bring ${who.name}${who.asks ? ` for ${who.asks}eb` : ", who asks for nothing"}`}
                onClick={() => onAsk(who.id)}
              >
                {who.asks ? `${who.asks}eb` : "For nothing"}
              </Button>
            </li>
          ))}
          <li className="pt-2 text-xs text-muted-foreground">
            One person, until it is over. You say what they do in a fight, and they can be killed.
          </li>
        </ul>
      )}
    </div>
  );
}

export function StoryCard({
  story,
  ready,
  busy,
  faces,
  cash,
  onAsk,
  onTravel,
  onClose,
}: {
  story: StoryOnScreen;
  /** What they got ready at home and have not used. */
  ready?: Ready | null;
  busy: boolean;
  /** Somebody the player knows, as they are pictured everywhere else. */
  faces: (id: string) => string | null | undefined;
  cash: number;
  onAsk: (id: string) => void;
  onTravel: (placeKey: string) => void;
  onClose: () => void;
}) {
  const [all, setAll] = useState(false);
  if (story.over)
    return (
      <JobOver
        title={story.title}
        says={`${story.over.title}. ${story.over.says}`}
        button="See how it ends"
        busy={busy}
        onClose={onClose}
      />
    );
  const { knows, places, here, pointers, people, noticed } = story;
  const shown = all ? knows : knows.slice(0, NEWEST);
  return (
    <JobShell title={story.title} pays={story.pays} by={story.by}>
      <p className="font-bold">{story.goal}</p>
      {here.map((why) => (
        <p key={why} className="border-l-2 border-accent pl-3">
          <JobLabel>You are here</JobLabel>
          <span className="block">{why}</span>
        </p>
      ))}
      {places.length > 0 && (
        <div>
          <JobLabel>Where to look</JobLabel>
          <ul className="mt-1 divide-y divide-border/50">
            {places.map((place) => (
              <li
                key={place.placeKey}
                className="flex items-center justify-between gap-3 py-2 first:pt-1"
              >
                <span className="min-w-0">
                  <span className="block font-bold">{place.name}</span>
                  <span className="block text-muted-foreground">{place.detail}</span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  disabled={busy}
                  aria-label={`Go to ${place.name}, ${place.minutes} minutes`}
                  onClick={() => onTravel(place.placeKey)}
                >
                  Go · {place.minutes} min
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pointers.map((hint) => (
        <p key={hint} className="text-accent">
          {hint}
        </p>
      ))}
      <Along {...{ story, faces, cash, busy, onAsk }} />
      {ready && <JobReady ready={ready} />}
      {knows.length > 0 && (
        <div>
          <JobLabel>What you know</JobLabel>
          <ul className="mt-1 list-disc space-y-1.5 pl-4 marker:text-neon-pink">
            {shown.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {knows.length > NEWEST && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-1 h-7 px-2 text-xs"
              aria-expanded={all}
              onClick={() => setAll(!all)}
            >
              {all ? "Show less" : `Everything you know (${knows.length})`}
            </Button>
          )}
        </div>
      )}
      {people.length > 0 && (
        <div>
          <JobLabel>Who you have met</JobLabel>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2">
            {people.map((person) => (
              <Met key={person.id} person={person} />
            ))}
          </ul>
        </div>
      )}
      {noticed && <p className="text-xs text-amber-400">{NOTICED[noticed]}</p>}
    </JobShell>
  );
}
