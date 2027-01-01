import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { shopQuote, type QuoteOptions, type ShopQuote, type Vendor } from "@/engine";
import { placeHold, purchase, type StockedItem } from "@/features/campaign/shopping";
import { shopReceipt } from "@/lib/backend";
import type { LifeBundle } from "../lifeOps";
import type { ShopMessage } from "../useShop";

type Ticket = {
  campaignId: string;
  requestId: string;
  visitId: string;
  isFixer: boolean;
  expected: ShopQuote;
  refill?: boolean;
};
const key = (id: string) => "nct:counter:" + id;
function unfinished(id?: string): Ticket | null {
  if (!id) return null;
  try {
    const pending = JSON.parse(sessionStorage.getItem(key(id)) ?? "null") as Ticket | null;
    return pending?.campaignId === id && pending.requestId && pending.expected?.itemId
      ? pending
      : null;
  } catch {
    return null;
  }
}
function remember(id: string, ticket: Ticket | null) {
  try {
    if (ticket) sessionStorage.setItem(key(id), JSON.stringify(ticket));
    else sessionStorage.removeItem(key(id));
  } catch {
    /* Private browsing can restrict storage. The in-page copy still works. */
  }
}

function receiptMessage(ticket: Ticket, text?: string | null): ShopMessage {
  const q = ticket.expected;
  return {
    receipt: { deal: q, refill: !!ticket.refill },
    tone: "bought",
    text: text ?? "Payment received.",
    delivery: !q.hold && q.kind === "home",
  };
}
async function settle(ticket: Ticket, recovering: boolean): Promise<ShopMessage> {
  const { campaignId, requestId, expected: q } = ticket;
  const receipt = async (): Promise<ShopMessage | null> => {
    const saved = await shopReceipt(campaignId, requestId);
    return saved ? receiptMessage(ticket, saved.summary) : null;
  };
  if (recovering) {
    const found = await receipt();
    if (found) return found;
  }
  const input = {
    ...ticket,
    vendorId: q.vendorId,
    kind: q.kind,
    itemId: q.itemId,
    quantity: q.quantity,
    wear: q.equip,
    ...(q.got.form && { form: q.got.form }),
  };
  try {
    const out = q.hold ? await placeHold(input) : await purchase(input);
    if (!out.ok) return (recovering && (await receipt())) || { tone: "refused", text: out.reason };
    return receiptMessage(
      ticket,
      q.hold
        ? `${q.hold.name} held through day ${q.hold.until}. ${q.cost}eb down.`
        : `${q.what} · ${q.cost}eb` +
            (q.saved ? `, ${q.saved}eb off` : "") +
            (q.stockKey === "reach" ? ", sourced on Reach" : "") +
            (q.kind === "home" ? ". It's in a box by your door." : "."),
    );
  } catch (err) {
    const found = await receipt();
    if (found) return found;
    throw err;
  }
}

/** Only a confirmed deal gets a ticket. A lost reply always checks that same
 * receipt, including across a reload. Never issue a fresh charge on recovery. */
export function useCheckout(
  bundle: LifeBundle | undefined,
  vendor: Vendor,
  isFixer: boolean,
  setMessage: (m: ShopMessage | null) => void,
  refresh: () => Promise<void>,
) {
  const campaignId = bundle?.campaign.id;
  const [pending, setPending] = useState(() => unfinished(campaignId));
  const [visit, setVisit] = useState(() => crypto.randomUUID());
  const [paid, setPaid] = useState<string[]>([]);
  const active = useRef(false);
  const charge = useMutation({
    mutationFn: ({ ticket, recovering }: { ticket: Ticket; recovering: boolean }) =>
      settle(ticket, recovering),
    retry: false,
    onSuccess: async (message, { ticket }) => {
      if (message.tone === "bought" && !ticket.expected.hold && ticket.visitId === visit) {
        setPaid((ids) => [...ids, ticket.expected.vendorId]);
      }
      remember(ticket.campaignId, null);
      setPending(null);
      setMessage(message);
      await refresh();
    },
    onError: (_error, { ticket }) => {
      setPending(ticket);
      setMessage({
        tone: "refused",
        text: "Payment unconfirmed. Check the receipt before buying again.",
      });
    },
    onSettled: () => {
      active.current = false;
    },
  });
  const retry = async () => {
    if (!pending || active.current) return false;
    active.current = true;
    try {
      return (await charge.mutateAsync({ ticket: pending, recovering: true })).tone === "bought";
    } catch {
      return false;
    }
  };
  const submit = async (expected: ShopQuote, refill = false) => {
    if (!campaignId || active.current || pending) return false;
    active.current = true;
    setMessage(null);
    const ticket = {
      campaignId,
      requestId: crypto.randomUUID(),
      visitId: visit,
      isFixer,
      expected,
      refill,
    };
    remember(campaignId, ticket);
    try {
      return (await charge.mutateAsync({ ticket, recovering: false })).tone === "bought";
    } catch {
      return false;
    }
  };
  // No auto-purchase on load. A stored ticket can only look up an existing receipt
  // until the player chooses to resubmit the original terms.
  useEffect(() => {
    if (!pending) return;
    let ignore = false;
    void shopReceipt(pending.campaignId, pending.requestId)
      .then((saved) => {
        if (!saved || ignore || active.current) return;
        setMessage(receiptMessage(pending, saved.summary));
        if (!pending.expected.hold && pending.visitId === visit)
          setPaid((ids) => [...ids, pending.expected.vendorId]);
        remember(pending.campaignId, null);
        setPending(null);
        void refresh();
      })
      .catch(() => {
        /* Keep the original ticket available to retry. */
      });
    return () => {
      ignore = true;
    };
  }, [pending, refresh, setMessage, visit]);
  const charged = paid.includes(vendor.id);
  return {
    charged,
    submit,
    retry: pending ? retry : null,
    saving: charge.isPending,
    pending: pending?.expected ?? null,
    quote: (item: StockedItem, options: QuoteOptions = {}) =>
      shopQuote(
        vendor,
        item,
        {
          day: bundle?.campaign.day ?? 1,
          cash: bundle?.vitals.eurobucks ?? 0,
          charged,
          inventory: bundle?.inventory ?? [],
        },
        options,
      ),
    end: () => {
      setVisit(crypto.randomUUID());
      setPaid([]);
    },
  };
}
