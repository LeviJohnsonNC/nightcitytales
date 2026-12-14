import { useState } from "react";
import { ArrowUpRight, Check, Hand, Handshake, Move, ShieldCheck, Users } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { battlefieldFor, playerCombatant, samePoint, tileOf, centreOf, type Point } from "@/engine";
import {
  contactTargets,
  contactPreview,
  contactNames,
  gripOn,
  type ContactChoice,
  type ContactKind,
  type ContactProfile,
  type contactIntent,
} from "@/engine/closeContact";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { PlaybackFrame } from "../combatPlayback";
import { contactRoute } from "../crewRoute";
import { activeWatch } from "../heldAction";
import type { Project } from "./boardTypes";
import "./contact.css";

export type ContactControls = {
  profile: ContactProfile;
  idea: ReturnType<typeof contactIntent>;
  close: () => void;
  commit: (choice: ContactChoice) => void;
};
const moves = {
  grab: [
    Hand,
    "Keep them here. They spend their next turn trying to break free. If they fail, restrain them next turn. Moving lets go.",
  ],
  shove: [
    Move,
    "Force them one square aside. Open a doorway or put their back to a wall. No damage.",
  ],
  restrain: [
    ShieldCheck,
    "Take them out of the fight alive. Requires a firm grip or a serious wound.",
  ],
  yield: [
    Handshake,
    "Give them a way out. A cornered, seriously wounded or controlled opponent can stand down.",
  ],
  assist: [
    Users,
    "Move a teammate or shift worker one clear square. They keep their own turn. No roll.",
  ],
} as const;

