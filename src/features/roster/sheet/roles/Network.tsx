import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { LEDGER_EVENTS, matterLine, whenDue, operatorHaggleBonus, OPERATOR_HAGGLE } from "@/engine";
import { RosterPortrait } from "../../RosterPortrait";
import { Inspect, Picks, Readout, Stage } from "./Stage";
import { artwork, handle, rankOf, type Props } from "./stageModel";
import { directory, type Contact } from "./directory";
import { useRecords } from "./useRecords";
import "./network.css";

const positions = [
  [50, 46],
  [18, 23],
  [82, 23],
  [18, 73],
  [82, 73],
] as const;

function Face({ person }: { person: Contact }) {
  return person.image ? (
    <img src={person.image} alt="" />
  ) : (
    <span aria-hidden>
      {person.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")}
    </span>
  );
}

function ContactFile({ person, status }: { person: Contact; status: string | null }) {
  return (
    <div className="rs-contact-file">
      <div>
        <Face person={person} />
      </div>
      <div>
        <h3>{person.name}</h3>
        <div className="rs-kicker">
          {person.relation}
          {person.tone === "dead" ? "   /   Deceased" : ""}
        </div>
        {person.met && <p>{person.met}</p>}
        {person.open.length > 0 && (
          <ul className="rs-ledger">
            {person.open.map((line, i) => (
              <li key={i}>
                <strong>{line}</strong>
              </li>
            ))}
          </ul>
        )}
        {person.facts.length > 0 && (
          <ul className="rs-ledger">
            {person.facts.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
        {status ? (
          <p role="status">{status}</p>
        ) : (
          !person.open.length && !person.facts.length && <p>No dealings on record.</p>
        )}
      </div>
    </div>
  );
}
function Suppliers({ file, list }: Props & { list: ReturnType<typeof directory>["suppliers"] }) {
  const rank = rankOf(file);
  const bonus =
    OPERATOR_HAGGLE &&
    operatorHaggleBonus({ abilityId: "operator", rank, skillId: OPERATOR_HAGGLE.skillId });
  return (
    <>
      <Readout title="Operator" tag={"Rank " + rank}>
        {bonus != null && (
          <p>
            +{bonus} on a Haggle roll / {OPERATOR_HAGGLE?.formula}
          </p>
        )}
      </Readout>
      {list.length ? (
        <ul className="rs-ledger">
          {list.map(({ vendor, day }) => (
            <li key={vendor.id}>
              <strong>{vendor.label}</strong> / Last visit on Day {day}
              <p>{vendor.line}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rs-note">No supplier visits on record.</p>
      )}
    </>
  );
}

export function Network({ file }: Props) {
  const rows = useRecords(
    file,
    LEDGER_EVENTS.peopleRemember,
    LEDGER_EVENTS.lifeFightSettled,
    LEDGER_EVENTS.shopSeen,
  );
  const { contacts, matters, today, suppliers } = useMemo(
    () => directory(file, rows.data ?? []),
    [file, rows.data],
  );
  const historyStatus = rows.isError
    ? "Contact history unavailable."
    : rows.isLoading
      ? "Checking records…"
      : null;
  const [section, setSection] = useState(0);
  const [query, search] = useState<string | null>(null);
  const [selection, choose] = useState<string>();
  const matches = contacts.filter(
    (c) =>
      !query ||
      [c.name, c.relation].some((s) => s.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const selected = matches.find((c) => c.id === selection) ?? matches[0];
  const index = selected ? matches.indexOf(selected) : 0;
  const line = [...matches.slice(index), ...matches.slice(0, index)].slice(0, 5);
  function focus(person: Contact) {
    choose(person.id);
    setSection(0);
  }
  const change = (step: number) =>
    focus(matches[(index + step + matches.length) % matches.length]!);
  const filtered = matters.filter((m) =>
    section === 1
      ? m.kind === "promise" || m.kind === "plan"
      : m.kind === "owes_you" || m.kind === "you_owe",
  );
  return (
    <Stage
      title="The network"
      status={
        contacts.length ? (
          <button
            className="rs-quiet rs-find"
            type="button"
            aria-expanded={query !== null}
            onClick={() => search(query === null ? "" : null)}
          >
            {query === null ? (
              <>
                <Search aria-hidden />
                Find
              </>
            ) : (
              <>
                <X aria-hidden />
                Clear
              </>
            )}
          </button>
        ) : (
          "Operator " + rankOf(file)
        )
      }
    >
      {query !== null && (
        <input
          className="rs-search"
          type="search"
          autoFocus
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Name or relationship"
          aria-label="Find contact"
        />
      )}
      <div className="rs-scene rs-web">
        <img
          className="rs-art"
          src={artwork("network")}
          alt="Rain on the waterfront behind a club lit in neon"
        />
        {line.length > 1 && (
          <svg className="rs-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {line.slice(1).map((contact, i) => (
              <line
                key={contact.id}
                x1="50"
                y1="46"
                x2={positions[i + 1]![0]}
                y2={positions[i + 1]![1]}
                stroke={i === 0 || i === 3 ? "#ff146b" : "#3ff4fa"}
              />
            ))}
          </svg>
        )}
        {line.map((person, i) => {
          const [x, y] = positions[i]!;
          return (
            <button
              key={person.id}
              type="button"
              aria-pressed={!i}
              className="rs-node"
              style={{ left: x + "%", top: y + "%" }}
              onClick={() => focus(person)}
              aria-label={person.name}
            >
              <Face person={person} />
              <b>{person.name.split(" ")[0]}</b>
            </button>
          );
        })}
        {!selected && (
          <div className="rs-node rs-self">
            <RosterPortrait entry={file.data.character} />
            <b>{handle(file)}</b>
          </div>
        )}
        {matches.length > 1 && (
          <div className="rs-switch">
            <button type="button" aria-label="Previous contact" onClick={() => change(-1)}>
              <ChevronLeft aria-hidden />
            </button>
            <span>
              {index + 1} / {matches.length}
            </span>
            <button type="button" aria-label="Next contact" onClick={() => change(1)}>
              <ChevronRight aria-hidden />
            </button>
          </div>
        )}
      </div>
      <Picks
        label="Network"
        items={["Contacts", "Favors", "Debts", "Suppliers"]}
        selected={section}
        change={setSection}
      />
      {historyStatus && <p role="status">{historyStatus}</p>}
      {section === 0 &&
        (selected ? (
          <div className="rs-row rs-with-action">
            <div className="rs-person">
              <Inspect className="rs-ticket" title="The other half · Ticket 001" trigger={<span />}>
                <div className="rs-closeup">
                  <img
                    src={artwork("gig-wall")}
                    alt="A turquoise pick and concert ticket"
                    style={{ width: "254%", left: "-146%", top: "-142%" }}
                  />
                </div>
                <p>The torn ticket still says 001. A matching stub hangs on a Rockerboy’s wall.</p>
              </Inspect>
              <Readout title={selected.name} tag={selected.relation}>
                <p>
                  {selected.tone === "dead"
                    ? "Deceased"
                    : (selected.open[0] ?? selected.met ?? selected.facts.at(-1))}
                </p>
              </Readout>
            </div>
            <Inspect title="Open contact" trigger="Open contact" className="rs-go">
              <ContactFile person={selected} status={historyStatus} />
            </Inspect>
          </div>
        ) : query ? (
          <p role="status">No contacts match that search.</p>
        ) : (
          <Readout title={handle(file)} tag="Operator">
            <p>Meet people in Life to add them to your network.</p>
          </Readout>
        ))}
      {section !== 0 &&
        !historyStatus &&
        (section === 3 ? (
          <Suppliers file={file} list={suppliers} />
        ) : filtered.length ? (
          <ul className="rs-ledger">
            {filtered.map((m) => (
              <li key={m.id}>
                <strong>{m.name}</strong> / {whenDue(m.due, today)}
                <p>{matterLine(m)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rs-note">
            {section === 1 ? "No open promises or plans." : "No outstanding debts."}
          </p>
        ))}
    </Stage>
  );
}
