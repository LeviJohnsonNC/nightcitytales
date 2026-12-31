import { useId, useRef } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { readClosingFrameEventData, readJobSettledMeta, readStoryEnd } from "@/engine/ledger";
import { settlementFrom } from "@/features/play/settlementReport";
import type { CampaignEvent } from "@/lib/backend";
import type { SheetFile } from "./living";

function memory(row: CampaignEvent, number: number) {
  const { day } = readJobSettledMeta(row.data);
  const frame = readClosingFrameEventData(row.data);
  const story = readStoryEnd(row.data);
  const receipt = settlementFrom([row]);
  const hp = receipt?.mechanical.hp?.lost;
  const armor = receipt?.mechanical.armor.filter((a) => a.ablated > 0) ?? [];
  const body = armor.find((a) => a.location === "body");
  const paid = receipt?.payment?.paid;
  const title = story?.title ?? frame?.title;
  return {
    day,
    number,
    title,
    headline:
      body && body.after > 0
        ? "The jacket held."
        : (title ?? frame?.peak?.headline ?? "Job settled"),
    detail: [
      hp && hp > 0 ? "−" + hp + " HP" : null,
      ...armor.map(
        (a) =>
          "−" +
          a.ablated +
          " SP" +
          (armor.length > 1 || a.location === "head" ? " " + a.location : ""),
      ),
      paid == null ? null : (paid > 0 ? "+" : "") + paid.toLocaleString("en-US") + " eb",
      receipt?.sold && "+" + receipt.sold.eb + " eb for the story",
    ]
      .filter(Boolean)
      .join("   /   "),
    peak: frame?.peak?.headline,
    thread: frame?.thread?.text,
    art:
      armor.length || receipt?.mechanical.ammunition.some((a) => a.spent > 0)
        ? "after-a-fight"
        : "job-file",
  };
}

/** The key is a keepsake in the art, never an address or a piece of inventory. */
export function Memory({ file }: { file: SheetFile }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const { live } = file;
  const { plan } = file.sheet.finance;
  const home = live?.firstHome ?? file.home;
  const jobs = live?.jobs ?? [];
  const total = live?.tally.jobsFinished ?? 0;
  const last = jobs.at(-1);
  const latest = last && memory(last, total);
  const origin = [home.place ?? home.housing, home.location].filter(Boolean).join(" · ");
  const first =
    plan.firstMonthFree && home.rent > 0 ? "Your first month of rent is covered." : origin;
  return (
    <>
      <button
        type="button"
        className="cs-memory"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <img src={"/images/sheet/" + (latest?.art ?? "first-key") + ".webp"} alt="" />
        <span>
          <strong>{latest?.headline ?? "First night in Night City"}</strong>
          <small>
            {latest
              ? ["Job " + latest.number, latest.detail].filter(Boolean).join("   /   ")
              : first}
          </small>
        </span>
        <b>
          History <ArrowUpRight aria-hidden />
        </b>
      </button>
      <dialog ref={dialog} aria-labelledby={heading} className="cs-history">
        <header>
          <h2 id={heading} className="cs-section">
            {file.build.name} / History
          </h2>
          <button type="button" aria-label="Close history" onClick={() => dialog.current?.close()}>
            <X aria-hidden />
          </button>
        </header>
        <div className="cs-first">
          <img src="/images/sheet/first-key.webp" alt="Brass key on a yellow 204 keyring" />
          <div>
            <small>Day 01</small>
            <h3>First night in Night City</h3>
            <p>{origin}</p>
          </div>
        </div>
        {live && live.changes.length > 0 && (
          <details>
            <summary>What changed since day one</summary>
            {live.changes.map((section) => (
              <section key={section.title}>
                <h3>{section.title}</h3>
                <ul>
                  {section.lines.map((line, i) => (
                    <li key={i}>{line.text}</li>
                  ))}
                </ul>
              </section>
            ))}
          </details>
        )}
        {jobs.length > 0 && (
          <ol>
            {jobs
              .slice()
              .reverse()
              .map((row, index) => {
                const job = memory(row, total - index);
                return (
                  <li key={row.id}>
                    <small>
                      Job {job.number}
                      {job.day != null && " / Day " + job.day}
                    </small>
                    <h3>{job.title ?? job.headline}</h3>
                    {job.detail && <p className="cs-bill">{job.detail}</p>}
                    {job.peak && job.peak !== job.headline && <p>{job.peak}</p>}
                    {job.thread && <p>{job.thread}</p>}
                  </li>
                );
              })}
          </ol>
        )}
      </dialog>
    </>
  );
}
