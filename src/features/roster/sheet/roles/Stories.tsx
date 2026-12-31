import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  credibilityFor,
  FACTIONS,
  getFaction,
  LEDGER_EVENTS,
  readStoryPublished,
  RUMOR_TIERS,
  storyEvidence,
} from "@/engine";
import { lastStoryDayFor } from "@/features/campaign/publishing";
import { settlementFrom } from "@/features/play/settlementReport";
import { listCampaignTruths, type CampaignEvent } from "@/lib/backend";
import { jobMemory } from "../jobMemory";
import { Keepsake, Picks, Readout, Stage } from "./Stage";
import { artwork, rankOf, type Props } from "./stageModel";
import { useRecords } from "./useRecords";
import { Clipping, Dispatch } from "./PortArchive";

function Evidence({ file, events }: Props & { events: CampaignEvent[] }) {
  const id = file.live?.campaign.id;
  const [topic, choose] = useState(FACTIONS[0]!);
  const dates = useQuery({
    queryKey: ["character", "evidence-days", id],
    enabled: !!id,
    queryFn: async () => {
      if (!id) return null;
      const truths = await listCampaignTruths(id);
      return truths.available ? truths.rows.map((row) => row.discovered_day) : null;
    },
    retry: false,
  });
  if (!id) return <p className="rs-note">Evidence comes from discoveries in an adventure.</p>;
  if (!dates.data)
    return (
      <p role="status">{dates.isLoading ? "Reading notes…" : "Evidence records unavailable."}</p>
    );
  const lastStoryDay = lastStoryDayFor(events, topic.id);
  const evidence = storyEvidence({ discoveredDays: dates.data, lastStoryDay });
  return (
    <>
      <div className="rs-row">
        <label htmlFor="rs-topic">Who’s the story about?</label>
        <select
          id="rs-topic"
          className="rs-select"
          value={topic.id}
          onChange={(e) => choose(FACTIONS.find((f) => f.id === e.target.value) ?? topic)}
        >
          {FACTIONS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <Readout
        title={evidence.publishable ? "Ready to pitch" : "Need evidence"}
        tag={"Believability +" + evidence.bonus}
      >
        <p>
          {evidence.pieces} {evidence.pieces === 1 ? "discovery" : "discoveries"}{" "}
          {lastStoryDay === null ? "on record" : "since filing on Day " + lastStoryDay}.
        </p>
      </Readout>
    </>
  );
}

function Published({ file, events }: Props & { events: CampaignEvent[] }) {
  const stories = events
    .flatMap((row) => {
      const story = readStoryPublished(row.data);
      return story ? [{ ...story, id: row.id }] : [];
    })
    .reverse();
  const sold = file.live?.jobs
    .flatMap((row, i) => {
      const report = settlementFrom([row]);
      return report?.sold
        ? [{ job: jobMemory(row, i + 1), id: row.id, amount: report.sold.eb }]
        : [];
    })
    .reverse();
  return (
    <>
      <h3>Bylines</h3>
      {stories.length ? (
        <ul className="rs-ledger">
          {stories.map((s) => (
            <li key={s.id}>
              <strong>{getFaction(s.factionId).name}</strong> / Day {s.day}
              <p>
                {s.believed === null ? "Published" : s.believed ? "Believed" : "Disbelieved"}
                {s.evidencePieces != null && "   /   Evidence ×" + s.evidencePieces}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rs-note">No stories published in this adventure.</p>
      )}
      {!!sold?.length && (
        <>
          <h3>Reports sold</h3>
          <ul className="rs-ledger">
            {sold.map(({ id, job, amount }) => (
              <li key={id}>
                <strong>{amount} eb</strong> /{" "}
                {job.day == null ? "Job " + job.number : "Day " + job.day} / {job.title}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
export function Stories({ file }: Props) {
  const [section, set] = useState(0);
  const rank = rankOf(file);
  const band = credibilityFor(rank);
  const records = useRecords(file, LEDGER_EVENTS.storyPublished);
  const src = artwork("press");
  return (
    <Stage title="Press files" status={"Credibility " + rank}>
      <div className="rs-scene">
        <img
          src={src}
          alt="An archived Screamsheet front page and a picture of a case marked Lot 61"
          className="rs-art"
        />
        <Keepsake title="Newsprint · The empty case" src={src} point={[38, 74]} scale={2.5}>
          An empty case on a wet dock. Someone circled it twice.
        </Keepsake>
        <Keepsake title="Lot 61 · Contact print" src={src} point={[68, 64]} scale={3}>
          The label is still legible. Match the number to the radio call in the city archive.
        </Keepsake>
        <button
          type="button"
          aria-label="Open radio recording"
          className="rs-pin"
          style={{ left: "80%", top: "22%" }}
          onClick={() => set(4)}
        >
          <span />
        </button>
      </div>
      <Picks
        label="Press files"
        selected={section}
        change={set}
        items={["Archive", "Published", "Sources", "Evidence", "Recording"]}
      />
      {section === 0 && <Clipping />}
      {section === 4 && <Dispatch />}
      {section === 2 && (
        <>
          {band && (
            <Readout title="Your reach" tag={band.audience}>
              <p>{band.impact}</p>
            </Readout>
          )}
          <ul className="rs-ledger">
            {RUMOR_TIERS.map((t) => (
              <li key={t.id}>
                <strong>{t.name}</strong> / Active DV {t.activeDv} / Passive DV {t.passiveDv}
              </li>
            ))}
          </ul>
        </>
      )}
      {(section === 1 || section === 3) &&
        (records.isLoading || records.isError ? (
          <p role="status">
            {records.isError ? "Publication history unavailable." : "Checking publications…"}
          </p>
        ) : section === 1 ? (
          <Published file={file} events={records.data ?? []} />
        ) : (
          <Evidence file={file} events={records.data ?? []} />
        ))}
    </Stage>
  );
}
