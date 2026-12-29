import { Minus, Plus } from "lucide-react";

/** What an answer gives, and what it costs. What it gives is always first. */
export const Deal = ({
  gains = [],
  prices = [],
}: {
  gains?: string[] | undefined;
  prices?: string[] | undefined;
}) => (
  <span className="deal">
    {gains.map((gain) => (
      <span key={gain} data-good>
        <Plus aria-hidden />
        <i className="sr-only">You get: </i>
        {gain}
      </span>
    ))}
    {prices.map((price) => (
      <span key={price}>
        <Minus aria-hidden />
        <i className="sr-only">It costs you: </i>
        {price}
      </span>
    ))}
  </span>
);
