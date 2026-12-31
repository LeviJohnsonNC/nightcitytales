/** The scene after a job, over their own picture: what they did, the bar filling, what the Rank
 * brings and the two cards. The same thing opens from under their face in Life, so closing the
 * game in the middle of it loses nothing. */
import { cardOf, roleAbilityOf, TOP_RANK, type CardId, type Deal } from "@/engine";
import type { Climbing } from "@/features/campaign/climbing";
import { CardFace } from "./CardFace";
import { howFar, nextUp, rankBrings, whyThis } from "./climbWords";
import "./climb.css";

export function ClimbBar({ climbing, filling }: { climbing: Climbing; filling?: boolean }) {
  const { climb, last } = climbing;
  const { next, points } = climb;
  const { from } = next;
  const share = (at: number) => Math.min(1, Math.max(0, (at - from) / (next.at - from)));
  return (
    <div className="climb-bar">
      <p>
        <b>Rank {climb.rank}</b>
        <span>{nextUp(climb)}</span>
      </p>
      <div
        role="meter"
        aria-label={`Points to ${next.rank > TOP_RANK ? "another card" : `Rank ${next.rank}`}`}
        aria-valuemin={from}
        aria-valuemax={next.at}
        aria-valuenow={points}
      >
        <i
          data-filling={filling || undefined}
          style={
            {
              "--from": share(filling && last ? last.before : points),
              "--to": share(points),
            } as React.CSSProperties
          }
        />
      </div>
      <p>{howFar(climb)}</p>
    </div>
  );
}

function Pick({
  deal,
  role,
  busy,
  onTake,
}: {
  deal: Deal;
  role: string;
  busy: boolean;
  onTake: (rank: number, card: CardId) => void;
}) {
  const top = deal.rank > TOP_RANK;
  return (
    <section
      className="climb-pick"
      aria-label={top ? "Pick another card" : `Pick a card for Rank ${deal.rank}`}
      key={deal.rank}
    >
      <h4>{top ? "Another card. Pick one." : `Rank ${deal.rank}. Pick one.`}</h4>
      <p>
        {top
          ? "The other one goes to the bottom of the pile."
          : "The other one is gone until you're past Rank 10."}
      </p>
      <div className="climb-two">
        {deal.cards.map((card) => (
          <CardFace key={card.id} card={card} why={whyThis(card, role)}>
            <button
              type="button"
              className="card-take"
              disabled={busy}
              onClick={() => onTake(deal.rank, card.id)}
              aria-label={`Take ${card.name}`}
            >
              Take it
            </button>
          </CardFace>
        ))}
      </div>
    </section>
  );
}

export function ClimbView({
  climbing,
  portrait,
  busy = false,
  error,
  onTake,
}: {
  climbing: Climbing;
  portrait?: string | null | undefined;
  busy?: boolean;
  error?: Error | null;
  onTake: (rank: number, card: CardId) => void;
}) {
  const { last, ranks, hand, climb, over } = climbing;
  const role = roleAbilityOf(climbing.roleId)?.roleName ?? "";
  const [deal] = over ? [] : hand.owed;
  const brings = ranks.flatMap((rank) => rankBrings(climbing.roleId, rank));
  return (
    <section className="climb" aria-label="Getting better">
      {portrait && <img className="climb-back" src={portrait} alt="" aria-hidden />}
      <div className="climb-in">
        {last && (
          <div className="climb-did">
            <h3>What you did</h3>
            <ul>
              {last.lines.map((line, i) => (
                <li key={line.says} style={{ "--i": i } as React.CSSProperties}>
                  <span>{line.says}</span>
                  <b className="num">{line.ip ? `+${line.ip}` : "full"}</b>
                </li>
              ))}
            </ul>
            <p className="climb-total">
              <b className="num">+{last.ip}</b> Improvement Points, to spend on your Skills
            </p>
          </div>
        )}
        {!over && ranks.length > 0 && (
          <div className="climb-rank">
            <p aria-label={`Rank ${climb.rank}`}>
              <small>Rank</small>
              <b className="num">{climb.rank}</b>
            </p>
            {brings.length > 0 && (
              <ul>
                {brings.map((b) => (
                  <li key={b.name + b.does}>
                    <b>{b.name}.</b> {b.does}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {!over && <ClimbBar climbing={climbing} filling={!!last} />}
        {deal && <Pick key={deal.rank} deal={deal} role={role} busy={busy} onTake={onTake} />}
        {!over && !deal && hand.waiting > 0 && (
          <p className="climb-wait">
            {hand.waiting === 1 ? "A card is" : `${hand.waiting} cards are`} being kept for you. The
            cards for a {role} aren't in the game yet, and you get to pick every one of them when
            they are.
          </p>
        )}
        {!over && !deal && hand.next && (
          <section className="climb-next" aria-label="What comes next">
            <h4>
              {hand.next.rank > TOP_RANK
                ? "Next you pick one of these"
                : `At Rank ${hand.next.rank} you pick one of these`}
            </h4>
            <div className="climb-two">
              {hand.next.cards.map((card) => (
                <CardFace key={card.id} card={card} why={whyThis(card, role)} small />
              ))}
            </div>
          </section>
        )}
        {hand.taken.length > 0 && (
          <section className="climb-have" aria-label="What you have">
            <h4>What you have</h4>
            <div className="climb-two">
              {hand.taken.map((id) => (
                <CardFace key={id} card={cardOf(id)} small />
              ))}
            </div>
          </section>
        )}
        {error && (
          <p role="alert" className="climb-error">
            {error.message}
          </p>
        )}
      </div>
    </section>
  );
}
