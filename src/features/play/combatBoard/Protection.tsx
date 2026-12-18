import { useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Drama, Footprints, Megaphone, ShieldCheck } from "lucide-react";
import { hasSceneReview } from "../sceneIdea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { coverDestroyed } from "@/engine/cover";
import { battlefieldFor, playerCombatant, type Point } from "@/engine";
import {
  interventionPreview,
  methods,
  type Approach,
  type ProtectionChoice,
  type Voice,
} from "@/engine/intervention";
import { officeReading } from "@/engine/officeMeaning";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import type { ReachField } from "@/engine/grid";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { interventionStakes } from "../intervention";
import {
  gripWarning,
  forecastWin,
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
  reviewOffice?: ((input: string, previous: string) => Promise<boolean>) | undefined;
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
  onDispatch,
}: {
  live: LiveEncounter;
  controls: ProtectionControls;
  reach: ReachField | null;
  initial: ProtectionIdea;
  close: () => void;
  preview: (at: Point, idea: ProtectionIdea) => void;
  enabled: boolean;
  onDispatch?: (() => void) | undefined;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const roster = protectionRoster(live);
  const [idea, setIdea] = useState(initial);
  const [previous, setPrevious] = useState<ProtectionIdea[]>([]);
  const [unresolved, setUnresolved] = useState(false);
  const [text, setText] = useState(idea.text);
  const [pending, setPending] = useState(false);
  const [personId, pickPerson] = useState(
    idea.personId ?? (!idea.text && roster.people.length === 1 ? roster.people[0]!.id : ""),
  );
  const [targetId, pickTarget] = useState(idea.targetId ?? "");
  const [method, setMethod] = useState<Approach | undefined>(idea.method);
  const person = roster.people.find((p) => p.id === personId);
  const target = roster.opponents.find((p) => p.id === targetId);
  const check = useMemo(
    () =>
      method &&
      personId &&
      targetId &&
      interventionPreview({ ...live, arena: battlefieldFor(live) }, controls.voice, {
        targetId,
        personId,
        method,
      }),
    [method, personId, targetId, controls.voice, live],
  );
  const stakes = interventionStakes(live, targetId);
  const handoff = live.data[playerCombatant(live.state)!.id]!.dispatch?.handoff;
  const grip = gripWarning(live);
  const positions = useMemo(
    () => (reach && personId ? protectivePositions(live, reach, personId, targetId) : []),
    [live, reach, personId, targetId],
  );
  const forecast = useMemo(() => {
    if (!personId) return;
    const current = outlook(live, personId);
    return { current, projected: check && method ? forecastWin(live, check, method) : undefined };
  }, [live, personId, method, check]);
  const dirty = text !== idea.text;
  const revise = async () => {
    if (!text.trim() || pending) return;
    setPending(true);
    try {
      // A clarification in Buy them time can reveal the player actually
      // meant to observe or mislead. Only switch to another preview.
      const courier = roster.people.find((p) => p.id === roster.courier);
      if (
        controls.reviewOffice &&
        (hasSceneReview(text, live) || (courier && officeReading(text, courier.name).effect)) &&
        (await controls.reviewOffice(text, idea.text))
      ) {
        close();
        return;
      }
      const focus = unresolved ? previous.at(-1) : idea;
      const next = await interpretProtection(live, text, true, {
        ...(focus?.positionFirst && { positionFirst: true }),
        ...(focus?.escape && { escape: focus.escape }),
        personId,
        targetId,
        ...(method && { method }),
      });
      if (!next) return;
      const saved: ProtectionIdea = { ...idea, personId, targetId };
      if (method) saved.method = method;
      else delete saved.method;
      // A second failed reply is still a correction of the last good plan.
      if (!unresolved) setPrevious((list) => [...list.slice(-5), saved]);
      // A failed amendment must not erase the last selection or arm its roll.
      const hold =
        (next.via === "fallback" || next.goal === "clarify" || next.goal === "options") &&
        !!(personId || targetId || method);
      setUnresolved(hold);
      setIdea({ ...next, history: [...(idea.history ?? []), idea.text].filter(Boolean) });
      if (hold) return;
      pickPerson(next.personId ?? "");
      pickTarget(next.targetId ?? "");
      setMethod(next.method);
    } finally {
      setPending(false);
    }
  };
  const locked = !enabled || pending || dirty || unresolved;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="protect-dialog"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
      >
        <div className="protect-scroll">
          <header>
            <div className="protect-label">
              ROUND {live.state.round} / MAKE YOUR OWN PLAY
              {idea.text && !dirty && (
                <>
                  {" "}
                  ·{" "}
                  {idea.via === "model"
                    ? "AI assisted"
                    : idea.via === "fallback"
                      ? "Local fallback"
                      : "Local"}
                </>
              )}
            </div>
            <DialogTitle ref={heading} tabIndex={-1} className="outline-none">
              Buy them time
            </DialogTitle>
            <DialogDescription>
              Preview for free. A Move and a diversion need separate confirmation.
            </DialogDescription>
          </header>
          <div className="protect-edit">
            <input
              aria-label="Your protective idea"
              value={text}
              disabled={pending}
              maxLength={MAX_DISPATCH_TEXT}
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
          {previous.length > 0 && (
            <div className="flex flex-wrap gap-2 items-center">
              {unresolved && (
                <p role="status">
                  Change unconfirmed. Your last selections are still shown. Revise again or restore
                  them to continue.
                </p>
              )}
              <button
                disabled={pending}
                onClick={() => {
                  const saved = previous.at(-1)!;
                  setIdea(saved);
                  setText(saved.text);
                  setPrevious((list) => list.slice(0, -1));
                  pickPerson(saved.personId ?? "");
                  pickTarget(saved.targetId ?? "");
                  setMethod(saved.method);
                  setUnresolved(false);
                }}
              >
                Restore previous review
              </button>
            </div>
          )}
          {!!idea.history?.length && (
            <details className="protect-history">
              <summary>Earlier wording · {idea.history.length}</summary>
              {idea.history.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </details>
          )}
          {idea.note && !dirty && <p className="protect-note">{idea.note}</p>}
          {dirty && (
            <p role="status" className="protect-note">
              Review your new wording before choosing a step.
            </p>
          )}
          <div className="protect-columns">
            <section>
              <div className="protect-label">01 / Protect</div>
              <div className="protect-list">
                {roster.people.map((p) => (
                  <button
                    key={p.id}
                    disabled={locked}
                    aria-pressed={p.id === personId}
                    onClick={() => pickPerson(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
                {!roster.people.length && <p>No one left to escort.</p>}
              </div>

              <div className="protect-label">02 / Opponent</div>
              <div className="protect-list opponent">
                {roster.opponents.map((p) => (
                  <button
                    key={p.id}
                    disabled={locked}
                    aria-pressed={p.id === targetId}
                    onClick={() => pickTarget(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
                {!roster.opponents.length && <p>No opposition left.</p>}
              </div>
              {forecast && (
                <RouteStudy
                  key={personId + "-" + targetId + "-" + method}
                  live={live}
                  targetId={targetId}
                  {...forecast}
                />
              )}
              {forecast?.current.waiting && onDispatch && live.sceneContext?.evidence && (
                <button
                  className="protect-switch-link"
                  disabled={locked}
                  onClick={() => {
                    close();
                    onDispatch();
                  }}
                >
                  Open The Switch to plan a handoff →
                </button>
              )}
              {person && (
                <>
                  <div className="protect-label">Position / Move only</div>
                  <div className="protect-stops">
                    {positions.map((p) => (
                      <button
                        key={p.at.x + "-" + p.at.y}
                        disabled={locked}
                        onClick={() =>
                          preview(p.at, {
                            ...idea,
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
                            {[
                              p.approach
                                ? "Toward a sightline · still short"
                                : p.between
                                  ? "Step between them"
                                  : p.clear
                                    ? "In reach and in sight"
                                    : null,
                              p.delta?.text,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Step aside"}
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
              <div className="protect-label">03 / Draw attention · 1 Action</div>
              <div className="protect-methods">
                <button
                  disabled={locked}
                  aria-pressed={method === "persuasion"}
                  onClick={() => setMethod("persuasion")}
                >
                  <Megaphone size={18} />
                  <b>Challenge</b>
                  <small>Persuasion</small>
                </button>
                <button
                  disabled={locked}
                  aria-pressed={method === "acting"}
                  onClick={() => setMethod("acting")}
                >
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
                      <b>Win</b> · If still in the fight, {check.target.name} spends their next turn
                      answering where you called from, even if you move away. Others keep their
                      plans.
                    </p>
                    {stakes.watch && <p>Breaks the watch on {stakes.watch}.</p>}
                    {stakes.intercept && (
                      <p>
                        Calls off the interception at {stakes.intercept}. Occupied squares still
                        block passage.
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
              {check && !check.reason && <small>Movement by others can change the forecast.</small>}
              {target && handoff?.success && (
                <small className="protect-memory">
                  {handoff.observers.includes(targetId)
                    ? target.name + " saw the handoff. You can occupy them, but they’ll remember."
                    : target.name + " didn't see the handoff."}
                </small>
              )}
              {grip && <p className="protect-note">Rolling or moving releases your grip.</p>}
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
        </div>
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

// A scale drawing of the saved room. The two routes are projections of
// engine steps, never alternative paths calculated by the view.
function RouteStudy({
  live,
  current,
  projected,
  targetId,
}: {
  live: LiveEncounter;
  current: Outlook;
  projected: ReturnType<typeof forecastWin>;
  targetId: string;
}) {
  const [compare, setCompare] = useState(true);
  const grid = useId();
  const arena = battlefieldFor(live),
    { width, height } = arena.extent;
  const win = compare && projected;
  const route = win ? win.after : current;
  const runner = live.data[playerCombatant(live.state)!.id]!.position;
  const target = live.data[targetId]?.position;
  const path = (line: Point[]) => line.map((p) => p.x + "," + p.y).join(" ");
  const finish = route.path.at(-1)!;
  const opponent = live.state.combatants[targetId]?.name;
  const first = win && (win.first ? opponent : current.name);
  return (
    <div className="protect-study">
      <svg
        viewBox={[-1, -1, width + 2, height + 2].join(" ")}
        role="img"
        aria-label={"Top view · " + route.name + " · " + describeOutlook(route)}
      >
        <defs>
          <pattern id={grid} width="2" height="2" patternUnits="userSpaceOnUse">
            <path d="M0 2V0H2" stroke="#2a4958" strokeWidth=".12" fill="none" />
          </pattern>
        </defs>
        <rect
          width={width}
          height={height}
          fill={"url(#" + grid + ")"}
          stroke="#50808b"
          strokeWidth=".2"
        />
        {arena.environment?.structures.map((w) => (
          <rect key={w.id} {...w.rect} fill="#59717a" />
        ))}
        {arena.cover?.map(
          (c) =>
            !coverDestroyed(c, live.cover) && (
              <rect key={c.id} {...c.rect} fill="#344e5d" stroke="#132532" strokeWidth=".15" />
            ),
        )}
        {win && (
          <polyline
            fill="none"
            points={path(current.path)}
            stroke="#a3b4c0"
            strokeWidth=".34"
            strokeDasharray=".55 .6"
          />
        )}
        <polyline points={path(route.path)} stroke="#6effdc" strokeWidth=".55" fill="none" />
        <circle
          cx={finish.x}
          cy={finish.y}
          r="1.12"
          fill="none"
          stroke="#6effdc"
          strokeWidth=".36"
        />
        <circle cx={route.path[0]!.x} cy={route.path[0]!.y} r="1" fill="#6effdc" />
        {target && (
          <>
            {win && (
              <polyline
                fill="none"
                points={path(win.path)}
                stroke="#ff987f"
                strokeWidth=".65"
                strokeDasharray=".8 .45"
              />
            )}
            <path
              d="M0 -1.45L1.35 1H-1.35Z"
              transform={"translate(" + target.x + " " + target.y + ")"}
              fill="#ff9076"
            />
          </>
        )}
        <rect
          x={runner.x - 1}
          y={runner.y - 1}
          width="2"
          height="2"
          stroke="#071722"
          strokeWidth=".22"
          fill="#ffe3a6"
        />
      </svg>
      <div aria-live="polite">
        {projected ? (
          <div className="protect-switch">
            <button aria-pressed={!compare} onClick={() => setCompare(false)}>
              Now
            </button>
            <button aria-pressed={compare} onClick={() => setCompare(true)}>
              On a win
            </button>
          </div>
        ) : (
          <small>Current route</small>
        )}
        <p>
          <b>{route.name}</b> · {describeOutlook(route)}
        </p>
        {win && (
          <small>
            {first} acts first of the pair.{" "}
            {win.delta?.text ??
              (route.waiting
                ? "No new orders sent."
                : win.first
                  ? "They answer before the runner moves. The route stays the same."
                  : "The runner moves before they can step aside. No immediate shortcut.")}
          </small>
        )}
        <small className="protect-key">
          <span>■ You</span> · <span>● Route</span>
          {target && (
            <>
              {" "}
              · <span>▲ Them</span>
            </>
          )}
        </small>
      </div>
    </div>
  );
}
