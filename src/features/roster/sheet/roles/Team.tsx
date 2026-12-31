import { useState } from "react";
import {
  execPerks,
  LOYALTY_GAINS,
  LOYALTY_LOSSES,
  TEAM_MEMBER_CLASSES,
  teamMemberSlots,
} from "@/engine";
import { execTeam } from "@/features/play/roleAbilityModel";
import { RosterPortrait } from "../../RosterPortrait";
import { Inspect, Picks, Readout, Stage } from "./Stage";
import { artwork, handle, rankOf, type Props } from "./stageModel";
import "./team.css";

// The save has a class and a name but no likeness. These are specialty
// illustrations, just like the ones on the character creator's Role cards.
const photos: Record<string, number> = {
  Bodyguard: 0,
  Technician: 1,
  Driver: 2,
  "Covert Operative": 3,
  Netrunner: 4,
};
function Specialty({ name }: { name: string }) {
  const at = photos[name] ?? 5;
  return (
    <span
      aria-hidden
      className="rs-staff-photo"
      style={{ backgroundPosition: (at % 3) * 50 + "% " + (at < 3 ? 0 : 100) + "%" }}
    />
  );
}

function Badge({ file }: Props) {
  return (
    <span className="rs-badge">
      <RosterPortrait entry={file.data.character} />
      <span>
        {handle(file)}
        <b>Intern</b>
      </span>
    </span>
  );
}

function Loyalty() {
  return (
    <ul className="rs-ledger">
      {[...LOYALTY_GAINS, ...LOYALTY_LOSSES].map((item) => (
        <li key={item.id}>
          <strong>
            {item.delta > 0 ? "+" : ""}
            {item.delta}
          </strong>{" "}
          / {item.label}
        </li>
      ))}
    </ul>
  );
}

export function Team({ file }: Props) {
  const rank = rankOf(file);
  const team = file.live && execTeam(file.live.campaign, file.data);
  const slots = team?.slots ?? teamMemberSlots(rank);
  const members = team?.members ?? [];
  const [section, set] = useState(0);
  const [seat, select] = useState(0);
  const [specialty, pick] = useState(TEAM_MEMBER_CLASSES[0]!);
  const member = members[seat];
  const { home } = file;
  const count = Math.max(slots, members.length);
  return (
    <Stage title="Chain of command" status={members.length + " / " + slots + " staffed"}>
      <div className="rs-scene rs-suite">
        <img
          className="rs-art"
          src={artwork("office")}
          alt="The lights come on in a gold and glass corner office"
        />
        <div className="rs-director">
          <RosterPortrait entry={file.data.character} />
          <b>{handle(file)}</b> / Exec
        </div>
        {count > 0 && (
          <div className="rs-staff" role="group" aria-label="Team positions">
            {Array.from({ length: count }, (_, index) => {
              const person = members[index];
              const role =
                person?.memberClass ??
                (seat === index
                  ? specialty
                  : TEAM_MEMBER_CLASSES[index % TEAM_MEMBER_CLASSES.length]!);
              return (
                <button
                  type="button"
                  key={index}
                  aria-label={person?.name ?? "Open position " + (index + 1)}
                  aria-pressed={seat === index}
                  onClick={() => {
                    select(index);
                    pick(role);
                    set(0);
                  }}
                >
                  <Specialty name={role} />
                  <span>
                    <b>{person?.name ?? "Open"}</b>
                    {role}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <Inspect title="First ID · Intern" className="rs-old-id" trigger={<Badge file={file} />}>
          <div className="rs-employee-id">
            <Badge file={file} />
          </div>
          <p>A corner worn smooth. The magnetic stripe has been dead for years.</p>
        </Inspect>
      </div>
      <Picks
        label="Company"
        items={["Team", "Benefits", "Housing", "Loyalty"]}
        selected={section}
        change={set}
      />
      {section === 0 &&
        (!slots && !member ? (
          <p className="rs-note">No team positions at this rank.</p>
        ) : member ? (
          <div className="rs-row rs-with-action">
            <Readout title={member.name} tag={"Loyalty " + member.loyalty}>
              <p>{member.memberClass}</p>
            </Readout>
            <Inspect title="Open file" className="rs-go" trigger="Open file">
              <div className="rs-contact-file">
                <div>
                  <Specialty name={member.memberClass} />
                </div>
                <div>
                  <h3>{member.name}</h3>
                  <div className="rs-kicker">{member.memberClass}</div>
                  <p>Reports to {handle(file)}</p>
                  <dl className="rs-statgrid">
                    <div>
                      <dt>Loyalty</dt>
                      <dd>{member.loyalty}</dd>
                    </div>
                    <div>
                      <dt>STAT roll</dt>
                      <dd>{member.statRoll || "Unrecorded"}</dd>
                    </div>
                  </dl>
                  <p className="rs-note">Team changes are made in Life.</p>
                </div>
              </div>
            </Inspect>
          </div>
        ) : (
          <>
            <Readout title="Open position" tag="Specialty preview">
              <p>Recruit a team member in Life.</p>
            </Readout>
            <div className="rs-strip" role="group" aria-label="Preview specialties">
              {TEAM_MEMBER_CLASSES.map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={specialty === name}
                  onClick={() => pick(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        ))}
      {section === 1 && (
        <>
          <h3>Teamwork / Rank {rank}</h3>
          <ul className="rs-ledger">
            {execPerks(rank).map((perk) => (
              <li key={perk}>{perk}</li>
            ))}
          </ul>
        </>
      )}
      {section === 2 && (
        <Readout
          title={home.housing}
          tag={
            file.live?.owned ? "Owned" : home.rent + " eb / " + file.sheet.finance.plan.rentPeriod
          }
        >
          <p>{[home.place, home.location, home.lifestyle].filter(Boolean).join("   /   ")}</p>
        </Readout>
      )}
      {section === 3 && (
        <>
          <h3>What changes loyalty</h3>
          <Loyalty />
        </>
      )}
    </Stage>
  );
}
