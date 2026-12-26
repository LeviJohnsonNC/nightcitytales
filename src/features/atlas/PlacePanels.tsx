import {
  Ambulance,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BedDouble,
  Building2,
  ChevronRight,
  Cpu,
  Cross,
  Crosshair,
  House,
  MapPin,
  Radio,
  Search,
  Shield,
  Shuffle,
  Utensils,
  Wrench,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { getPlace } from "@/engine/geography";
import { needs, type Entry, type Match, type Need } from "./directory";
import { placeArtwork, placeDossier } from "./placeDossiers";
import { LayerDetails, LayerOverview, LayerSummary } from "./LayerControls";
import { layerIcons, layerColor, layerPrompts } from "./layerStyle";
import type { Coverage } from "./mapSecurity";
import { layerNames, type ActiveLayers } from "./mapLayers";
import type { PlaceHere } from "./PlaceDossier";

const glyphs = {
  ammo: Crosshair,
  armor: Shield,
  repair: Wrench,
  chrome: Cpu,
  fun: AudioLines,
  lodging: BedDouble,
  food: Utensils,
  medical: Ambulance,
};

function Artwork({ entry }: { entry: Entry }) {
  const dossier = placeDossier(entry.key);
  const art = dossier && placeArtwork(dossier);
  return art ? <img {...art} alt="" sizes="(max-width: 680px) 92vw, 400px" /> : null;
}

function AddressRow({
  entry,
  minutes,
  onPick,
  overlay,
  query,
}: {
  entry: Entry;
  minutes: number | null;
  overlay: ActiveLayers | null;
  query: string;
  onPick: (key: string) => void;
}) {
  const service = entry.services[0];
  const notes = overlay?.notes.get(entry.key);
  const top = notes?.[0];
  const Icon = top
    ? layerIcons[top.layer]
    : entry.clinic
      ? Cross
      : entry.home
        ? House
        : entry.signal
          ? Radio
          : entry.isDistrict
            ? Building2
            : service
              ? glyphs[service]
              : MapPin;
  const info = entry.closed
    ? "Closed"
    : entry.home
      ? "Home"
      : entry.practice
        ? "Your ripperdoc"
        : entry.clinic
          ? "Stackside Clinic"
          : (entry.signal?.label ?? (entry.known ? "Known" : null));
  return (
    <button
      type="button"
      className="nc-address"
      data-layer={top?.layer}
      onClick={() => onPick(entry.key)}
    >
      <Icon aria-hidden style={top ? { color: layerColor(top, entry) } : undefined} />
      <span>
        <b>{entry.name}</b>
        <small>
          {entry.isDistrict ? entry.district.locations.length + " places" : entry.district.name}
          {info && (!top || entry.closed) && (
            <>
              {" "}
              · <em>{info}</em>
            </>
          )}
        </small>
        {notes && <LayerSummary notes={notes} entry={entry} query={query} />}
      </span>
      {minutes !== null && <time>{minutes} min</time>}
      <ChevronRight aria-hidden />
    </button>
  );
}

type BrowserProps = {
  overlay: ActiveLayers | null;
  matches: Match[];
  query: string;
  onQuery: (v: string) => void;
  need: Need | null;
  onNeed: (v: Need | null) => void;
  districts: boolean;
  onDistricts: (on: boolean) => void;
  onPick: (key: string) => void;
  onSurprise: (() => void) | undefined;
  filtered: boolean;
  deadline: boolean;
  onArea: (value: Coverage) => void;
  clear: () => void;
  changing: boolean;
  children: ReactNode;
};

export function DirectoryPanel({
  overlay,
  matches,
  query,
  onQuery,
  need,
  onNeed,
  districts,
  onDistricts,
  onPick,
  onSurprise,
  filtered,
  deadline,
  onArea,
  clear,
  changing,
  children,
}: BrowserProps) {
  const home = matches.find((m) => m.entry.home)?.entry;
  const places = matches.filter((m) => !m.entry.isDistrict);
  const zones = matches.filter((m) => m.entry.isDistrict);
  const activeDistricts = districts || (!places.length && !!zones.length);
  const list = overlay ? matches : activeDistricts ? zones : places;
  const signals = places.filter((m) => m.entry.signal);
  const highlights = ["d4", "g6", "t10"].flatMap((key) =>
    places.filter((m) => m.entry.key === key),
  );
  const showPicks = !filtered && !activeDistricts && !changing;
  const isRepair = need === "repair" || need === "armor" || /\b(?:repair|armou?r)/i.test(query);
  const isChrome = need === "chrome" || /\b(?:ripper|implant|chrome|cyberware)/i.test(query);
  const first = overlay?.active[0];
  const results =
    isChrome && !overlay
      ? [...list].sort((a, b) => Number(b.entry.practice) - Number(a.entry.practice))
      : list;
  return (
    <>
      <div className="nc-inline nc-browse-head">
        <h2>
          {changing
            ? "Choose a stop"
            : first && overlay
              ? overlay.active.length === 1
                ? layerNames[first]
                : overlay.active.length + " layers"
              : "Explore"}
        </h2>
        {overlay ? (
          <button className="nc-text" onClick={clear}>
            Reset
          </button>
        ) : (
          <button
            className="nc-text nc-surprise"
            disabled={!onSurprise || activeDistricts}
            onClick={onSurprise}
          >
            <Shuffle />
            Surprise me
          </button>
        )}
      </div>
      <div className="nc-search">
        <Search aria-hidden />
        <input
          type="search"
          aria-label="Search the city"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              query.trim() &&
              results.length === 1
            ) {
              e.preventDefault();
              onPick(results[0]!.entry.key);
            }
          }}
          autoComplete="off"
          placeholder={
            first && overlay?.active.length === 1
              ? layerPrompts[first]
              : "Place, district or service"
          }
        />
        {!query && home && (
          <button
            type="button"
            title={"Home · " + home.name}
            aria-label={"Show home at " + home.name}
            onClick={() => onPick(home.key)}
          >
            <House />
          </button>
        )}
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => onQuery("")}>
            <X />
          </button>
        )}
      </div>
      {(!overlay || overlay.active.includes("business")) && (
        <div className="nc-needs" role="group" aria-label="Find a service">
          {(Object.keys(needs) as Need[]).map((id) => {
            const Icon = glyphs[id];
            return (
              <button
                key={id}
                aria-pressed={id === need}
                onClick={() => onNeed(id === need ? null : id)}
              >
                <Icon />
                {needs[id]}
              </button>
            );
          })}
        </div>
      )}
      {children}
      {isRepair && (
        <p className="nc-note">
          Patch damaged armor in Life or Downtime without a trip. The map shows armor sellers and
          repair shops.
        </p>
      )}
      {isChrome && (
        <p className="nc-note">
          Install chrome at your ripperdoc’s practice. Other clinics are leads.
        </p>
      )}
      {showPicks && signals.length > 0 && (
        <section className="nc-broadcast" aria-label="City signals">
          {signals.map(({ entry }) => (
            <button key={entry.key} onClick={() => onPick(entry.key)}>
              <Radio />
              <span>
                <b>{entry.signal?.label}</b>
                <small>{entry.name}</small>
              </span>
              <ArrowRight />
            </button>
          ))}
        </section>
      )}
      {showPicks && highlights.length > 0 && (
        <section className="nc-featured" aria-label="Landmarks">
          {highlights.map(({ entry }) => (
            <button key={entry.key} onClick={() => onPick(entry.key)}>
              <Artwork entry={entry} />
              <b>{entry.name}</b>
              <ArrowUpRight aria-hidden />
            </button>
          ))}
        </section>
      )}
      {overlay ? (
        <LayerOverview
          onArea={onArea}
          overlay={overlay}
          count={results.length}
          constrained={!!query.trim() || !!need || changing || deadline}
          query={query}
        />
      ) : (
        <>
          <div className="nc-inline nc-tabs" aria-label="Results" role="group">
            <button aria-pressed={!activeDistricts} onClick={() => onDistricts(false)}>
              Places <b>{places.length}</b>
            </button>
            <button aria-pressed={activeDistricts} onClick={() => onDistricts(true)}>
              Districts <b>{zones.length}</b>
            </button>
            {filtered && (
              <button className="nc-text" onClick={clear}>
                Reset
              </button>
            )}
          </div>
          <p className="sr-only" role="status">
            {results.length} {activeDistricts ? "districts" : "places"}
          </p>
        </>
      )}
      {!results.length ? (
        overlay ? null : (
          <div className="nc-empty">
            <p>No matches for this trip.</p>
            <button onClick={clear}>Clear filters</button>
          </div>
        )
      ) : (
        <div className="nc-results">
          {results.map(({ entry, minutes }) => (
            <AddressRow key={entry.key} {...{ entry, minutes, onPick, overlay, query }} />
          ))}
        </div>
      )}
    </>
  );
}

