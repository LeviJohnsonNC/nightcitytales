import { useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  CHARISMATIC_AUDIENCES,
  charismaticFavor,
  getPlace,
  getSkill,
  LEDGER_EVENTS,
  performances,
} from "@/engine";
import { RosterPortrait } from "../../RosterPortrait";
import { Inspect, Keepsake, Readout, Stage } from "./Stage";
import { artwork, handle, rankOf, type Props } from "./stageModel";
import { useRecords } from "./useRecords";
import "./gigs.css";

type Show = ReturnType<typeof performances>[number];
const venue = (show?: Show) => (show && getPlace(show.at)?.name) || "Night City";
const printColor = (n: number) => ["#67e4da", "#fc5695", "#ff8d58", "#ffcb00"][n % 4];
function Poster({ file, show, index }: { show: Show | undefined; index: number } & Props) {
  const name = handle(file);
  const place = venue(show);
  const titleSize = (words: string, ceiling: number) =>
    Math.max(7, Math.min(ceiling, 161 / words.length)) + "cqi";
  return (
    <div className="rs-poster" style={{ "--ink": printColor(index) } as CSSProperties}>
      <div>
        <RosterPortrait entry={file.data.character} />
        <strong style={{ fontSize: titleSize(name, 33) }}>{name}</strong>
        <b style={{ fontSize: titleSize(place, 21) }}>{place}</b>
        <span>
          {show ? "Day " + show.day + "   /   " + getSkill(show.skill).name : "Live   /   Date TBA"}
        </span>
      </div>
    </div>
  );
}

function Audience({ file }: Props) {
  const rank = rankOf(file);
  return (
    <div className="rs-card">
      <h3>Charismatic Impact / Rank {rank}</h3>
      <ul className="rs-ledger">
        {CHARISMATIC_AUDIENCES.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong> / DV {item.dv}
            <p>{charismaticFavor(rank, item.id) ?? "Beyond this rank’s reach."}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Gigs({ file }: Props) {
  const rows = useRecords(file, LEDGER_EVENTS.checkPrompt, LEDGER_EVENTS.skillCheck);
  const shows = performances(rows.data ?? []);
  const [current, select] = useState<string>();
  const [ink, style] = useState(3);
  const index = shows.findIndex((s) => s.id === current);
  const chosen = index >= 0 ? index : Math.max(0, shows.length - 1);
  const show = shows[chosen];
  const tint = show ? chosen : ink;
  const art = artwork("gig-wall");
  const name = handle(file);
  const start = Math.max(0, Math.min(chosen - 1, shows.length - 4));
  return (
    <Stage title="Gig wall" status={show ? chosen + 1 + " / " + shows.length : "Poster studio"}>
      <div className="rs-scene rs-wall">
        <img
          className="rs-art"
          src={art}
          alt="Ticket 001, a turquoise pick and a photo of the crowd"
        />
        <Poster file={file} show={show} index={tint} />
        <Keepsake point={[77, 38]} src={art} title="You knew every word" scale={2.1}>
          On the back of the photo, a set list. Someone underlined the last song three times.
        </Keepsake>
        <Keepsake point={[68, 76]} src={art} title="Ticket 001" scale={3}>
          A lightning bolt scratched into a turquoise pick. The other half of the ticket is out
          there somewhere.
        </Keepsake>
        {shows.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous gig"
              className="rs-wall-prev"
              onClick={() => select((shows[chosen - 1] ?? shows.at(-1))!.id)}
            >
              <ChevronLeft aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Next gig"
              className="rs-wall-next"
              onClick={() => select((shows[chosen + 1] ?? shows[0])!.id)}
            >
              <ChevronRight aria-hidden />
            </button>
          </>
        )}
      </div>
      <div className="rs-prints" role="group" aria-label={show ? "Past gigs" : "Poster ink"}>
        {show
          ? shows.slice(start, start + 4).map((s, i) => (
              <button
                type="button"
                key={s.id}
                aria-pressed={s === show}
                onClick={() => select(s.id)}
                style={{ color: printColor(i + start) }}
              >
                {venue(s)}
                <small>Day {s.day}</small>
              </button>
            ))
          : ["Static", "Orchid", "Circuit", "Voltage"].map((title, i) => (
              <button
                type="button"
                key={title}
                aria-pressed={i === ink}
                onClick={() => style(i)}
                style={{ color: printColor(i) }}
              >
                {title}
              </button>
            ))}
      </div>
      <div className="rs-row rs-with-action">
        <Readout
          title={show ? venue(show) : name}
          tag={show ? "Day " + show.day : "Poster preview"}
        >
          <p>
            {show
              ? [
                  getSkill(show.skill).name,
                  show.source === "crowd" ? "Crowd" : "House",
                  show.paid ? show.paid + " eb" : "No pay",
                ].join("   /   ")
              : rows.isLoading
                ? "Checking past shows…"
                : rows.isError
                  ? "Show history unavailable. You can still try the poster inks."
                  : "Play a show for the house or the crowd in Life to hang it here."}
          </p>
        </Readout>
        <Inspect title="View poster" className="rs-go" trigger="View poster">
          <div className="rs-print-view">
            <Poster file={file} show={show} index={tint} />
          </div>
          <p>
            {name} / {venue(show)} / {show ? "Day " + show.day : "Preview"}
          </p>
        </Inspect>
      </div>
      {rows.isError && show && <p role="status">Can’t refresh show history.</p>}
      <details className="rs-transcript">
        <summary>Charismatic Impact / Rank {rankOf(file)}</summary>
        <Audience file={file} />
      </details>
    </Stage>
  );
}
