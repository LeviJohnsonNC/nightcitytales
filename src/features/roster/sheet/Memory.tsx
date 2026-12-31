import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { getPlace } from "@/engine";
import { readClosingFrameEventData, readJobSettledMeta, readStoryEnd } from "@/engine/ledger";
import { settlementFrom } from "@/features/play/settlementReport";
import type { CampaignEvent } from "@/lib/backend";
import type { SheetFile } from "./living";

function memory(row: CampaignEvent, number: number, jacket = false) {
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

/** The key is a keepsake in the art, never an address or a piece of inventory. */
export function Memory({ file }: { file: SheetFile }) {
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  // Keep long campaigns out of the Overview DOM until someone opens History.
  useLayoutEffect(() => {
    if (opened) dialog.current?.showModal();
  }, [opened]);
  const heading = useId();
  const { live } = file;
  const { plan } = file.sheet.finance;
  const home = live?.firstHome ?? file.home;
  const jobs = live?.jobs ?? [];
  const total = live?.tally.jobsFinished ?? 0;
  const last = jobs.at(-1);
  const jacket = file.gear.some(
    (item) => item.worn && item.location === "body" && item.id.endsWith("_armorjack"),
  );
  const latest = last && memory(last, total, jacket);
  const origin = [home.place ?? home.housing, home.location]
    .filter((s, i, a) => s && a.indexOf(s) === i)
    .join(" · ");
  const first =
    plan.firstMonthFree && home.rent > 0 && (!live || live.campaign.day === 1)
      ? "Your first month of rent is covered."
      : origin;
  return (
    <>
      <button
        type="button"
        className="cs-memory"
        aria-haspopup="dialog"
        onClick={(event) => {
          // WebKit can leave focus on the panel after a tap. Give the dialog a return target.
          event.currentTarget.focus({ preventScroll: true });
          setOpened(true);
        }}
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
      {opened && (
        <dialog
          ref={dialog}
          aria-labelledby={heading}
          className="cs-history"
          onClose={() => setOpened(false)}
        >
          <header>
            <h2 id={heading} className="cs-section">
              {file.build.name} / History
            </h2>
            <button
              type="button"
              aria-label="Close history"
              onClick={() => dialog.current?.close()}
            >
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
                      <li key={i} data-tone={line.tone}>
                        {line.text}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </details>
          )}
          {total > jobs.length && <p role="status">Some earlier jobs have no receipt on file.</p>}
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
                        {job.place && " / " + job.place}
                      </small>
                      <h3>{job.title}</h3>
                      {job.detail && <p className="cs-bill">{job.detail}</p>}
                      {job.peak && <p>{job.peak}</p>}
                      {job.thread && <p>{job.thread}</p>}
                      {job.approach && <p>{job.approach}</p>}
                    </li>
                  );
                })}
            </ol>
          )}
        </dialog>
      )}
    </>
  );
}
