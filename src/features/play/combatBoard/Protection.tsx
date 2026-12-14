import { useMemo, useState } from "react";
import { ArrowRight, Drama, Footprints, Megaphone, ShieldCheck, Waypoints } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { battlefieldFor, type Point } from "@/engine";
import {
  interventionPreview,
  methods,
  type Approach,
  type ProtectionChoice,
  type Voice,
} from "@/engine/intervention";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import type { ReachField } from "@/engine/grid";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { interventionStakes } from "../intervention";
import {
  gripWarning,
  describeOutlook,
  outlook,
  protectivePositions,
  type Outlook,
} from "../protectionRoutes";
import { protectionRoster, interpretProtection } from "../protectionIdea";
import type { Project } from "./boardTypes";
import "./protection.css";

export type ProtectionControls = {
  voice: Voice;
  idea: ProtectionIdea | undefined;
  close: () => void;
  commit: (choice: ProtectionChoice) => void;
};

export function PlanButton({ resume, open }: { resume?: string | undefined; open: () => void }) {
  return (
    <button className="protect-launch" onClick={open}>
      <ShieldCheck size={22} />
      <span>
        <b>{resume ? "Return to plan · " + resume : "Protect someone"}</b>
        <small>Find a position or draw attention</small>
      </span>
      <ArrowRight size={18} />
    </button>
  );
}

