/**
 * Where the player and somebody who could come to trust them stand: what they have been
 * through, what that person does for them and one thing that would bring them closer. And the
 * card under the scene where that person first showed it. Presentation only: every line is the
 * engine's (`friendOps.ts`).
 */
import { fateSays } from "@/engine";
import { readGrewCloser } from "@/engine/ledger";
import { npcArtwork, findNpc } from "@/features/cast/npcDirectory";
import { Button } from "@/components/ui/button";
import type { CampaignEvent } from "@/lib/backend";
import { cn } from "@/lib/utils";
import type { FeudPage } from "@/features/campaign/feud";
import type { FriendPage } from "./friendOps";
import type { Asking, HudPerson } from "./hud/PeopleStrip";

const KICKER = "font-mono text-[11px] uppercase tracking-[0.18em] text-text-dim";

export function FriendSection({ page, asking }: { page: FriendPage; asking?: Asking | undefined }) {
  const { been, offer, hint, now, stays, knows, heard } = page;
  const said = asking?.said?.key === page.key ? asking.said : null;
  return (
    <div className="space-y-4 pt-3">
      <p className={cn("text-base font-bold", page.trusts ? "text-accent" : "text-foreground")}>
        {page.step}
      </p>
      {now && (
        <p
          className={cn(
            "border-l-2 px-3 py-2 text-sm",
            now.bad ? "border-ember bg-ember/10" : "border-accent bg-accent/5",
          )}
        >
          {now.says}
        </p>
      )}
      {stays && <p className="border-l-2 border-accent bg-accent/5 px-3 py-2 text-sm">{stays}</p>}
      {been.length > 0 && (
        <div className="space-y-1.5">
          <p className={KICKER}>What you've been through</p>
          <ul className="space-y-1.5">
            {been.map(({ says, day }) => (
              <li key={says} className="flex items-baseline justify-between gap-3 text-sm">
                <span>{says}</span>
                <span className="num shrink-0 text-xs text-muted-foreground">Day {day}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {(knows.length > 0 || heard) && (
        <div className="space-y-1.5">
          <p className={KICKER}>Who else they know</p>
          <ul className="space-y-1.5">
            {knows.map(({ who, says, bad, hint: put }) => (
              <li key={who} className="text-sm">
                <span className={cn(bad && "text-ember")}>{says}</span>
                {put && <span className="block text-muted-foreground">{put}</span>}
              </li>
            ))}
            {heard && (
              <li className="flex items-baseline justify-between gap-3 text-sm">
                <span>{heard.says}</span>
                <span className="num shrink-0 text-xs text-muted-foreground">Day {heard.day}</span>
              </li>
            )}
          </ul>
        </div>
      )}
      {offer && (
        <div className="space-y-2 border-l-2 border-accent bg-accent/5 px-3 py-3">
          <p className={KICKER}>Once a week</p>
          <p className="text-sm">{offer.says}</p>
          <Button
            size="sm"
            className="min-h-11"
            disabled={!asking || asking.busy || !!offer.reason}
            onClick={() => asking?.onAsk(page.key)}
          >
            {offer.name}
          </Button>
          {offer.reason && !said && <p className="text-sm text-muted-foreground">{offer.reason}</p>}
          {said && (
            <p role="status" className={cn("text-sm", said.ok ? "text-accent" : "text-ember")}>
              {said.text}
            </p>
          )}
        </div>
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Whoever wants the player dead: how that stands, and everything that has come of it. */
export function EnemySection({ page }: { page: FeudPage }) {
  const { coming, met, mark } = page;
  return (
    <div className="space-y-4 pt-3">
      <p className={cn("text-base font-bold", page.open ? "text-ember" : "text-foreground")}>
        {page.says}
      </p>
      {coming && (
        <div className="space-y-2 border-l-2 border-ember bg-ember/10 px-3 py-3 text-sm">
          <p>{coming.says}</p>
          <Knows of={coming} />
        </div>
      )}
      {met.length > 0 && (
        <div className="space-y-1.5">
          <p className={KICKER}>What has come of it</p>
          <ul className="space-y-1.5">
            {met.map(({ says, day }) => (
              <li
                key={`${day}:${says}`}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span>{says}</span>
                <span className="num shrink-0 text-xs text-muted-foreground">Day {day}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {mark && <p className="text-sm text-muted-foreground">{mark}</p>}
    </div>
  );
}
/** What they have worked out about how the player fights, and what would beat it. */
const Knows = ({ of }: { of: { knows?: string; beats?: string } }) => (
  <>
    {of.knows && <p>{of.knows}</p>}
    {of.beats && <p className="font-semibold">{of.beats}</p>}
  </>
);

/** Whoever it was is on the floor in front of them, and nobody else gets to say. */
export function FateCard({
  name,
  busy,
  onChoose,
}: {
  name: string;
  busy: boolean;
  onChoose: (kill: boolean) => void;
}) {
  const says = fateSays(name);
  const npc = findNpc(name);
  return (
    <section className="life-check life-fate" aria-labelledby="life-fate">
      <div className="life-fate-who">
        {npc && <img {...npcArtwork(npc)} sizes="120px" alt="" />}
        <div>
          <h2 id="life-fate">{says.title}</h2>
          <p>{says.says}</p>
        </div>
      </div>
      <div className="life-fate-choices">
        <Button variant="destructive" disabled={busy} onClick={() => onChoose(true)}>
          {says.kill}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => onChoose(false)}>
          {says.live}
        </Button>
      </div>
    </section>
  );
}

/** Somebody who trusted the player and is about done with them, or somebody on their way to do
 * them harm: there until it is answered. */
export function WarnedCard({
  of,
}: {
  of: { key: string; name: string; title: string; says: string; knows?: string; beats?: string };
}) {
  const npc = findNpc(of.name);
  return (
    <aside className="life-trust" data-bad aria-label={of.title}>
      {npc && <img {...npcArtwork(npc)} sizes="72px" alt="" />}
      <div>
        <p className="life-trust-says">{of.title}</p>
        <p>{of.says}</p>
        <Knows of={of} />
      </div>
    </aside>
  );
}

/** Under the scene it happened in, and gone with the next one. */
export function TrustCard({
  events,
  after,
  people,
}: {
  events: readonly CampaignEvent[];
  after: number | undefined;
  people: readonly HudPerson[];
}) {
  const row =
    after === undefined
      ? undefined
      : events.find((e) => {
          const grew = e.seq > after && e.type === "grew_closer" ? readGrewCloser(e.data) : null;
          return !!grew && "shown" in grew;
        });
  const grew = row && readGrewCloser(row.data);
  const who = grew?.who;
  const step = grew && "shown" in grew ? grew.shown : null;
  const person = people.find((p) => p.key === who);
  if (!row || !person) return null;
  const npc = findNpc(person.name);
  const offer = person.page?.offer;
  return (
    <aside className="life-trust" aria-label={row.summary ?? undefined}>
      {npc && <img {...npcArtwork(npc)} sizes="72px" alt="" />}
      <div>
        <p className="life-trust-says">{row.summary}</p>
        {step === "family" ? (
          person.page?.stays && <p>{person.page.stays}</p>
        ) : step === "bleed" ? (
          <p>If it comes to a fight with them beside you, the two of you have one move together.</p>
        ) : (
          offer && <p>{offer.says} Once a week, from Contacts.</p>
        )}
      </div>
    </aside>
  );
}
