import { dispatchDebrief, type PersistentScene, type SceneFacts } from "@/engine";
import { dispositionLabel } from "@/features/play/combatDisposition";

/** The same public relationships the composer uses, before anybody moves. */
export function AdventureBrief({ facts }: { facts: SceneFacts }) {
  const labels = new Map([
    ...facts.entities.map(({ id, name }) => [id, name] as const),
    ...[...facts.objects, ...facts.entrances].map(({ id, label }) => [id, label] as const),
  ]);
  return (
    <section
      aria-label="Scene briefing"
      className="rounded border border-accent/40 bg-background/80 p-3 text-sm"
    >
      <h2 className="font-semibold text-accent">{facts.label ?? "On site"}</h2>
      <p className="mt-1 leading-relaxed">
        {facts.entities.map(({ id, name }) => {
          const link = facts.relationships.find((r) => r.entity === id);
          if (!link) return <span key={id}>{name} is also here. </span>;
          const relation = { guards: "guards", works_at: "works at", near: "is near" }[
            link.relation
          ];
          const article = facts.entities.some((e) => e.id === link.target) ? "" : "the ";
          return (
            <span key={id}>
              {name} {relation} {article}
              <strong>{labels.get(link.target)}</strong>.{" "}
            </span>
          );
        })}
      </p>
    </section>
  );
}

/** Keep the historical result separate from who is at the location today. */
export function AdventureReport({ saved }: { saved: PersistentScene }) {
  const recap = saved.aftermath;
  const facts = saved.scene.context?.facts;
  if (!recap || !facts) return null;
  const cast = recap.actors.filter((actor) => facts.entities.some((e) => e.id === actor.entityId));
  const damage = recap.objects.filter((piece) => piece.hp < piece.hpMax);
  const landmarks = [...facts.objects, ...facts.entrances].map((f) => f.label);
  const dispatch = dispatchDebrief(recap.evidence, recap.actors);
  return (
    <section
      aria-label="Fight aftermath"
      className="rounded border border-border bg-background/80 p-3 text-sm [overflow-wrap:anywhere]"
    >
      <h2 className="font-semibold">{recap.title} · Fight over</h2>
      {landmarks.length > 0 && <p className="text-muted-foreground">{landmarks.join(" · ")}</p>}
      {recap.rescue && (
        <div className="mt-2 text-sm">
          <strong className="text-accent">
            {recap.rescue.leftVia ? "Left via " + recap.rescue.leftVia : "Rescue ended"}
          </strong>
          {recap.rescue.crew.map((c) => (
            <p key={c.id}>
              {c.name} ·{" "}
              {c.safe
                ? "Safe via " + c.safe.via + " · Round " + c.safe.round
                : "Did not reach a pickup"}
            </p>
          ))}
        </div>
      )}
      {dispatch && (
        <div className="mt-2 space-y-1">
          <p className="font-medium text-accent">{dispatch.headline}</p>
          {dispatch.highlight && (
            <p>
              Round {dispatch.highlight.round} action · {dispatch.highlight.text}
            </p>
          )}
          {recap.evidence?.doorClosed && (
            <p className="text-muted-foreground">Security door left closed</p>
          )}
        </div>
      )}
      {recap.evidence && !dispatch && (
        <p className="mt-2 text-accent">
          {recap.evidence.takenRound
            ? `Signed file secured in round ${recap.evidence.takenRound}`
            : "File left at the desk during combat"}
          {recap.evidence.leftVia && ` · Escaped via ${recap.evidence.leftVia}`}
          {recap.evidence.doorClosed && " · Security door left closed"}
        </p>
      )}
      {(cast.length > 0 || damage.length > 0) && (
        <details className="mt-1">
          <summary className="cursor-pointer text-accent">When the fight ended</summary>
          <ul>
            {dispatch?.moments
              .filter((line) => line !== dispatch.highlight)
              .map((line) => (
                <li key={line.move}>
                  Round {line.round} action · {line.text}
                </li>
              ))}
            {cast
              .filter(
                (actor) => actor.entityId !== "dispatcher" || !recap.evidence?.dispatch?.escaped,
              )
              .filter((actor) => !recap.rescue?.crew.some((c) => c.id === actor.entityId && c.safe))
              .map((actor) => (
                <li key={actor.entityId}>
                  {actor.name} ·{" "}
                  {actor.entityId === dispatch?.stoodDown && actor.disposition === "withdrawn"
                    ? "Stood down"
                    : dispositionLabel(actor.disposition)}
                  {actor.disposition === "present" && ` · ${actor.hp} HP`}
                </li>
              ))}
            {damage.map((piece, index) => (
              <li key={index}>
                {piece.name} ·{" "}
                {piece.destroyed ? "Destroyed" : `Damaged · ${piece.hp}/${piece.hpMax} HP`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
