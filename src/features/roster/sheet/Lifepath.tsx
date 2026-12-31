import { House, MapPin } from "lucide-react";
import { LIFEPATH_ROLES, REPUTATION } from "@/engine";
import { readGeneralLifepath, SINGLE_LIFEPATH_TABLES } from "@/features/chargen/lifepathState";
import { readRoleLifepath } from "@/features/chargen/roleLifepathState";
import {
  enemySentences,
  friendSentence,
  languageSentence,
  loveSentence,
  roleLifepathSentences,
  sentenceFor,
} from "@/features/chargen/lifepathNarrative";
import { rapSheet, sourceFromCharacter } from "@/features/rapsheet/rapSheetModel";
import { rolePicture } from "@/features/creator/pictures";
import type { SheetFile } from "./living";

export function LifeStory({ file, print = false }: { file: SheetFile; print?: boolean }) {
  const { state, role, data } = file;
  const { roleId } = state;
  const general = readGeneralLifepath(state.lifepath.general);
  const past = readRoleLifepath(state.lifepath.roleSpecific, roleId);
  const people = rapSheet(file.live?.source ?? sourceFromCharacter(data)).associates;
  const memories = [
    ...SINGLE_LIFEPATH_TABLES.flatMap((id) =>
      general.entries[id] ? [sentenceFor(general.entries[id]!)] : [],
    ),
    ...(general.language ? [languageSentence(general.language)] : []),
    ...general.friends.map(friendSentence),
    ...general.tragicLove.map(loveSentence),
    ...general.enemies.flatMap(enemySentences),
  ];
  // The print view renders even on Overview. A file with an unfamiliar Role
  // can still show its general history without looking up a missing table.
  const work =
    roleId && Object.hasOwn(LIFEPATH_ROLES.roles, roleId)
      ? roleLifepathSentences(roleId, past.entries)
      : [];
  return (
    <>
      <section>
        <h2 className="cs-section">Lifepath</h2>
        <h3>{[state.name, state.pronouns, state.age].filter(Boolean).join(" · ")}</h3>
        {state.selfDescription && <p>{state.selfDescription}</p>}
        {memories.length > 0 && <p>{memories.join(" ")}</p>}
        {!memories.length && !state.selfDescription && <p>No personal history recorded.</p>}
      </section>
      {people.length > 0 && (
        <section>
          <h2 className="cs-section">People in your life</h2>
          <div className="cs-people">
            {people.map((p) => (
              <figure key={p.relation}>
                {!print && p.image && <img src={p.image} alt="" />}
                <figcaption>
                  <small>{p.relation}</small>
                  {p.name}
                  {p.tone === "dead" && " · Deceased"}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {work.length > 0 && (
        <section>
          <h2 className="cs-section">{role} Lifepath</h2>
          {work.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      )}
    </>
  );
}
export function Lifepath({ file }: { file: SheetFile }) {
  const { home, data, sheet } = file;
  const fallback = rolePicture(data.character.role);
  const { plan } = sheet.finance;
  return (
    <div className="cs-life cs-pane">
      <header className="cs-life-banner">
        <img src={home.image || fallback.src} alt="" />
        <div>
          <h2>
            <House aria-hidden />
            {home.housing}
          </h2>
          {home.location && (
            <p>
              <MapPin aria-hidden />
              {[home.place, home.location].filter((s, i, a) => s && a.indexOf(s) === i).join(" · ")}
            </p>
          )}
        </div>
      </header>
      <div className="cs-rent">
        <div>
          <span>Rent</span> {home.rent} eb / {plan.rentPeriod}
        </div>
        <div>
          <span>Lifestyle</span> {home.lifestyle}
        </div>
        <div>
          <span>Living cost</span> {sheet.finance.lifestyleCost} eb / {plan.lifestyleCostPeriod}
        </div>
      </div>
      {!file.live && <p>{plan.rentNote ?? plan.firstMonthNote}</p>}
      {file.live?.owned && <p>You own this home.</p>}
      {file.live && (
        <section>
          <h2 className="cs-section">Reputation {file.live.reputation.level}</h2>
          <p>{file.live.reputation.whoKnows ?? "Word hasn’t spread yet."}</p>
        </section>
      )}
      <LifeStory file={file} />
      <details>
        <summary>Reputation ladder</summary>
        <p>
          {REPUTATION.note} {REPUTATION.encounterRule}
        </p>
        <ol>
          {REPUTATION.levels.map((l) => (
            <li key={l.level}>
              <b>{l.level}</b>
              {l.whoKnows}
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