type DetailsProps = {
  overlay: ActiveLayers | null;
  query: string;
  entry: Entry;
  here: PlaceHere | undefined;
  districtPlaces: Match[];
  onPick: (key: string) => void;
  openDossier: () => void;
  children: ReactNode;
};

export function PlacePanel({
  overlay,
  query,
  entry,
  here,
  districtPlaces,
  onPick,
  openDossier,
  children,
}: DetailsProps) {
  const { district, isDistrict, name, signal } = entry;
  const business = here?.business ?? [];
  const people = here?.people ?? [];
  const blurb = isDistrict ? district.blurb : getPlace(entry.key)?.blurb;
  return (
    <>
      <div className="nc-photo">
        <Artwork entry={entry} />
        <div>
          <span>{isDistrict ? "District " + district.code : district.name}</span>
          <h2>{name}</h2>
        </div>
      </div>
      <div className="nc-inline nc-detail-nav">
        <button className="nc-text" onClick={openDossier}>
          Full dossier <ArrowUpRight />
        </button>
        {!isDistrict && (
          <button className="nc-text" onClick={() => onPick(district.key)}>
            {district.name}
            <ChevronRight />
          </button>
        )}
      </div>
      {overlay && <LayerDetails overlay={overlay} query={query} entry={entry} />}
      {signal && !overlay?.notes.get(entry.key)?.some((n) => n.title === signal.label) && (
        <div className="nc-signal">
          <Radio />
          {signal.label} · {signal.placeName}
        </div>
      )}
      {children}
      {!isDistrict && (
        <section className="nc-venue">
          {(entry.home ||
            entry.clinic ||
            entry.practice ||
            entry.closed ||
            !!entry.services.length) && (
            <div className="nc-tags">
              {entry.closed && <span>Closed</span>}
              {entry.clinic && <span>Stackside Clinic</span>}
              {entry.home && <span>Home</span>}
              {entry.practice && <span>Your ripperdoc</span>}
              {!entry.closed && entry.services.map((id) => <span key={id}>{needs[id]}</span>)}
            </div>
          )}
          {here?.conditions?.map((text) => (
            <p key={text}>{text}</p>
          ))}
          {!!people.length && (
            <>
              <h3>People you know here now</h3>
              <p>{people.join(" · ")}</p>
            </>
          )}
          {!!business.length && (
            <>
              <h3>Available here</h3>
              {business.map(({ label, detail }) => (
                <div className="nc-business" key={label}>
                  <b>{label}</b>
                  <span>{detail}</span>
                </div>
              ))}
            </>
          )}
          {entry.services.includes("chrome") && !entry.practice && (
            <p className="nc-note">Installations require your own ripperdoc.</p>
          )}
          {here?.lastVisit && <p className="nc-note">{here.lastVisit}</p>}
        </section>
      )}
      {blurb && <p className="nc-blurb">{blurb}</p>}
      {isDistrict && (
        <section>
          <h3>Places in {name}</h3>
          {districtPlaces.map(({ entry, minutes }) => (
            <AddressRow key={entry.key} {...{ entry, minutes, onPick, overlay, query }} />
          ))}
          {!districtPlaces.length && <p className="nc-note">No places in range.</p>}
        </section>
      )}
    </>
  );
}
