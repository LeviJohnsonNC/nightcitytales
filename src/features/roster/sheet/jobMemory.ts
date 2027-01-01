import { getPlace } from "@/engine";
import { readClosingFrameEventData, readJobSettledMeta, readStoryEnd } from "@/engine/ledger";
import { settlementFrom } from "@/features/play/settlementReport";
import type { CampaignEvent } from "@/lib/backend";

export function jobMemory(row: CampaignEvent, number: number, jacket = false) {
  const { day, placeKey } = readJobSettledMeta(row.data);
  const frame = readClosingFrameEventData(row.data);
  const story = readStoryEnd(row.data);
  const receipt = settlementFrom([row]);
  const hp = receipt?.mechanical.hp?.lost;
  const armor = receipt?.mechanical.armor.filter((a) => a.ablated > 0) ?? [];
  const body = armor.find((a) => a.location === "body");
  const paid = receipt?.payment?.paid;
  const title = story?.title ?? frame?.title;
  const clean = receipt?.lines.some((line) => line.observation === "clean");
  const label = title ?? frame?.peak?.headline ?? (clean ? "A clean job." : "Job settled");
  return {
    day,
    number,
    place: placeKey && getPlace(placeKey)?.name,
    title: label,
    headline: body && body.after > 0 ? (jacket ? "The jacket held." : "The armor held.") : label,
    detail: [
      hp && hp > 0 ? "−" + hp + " HP" : null,
      ...armor.map(
        (a) =>
          "−" +
          a.ablated +
          " SP" +
          (armor.length > 1 || a.location === "head" ? " " + a.location : ""),
      ),
      paid == null ? null : (paid > 0 ? "+" : "") + paid.toLocaleString("en-US") + "\u00a0eb",
      receipt?.sold && "+" + receipt.sold.eb + " eb for the story",
    ]
      .filter(Boolean)
      .join("   /   "),
    peak: title && frame?.peak?.headline,
    thread: frame?.thread?.text,
    approach: receipt?.approach,
    art:
      armor.length || receipt?.mechanical.ammunition.some((a) => a.spent > 0)
        ? "after-a-fight"
        : "job-file",
  };
}
