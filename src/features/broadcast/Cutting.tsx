import * as Dialog from "@radix-ui/react-dialog";
import { Newspaper, X } from "lucide-react";
import { dayLabel, type Edition } from "./feed";

/** Resolve at render time. A replacement edition cannot leave an old
 * story on the glass, even if it arrived with the cutting open. */
export function Inspect({
  edition,
  itemKey,
  onInspect,
}: {
  edition: Edition;
  itemKey: string;
  onInspect?: () => void;
}) {
  const item = edition.paper.get(itemKey);
  if (!item) return null;
  return (
    <Dialog.Root onOpenChange={(next) => next && onInspect?.()}>
      <Dialog.Trigger type="button" className="nc-inspect">
        <Newspaper aria-hidden />
        Read cutting<span className="sr-only">, {item.headline}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="nc-shade nc-ink" />
        <Dialog.Content className="nc-cutting" aria-describedby={undefined}>
          <div className="nc-print-top">
            <Dialog.Title>The Screamsheet</Dialog.Title>
            <Dialog.Close type="button" aria-label="Close cutting">
              <X aria-hidden />
            </Dialog.Close>
          </div>
          <article>
            <div className="nc-dateline">
              <strong>{item.kicker}</strong>
              <span>{dayLabel(item.day)}</span>
            </div>
            <h3>{item.headline}</h3>
            {item.deck && <p>{item.deck}</p>}
            {item.placeName && <footer>{item.placeName}</footer>}
          </article>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
