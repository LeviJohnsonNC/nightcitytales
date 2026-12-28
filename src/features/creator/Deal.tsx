import { Minus, Plus } from "lucide-react";

/** What an answer gives, and what it costs. Always both, always in that order. */
export const Deal = ({ gain, price }: { gain: string; price: string }) => (
  <span className="deal">
    <span data-good>
      <Plus aria-hidden />
      <i className="sr-only">You get: </i>
      {gain}
    </span>
    <span>
      <Minus aria-hidden />
      <i className="sr-only">It costs you: </i>
      {price}
    </span>
  </span>
);
