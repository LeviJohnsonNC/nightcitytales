import {
  ArrowRight,
  Bookmark,
  CalendarCheck2,
  ChevronDown,
  History,
  LoaderCircle,
  ScanLine,
  Star,
  Swords,
  Users,
} from "lucide-react";
import { INTEL_LADDER } from "@/engine/placeIntel";
import type { Entry } from "./directory";
import { personalTabs, type PersonalTab } from "./mapLayers";
import { memoryNames, type MemoryKind, type Moment, type PlaceKnowledge } from "./personalMap";
import type { PersonalMap } from "./usePersonalMap";

export function SavePlace({ entry, book }: { entry: Entry; book: PersonalMap }) {
  if (book.readOnly) return null;
  const saved = book.selection.favorites.has(entry.key);
  return (
    <button
      type="button"
      aria-label={"Favorite " + entry.name}
      aria-pressed={saved}
      title={(saved ? "Remove from favorites" : "Add to favorites") + " · " + entry.name}
      disabled={book.saving}
      className="nc-save"
      onClick={() => book.toggleFavorite(entry.key)}
    >
      {book.saving ? (
        <LoaderCircle aria-hidden />
      ) : (
        <Star aria-hidden fill={saved ? "currentColor" : "none"} />
      )}
      {book.saving ? "Saving…" : saved ? "Saved" : "Save"}
    </button>
  );
}
const topics = { fight: "Fights", people: "People", decision: "Decisions", change: "Changes" };
const icons = { fight: Swords, people: Users, decision: CalendarCheck2, change: History };

export function CityLink({
  book,
  onTab,
}: {
  book: PersonalMap;
  onTab: (tab: PersonalTab) => void;
}) {
  const { favorites, knowledge } = book.selection;
  const visited = [...knowledge.values()].filter((e) => e.visits > 0).length;
  return (
    <button className="nc-my-city" type="button" onClick={() => onTab("stops")}>
      <Bookmark aria-hidden />
      <b>Your Night City</b>
      <span>
        {visited} visited · {favorites.size} saved
      </span>
      <ArrowRight aria-hidden />
    </button>
  );
}

export function PersonalTabs({
  book,
  onTab,
}: {
  book: PersonalMap;
  onTab: (tab: PersonalTab) => void;
}) {
  const { tab, topic } = book.selection;
  const { archive } = book;
  return (
    <>
      <div className="nc-personal-tabs" role="group" aria-label="Your Night City">
        {(Object.keys(personalTabs) as PersonalTab[]).map((t) => (
          <button key={t} type="button" aria-pressed={t === tab} onClick={() => onTab(t)}>
            {personalTabs[t]}
          </button>
        ))}
      </div>
      {tab === "history" && (
        <div className="nc-recall">
          <select
            aria-label="Filter history"
            value={topic ?? ""}
            onChange={(e) => book.setTopic((e.target.value || null) as MemoryKind | null)}
          >
            <option value="">All memories</option>
            {Object.entries(topics).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          {archive.isFetching ? (
            <small role="status">Reading records…</small>
          ) : archive.isError ? (
            <button
              type="button"
              className="nc-text"
              onClick={() =>
                void (archive.isFetchNextPageError ? archive.fetchNextPage() : archive.refetch())
              }
            >
              Retry history
            </button>
          ) : (
            archive.hasNextPage && (
              <button
                type="button"
                className="nc-text"
                onClick={() => void archive.fetchNextPage()}
              >
                Load earlier
              </button>
            )
          )}
        </div>
      )}
      {tab === "history" && archive.isError && !archive.isFetching && (
        <p role="alert" className="nc-note">
          Earlier records unavailable. Showing what’s on hand.
        </p>
      )}
    </>
  );
}
function Intel({ info }: { info: PlaceKnowledge }) {
  const { known, visits, opened, asALocal, next } = info;
  return (
    <>
      <div
        className="nc-rungs"
        aria-label={opened + " of " + INTEL_LADDER.length + " intel tiers"}
        role="img"
      >
        {INTEL_LADDER.map((step, i) => (
          <i key={step.rung} data-open={i < opened || undefined} />
        ))}
      </div>
      <p>
        {visits ? visits + (visits === 1 ? " visit" : " visits") : "Local Expert"}
        {next && <> · Next tier at {next} visits</>}
      </p>
      {known.map((line) => (
        <p key={line}>
          {asALocal.includes(line) && <b>Local Expert</b>}
          {line}
        </p>
      ))}
    </>
  );
}

function MemoryList({ rows }: { rows: Moment[] }) {
  return (
    <ol className="nc-memories">
      {rows.map(({ kind, title, day, detail }, i) => {
        const Icon = icons[kind];
        return (
          <li key={i} data-memory={kind}>
            <Icon aria-hidden />
            <b>
              {day !== null ? "Day " + day + " · " : ""}
              {memoryNames[kind]}
            </b>
            <p>{title}</p>
            {detail && <p>{detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export function PlaceRecords({ entry, book }: { entry: Entry; book: PersonalMap }) {
  const { knowledge, history, tab, topic } = book.selection;
  const info = knowledge.get(entry.key);
  const all = history.get(entry.key) ?? [];
  const moments = tab === "history" && topic ? all.filter((m) => m.kind === topic) : all;
  const intel = info && (
    <details className="nc-intel" open={tab === "intel"}>
      <summary>
        <ScanLine aria-hidden />
        Place intel <span>{info.known.length}</span>
        <ChevronDown aria-hidden />
      </summary>
      <Intel info={info} />
    </details>
  );
  return (
    <div className="nc-place-records">
      {tab !== "history" && intel}
      {!!moments.length && (
        <details className="nc-history" open={tab === "history"}>
          <summary>
            <History aria-hidden />
            Personal history <span>{moments.length}</span>
            <ChevronDown aria-hidden />
          </summary>
          <MemoryList rows={moments} />
        </details>
      )}
      {tab === "history" && intel}
    </div>
  );
}
