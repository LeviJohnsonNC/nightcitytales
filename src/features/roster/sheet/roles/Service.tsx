import { useState } from "react";
import {
  REPUTATION,
  backupTierFor,
  deedLevel,
  getPlace,
  LEDGER_EVENTS,
  readJobSettledEventData,
  readLifeFightMarks,
} from "@/engine";
import { jobMemory } from "../jobMemory";
import { Keepsake, Picks, Readout, Stage } from "./Stage";
import { artwork, rankOf, type Props } from "./stageModel";
import { Clipping, Dispatch } from "./PortArchive";
import { useRecords } from "./useRecords";

function CaseNotes({ file }: Props) {
  const records = useRecords(file, LEDGER_EVENTS.lifeFightSettled);
  const incidents = (records.data ?? [])
    .flatMap((row) => {
      const marks = readLifeFightMarks(row.data);
      return marks ? [{ id: row.id, marks }] : [];
    })
    .reverse();
  return (
    <>
      <Clipping />
      <h3>Incident log</h3>
      {records.isError || records.isLoading ? (
        <p role="status">
          {records.isError ? "Incident log unavailable." : "Checking incident log…"}
        </p>
      ) : !incidents.length ? (
        <p className="rs-note">No confrontations on file.</p>
      ) : (
        <ul className="rs-ledger">
          {incidents.map(({ id, marks: m }) => (
            <li key={id}>
              <strong>
                Day {m.day} / {getPlace(m.at)?.name ?? m.at}
              </strong>
              <p>
                {m.quiet ? "Resolved without a fight" : "Fight"}
                {m.saved?.length ? "   /   Rescued " + m.saved.length : ""}
                {m.killed ? "   /   " + m.killed + " killed" : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Deeds({ file }: Props) {
  const live = file.live;
  const deeds = live?.jobs
    .flatMap((row, index) => {
      const receipt = readJobSettledEventData(row.data);
      const level = receipt && deedLevel(receipt);
      return level ? [{ id: row.id, level, job: jobMemory(row, index + 1) }] : [];
    })
    .reverse();
  return (
    <>
      <Readout
        title="Reputation"
        tag={"Level " + (live?.reputation.level ?? REPUTATION.startingValue)}
      >
        <p>{live?.reputation.whoKnows}</p>
      </Readout>
      {deeds?.length ? (
        <ul className="rs-ledger">
          {deeds.map(({ id, level, job }) => (
            <li key={id}>
              <strong>Level {level}</strong> /{" "}
              {job.day != null ? "Day " + job.day : "Job " + job.number} / {job.title}
              <p>{[job.place, job.peak].filter(Boolean).join("   /   ")}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rs-note">No jobs have earned a Reputation Level yet.</p>
      )}
    </>
  );
}

export function Service({ file }: Props) {
  const [section, set] = useState(0);
  const tier = backupTierFor(rankOf(file));
  const src = artwork("patrol");
  return (
    <Stage title="Service record" status={"Backup " + rankOf(file)}>
      <div className="rs-scene">
        <img
          className="rs-art"
          src={src}
          alt="A police badge, handheld radio and a picture of Lot 61 on the dashboard in the rain"
        />
        <Keepsake title="First shift" src={src} point={[17, 58]} scale={3}>
          Two rookies, one dry uniform between them. Someone wrote “First shift” on the border.
        </Keepsake>
        <button
          type="button"
          className="rs-pin"
          aria-label="Show backup"
          style={{ left: "38%", top: "53%" }}
          onClick={() => set(1)}
        >
          <span />
        </button>
        <button
          type="button"
          className="rs-pin"
          aria-label="Open dispatch"
          style={{ left: "61%", top: "47%" }}
          onClick={() => set(0)}
        >
          <span />
        </button>
        <Keepsake title="Lot 61 · Evidence photo" src={src} point={[83, 67]} scale={2.65}>
          The case on the east pier. That number turns up again in a Screamsheet clipping in Case
          notes.
        </Keepsake>
      </div>
      <Picks
        label="Service record"
        items={["Dispatch", "Backup", "Notable deeds", "Case notes"]}
        selected={section}
        change={set}
      />
      {section === 0 && <Dispatch />}
      {section === 1 &&
        (tier ? (
          <>
            <Readout title={tier.name} tag={tier.count + " on the team"}>
              <p>{tier.note}</p>
            </Readout>
            <dl className="rs-statgrid">
              {[
                ["Combat base", tier.combat],
                ["HP", tier.hp],
                ["SP", tier.sp],
                ["MOVE", tier.move],
                ["BODY", tier.body],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="rs-note">No Backup tier at this rank.</p>
        ))}
      {section === 2 && <Deeds file={file} />}
      {section === 3 && <CaseNotes file={file} />}
    </Stage>
  );
}
