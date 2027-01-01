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
import type { firstCall, storyCard } from "./lifeStory";

export type StoryOnScreen = NonNullable<ReturnType<typeof storyCard>>;
type Person = StoryOnScreen["people"][number];

/** How much of what they know is on the card before they ask for the rest. */
const NEWEST = 4;

export function OpeningCaller({
  caller,
  known,
}: {
  caller: NonNullable<ReturnType<typeof firstCall>>;
  known?: string | null | undefined;
}) {
  const { name, look, id, asks } = caller;
  const drawn = useDrawnFace(id, name, look, !known);
  return (
    <div className="life-passage" role="status">
      <div className="job-speaker">
        <FacePlate src={known ?? drawn} name={name} className="size-12" />
        <span>
          <strong>{name}</strong>Voice message
        </span>
      </div>
      {caller.memory && <p className="text-sm text-muted-foreground">{caller.memory}</p>}
      <p className="life-prose life-dialogue">“{asks}”</p>
    </div>
  );
}

function Met({
  person,
  known,
  open,
}: {
  person: Person;
  known: string | null | undefined;
  open: boolean;
}) {
  const { name, card, look, id, state } = person;
  const face = useDrawnFace(id, name, look, open && !known);
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <FacePlate
        src={known ?? face}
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

function OtherWays({
  ways,
  busy,
  onDraft,
}: {
  ways: StoryOnScreen["ways"];
  busy: boolean;
  onDraft: (words: string) => void;
}) {
  const choices = ways.map((way) => (
    <button
      type="button"
      key={way.words}
      className="job-go"
      disabled={busy}
      onClick={() => onDraft(way.words)}
    >
      <span>
        {way.reason} <span className="underline underline-offset-2">Draft a reply</span>
      </span>
    </button>
  ));
  return ways.length === 1 ? (
    choices[0]
  ) : (
    <details className="job-ways">
      <summary className="cursor-pointer py-3 text-sm text-accent underline underline-offset-2">
        {ways.length} other approaches
      </summary>
      {choices}
    </details>
  );
}

export function StoryCard({
  story,
  ready,
  busy,
  holding = false,
  faces,
  cash,
  onAsk,
  onTravel,
  onClose,
  onDecide,
  onDraft,
}: {
  story: StoryOnScreen;
  /** What they got ready at home and have not used. */
  ready?: Ready | null;
  holding?: boolean;
  busy: boolean;
  /** Somebody the player knows, as they are pictured everywhere else. */
  faces: (id: string) => string | null | undefined;
  cash: number;
  onAsk: (id: string) => void;
  onTravel: (placeKey: string) => void;
  onClose: () => void;
  onDraft?: (text: string) => void;
  onDecide?: (choice: "leave" | "deliver") => void;
}) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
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
  const { knows, places, here, pointers, people, warning } = story;
  const shown = all ? knows : knows.slice(0, NEWEST);
  return (
    <JobShell
      {...story}
      onFile={setOpen}
      busy={busy}
      holding={holding}
      onLeave={onDecide && (() => onDecide("leave"))}
      onTravel={onTravel}
      destinations={places}
      action={
        onDraft && story.ways?.length ? (
          <OtherWays ways={story.ways} busy={busy} onDraft={onDraft} />
        ) : onDraft && story.offers?.length ? (
          <details className="job-ways">
            <summary className="cursor-pointer py-3 text-sm text-accent underline underline-offset-2">
              {story.offers[0]!.question}
            </summary>
            <p className="text-sm">{story.offers[0]!.scene}</p>
            {story.offers.map(({ words, terms }) => (
              <button
                type="button"
                key={words}
                className="job-go"
                disabled={busy}
                onClick={() => onDraft(words)}
              >
                <span>
                  <strong className="block">{words}</strong>
                  {terms} <span className="underline underline-offset-2">Draft a reply</span>
                </span>
              </button>
            ))}
            <p className="text-sm text-muted-foreground">
              You can leave it and follow your own lead.
            </p>
          </details>
        ) : undefined
      }
    >
      {story.goal !== story.objective && <p className="font-bold">{story.goal}</p>}
      {here.map((why) => (
        <p key={why} className="border-l-2 border-accent pl-3">
          <JobLabel>You are here</JobLabel>
          <span className="block">{why}</span>
        </p>
      ))}
      {story.terms.length > 0 && (
        <div>
          <JobLabel>Before you took the job</JobLabel>
          {story.terms.map((fact) => (
            <p key={fact}>{fact}</p>
          ))}
        </div>
      )}
      {pointers.map((hint) => (
        <p key={hint} className="text-accent">
          {hint}
        </p>
      ))}
      <Along {...{ story, faces, cash, busy: busy || holding, onAsk }} />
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
              <Met key={person.id} person={person} known={faces(person.id)} open={open} />
            ))}
          </ul>
        </div>
      )}
      {warning && <p className="text-xs text-amber-400">{warning}</p>}
    </JobShell>
  );
}