export function ContactButton({
  live,
  controls,
  enabled,
  onInspect,
}: {
  live: LiveEncounter;
  controls: ContactControls;
  enabled: boolean;
  onInspect: () => void;
}) {
  const { idea } = controls;
  const field = { ...live, arena: battlefieldFor(live) };
  const targets = contactTargets(field).sort(
    (a, b) =>
      Number(b.gripped) - Number(a.gripped) ||
      Number(b.near) - Number(a.near) ||
      Number(b.hostile) - Number(a.hostile),
  );
  const first = targets.find((c) => c.id === idea?.targetId) ?? targets[0];
  const [open, setOpen] = useState(!!idea);
  const [id, setId] = useState(idea && !idea.targetId ? "" : (first?.id ?? ""));
  const [kind, setKind] = useState<ContactKind>(
    idea?.kind ?? (first?.gripped ? "restrain" : first?.hostile ? "grab" : "assist"),
  );
  const [to, setTo] = useState<Point>();
  const target = targets.find((t) => t.id === id);
  const choice = { targetId: id, kind, ...(to ? { to } : {}) };
  const preview = open ? contactPreview(field, controls.profile, choice) : null;
  const available = targets.some((c) => c.near);
  const watch = open && activeWatch(live);
  const player = playerCombatant(live.state);
  const held = targets.find((c) => c.gripped);
  const shift = kind === "shove" || kind === "assist";
  const origin = preview && tileOf(field.arena, preview.from);
  const route = preview && !preview.reason ? contactRoute(live, choice) : undefined;
  const legal = enabled && preview && !preview.reason && !idea?.uncertain;
  function close() {
    setOpen(false);
    controls.close();
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (v) {
          onInspect();
          setId(first?.id ?? "");
          setKind(first?.gripped ? "restrain" : first?.hostile ? "grab" : "assist");
          setTo(undefined);
          setOpen(true);
        } else close();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={!enabled}
          aria-label="Close Contact"
          className="combat-contact"
          data-near={available}
          title={held ? "Moving releases " + held.name : "Close Contact"}
        >
          <Hand />
          <span>
            {held ? "Grip" : "Contact"}
            <small>{held ? "Stay in reach" : available ? "In reach" : "1 Action"}</small>
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="contact-dialog">
        <header>
          <span className="contact-code">ROUND {live.state.round} / 1 ACTION</span>
          <DialogTitle>Close Contact</DialogTitle>
          <DialogDescription>
            Change who controls this square. Keep your remaining Move.
          </DialogDescription>
        </header>
        {idea && (
          <div className="contact-intent">
            “{idea.text}”
            <p>
              {idea.uncertain
                ? "That sounds like more than one decision. Cancel and give a single instruction."
                : "Preview only · Confirm one action below. Extra details have no automatic effect."}
            </p>
          </div>
        )}
        {held && (
          <p className="contact-tip">
            {held.name} ·{" "}
            {live.data[held.id]?.grip?.tested
              ? "Firm grip. Moving or taking another Action lets go."
              : "Grabbed. Moving releases them before their escape attempt."}
          </p>
        )}
        {targets.length ? (
          <div className="contact-people" role="group" aria-label="Who is in reach">
            {targets.map((t) => (
              <button
                type="button"
                aria-pressed={t.id === id}
                key={t.id}
                onClick={() => {
                  setId(t.id);
                  setKind(
                    t.hostile
                      ? idea?.kind && idea.kind !== "assist"
                        ? idea.kind
                        : t.gripped
                          ? "restrain"
                          : "grab"
                      : "assist",
                  );
                  setTo(undefined);
                }}
              >
                {t.name}
                <small>
                  {t.gripped ? "In your grasp" : t.near ? "Within reach" : "Move closer"}
                </small>
              </button>
            ))}
          </div>
        ) : (
          <p>No one nearby can take part.</p>
        )}
        {target && preview && (
          <>
            <div className="contact-methods">
              {(Object.keys(moves) as ContactKind[])
                .filter((k) => (target.hostile ? k !== "assist" : k === "assist"))
                .map((k) => {
                  const Icon = moves[k][0];
                  return (
                    <button
                      type="button"
                      aria-pressed={kind === k}
                      key={k}
                      onClick={() => {
                        setKind(k);
                        setTo(undefined);
                      }}
                    >
                      <Icon size={17} />
                      {contactNames[k]}
                    </button>
                  );
                })}
            </div>
            <div className="contact-detail">
              <div className="contact-art" aria-label="Local grid" role="group">
                {origin &&
                  Array.from({ length: 9 }, (_, i) => {
                    const pt = centreOf({
                      col: origin.col + (i % 3) - 1,
                      row: origin.row + Math.floor(i / 3) - 1,
                    });
                    const allowed =
                      preview.available.near && preview.destinations.some((d) => samePoint(d, pt));
                    const own = player && samePoint(live.data[player.id]!.position, pt);
                    const here = i === 4;
                    const selected = to && samePoint(to, pt);
                    return allowed ? (
                      <button
                        type="button"
                        key={i}
                        aria-pressed={!!selected}
                        aria-label={"Land at " + pt.x + ", " + pt.y}
                        onClick={() => setTo(pt)}
                      >
                        {selected ? (
                          <Check size={17} />
                        ) : (
                          <ArrowUpRight
                            size={16}
                            style={{
                              transform:
                                "rotate(" + ([0, 315, 0, 225, 0, 45, 0, 135, 0][i] ?? 0) + "deg)",
                            }}
                          />
                        )}
                      </button>
                    ) : (
                      <span key={i} data-at={here ? "target" : own ? "you" : undefined}>
                        {here ? (target.hostile ? "THEM" : "ALLY") : own ? "YOU" : ""}
                      </span>
                    );
                  })}
              </div>
              <div>
                <strong>
                  {contactNames[kind]}{" "}
                  {preview.percent !== null && target.near ? "· " + preview.percent + "%" : ""}
                </strong>
                <p>{moves[kind][1]}</p>
                {shift && target.near && (
                  <p className="contact-accent">
                    {to ? "Landing · (" + to.x + ", " + to.y + ")" : "Choose a lit square"}
                  </p>
                )}
                {kind === "yield" &&
                  target.hostile &&
                  target.near &&
                  (preview.locked || preview.hurt || preview.pinned) && (
                    <p className="contact-accent">
                      {preview.locked
                        ? "Firm grip"
                        : preview.hurt
                          ? "Seriously wounded"
                          : "Back against an obstacle"}{" "}
                      · Surrender possible
                    </p>
                  )}
                {route && (
                  <p className="contact-accent">
                    {route.stop ? "On success · " : ""}
                    {route.text}
                  </p>
                )}
                {watch && watch.actor.id === id && (
                  <p className="contact-accent">Success breaks the watch on {watch.label}.</p>
                )}
              </div>
            </div>
            {target.near && preview.percent !== null && (
              <div className="contact-vs">
                <span>
                  {preview.a.statLabel} {preview.a.statValue} + {preview.a.skillLabel}{" "}
                  {preview.a.skillValue}
                  {preview.a.modifiers?.map(
                    (m) => " · " + m.label + " " + (m.value > 0 ? "+" : "") + m.value,
                  )}
                </span>
                <span>
                  vs {preview.b.statLabel} {preview.b.statValue} + {preview.b.skillLabel}{" "}
                  {preview.b.skillValue}
                  {preview.b.modifiers?.map((m) => " · " + m.label + " " + m.value)}
                </span>
              </div>
            )}
            <div
              role="status"
              className="contact-terms"
              data-risk={target.gripped && !preview.reason}
            >
              {preview.reason ??
                (preview.percent === null
                  ? "Guaranteed · one square, no damage."
                  : target.gripped
                    ? "If you lose or tie, you spend the Action and lose your grip. They’re free to act."
                    : "Both roll a d10. Ties favor them. A failed attempt still costs the Action.")}
            </div>
          </>
        )}
        {!target && targets.length > 0 && <p>Choose one person for this preview.</p>}
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!legal}
            onClick={() => {
              if (!legal) return;
              close();
              controls.commit(choice);
            }}
          >
            {shift ? "Confirm" : "Roll"} · {contactNames[kind]}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

export function ContactMark({
  live,
  frame,
  project,
  ui,
}: {
  live: LiveEncounter;
  frame?: PlaybackFrame | null | undefined;
  project: Project;
  ui: number;
}) {
  const actor = playerCombatant(live.state);
  if (!actor) return null;
  const field = {
    state: live.state,
    data: live.data,
    arena: battlefieldFor(live),
    cover: live.cover,
  };
  const target = live.state.order.find((id) => gripOn(field, id));
  const flash = frame?.beat?.kind === "contact" ? frame.beat : null;
  const at =
    flash && frame?.actorId && !live.state.combatants[frame.actorId]?.isPlayer
      ? live.data[frame.actorId]?.position
      : (flash?.face ?? (target ? live.data[target]?.position : null));
  if (!at) return null;
  const a = project(live.data[actor.id]!.position),
    b = project(at);
  const phase = flash?.contact ?? (target && live.data[target]?.grip?.tested ? "firm" : "grip");
  const secured = phase === "restrained" || phase === "surrendered";
  const broken = phase === "release" || phase === "resisted";
  const color = secured ? "#64ffe4" : broken ? "#ff876f" : "#ffd482";
  const link = phase === "grip" || phase === "firm";
  const line = "M" + a.x + " " + a.y + "L" + b.x + " " + b.y;
  return (
    <g data-contact-mark={phase} pointerEvents="none" aria-hidden="true" fill="none">
      {link && (
        <>
          <path d={line} stroke="#101729" strokeWidth={8 * ui} />
          <path
            d={line}
            stroke={color}
            strokeDasharray={phase === "grip" ? 6 * ui + " " + 3 * ui : undefined}
            strokeWidth={4 * ui}
          />
        </>
      )}
      <g transform={`translate(${b.x} ${b.y}) scale(${ui})`} stroke={color} strokeWidth={2}>
        <ellipse rx={22} ry={11} strokeDasharray={broken ? "10 6" : undefined} />
        {phase === "firm" && <ellipse rx={26} ry={15} />}
        {(broken || secured) && (
          <g transform="translate(22 -9)" strokeLinecap="round">
            <circle r={10} fill="#101729" />
            <path d={broken ? "M-4 -4L4 4M-4 4L4 -4" : "M-5 0L-1 4L5 -4"} />
          </g>
        )}
      </g>
    </g>
  );
}