export function ProtectionDialog({
  live,
  controls,
  reach,
  initial,
  close,
  preview,
  enabled,
}: {
  live: LiveEncounter;
  controls: ProtectionControls;
  reach: ReachField | null;
  initial: ProtectionIdea;
  close: () => void;
  preview: (at: Point, idea: ProtectionIdea) => void;
  enabled: boolean;
}) {
  const roster = protectionRoster(live);
  const [idea, setIdea] = useState(initial);
  const [text, setText] = useState(idea.text);
  const [pending, setPending] = useState(false);
  const [personId, pickPerson] = useState(
    idea.personId ?? (!idea.text && roster.people.length === 1 ? roster.people[0]!.id : ""),
  );
  const [targetId, pickTarget] = useState(idea.targetId ?? "");
  const [method, setMethod] = useState<Approach | undefined>(idea.method);
  const person = roster.people.find((p) => p.id === personId);
  const target = roster.opponents.find((p) => p.id === targetId);
  const check =
    method &&
    person &&
    target &&
    interventionPreview({ ...live, arena: battlefieldFor(live) }, controls.voice, {
      targetId,
      personId,
      method,
    });
  const stakes = interventionStakes(live, targetId);
  const grip = gripWarning(live);
  const positions = useMemo(
    () => (reach && personId ? protectivePositions(live, reach, personId, targetId) : []),
    [live, reach, personId, targetId],
  );
  const route = person && outlook(live, person.id);
  const dirty = text !== idea.text;
  const revise = async () => {
    if (!text.trim() || pending) return;
    setPending(true);
    try {
      const next = await interpretProtection(live, text, true);
      if (!next) return;
      setIdea(next);
      pickPerson(next.personId ?? "");
      pickTarget(next.targetId ?? "");
      setMethod(next.method);
    } finally {
      setPending(false);
    }
  };
  const locked = !enabled || pending || dirty;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="protect-dialog">
        <header>
          <div className="protect-label">ROUND {live.state.round}　/　MAKE YOUR OWN PLAY</div>
          <DialogTitle>Buy them time</DialogTitle>
          <DialogDescription>Plan for free. Their next turn is still theirs.</DialogDescription>
        </header>
        <div className="protect-edit">
          <input
            aria-label="Your protective idea"
            value={text}
            disabled={pending}
            maxLength={1200}
            onChange={(e) => setText(e.currentTarget.value)}
            placeholder={
              live.sceneContext?.evacuation
                ? "Keep the enforcer busy while Val runs…"
                : "Step between Ganger 1 and the courier…"
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void revise();
              }
            }}
          />
          <button disabled={!text.trim() || pending || !dirty} onClick={() => void revise()}>
            {pending ? "Reading…" : "Review"}
          </button>
        </div>
        {idea.note && !dirty && <p className="protect-note">{idea.note}</p>}
        {dirty && (
          <p role="status" className="protect-note">
            Review your new wording before choosing a step.
          </p>
        )}
        <div className="protect-columns">
          <section>
            <div className="protect-label">01　/　Protect</div>
            <div className="protect-list">
              {roster.people.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={p.id === personId}
                  onClick={() => pickPerson(p.id)}
                >
                  {p.name}
                </button>
              ))}
              {!roster.people.length && <p>No one left to escort.</p>}
            </div>
            {route && (
              <div className="protect-route">
                <Waypoints size={18} />
                <span>
                  <small>Current route</small>
                  {describeOutlook(route)}
                </span>
              </div>
            )}
            <div className="protect-label">02　/　Opponent</div>
            <div className="protect-list opponent">
              {roster.opponents.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={p.id === targetId}
                  onClick={() => pickTarget(p.id)}
                >
                  {p.name}
                </button>
              ))}
              {!roster.opponents.length && <p>No opposition left.</p>}
            </div>
            {person && (
              <>
                <div className="protect-label">Position　/　Move only</div>
                <div className="protect-stops">
                  {positions.map((p) => (
                    <button
                      key={p.at.x + "-" + p.at.y}
                      disabled={locked}
                      onClick={() =>
                        preview(p.at, {
                          text: idea.text,
                          goal: idea.goal,
                          personId,
                          ...(targetId ? { targetId } : {}),
                          ...(method ? { method } : {}),
                        })
                      }
                    >
                      <Footprints size={16} />
                      <span>
                        <b>
                          Preview {p.cost} {p.cost === 1 ? "square" : "squares"}
                        </b>
                        <small>
                          {p.delta?.text ??
                            (p.between
                              ? "Step between them"
                              : p.clear
                                ? "In sight of opponent"
                                : "Step aside")}
                        </small>
                      </span>
                      <ArrowRight size={15} />
                    </button>
                  ))}
                </div>
                <small>
                  {positions.length
                    ? "Blocks space only. Check the route before committing."
                    : "No suggested stop within your remaining Move."}
                </small>
              </>
            )}
          </section>
          <section>
            <div className="protect-label">03　/　Draw attention · 1 Action</div>
            <div className="protect-methods">
              <button
                aria-pressed={method === "persuasion"}
                onClick={() => setMethod("persuasion")}
              >
                <Megaphone size={18} />
                <b>Challenge</b>
                <small>Persuasion</small>
              </button>
              <button aria-pressed={method === "acting"} onClick={() => setMethod("acting")}>
                <Drama size={18} />
                <b>Make a scene</b>
                <small>Acting</small>
              </button>
            </div>
            <div className="protect-result" aria-live="polite">
              {check && method ? (
                <>
                  <div className="protect-score">
                    <strong>{check.percent}%</strong>
                    <span>
                      COOL + {check.a.roll.skillLabel} ({check.a.base})<br />
                      vs {check.target.name} ({check.b.base})
                    </span>
                  </div>
                  <div className="protect-meter">
                    <i style={{ width: check.percent + "%" }} />
                  </div>
                  {check.reason && <p className="protect-note">{check.reason}</p>}
                  <p>
                    <b>Win</b> · {check.target.name} spends their next turn answering you here if
                    still in the fight. Other opponents keep their plans.
                  </p>
                  {stakes.watch && <p>Breaks the watch on {stakes.watch}.</p>}
                  {stakes.intercept && (
                    <p>
                      Calls off the interception at {stakes.intercept}. Occupied squares still block
                      passage.
                    </p>
                  )}
                  <p>
                    <b>Lose or tie</b> · Action spent. Their plan stands.
                  </p>
                </>
              ) : (
                <p>
                  {!person
                    ? "Choose who needs time."
                    : !target
                      ? "Pick one opponent to draw away from " + person.name + "."
                      : "Choose how to get " + target.name + "’s attention."}
                </p>
              )}
            </div>
            <small>Once per opponent · No Luck · No change to orders</small>
            {grip && <p className="protect-note">Acting or moving releases your grip.</p>}
          </section>
        </div>
        <footer>
          <button onClick={close}>Cancel</button>
          <button
            className="protect-roll"
            disabled={locked || !check || !!check.reason}
            onClick={() => {
              if (!check || check.reason || !method || locked) return;
              close();
              controls.commit({ targetId, personId, method });
            }}
          >
            {method && target
              ? "Roll · " + methods[method] + " · " + target.name
              : "Choose your play"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectedPath({
  next,
  project,
  ui,
  risk,
}: {
  next: Outlook;
  project: Project;
  ui: number;
  risk: boolean;
}) {
  const end = project(next.path.at(-1)!);
  const points = next.path
    .map((p) => {
      const q = project(p);
      return q.x + "," + q.y;
    })
    .join(" ");
  return (
    <g
      pointerEvents="none"
      aria-hidden="true"
      data-projected-person={next.id}
      stroke={risk ? "#ff9076" : "#77ffe6"}
      fill="none"
    >
      <polyline points={points} stroke="#03161e" strokeWidth={6 * ui} />
      <polyline points={points} strokeDasharray={6 * ui + " " + 4 * ui} strokeWidth={3 * ui} />
      <ellipse cx={end.x} cy={end.y} rx={18 * ui} ry={10 * ui} strokeWidth={2 * ui} />
      {next.blocked && (
        <path
          transform={`translate(${end.x} ${end.y}) scale(${ui})`}
          d="M-6 -6L6 6M-6 6L6 -6"
          strokeWidth={3}
        />
      )}
    </g>
  );
}
