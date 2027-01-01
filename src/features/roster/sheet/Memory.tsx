import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { SheetFile } from "./living";
import { jobMemory } from "./jobMemory";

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
  const latest = last && jobMemory(last, total, jacket);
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
                  const job = jobMemory(row, total - index);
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
