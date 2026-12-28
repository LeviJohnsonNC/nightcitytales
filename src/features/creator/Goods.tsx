import { Minus, Plus } from "lucide-react";
import { Thing } from "./Thing";
import { whatItDoes, whatItHelps } from "./what";

/** One thing somebody could have: what it looks like, what it does, and one more or one less. */
export function Goods({
  kind,
  itemId,
  name,
  price,
  count,
  why,
  less,
  more,
}: {
  kind: string;
  itemId: string;
  name: string;
  /** What it costs them, in whatever it costs. */
  price: string;
  count: number;
  /** Why they cannot have one, when they cannot. */
  why: string | null;
  less: () => void;
  more: () => void;
}) {
  const does = whatItDoes(itemId);
  const helps = whatItHelps(itemId);
  return (
    <li data-has={count > 0 || undefined}>
      <Thing kind={kind} itemId={itemId} className="goods-pic" />
      <span className="goods-words">
        <b>{name}</b>
        {does && <small>{does}</small>}
        {helps && <small className="goods-helps">{helps}</small>}
        <span className="goods-price">{price}</span>
        {why && count === 0 && <span className="goods-why">{why}</span>}
      </span>
      <span className="goods-move">
        <button type="button" aria-label={`${name}: one less`} disabled={!count} onClick={less}>
          <Minus aria-hidden />
        </button>
        <strong>{count}</strong>
        <button
          type="button"
          aria-label={`${name}: one more`}
          title={why ?? undefined}
          disabled={!!why}
          onClick={more}
        >
          <Plus aria-hidden />
        </button>
      </span>
    </li>
  );
}
