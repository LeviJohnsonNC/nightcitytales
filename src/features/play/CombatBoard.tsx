import { EvacuationControls, EvacuationMap } from "./combatBoard/EvacuationControls";
import { evacuationActions } from "./evacuationCombat";
import {
  PlanButton,
  ProtectionDialog,
  ProjectedPath,
  type ProtectionControls,
} from "./combatBoard/Protection";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import { gripWarning, routeChanges, afterStop, outlook, describeOutlook } from "./protectionRoutes";
import { crewPreview } from "./crewRoute";
import { pickupForecast } from "./pickupForecast";
import { evacuationExit, onSquare, type Signal, type EvacuationCommand } from "@/engine";
import { EvidenceControls, EvidenceMap } from "./combatBoard/EvidenceControls";
import { dispatchPins } from "./combatBoard/dispatchPins";
import { dispatchCues } from "./dispatchCues";
import { evidenceActions, evidenceRouteLabels } from "./evidenceCombat";
import { evidencePosition, rectContains } from "@/engine";
import {
  GarageControls,
  GarageIntentLegend,
  GarageIntentMap,
  GarageMap,
} from "./combatBoard/GarageControls";
import { ExtractionControls, ExtractionMap } from "./combatBoard/ExtractionControls";
import { LifeExitControls } from "./combatBoard/LifeExitControls";
import { lifeExit } from "./lifeExitCombat";
import { extractionActions } from "./extractionCombat";
import { garageActions, visibleGaragePlans } from "./garageCombat";
import { ManifestControls } from "./combatBoard/ManifestControls";
import { ShutterButton, ShutterMap } from "./combatBoard/ShutterControls";
import { SecurityDoorButton, SecurityDoorMap } from "./combatBoard/SecurityDoorControls";
import type { RollRecord } from "./checkPrompt";
import { manifestActions } from "./manifestCombat";
import {
  manifestRoutes,
  manifestAction,
  WAREHOUSE_SHUTTER_ID,
  OFFICE_SECURITY_DOOR,
  officeSecurityDoor,
  samePoint,
  type ManifestCommand,
  type EvidenceCommand,
  type GarageCommand,
  type ExtractionCommand,
  extractionAdjacent,
  GARAGE_MECHANIC,
  isExtra,
  type ManifestRouteKind,
} from "@/engine";
import {
  composedUnitMetrics,
  battlefieldActionCamera,
  playerCamera,
} from "./courtyard/courtyardPresentation";
import { ContactButton, ContactMark, type ContactControls } from "./combatBoard/ContactButton";
import { activeWatch } from "./heldAction";
import { HoldButton, HoldStrip, WatchMap } from "./combatBoard/HeldActions";
import { watchRisk, DIAGONAL_COST, type HoldChoice, battlefieldFor } from "@/engine";
import { BattlefieldCallout } from "./BattlefieldCallout";
import { useBoardAnchor, usePinObstacles } from "./useBoardAnchor";
import {
  IDLE,
  interactionOf,
  lockedTarget,
  dispatchInteraction,
  nextInteraction,
  readTarget,
  readTile,
  type Interaction,
  type InteractionEvent,
} from "./combatInteraction";
import { findNpcNumbered } from "@/features/cast/npcDirectory";
import { itemArt } from "@/features/chargen/art";
import { useCombatFeedback } from "./useCombatFeedback";
import { playbackHeading, compactCombatFeedback } from "./combatFeedback";
import { scenicTheme } from "./courtyard/scenicPresentation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { boardOutline, squaresOutline } from "./overlayModel";
import { activityOccluders } from "./courtyard/activityReveal";
import { Crosshair, SkipForward } from "lucide-react";
import {
  blockedTiles,
  centreOf,
  shotObstacles,
  coverStatuses,
  currentCombatant,
  judgeAction,
  lastMoveOrigin,
  movementField,
  previewMovement,
  previewAttack,
  remainingCombatTurn,
  snapToGrid,
  tileKey,
  tileOf,
  TILE_METRES,
  type CapabilitySnapshot,
  type Point,
  type Tile,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { moveEndsTurn } from "./combatTurn";
import { raisedWeapon } from "./encounterModel";
import { targetCapabilities } from "./capabilityModel";
import { battlefieldProjection } from "./battlefieldProjection";
import type { PlaybackFrame } from "./combatPlayback";
import type { ReflectionMode } from "./courtyard/groundReflection";
import { framingPoints, points, squareCorners } from "./combatBoard/boardGeometry";
import { SceneLandmarks, LandmarkOutline } from "./combatBoard/SceneLandmarks";
import { sceneLandmarks, landmarkCenter } from "./combatBoard/landmarkModel";
import { CombatHeader } from "./combatBoard/CombatHeader";
import { departureLabel, isGone } from "./combatDisposition";
import { TurnStrip } from "./combatBoard/TurnStrip";
import { ScenicFeed } from "./combatBoard/ScenicFeed";
import { CameraControls } from "./combatBoard/CameraControls";
import { BoardDefs, DiagramFloor, MoveSquares, ShotPlayback } from "./combatBoard/BoardLayers";
import { ActorUnit, CoverPieceView } from "./combatBoard/BoardPieces";
import { acting } from "./combatBeat";
import { attackCamera, reactionCamera } from "./combatBoard/reactionCamera";
import { ReactionShot, ReactionTrail } from "./combatBoard/ReactionShot";
import { fieldLook } from "./lastCallAppearance";
import { raisedKind } from "./people/appearance";
import { useMovementOverlay } from "./combatBoard/useMovementOverlay";
import { pitchPosition, type DispatchPlan } from "@/engine/dispatch";
import { dispatchOfficeState } from "./dispatchCombat";
import { DispatchEffects } from "./combatBoard/DispatchEffects";
import { ActorMarkersLayer } from "./combatBoard/ActorMarkersLayer";
import { CombatReadout } from "./combatBoard/CombatReadout";
import { CombatCommand } from "./combatBoard/CombatCommand";
import { CombatDialogs } from "./combatBoard/CombatDialogs";
import "./combat.css";
import "./combatLayout.css";
import "./combatCompact.css";
import "./combatBoard/heldActions.css";

type Props = {
  playerPortrait?: string | null;
  playerOutfit?: import("@/features/play/people/boardOutfit").BoardOutfit | undefined;
  covered?: boolean;
  live: LiveEncounter | null;
  capability: CapabilitySnapshot | null;
  moveHistory?: readonly { type: string; data: unknown }[];
  contact?: ContactControls | undefined;
  protection?: ProtectionControls | undefined;
  onHold?: (choice: HoldChoice) => void;
  actionFailed?: boolean;
  onMoveTo?: (point: Point) => void;
  onEndTurn?: () => void;
  onReload?: (weaponId: string) => void;
  onAttack?: (targetId: string, weaponId: string) => void;
  shotChance?: (weaponId: string, targetId: string, dv: number | null) => number | null;
  onManifest?: (command: ManifestCommand) => void;
  onGarage?: (command: GarageCommand) => void;
  onExtraction?: (command: ExtractionCommand) => void;
  onLeaveLifeFight?: () => void;
  onDispatch?: (() => void) | undefined;
  nextDispatch?: DispatchPlan | undefined;
  onDecoy?: (() => void) | undefined;
  onEvacuation?: (command: EvacuationCommand) => void;
  onEvidence?: (command: EvidenceCommand) => void;
  evidenceError?: string | undefined;
  onDismissEvidenceError?: () => void;
  manifestError?: string | undefined;
  onShutter?: () => void;
  onSecurityDoor?: () => void;
  shutterResult?: RollRecord | undefined;
  terrainDialog?:
    | ReactNode
    | ((
        reach: import("@/engine/grid").ReachField | null,
        preview: (at: Point) => void,
      ) => ReactNode);
  onDismissManifestError?: () => void;
  weaponId: string | null;
  onWeaponId: (id: string) => void;
  dice?: ReactNode;
  checkRecovery?: ReactNode;
  busy?: boolean;
  statusText?: string | undefined;
  title?: string;
  objective?: string;
  tools?: ReactNode;
  journal?: ReactNode;
  improvisation?: ReactNode;
  cancelReview?: () => void;
  openingRequest?: ReactNode;
  openingRecap?: ReactNode;
  playback?: PlaybackFrame | null;
  feedback?: string | undefined;
  feedbackDetail?: string | undefined;
  onSkipPlayback?: () => void;
  revealActivity?: boolean;
  /** Scenic light and emissive surfaces; the review harness turns it off to judge the art. */
  lights?: boolean;
  /** The night's ambient; the review harness turns it off to inspect the materials. */
  night?: boolean;
  /** The shop corner's reflections; the review harness switches them to compare. */
  reflections?: ReflectionMode;
  /** Where the camera starts, instead of the scene's preset: a repeatable framing. */
  initialCamera?: { x: number; y: number; zoom: number };
  onRevealActivityChange?: (reveal: boolean) => void;
};

/** The tactical screen owns selection and camera only. Every actionable preview comes from the engine. */
export function CombatBoard({
  playerPortrait,
  playerOutfit,
  live,
  capability,
  moveHistory = [],
  actionFailed,
  contact,
  protection,
  onHold,
  onMoveTo,
  onEndTurn,
  onReload,
  onAttack,
  shotChance,
  onEvacuation,
  onDecoy,
  onDispatch,
  nextDispatch,
  onEvidence,
  evidenceError,
  onDismissEvidenceError,
  onManifest,
  onGarage,
  onExtraction,
  onLeaveLifeFight,
  manifestError,
  onShutter,
  onSecurityDoor,
  shutterResult,
  terrainDialog,
  onDismissManifestError,
  weaponId,
  onWeaponId,
  dice,
  checkRecovery,
  busy = false,
  covered = false,
  statusText,
  title,
  objective,
  tools,
  journal,
  improvisation,
  cancelReview,
  openingRequest,
  openingRecap,
  playback,
  feedback,
  feedbackDetail,
  onSkipPlayback,
  revealActivity: controlledRevealActivity,
  lights,
  night,
  reflections,
  initialCamera,
  onRevealActivityChange,
}: Props) {
  const effects = useCombatFeedback(playback, covered);
  const [failedWeaponArt, setFailedWeaponArt] = useState<string | null>(null);
  const [artReady, setArtReady] = useState(false);
  const [artEnabled, setArtEnabled] = useState(true);
  const handleArtFailure = useCallback(() => {
    setArtReady(false);
    setArtEnabled(false);
  }, []);
  /**
   * Looking versus doing. Panning is a way of seeing the board, so it must not
   * throw away a route the player has already chosen — which is why it is a
   * tool rather than an interaction state.
   */
  const [tool, setTool] = useState<"select" | "pan">("select");
  const [localRevealActivity, setLocalRevealActivity] = useState(true);
  const revealActivity = controlledRevealActivity ?? localRevealActivity;
  const setRevealActivity = onRevealActivityChange ?? setLocalRevealActivity;
  const [intent, setIntent] = useState<Interaction>(IDLE);
  const [previewSignal, setPreviewSignal] = useState<Signal | null>(null);
  const [manifestHint, setManifestHint] = useState("");
  const [inspectedGarageId, setInspectedGarageId] = useState<string | null>(null);
  const [landmarkId, setLandmarkId] = useState<string>();
  const [inspected, setInspected] = useState<string | null>(null);
  /**
   * Who the readout is about, resolved before the early return so the firing
   * analysis below keeps its hook order.
   *
   * Falls back to the first standing hostile the same way the inspector does.
   * Without that the panel would describe somebody the analysis had never
   * looked at, and offer a dead disabled button instead of a way out.
   */
  const assessedId =
    readTarget(interactionOf(intent, !!dice)) ??
    Object.values(live?.state.combatants ?? {}).find((c) => c.side === "hostile" && !c.defeated)
      ?.id ??
    null;
  const weapon = raisedWeapon(capability, weaponId);
  const weaponForField = weapon?.itemId ?? null;
  const playerWeapon = weapon ? raisedKind(weapon) : null;
  const boardRef = useRef<SVGSVGElement | null>(null);
  const calloutPoint = useRef<Point | null>(null);
  const calloutAnchor = useBoardAnchor(boardRef, calloutPoint);
  // under the feet (or the square): where the card goes when there is no room above
  const calloutFoot = useRef<Point | null>(null);
  const calloutUnder = useBoardAnchor(boardRef, calloutFoot);
  const [readoutOpen, setReadoutOpen] = useState(() => {
    // Keep the first-turn initiative recap visible when opponents acted first.
    const active = live && currentCombatant(live.state);
    return !!(
      live?.origin &&
      live.state.round === 1 &&
      active?.isPlayer &&
      live.state.order
        .slice(0, live.state.order.indexOf(active.id))
        .some((id) => live.state.combatants[id]?.side === "hostile")
    );
  });
  // A pending roll or opening request must never disappear behind a disclosure.
  const readoutRequired = !!dice || !!openingRequest;
  const showReadout = readoutOpen || readoutRequired;
  const readoutId = useId();
  const toolsId = useId();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [panel, setPanel] = useState<"journal" | "improvise" | null>(null);
  useEffect(() => {
    if (contact?.idea || protection?.idea) setPanel(null);
  }, [contact?.idea, protection?.idea]);
  const [plan, setPlan] = useState<{ version: number; idea: ProtectionIdea } | null>(null);
  const [pin, setPin] = useState<{
    round: number;
    idea: ProtectionIdea;
    at: Point;
    version: number;
  } | null>(null);
  const planning = protection?.idea ?? (plan?.version === live?.version ? plan?.idea : undefined);
  useEffect(() => {
    setPin(null);
    setPlan(null);
  }, [live?.id]);
  const proposed = intent.type === "move-preview" ? intent.tile : null;
  const forecasts = useMemo(() => {
    if (!live || !proposed) return [];
    return routeChanges(live, centreOf(proposed));
  }, [live, proposed]);
  /** The combatant whose dossier is open. Their art is on file; the fight is not. */
  const [dossier, setDossier] = useState<string | null>(null);
  const [manualCamera, setCamera] = useState<{ x: number; y: number; zoom: number } | null>(
    initialCamera ?? null,
  );
  const [actionFrame, setActionFrame] = useState(() => ({
    id: live?.id,
    points: framingPoints(live),
  }));
  // A new encounter gets a fresh composition. Within it, movement/playback never
  // chases the camera; only an explicit reset takes another participant snapshot.
  if (actionFrame.id !== live?.id) {
    setActionFrame({ id: live?.id, points: framingPoints(live) });
    setCamera(initialCamera ?? null);
    setLandmarkId(undefined);
  }
  const drag = useRef<Point | null>(null);
  const patternId = useId().replaceAll(":", "");
  /** The board's size on screen: actor markers are drawn in screen pixels from it. */
  const [boardSize, setBoardSize] = useState({ width: 1100, height: 680 });
  /** Who is under the pointer, and who holds keyboard focus: both reveal detail. */
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const boardMounted = !!live;
  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width && height) setBoardSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [boardMounted]);
  // A route can outlive focus on the SVG (readout, camera, or the body
  // after a button unmounts). Dialogs and text editors own their Escape.
  useEffect(() => {
    if (!boardMounted || dice || covered) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat)
        return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog, input, textarea, select, [contenteditable="true"]',
        )
      )
        return;
      setToolsOpen(false);
      setIntent((current) => nextInteraction(current, { kind: "cancel" }));
      setInspected(null);
      setManifestHint("");
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [boardMounted, dice, covered]);

  // A preview belongs to the board on which it was made.
  useEffect(() => {
    setIntent((current) => (current.type === "move-preview" ? IDLE : current));
  }, [live?.id, live?.version]);

  const terrainDialogOpen = !!terrainDialog;
  useEffect(() => {
    if (dice || terrainDialogOpen)
      setPanel((current) => (current === "improvise" ? null : current));
  }, [dice, terrainDialogOpen]);
  /**
   * Every square this Move Action reaches, walked once by the engine.
   *
   * The highlight and the route come out of the same traversal, so a square
   * that lights up is a square the gate will accept — the board cannot offer
   * ground the rules refuse.
   */
  const garagePlans = useMemo(() => {
    if (!live) return [];
    const arena = battlefieldFor(live);
    if (!arena.environment?.garageHoldout?.lookout) return [];
    return visibleGaragePlans(arena, live, garageActions(live, false));
  }, [live]);
  const watch = useMemo(() => live && activeWatch(live), [live]);
  const occupied = useMemo(() => {
    if (!live) return [];
    return Object.values(live.state.combatants).flatMap((actor) => {
      const data = live.data[actor.id];
      return actor.isPlayer || actor.defeated || !data ? [] : [data.position];
    });
  }, [live]);
  const moveField = useMemo(() => {
    if (!live || !capability) return null;
    const you = Object.values(live.state.combatants).find((c) => c.isPlayer);
    const standing = you ? live.data[you.id] : null;
    if (!standing) return null;
    return movementField({
      arena: battlefieldFor(live),
      cover: live.cover,
      from: standing.position,
      capability,
      occupied,
    });
  }, [live, capability, occupied]);
  const pitchStop = useMemo(() => {
    if (!live || !moveField || !nextDispatch) return null;
    const room = dispatchOfficeState(live, true, true);
    return room && pitchPosition(room, nextDispatch, moveField);
  }, [live, moveField, nextDispatch]);
  const rescueLayout = live?.sceneContext?.evacuation;
  const pursuit = useMemo(() => pickupForecast(live), [live]);
  const { reserved: pinObstacles, controls: markerControls } = usePinObstacles(
    boardRef,
    !!rescueLayout || !!live?.sceneContext?.evidence,
  );
  const { activeSignal, selectedSignal, plans } = useMemo(
    () => crewPreview(live, previewSignal),
    [live, previewSignal],
  );
  const plannedRoutes = useMemo(
    () =>
      live && activeSignal && proposed
        ? crewPreview(afterStop(live, centreOf(proposed)), activeSignal)
        : null,
    [live, activeSignal, proposed],
  );
  // A typed signal commits through the same channel. Return to its live routes
  // only after the new signal is visible in saved state.
  useEffect(() => {
    setPreviewSignal(null);
    if (activeSignal) setPanel((current) => (current === "improvise" ? null : current));
  }, [activeSignal, live?.id]);
  const approaches = useMemo(() => {
    if (!live || !moveField) return null;
    const arena = battlefieldFor(live);
    const file = live.sceneContext?.evidence;
    const evac = live.sceneContext?.evacuation;
    const layout = evac
      ? { pickup: evac.controls, exit: evac.exits[0]!.squares, service: evac.exits[1]!.squares }
      : file
        ? {
            pickup: file.pickup,
            exit: file.exits[0]!.squares,
            service: file.exits[1]!.squares,
            controls: file.controls,
          }
        : arena.environment?.manifest;
    if (!layout) return null;
    const player = Object.values(live.state.combatants).find((actor) => actor.isPlayer);
    const from = player && live.data[player.id]?.position;
    if (!from) return null;
    const others = Object.values(live.state.combatants).flatMap((actor) => {
      const at = live.data[actor.id]?.position;
      return at && !actor.isPlayer && !actor.defeated ? [{ at, side: actor.side }] : [];
    });
    return manifestRoutes({
      arena,
      layout,
      from,
      cover: live.cover,
      moveField,
      occupied: others.map((actor) => actor.at),
      hostiles: others.filter((actor) => actor.side === "hostile").map((actor) => actor.at),
    });
  }, [live, moveField]);
  /**
   * The squares in the reach field that no standing hostile has a line into.
   *
   * RED's cover is not a stance (pg. 182) — it is where you are standing — so
   * this is the same coverBlocking the attack gate reads, asked once per
   * square. It marks ground worth walking to rather than inventing a rule.
   */
  const sheltered = useMemo(() => {
    if (!live || !moveField) return null;
    const ground = battlefieldFor(live);
    const hostiles = Object.values(live.state.combatants).flatMap((c) =>
      c.side === "hostile" && !c.defeated && live.data[c.id] ? [live.data[c.id]!.position] : [],
    );
    if (!hostiles.length) return null;
    const safe = new Set<string>();
    for (const { tile } of moveField.values()) {
      const centre = centreOf(tile);
      if (hostiles.every((at) => shotObstacles(ground, centre, at, live.cover).length > 0))
        safe.add(tileKey(tile));
    }
    return safe;
  }, [live, moveField]);
  /**
   * Squares this Move reaches that can actually see the target being aimed at.
   *
   * The same previewAttack the shot button reads, asked once per reachable
   * square with the capability re-measured from there — so a square lights up
   * only if the gate would accept a shot taken standing on it. No LOS or range
   * arithmetic is reimplemented here.
   */
  const firingTiles = useMemo(() => {
    if (!live || !capability || !moveField || !assessedId || !weaponForField) return null;
    const found = new Map<string, { tile: Tile; dv: number | null }>();
    for (const { tile } of moveField.values()) {
      const at = centreOf(tile);
      const there = { ...capability, targets: targetCapabilities(live, at) };
      const preview = previewAttack(there, assessedId, weaponForField);
      if (!preview.gap) found.set(tileKey(tile), { tile, dv: preview.dv });
    }
    return found;
  }, [live, capability, moveField, assessedId, weaponForField]);
  const movement = useMovementOverlay(playback, artEnabled && artReady);
  if (!live) return null;
  const arena = battlefieldFor(live);
  const theme = scenicTheme(arena);
  const { project, unproject, pixelsPerMetre } = battlefieldProjection(
    arena.extent.width,
    arena.extent.height,
  );
  const performing = acting(playback);
  const hasScenicArt = theme !== null;
  const scenic = hasScenicArt && artEnabled && artReady;
  const unitTop = (scale?: number) =>
    theme === "composed" ? composedUnitMetrics(arena, scale).top : theme === "street" ? 58 : 88;
  const camera =
    manualCamera ??
    reactionCamera(playback, project, boardSize) ??
    attackCamera(
      playback,
      effects.shotAge,
      project,
      boardSize,
      playback && scenic ? unitTop() : 68,
    ) ??
    (arena.environment
      ? battlefieldActionCamera(arena, actionFrame.points, boardSize)
      : { x: 0, y: 0, zoom: theme ? 1.25 : 1 });
  const cover = coverStatuses(arena, live.cover);
  const actors = live.state.order.flatMap((id) => {
    const actor = live.state.combatants[id],
      data = live.data[id];
    return actor && data && !isGone(actor, data)
      ? [
          {
            actor,
            data,
            departure: actor.defeated ? departureLabel(live, id) : undefined,
            look: fieldLook(actor, data, live.sceneContext),
          },
        ]
      : [];
  });
  const landmarks = sceneLandmarks(live.sceneContext, arena, actors, cover);
  const landmark = landmarks.find((place) => place.id === landmarkId && place.areas.length);
  const player = actors.find(({ actor }) => actor.isPlayer);
  const active = currentCombatant(live.state);
  const remaining = capability ? remainingCombatTurn(capability, weapon?.itemId) : null;
  /**
   * Whose Round it is. Looking at the board — hovering squares, reading a
   * target, previewing a route — is allowed for the whole of it.
   */
  const canAct = !!active?.isPlayer && !player?.actor.defeated && live.state.status === "active";
  /**
   * Whether a command may actually be SENT right now.
   *
   * Separate from canAct on purpose. `busy` covers a write in flight, a
   * playback still running and a query refetching — all transient, none of
   * them a reason to take the board away from the player. Conflating the two
   * meant one stuck flag left the whole screen inert: no squares, every click
   * swallowed, no target lockable and therefore no shot possible.
   */
  const canResume =
    !!live.origin &&
    !!active &&
    !active.isPlayer &&
    !player?.actor.defeated &&
    live.state.status === "active";
  const canCommit = canAct && !busy && !dice;
  const weaponArt = weapon ? itemArt(`weapon.${weapon.itemId}`, weapon.name) : null;
  // Whoever is fighting them first, and a room full of strangers last.
  const rank = ({ actor, data }: (typeof actors)[number]) =>
    actor.side === "hostile" ? 0 : isExtra(data.key) ? 2 : 1;
  const targets = actors
    .filter(
      ({ actor, data }) =>
        !actor.isPlayer &&
        !actor.defeated &&
        !((rescueLayout || live.sceneContext?.evidence) && actor.side === "neutral") &&
        !(arena.environment?.garageHoldout && data.key === GARAGE_MECHANIC),
    )
    .sort((a, b) => rank(a) - rank(b));
  // Only a card demanding a roll takes the board out of play. A write in
  // flight refuses commits (canCommit) but must not stop the player looking.
  const resolving = !!dice;
  const interaction = interactionOf(intent, resolving);
  const pointedId = readTarget(interaction);
  const lockedId = lockedTarget(interaction);
  /** Who the sidebar describes. It is an inspector, so it always describes somebody. */
  const target = targets.find(({ actor }) => actor.id === assessedId) ?? targets[0];
  /** A stranger is listed only once the player has picked them out. */
  const listed = targets.filter(
    ({ actor, data }) => !isExtra(data.key) || actor.id === target?.actor.id,
  );
  /** Who the BOARD is drawing a line to. Only ever somebody actually pointed at. */
  const aimed = pointedId ? targets.find(({ actor }) => actor.id === pointedId) : undefined;
  const shot =
    capability && weapon && target
      ? previewAttack(capability, target.actor.id, weapon.itemId)
      : null;
  const targetCover = capability?.targets.find((t) => t.id === target?.actor.id)?.coverLabel;
  // Told apart, because they lead to different offers: blocked ground can be
  // walked around, and distance can be closed, but they are not the same fix.
  const blockedByCover = shot?.verdict.ok === false && shot.verdict.code === "target_not_perceived";
  const outOfRange = shot?.verdict.ok === false && shot.verdict.code === "out_of_range";
  /** The piece standing in the way, so the board can point at it. */
  const blocker =
    !playback && blockedByCover && player && target
      ? (shotObstacles(arena, player.data.position, target.data.position, live.cover)[0] ?? null)
      : null;
  const spotTile = readTile(interaction);
  const spot = spotTile ? centreOf(spotTile) : null;
  const spotSquares = spotTile ? moveField?.get(tileKey(spotTile))?.cost : undefined;
  const canMove = canAct && !!moveField && !!remaining?.movementSquares;
  // A return is a fresh preview. Re-evaluate the old stop against the
  // current field after a shot, a door change, a refresh, or a new occupant.
  const previousStop =
    player && canCommit && canMove && onMoveTo && capability?.turn.metresMoved
      ? lastMoveOrigin(moveHistory, live, player.data.position)
      : null;
  const returnStep = previousStop ? moveField?.get(tileKey(tileOf(arena, previousStop))) : null;
  const showSquares = !playback && canMove && interaction.type !== "resolving-action";
  const route =
    capability && player && spot
      ? previewMovement({
          arena,
          cover: live.cover,
          from: player.data.position,
          to: spot,
          capability,
          occupied,
          ...(moveField ? { field: moveField } : {}),
        })
      : null;
  const risk =
    route?.ok && watch
      ? watchRisk(route.path, watch.zone, watch.actor, live.data[watch.actor.id]!)
      : null;
  const crossing = risk?.step ?? -1;
  const resume =
    pin &&
    live.state.round === pin.round &&
    (pin.version === live.version ||
      (live.version === pin.version + 1 &&
        player?.data.position.x === pin.at.x &&
        player.data.position.y === pin.at.y))
      ? pin.idea
      : undefined;
  const checkingStop = interaction.type === "move-preview" && route?.ok && !playback;
  const releaseWarning = checkingStop ? gripWarning(live) : null;
  const changes = checkingStop ? forecasts : [];
  const consequences = [
    releaseWarning,
    ...changes.map(
      (c) =>
        c.after.name +
        " · " +
        c.text +
        (c.after.arrives && c.after.threat ? " · " + c.after.threat : ""),
    ),
  ].filter(Boolean);
  const selectedPerson = resume?.personId;
  const projected =
    checkingStop &&
    selectedPerson &&
    live.data[selectedPerson] &&
    !live.state.combatants[selectedPerson]?.defeated
      ? outlook(afterStop(live, route.position), selectedPerson)
      : null;
  if (projected && !changes.some((c) => c.after.id === selectedPerson))
    consequences.push(projected.name + " · " + describeOutlook(projected));
  const hasDiagonal =
    route?.ok &&
    route.path.some((p, i, path) => i > 0 && p.x !== path[i - 1]!.x && p.y !== path[i - 1]!.y);
  const there =
    capability && route?.ok
      ? { ...capability, targets: targetCapabilities(live, route.position) }
      : null;
  const endsTurn = !!there && !!route?.ok && moveEndsTurn(live, there, route);
  const oddsLabel = (preview: ReturnType<typeof previewAttack>, targetId: string) => {
    const difficulty = weapon?.melee ? "vs Evasion" : `DV ${preview.dv ?? "—"}`;
    const odds = weapon && !preview.gap ? shotChance?.(weapon.itemId, targetId, preview.dv) : null;
    return odds == null ? difficulty : `${odds}% to hit · ${difficulty}`;
  };
  const futureShot =
    there && target && weapon && remaining?.attacks
      ? previewAttack(there, target.actor.id, weapon.itemId)
      : null;
  const reload =
    capability && weapon
      ? judgeAction(capability, { kind: "reload", weapon: weapon.itemId })
      : null;
  const inspectedCover = cover.find((c) => c.piece.id === inspected);
  const boardCorners = [
    { x: 0, y: 0 },
    { x: arena.extent.width, y: 0 },
    { x: arena.extent.width, y: arena.extent.height },
    { x: 0, y: arena.extent.height },
  ].map(project);
  // The board's edge, less where it would be printed across a building (overlayModel).
  const edgeRuns = scenic
    ? boardOutline(
        arena.extent,
        arena.environment?.structures ?? [],
        revealActivity ? activityOccluders(arena) : undefined,
      )
    : [];
  const cameraWidth = 1100 / camera.zoom,
    cameraHeight = 680 / camera.zoom;
  const displayCamera = {
    ...camera,
    x: camera.x + effects.offset.x,
    y: camera.y + effects.offset.y,
  };
  const viewBox = `${550 - cameraWidth / 2 + displayCamera.x} ${340 - cameraHeight / 2 + displayCamera.y} ${cameraWidth} ${cameraHeight}`;
  /**
   * Screen pixels per scene unit, as the SVG is drawn (it fits the viewBox into the
   * board, centred). Text and bars drawn at `scale(ui)` are one size on screen at
   * every camera zoom; everything else stays in the scene.
   */
  const pxPerUnit = Math.min(boardSize.width / cameraWidth, boardSize.height / cameraHeight);
  const ui = 1 / pxPerUnit;
  const scenicUnitTop = unitTop(pxPerUnit);
  const viewOrigin = {
    x: 550 - cameraWidth / 2 + displayCamera.x,
    y: 340 - cameraHeight / 2 + displayCamera.y,
  };
  const viewPad = {
    x: (boardSize.width - cameraWidth * pxPerUnit) / 2,
    y: (boardSize.height - cameraHeight * pxPerUnit) / 2,
  };
  const toScreen = (p: Point) => ({
    x: (p.x - viewOrigin.x) * pxPerUnit + viewPad.x,
    y: (p.y - viewOrigin.y) * pxPerUnit + viewPad.y,
  });
  const svgPoint = (svg: SVGSVGElement, e: { clientX: number; clientY: number }) => {
    const matrix = svg.getScreenCTM();
    return matrix ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : null;
  };
  /** Where on the board this pointer is, as the centre of the square it hit. */
  const groundPoint = (svg: SVGSVGElement, e: { clientX: number; clientY: number }) => {
    const p = svgPoint(svg, e);
    if (!p) return null;
    const to = unproject(p);
    return to.x >= 0 && to.y >= 0 && to.x <= arena.extent.width && to.y <= arena.extent.height
      ? snapToGrid(arena, to)
      : null;
  };
  const dispatch = (event: InteractionEvent) => {
    setIntent((current) => dispatchInteraction(current, event, resolving));
    // Return and explicit stop shortcuts leave Enter on the board, not on
    // the dock button that just became Cancel. Key repeats never confirm.
    if (event.kind === "preview-stop" && !resolving)
      boardRef.current?.focus({ preventScroll: true });
    if (event.kind !== "hover-tile" && event.kind !== "hover-unit") setInspected(null);
  };
  const sameSquare = (tile: Tile) =>
    interaction.type === "move-preview" &&
    !interaction.reselect &&
    interaction.tile.col === tile.col &&
    interaction.tile.row === tile.row;

  const garage = garageActions(live, canCommit);
  const extraction = extractionActions(live, canCommit);
  const wayOut = lifeExit(live, canCommit);
  const evacuation = evacuationActions(live, canCommit, remaining?.action === true);
  const evidence = evidenceActions(live, canCommit, remaining?.action === true);
  const cues = evidence && dispatchCues(live, playback);
  const securityDoor = officeSecurityDoor(arena, evidence?.layout.securityDoorZone);
  const securityDoorClosed = player?.data.officeSecurityDoorClosed === true;
  const officePins =
    evidence &&
    dispatchPins({
      layout: evidence.layout,
      taken: evidence.taken,
      desk: landmarks.find((l) => l.id === "desk"),
      door: securityDoor?.rect,
      project,
      toScreen,
      actors,
      boardSize,
      scale: ui,
      unitTop: scenic ? scenicUnitTop : 54,
      stop: interaction.type === "move-preview" ? spot : null,
      reserved: pinObstacles,
    });
  const inspectedGaragePlan = garagePlans.find(
    (plan) => plan.id === (aimed?.actor.id ?? inspectedGarageId),
  );
  const visibleLookout = garagePlans.find((plan) => plan.lookout);
  const breaksLookoutSight =
    visibleLookout &&
    there?.targets.some((reading) => reading.id === visibleLookout.id && !reading.perceivable);
  const manifest = manifestActions(live, canCommit, remaining?.action === true);
  const guard = manifest && actors.find(({ actor }) => actor.side === "hostile" && !actor.defeated);
  const item = manifest?.layout.item;
  const exitName = arena.environment?.recipe === "office" ? "Exit" : "Loading exit";
  const pickupName = item ?? "Manifest rack";
  const shutter = manifest?.layout.shutter;
  const shutterOpen = player?.data.warehouseShutterOpen === true;
  const pickupAtStop = (kind: "pickup" | "screened") => {
    const option = approaches?.[kind];
    return !!(
      manifest &&
      option?.next &&
      !option.arrivesThisMove &&
      manifestAction({ ...manifest, at: centreOf(option.next) }, "pickup") === null
    );
  };
  const selection = interaction.type === "move-preview" ? interaction.approach : undefined;
  const selectedRoute = selection && approaches?.[selection];
  const approach =
    canMove &&
    route?.ok &&
    selectedRoute?.next &&
    spotTile &&
    tileKey(selectedRoute.next) === tileKey(spotTile) &&
    (selection === "exit" || !manifest?.taken)
      ? selectedRoute
      : null;
  const goalLabel =
    evacuation && selection
      ? selection === "pickup"
        ? evacuation.layout.station
        : evacuation.layout.exits[selection === "exit" ? 0 : 1]!.label
      : evidence && selection
        ? evidenceRouteLabels[selection]
        : selection === "screened"
          ? "Pickup out of sight"
          : selection === "exit"
            ? exitName
            : (item ?? "Manifest pickup");
  const laterGoal = approach?.continuation.length ? project(approach.destination) : null;
  const laterNote =
    laterGoal && approach
      ? `${goalLabel} · ${approach.remainingCost} more ${approach.remainingCost === 1 ? "square" : "squares"}`
      : null;
  const objectiveAtDestination = (() => {
    if (!route?.ok) return null;
    const at = route.position;
    if (evacuation) {
      const pickup = evacuationExit(evacuation.layout, at);
      if (pickup)
        return (
          pickup.label +
          (evacuation.allSafe ? " · leave for free" : " · leave early and forfeit the fee")
        );
      if (onSquare(evacuation.layout.controls, at))
        return evacuation.layout.station + " · split routes or fake a call";
      return null;
    }
    if (evidence) {
      if (pitchStop && remaining?.action && samePoint(at, centreOf(pitchStop.tile)))
        return "In reach · " + pitchStop.names.join(", ");
      const { exit, atDesk, atDoor } = evidencePosition(evidence.layout, at);
      if (evidence.handoff && exit)
        return evidence.data.dispatch?.escaped
          ? exit + " · rendezvous outside for free"
          : exit + " · wait for the courier";
      if (evidence.taken && exit) return `${exit} · escape with the file for free`;
      if (!evidence.taken && atDesk)
        return remaining?.action
          ? "Secure the evidence on arrival · 1 Action"
          : "Transfer desk · Action spent";
      if (atDoor)
        return remaining?.action
          ? "Operate security door · 1 Action"
          : "Security door · Action spent";
    }
    if (garage) {
      if (garage.layout.board.some((p) => samePoint(p, at)))
        return garage.ready ? "On arrival · board the car" : "Boarding square · repair in progress";
      if (garage.layout.retreat.some((p) => samePoint(p, at)))
        return "Street exit · withdraw without fee";
      if (garage.layout.bay.some((p) => samePoint(p, at))) return "Inside the repair bay";
    }
    if (extraction) {
      const exit = extraction.layout.exits.find(({ squares }) =>
        squares.some((p) => samePoint(p, at)),
      );
      const close = extractionAdjacent(extraction.escort.position, at);
      if (exit)
        return extraction.standing && extraction.escort.escortFollowing && close
          ? `${exit.label} · leave together`
          : `${exit.label} · contact must reach you`;
      if (close && extraction.standing && !extraction.escort.escortFollowing)
        return `On arrival · ask ${extraction.contact.name} to follow`;
    }
    if (!manifest) return null;
    if (!manifest.taken && manifest.layout.pickup.some((p) => samePoint(p, at)))
      return (
        manifestAction({ ...manifest, at }, "pickup") ??
        `On arrival · take ${item ?? "manifest"} for 1 Action`
      );
    if (manifest.layout.exit.some((p) => samePoint(p, at)))
      return manifest.taken
        ? `${exitName} · extract with ${item ?? "manifest"}`
        : `${exitName} · withdraw without fee`;
    return manifest.taken
      ? `Outside the ${exitName.toLowerCase()}`
      : item
        ? "Pickup out of reach on arrival"
        : "Rack out of reach on arrival";
  })();
  const rack = manifest && cover.find((entry) => entry.piece.id === manifest.layout.rackId);
  const rackLabelAt = rack && project({ x: rack.piece.rect.x + 1, y: rack.piece.rect.y + 1 });
  const exitLabels =
    arena.environment?.interior?.connections.flatMap(({ from, to, zoneId }) => {
      if (!manifest || to !== "outside") return [];
      const door = arena.environment!.zones.find(({ id }) => id === zoneId);
      const tiles = door
        ? manifest.layout.exit.filter((point) => rectContains(door.rect, point))
        : [];
      if (!tiles.length) return [];
      return [
        {
          id: zoneId,
          at: project(tiles[Math.floor(tiles.length / 2)]!),
          label:
            exitName === "Loading exit"
              ? exitName
              : from === "reception"
                ? "Reception exit"
                : "Service exit",
        },
      ];
    }) ?? [];
  const previewObjectiveRoute = (kind: ManifestRouteKind) => {
    const objective = manifest ?? evidence ?? evacuation;
    if (!objective || !moveField || !canMove || !canCommit) {
      setManifestHint(
        kind === "pickup" && manifest
          ? (manifest.refusal("pickup") ?? "")
          : "Wait until you can move.",
      );
      return;
    }
    const approach = approaches?.[kind];
    const next = approach?.next;
    if (!next) {
      if (evidence) return;
      if (!manifest) return;
      setManifestHint(
        approach?.cost === 0
          ? kind === "exit"
            ? `You are at the ${exitName.toLowerCase()}.`
            : (manifest.refusal("pickup") ?? "You are beside the rack.")
          : kind === "exit"
            ? `No open route to the ${exitName.toLowerCase()}.`
            : `No open route to ${item ? "the pickup point" : "the manifest rack"}.`,
      );
      return;
    }
    setManifestHint("");
    setLandmarkId(undefined);
    // Refitting after a rotation or a dock opening needs the framing points,
    // not the camera calculated with the previous map dimensions.
    setCamera(null);
    setActionFrame({
      id: live.id,
      points: [
        objective.at,
        centreOf(next),
        approach.destination,
        ...(evacuation || evidence
          ? framingPoints(live)
          : actors
              .filter(({ actor }) => actor.side === "hostile" && !actor.defeated)
              .map(({ data }) => data.position)),
      ],
    });
    dispatch({ kind: "preview-approach", tile: next, approach: kind });
  };
  /** A second click, Enter or the readout all share the same commit guard. */
  const confirmMove = () => {
    if (!canCommit || !route?.ok || interaction.type !== "move-preview" || !onMoveTo) return;
    setManifestHint("");
    onMoveTo(route.position);
    dispatch({ kind: "moved" });
  };
  /** The one place a shot is sent. Selecting a target never comes through here. */
  const confirmShot = () => {
    if (!canCommit || !weapon || !onAttack) return;
    const id = lockedId;
    if (!id) return;
    const preview = capability ? previewAttack(capability, id, weapon.itemId) : null;
    if (!preview || preview.gap) return;
    onAttack(id, weapon.itemId);
    dispatch({ kind: "fired" });
  };
  /** Enter and Space: commit whatever is currently previewed. Route first. */
  const confirmCurrent = () => {
    if (interaction.type === "move-preview") {
      if (interaction.reselect) dispatch({ kind: "click-tile", tile: interaction.tile });
      else confirmMove();
    } else confirmShot();
  };
  const clickSquare = (tile: Tile, kind: "click-tile" | "preview-stop" = "click-tile") => {
    // A second click on the square already previewed is the commit. Checked
    // before dispatching, because the reducer treats it as a no-op.
    if (sameSquare(tile)) confirmMove();
    else {
      setManifestHint("");
      dispatch({ kind, tile });
    }
  };
  const clickUnit = (id: string) => {
    if (interaction.type === "target-selected" && interaction.targetId === id) confirmShot();
    else dispatch({ kind: "click-unit", targetId: id });
  };
  const status =
    statusText ??
    (busy
      ? "Resolving action"
      : active?.isPlayer
        ? "Your turn"
        : `${active?.name ?? "Opponent"}'s turn`);
  const playbackActor = playback?.actorId ? live.data[playback.actorId] : null;
  const impactPoint =
    playback?.aim ?? (playback?.targetId ? live.data[playback.targetId]?.position : null);
  const actingActor = playback?.actorId
    ? (live.state.combatants[playback.actorId] ?? active)
    : active;
  const playbackStatus = playback
    ? actingActor?.isPlayer
      ? "Your action"
      : `${actingActor?.side === "hostile" ? "Enemy" : "Ally"} turn · ${actingActor?.name ?? "Combatant"}`
    : null;
  /** Why a commit is refused this instant. Shown instead of nothing happening. */
  const waitingWhy = actionFailed
    ? "Review the save message"
    : dice
      ? "Resolve the roll first"
      : busy
        ? "Waiting on the last action"
        : undefined;
  /** What the board is doing, in the player's words. One line per state. */
  const [hintTitle, hintBody] = actionFailed
    ? ["Action paused", "Review the save message"]
    : tool === "pan"
      ? ["Camera", "Drag to look around"]
      : interaction.type === "resolving-action"
        ? ["Resolving", "Waiting on the dice"]
        : !canCommit && canAct && waitingWhy
          ? ["Waiting", waitingWhy]
          : interaction.type === "find-firing-position"
            ? [
                weapon?.melee ? "Getting within reach" : "Finding a shot",
                firingTiles?.size
                  ? weapon?.melee
                    ? "Pick a lit square to preview a route into reach"
                    : "Lit squares can see them · pick one to preview the route"
                  : weapon?.melee
                    ? "Too far to reach this Move"
                    : "Nowhere in reach can see them this Round",
              ]
            : interaction.type === "move-preview"
              ? onMoveTo
                ? [
                    "Movement",
                    route?.ok
                      ? interaction.reselect
                        ? "Select the square again to preview, or use Confirm move"
                        : "Select the same square again or press Enter"
                      : "Select another square to preview the route",
                  ]
                : ["Route preview", "Inspect another square or approach"]
              : interaction.type === "target-selected"
                ? shot?.gap
                  ? [
                      "Targeting",
                      weapon?.melee
                        ? "Out of reach · find a closer square"
                        : "No shot from here · find a firing position",
                    ]
                  : [
                      "Targeting",
                      onAttack
                        ? weapon?.melee
                          ? "Select again or press Enter for a melee attack"
                          : "Click them again, or press Enter, to shoot"
                        : "Inspecting this target",
                    ]
                : interaction.type === "target-hover"
                  ? ["Targeting", "Click to lock this target"]
                  : ["Movement", "Select a square to preview the route"];
  /**
   * The lit ground, described once for whichever renderer is drawing it.
   *
   * While looking for a firing position, a square that can see the target is
   * the point and everything else is context, so the rest is marked spent
   * rather than removed — the player can still see how far they could go.
   */
  const scouting = interaction.type === "find-firing-position";
  const movementCallout = interaction.type === "move-preview" || (scouting && !!spotTile);
  const escortPreview =
    movementCallout && route?.ok && extraction?.standing && extraction.escort.escortFollowing
      ? extraction.preview(route.position)
      : null;
  /** Squares nobody can stand on — the engine's answer, not the art's outline. */
  const blockedSquares = blockedTiles(arena, live.cover);
  /** The edge of everything this Move Action reaches, the player's own square included. */
  const reachEdge = showSquares ? squaresOutline([...moveField!.values()].map((m) => m.tile)) : [];
  const litSquares = showSquares
    ? [...moveField!.values()].flatMap(({ tile, cost }) => {
        if (cost === 0) return [];
        const key = tileKey(tile);
        return [
          {
            tile,
            key,
            sheltered: sheltered?.has(key) ?? false,
            firing: scouting && !!firingTiles?.has(key),
            faded: scouting && !firingTiles?.has(key),
          },
        ];
      })
    : [];
  /**
   * Where the contextual control hangs.
   *
   * The destination when a route is on the table, otherwise the body being
   * aimed at — always the thing the control acts on, never a fixed corner.
   */
  calloutPoint.current =
    (interaction.type === "move-preview" || scouting) && spot
      ? { x: project(spot).x, y: project(spot).y - 18 * ui }
      : aimed
        ? {
            x: project(aimed.data.position).x,
            // above the head and the name marker over it, in screen pixels
            y: project(aimed.data.position).y - (scenic ? scenicUnitTop + 4 : 68) - 50 * ui,
          }
        : null;
  calloutFoot.current =
    (interaction.type === "move-preview" || scouting) && spot
      ? { x: project(spot).x, y: project(spot).y + 18 * ui }
      : aimed
        ? { x: project(aimed.data.position).x, y: project(aimed.data.position).y + 10 * ui }
        : null;
  /**
   * What the contextual control says and whether it commits anything.
   *
   * Every refusal here names a reason. A control that is simply absent, or
   * present and dead, teaches the player nothing about the fight.
   */
  const callout: {
    tone: "move" | "shoot" | "blocked";
    title: string;
    lines: string[];
    hint?: string | undefined;
    confirm?: (() => void) | undefined;
    scout?: boolean | undefined;
  } | null = (() => {
    if (!canAct || interaction.type === "resolving-action") return null;
    // Hovering a candidate firing square reads exactly like hovering any
    // other square, plus the answer to the question that put us here: can I
    // shoot from there, and at what DV.
    if (movementCallout) {
      if (!route?.ok)
        return {
          tone: "blocked",
          title: "Can't move here",
          lines: [route?.reason ?? "No route to that square."],
        };
      const watchers = there?.targets
        .filter(
          (reading) =>
            reading.perceivable &&
            live.state.combatants[reading.id]?.side === "hostile" &&
            !reading.defeated,
        )
        .map((reading) => reading.name);
      const cover = watchers?.length ? `In sight of ${watchers.join(", ")}` : "Out of enemy sight";
      const lines = [
        `${spotSquares ?? "—"} ${spotSquares === 1 ? "square" : "squares"} · ${route.left} left${endsTurn ? " · Ends turn" : route.canReturn ? " · can return" : ""}`,
        ...(risk && watch
          ? [`${watch.actor.name} · DV${risk.dv} · ${risk.chance}% to hit you`]
          : []),
        cover,
        ...(hasDiagonal ? [`Diagonal step · ${DIAGONAL_COST} squares`] : []),
      ];
      lines.splice(risk ? 2 : 1, 0, ...consequences.filter((s): s is string => !!s));
      if (breaksLookoutSight) lines.push("Breaks the lookout’s current sightline");
      if (objectiveAtDestination) lines.push(objectiveAtDestination);
      if (laterNote) lines.push(laterNote);
      if (escortPreview && extraction) {
        const stop = escortPreview.path.at(-1)!;
        const close = extractionAdjacent(stop, route.position);
        lines.push(
          `${extraction.contact.name} next turn · ${close ? "can reach you" : "stays short"} · ${escortPreview.exposed ? "exposed" : "out of sight"}`,
        );
      }
      if (!approach && futureShot && target)
        lines.push(
          futureShot.gap
            ? weapon?.melee
              ? `No melee attack from here`
              : `No shot at ${target.actor.name} from here`
            : `From here · ${oddsLabel(futureShot, target.actor.id)}`,
        );
      return {
        tone: "move",
        title:
          crossing > 0
            ? "Crosses watch"
            : laterGoal
              ? "Stop this Move"
              : onMoveTo
                ? "Move here"
                : "Destination this Move",
        lines,
        hint: interaction.type === "move-preview" && !canCommit ? waitingWhy : undefined,
      };
    }
    if (!aimed) return null;
    if (!weapon)
      return { tone: "blocked", title: "No weapon", lines: ["Nothing raised to shoot with."] };
    if (blockedByCover)
      return {
        tone: "blocked",
        title: weapon.melee ? "Path blocked" : "No shot",
        lines: [`Blocked by ${targetCover ?? "cover"}`],
        scout: !scouting && !!firingTiles?.size && canMove,
      };
    if (outOfRange)
      return {
        tone: "blocked",
        title: "Out of range",
        lines: [`${shot?.distance ?? "—"} m · past the ${weapon.name}'s table`],
        scout: !scouting && !!firingTiles?.size && canMove,
      };
    if (shot?.gap)
      return {
        tone: "blocked",
        title: weapon.melee ? "Out of reach" : "No shot",
        lines: [shot.gap],
        scout: weapon.melee && !scouting && !!firingTiles?.size && canMove,
      };
    return {
      tone: "shoot",
      title: weapon.melee ? "Melee attack" : "Shoot",
      lines: [
        weapon.name,
        shot
          ? `${oddsLabel(shot, aimed.actor.id)} · ${Number(shot.distance.toFixed(2))} m`
          : "Select a target",
      ],
      ...(lockedId !== aimed.actor.id
        ? { hint: "Click to lock the target" }
        : canCommit
          ? { confirm: onAttack ? confirmShot : undefined }
          : { hint: waitingWhy }),
    };
  })();
  const frameAction = () => {
    setLandmarkId(undefined);
    setActionFrame({ id: live.id, points: framingPoints(live) });
    setCamera(null);
  };
  const offscreenActors = arena.environment
    ? actors.filter(({ actor, data }) => {
        if (actor.defeated || isExtra(data.key)) return false;
        const p = toScreen(project(data.position));
        const head = p.y - scenicUnitTop * pxPerUnit;
        return p.x < 16 || p.x > boardSize.width - 16 || head < 0 || p.y > boardSize.height - 16;
      }).length
    : 0;
  const turnKey = `${live.id}:${live.state.round}:${active?.id}`;
  const dossierNpc = dossier ? findNpcNumbered(dossier) : null;
  return (
    <section
      className={`combat-screen ${scenic ? "combat-scenic" : ""}`}
      data-rescue={evacuation ? "" : undefined}
      aria-label="Tactical combat"
      onPointerDownCapture={(event) => {
        if (
          toolsOpen &&
          event.currentTarget.contains(event.target as Node) &&
          !(event.target as Element).closest(".combat-utilities, .combat-tools-toggle")
        )
          setToolsOpen(false);
      }}
    >
      <TurnStrip
        toolsId={toolsId}
        toolsOpen={toolsOpen}
        toggleTools={() => setToolsOpen(!toolsOpen)}
        busy={busy}
        statusText={statusText}
        acting={actingActor}
        turnKey={turnKey}
        playback={playback}
        playbackStatus={playbackStatus}
        status={status}
        remaining={remaining}
        showReadout={showReadout}
        readoutId={readoutId}
        readoutRequired={readoutRequired}
        readoutOpen={readoutOpen}
        setReadoutOpen={setReadoutOpen}
        dice={dice}
        openingRequest={openingRequest}
        targets={listed}
        actors={actors}
        playerPortrait={playerPortrait}
        live={live}
      />
      <div id={toolsId} className="combat-utilities" data-open={toolsOpen}>
        <CombatHeader
          title={title}
          objective={objective}
          arena={arena}
          tools={tools}
          effects={effects}
          setPanel={setPanel}
        />
        <SceneLandmarks
          landmarks={landmarks}
          selected={landmark}
          locate={(place) => {
            setToolsOpen(false);
            if (!place) return frameAction();
            const center = project(landmarkCenter(place));
            setLandmarkId(place.id);
            setCamera({ x: center.x - 550, y: center.y - 340, zoom: Math.max(camera.zoom, 1.7) });
          }}
        />
      </div>
      <div className="combat-objectives">
        {evacuation && (
          <EvacuationControls
            key={live.id + "-" + live.state.round + "-" + evacuation.exit?.label}
            action={evacuation}
            pursuit={pursuit}
            selected={selectedSignal}
            plans={plans}
            routes={approaches}
            waiting={!canCommit}
            canMove={canMove}
            onRoute={previewObjectiveRoute}
            choose={setPreviewSignal}
            onCommand={onEvacuation}
            onDecoy={canCommit ? onDecoy : undefined}
            error={evidenceError}
            dismiss={onDismissEvidenceError}
          />
        )}
        {evidence && (
          <EvidenceControls
            returning={performing?.kind === "recover"}
            onDispatch={onDispatch}
            nextDispatch={nextDispatch?.move}
            pitch={
              pitchStop && remaining?.action && canMove && canCommit
                ? {
                    ...pitchStop,
                    preview: () => {
                      setLandmarkId(undefined);
                      setCamera(null);
                      setActionFrame({
                        id: live.id,
                        points: [evidence.at, centreOf(pitchStop.tile), ...framingPoints(live)],
                      });
                      dispatch({ kind: "preview-stop", tile: pitchStop.tile });
                    },
                  }
                : null
            }
            action={evidence}
            spotted={actors
              .filter(
                ({ actor, data }) =>
                  actor.side === "hostile" && !actor.defeated && data.evidenceSeen,
              )
              .map(({ actor }) => actor.name)}
            busy={!canCommit}
            canMove={canMove}
            selected={selection}
            routes={approaches}
            onCommand={onEvidence}
            onRoute={previewObjectiveRoute}
            onDoor={onSecurityDoor}
            error={evidenceError}
            dismiss={onDismissEvidenceError}
          />
        )}
        {manifest && (
          <ManifestControls
            item={item}
            exitName={exitName}
            taken={manifest.taken}
            pickupAtStop={pickupAtStop}
            shutter={
              shutter &&
              onShutter && (
                <ShutterButton
                  open={shutterOpen}
                  busy={busy}
                  result={shutterResult}
                  onInspect={onShutter}
                />
              )
            }
            guard={
              guard
                ? { name: guard.actor.name, spotted: guard.data.manifestSeen === true }
                : undefined
            }
            pickup={!manifest.refusal("pickup")}
            atExit={!manifest.refusal(manifest.taken ? "extract" : "withdraw")}
            finish={!manifest.refusal("finish")}
            busy={busy || !!dice}
            routes={canMove && canCommit ? approaches : null}
            selected={approach ? selection : undefined}
            onCommand={onManifest}
            onRoute={previewObjectiveRoute}
            error={manifestError || manifestHint || undefined}
            onDismiss={() => {
              setManifestHint("");
              onDismissManifestError?.();
            }}
          />
        )}
        {extraction && (
          <ExtractionControls
            objective={extraction}
            securityDoor={
              securityDoor &&
              onSecurityDoor && (
                <SecurityDoorButton
                  closed={securityDoorClosed}
                  busy={busy || !!dice}
                  onInspect={onSecurityDoor}
                />
              )
            }
            onCommand={onExtraction}
            error={manifestError}
            onDismiss={onDismissManifestError}
          />
        )}
        {wayOut && (
          <LifeExitControls
            exit={wayOut}
            onLeave={onLeaveLifeFight}
            error={manifestError}
            onDismiss={onDismissManifestError}
          />
        )}
        {garage && (
          <GarageControls
            objective={garage}
            plans={garagePlans}
            inspected={inspectedGaragePlan?.id}
            onInspect={(id) => {
              dispatch({ kind: "cancel" });
              setInspectedGarageId((current) => (current === id ? null : id));
            }}
            onCommand={onGarage}
            error={manifestError}
            onDismiss={onDismissManifestError}
          />
        )}
      </div>
      <div className={`combat-main ${showReadout ? "has-readout" : ""}`}>
        <div className={`combat-stage tool-${tool}`}>
          <ScenicFeed
            hasScenicArt={hasScenicArt}
            artEnabled={artEnabled}
            covered={covered}
            artReady={artReady}
            arena={arena}
            live={live}
            revealActivity={revealActivity}
            lights={lights}
            night={night}
            reflections={reflections}
            playback={playback}
            onMovement={movement?.draw}
            displayCamera={displayCamera}
            aimed={aimed}
            playerWeapon={playerWeapon}
            playerOutfit={playerOutfit}
            scenic={scenic}
            showSquares={showSquares}
            litSquares={litSquares}
            route={route}
            spotTile={spotTile}
            interaction={interaction}
            reachEdge={reachEdge}
            setArtReady={setArtReady}
            handleArtFailure={handleArtFailure}
          />
          <CameraControls
            arena={arena}
            hasScenicArt={hasScenicArt}
            artEnabled={artEnabled}
            setArtEnabled={(enabled) => {
              dispatch({ kind: "change-view" });
              setArtEnabled(enabled);
            }}
            artReady={artReady}
            revealActivity={revealActivity}
            setRevealActivity={setRevealActivity}
            camera={camera}
            setCamera={setCamera}
            tool={tool}
            setTool={setTool}
            focusPlayer={
              player && arena.environment
                ? () => {
                    setLandmarkId(undefined);
                    setCamera(playerCamera(arena, player.data.position, boardSize));
                  }
                : undefined
            }
            frameAction={frameAction}
            legend={inspectedGaragePlan && <GarageIntentLegend plan={inspectedGaragePlan} />}
          />
          <span className="sr-only" id={`${patternId}-keyboard`}>
            Arrow keys preview a destination one square at a time.{" "}
            {onMoveTo && "Enter or Space confirms the previewed move. "}
            {onAttack && "Enter or Space fires at the selected target. "}Escape steps back. Targets
            and cover can also be reached with Tab.
          </span>
          <svg
            ref={boardRef}
            className={`combat-arena ${scenic ? "combat-arena-overlay" : ""}`}
            viewBox={viewBox}
            tabIndex={0}
            role="group"
            aria-describedby={`${patternId}-keyboard`}
            onKeyDown={(e) => {
              // The rest is the board's own keyboard. Focusable children run
              // their own Enter and stop it before it reaches here.
              if (e.target !== e.currentTarget || !player) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!e.repeat) confirmCurrent();
                return;
              }
              const shifts: Record<string, Point> = {
                ArrowUp: { x: 0, y: 1 },
                ArrowDown: { x: 0, y: -1 },
                ArrowLeft: { x: -1, y: 0 },
                ArrowRight: { x: 1, y: 0 },
              };
              const shift = shifts[e.key];
              if (!shift || !canMove) return;
              e.preventDefault();
              const from = spot ?? player.data.position;
              // One square per press, so the keyboard walks the same lattice
              // the pointer does. Arrowing is previewing, never committing.
              dispatch({
                kind: "click-tile",
                tile: tileOf(arena, {
                  x: from.x + shift.x * TILE_METRES,
                  y: from.y + shift.y * TILE_METRES,
                }),
              });
            }}
            aria-label={`Angled battlefield: ${arena.label}. Select units or ground to preview an action.`}
            onContextMenu={(e) => {
              // Right-click is back one level, not a browser menu.
              e.preventDefault();
              dispatch({ kind: "cancel" });
            }}
            onPointerDown={(e) => {
              if (tool === "pan") {
                drag.current = { x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onPointerMove={(e) => {
              if (drag.current) {
                const rect = e.currentTarget.getBoundingClientRect();
                const scale = Math.max(cameraWidth / rect.width, cameraHeight / rect.height);
                setCamera({
                  ...camera,
                  x: camera.x - (e.clientX - drag.current.x) * scale,
                  y: camera.y - (e.clientY - drag.current.y) * scale,
                });
                drag.current = { x: e.clientX, y: e.clientY };
                return;
              }
              if (e.pointerType !== "mouse" || tool !== "select" || !canMove) return;
              const at = groundPoint(e.currentTarget, e);
              dispatch(
                at ? { kind: "hover-tile", tile: tileOf(arena, at) } : { kind: "leave-board" },
              );
            }}
            onPointerLeave={() => dispatch({ kind: "leave-board" })}
            onClick={(e) => {
              if (tool !== "select" || !canMove) return;
              const at = groundPoint(e.currentTarget, e);
              if (at) clickSquare(tileOf(arena, at));
            }}
          >
            <BoardDefs patternId={patternId} boardCorners={boardCorners} />
            <DiagramFloor
              scenic={scenic}
              boardCorners={boardCorners}
              patternId={patternId}
              arena={arena}
              project={project}
              player={player}
            />
            {scenic && (
              <g className="combat-board-edge" pointerEvents="none">
                {edgeRuns.map(([a, b], i) => {
                  const [p, q] = [project(a), project(b)];
                  return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
                })}
              </g>
            )}
            {showSquares && !scenic && (
              <MoveSquares
                interaction={interaction}
                litSquares={litSquares}
                spotTile={spotTile}
                reachEdge={reachEdge}
                project={project}
              />
            )}
            {playback?.kind === "attack" &&
              acting(playback)?.kind === "intercept" &&
              playback.beat?.face && (
                <g data-reaction-crossing="" pointerEvents="none" aria-hidden="true">
                  <polygon
                    points={points(squareCorners(tileOf(arena, playback.beat.face)).map(project))}
                    stroke="#130c1c"
                    strokeWidth={6 * ui}
                    fill="#ff934755"
                  />
                  <polygon
                    points={points(squareCorners(tileOf(arena, playback.beat.face)).map(project))}
                    stroke="#ffde85"
                    strokeWidth={3 * ui}
                    fill="none"
                  />
                </g>
              )}
            {watch && (
              <WatchMap
                watch={watch}
                from={live.data[watch.actor.id]!.position}
                at={route?.ok ? route.path[crossing] : undefined}
                arena={arena}
                project={project}
              />
            )}
            {/* The line of the shot. Amber and solid when it exists, red and
                broken when it does not — the dash carries the meaning as well
                as the colour, so it survives being colour-blind or dimmed. */}
            {manifest && (
              <g pointerEvents="none" className="combat-manifest-map" aria-hidden="true">
                {[
                  ...(!manifest.taken
                    ? manifest.layout.pickup.map((point) => ({ point, kind: "rack" }))
                    : []),
                  ...manifest.layout.exit.map((point) => ({ point, kind: "exit" })),
                ].map(({ point, kind }) => (
                  <polygon
                    key={`${kind}-${point.x}-${point.y}`}
                    className={`is-${kind}`}
                    points={points(squareCorners(tileOf(arena, point)).map(project))}
                  />
                ))}
                {!manifest.taken && rackLabelAt && (
                  <text
                    x={rackLabelAt.x}
                    y={rackLabelAt.y - scenicUnitTop - 8 * ui}
                    textAnchor="middle"
                    style={{ fontSize: 13 * ui }}
                  >
                    {pickupName}
                  </text>
                )}
                {exitLabels.map(({ id, at, label }) => (
                  <text
                    key={id}
                    x={at.x}
                    y={at.y - 7 * ui}
                    textAnchor="middle"
                    style={{ fontSize: 13 * ui }}
                  >
                    {label}
                  </text>
                ))}
              </g>
            )}
            {extraction && (
              <ExtractionMap
                objective={extraction}
                arena={arena}
                project={project}
                scale={ui}
                path={escortPreview?.path}
              />
            )}
            {garage && (
              <GarageMap
                layout={garage.layout}
                ready={garage.ready}
                contested={garage.contested}
                occupied={occupied}
                arena={arena}
                project={project}
                scale={ui}
              />
            )}
            {inspectedGaragePlan && (
              <GarageIntentMap
                plan={inspectedGaragePlan}
                arena={arena}
                project={project}
                scale={ui}
              />
            )}
            {player && (route?.ok ? futureShot && target : shot && aimed) && (
              <line
                className={`combat-los ${(route?.ok ? futureShot : shot)?.gap ? "is-blocked" : "is-clear"}`}
                x1={project(route?.ok ? route.position : player.data.position).x}
                y1={project(route?.ok ? route.position : player.data.position).y - 15}
                x2={project((route?.ok ? target : aimed)!.data.position).x}
                y2={project((route?.ok ? target : aimed)!.data.position).y - 15}
                pointerEvents="none"
              />
            )}
            {route?.ok && spotTile && !scenic && (
              <g pointerEvents="none">
                <polyline
                  points={points(route.path.map(project))}
                  fill="none"
                  className="combat-route"
                  markerEnd={`url(#${patternId}-arrow)`}
                />
                <polygon
                  className="combat-destination"
                  points={points(squareCorners(spotTile).map(project))}
                />
              </g>
            )}
            {arena.environment?.structures
              .filter(
                (s) =>
                  s.id !== WAREHOUSE_SHUTTER_ID &&
                  s.id !== OFFICE_SECURITY_DOOR.id &&
                  (!scenic || blocker?.id === s.id),
              )
              .map((s) => {
                const r = s.rect;
                return (
                  <g key={s.id} pointerEvents="none">
                    <polygon
                      points={points(
                        [
                          { x: r.x, y: r.y },
                          { x: r.x + r.width, y: r.y },
                          { x: r.x + r.width, y: r.y + r.height },
                          { x: r.x, y: r.y + r.height },
                        ].map(project),
                      )}
                      fill={scenic ? "transparent" : "#25323d"}
                      stroke={blocker?.id === s.id ? "#ffbc70" : "#7e8d8c"}
                      strokeWidth={blocker?.id === s.id ? "3" : "2"}
                    />
                    <title>{s.label} · permanent structure</title>
                  </g>
                );
              })}
            {/* Painter's order lets near objects cover far ones while unit labels remain upright. */}
            {[
              ...cover.map((piece) => ({
                key: piece.piece.id,
                depth: piece.destroyed
                  ? -500
                  : project({
                      x: piece.piece.rect.x + piece.piece.rect.width / 2,
                      y: piece.piece.rect.y + piece.piece.rect.height / 2,
                    }).y,
                render: () => (
                  <CoverPieceView
                    piece={piece}
                    project={project}
                    canMove={canMove}
                    groundPoint={groundPoint}
                    arena={arena}
                    blockedSquares={blockedSquares}
                    clickSquare={clickSquare}
                    setInspected={setInspected}
                    blocker={blocker}
                    showBlockerLabel={!!aimed || (!evidence && !evacuation)}
                    ui={ui}
                    scenic={scenic}
                    inspected={inspected}
                  />
                ),
              })),
              ...actors.map(({ actor, data, look, departure }) => ({
                key: actor.id,
                depth: project(data.position).y,
                render: () => (
                  <ActorUnit
                    departure={departure}
                    actor={actor}
                    data={data}
                    look={look}
                    response={playback?.actorId === actor.id ? performing?.kind : undefined}
                    project={project}
                    lockedId={lockedId}
                    pointedId={pointedId}
                    clickUnit={clickUnit}
                    setHovered={setHovered}
                    dispatch={dispatch}
                    setFocused={setFocused}
                    focused={focused}
                    movement={movement}
                    scenic={scenic}
                    scenicUnitTop={scenicUnitTop}
                    protectedActor={
                      ((!!evacuation || !!evidence) && actor.side === "neutral") ||
                      (!!garage && data.key === GARAGE_MECHANIC) ||
                      extraction?.contact.id === actor.id
                    }
                  />
                ),
              })),
            ]
              .sort((a, b) => a.depth - b.depth)
              .map((item) => (
                <g key={item.key}>{item.render()}</g>
              ))}
            {shutter && (
              <ShutterMap
                shutter={shutter}
                open={shutterOpen}
                project={project}
                pixelsPerMetre={pixelsPerMetre}
                ui={ui}
                onInspect={busy ? undefined : onShutter}
              />
            )}
            {contact && <ContactMark live={live} frame={playback} project={project} ui={ui} />}
            {playback && <ReactionTrail frame={playback} project={project} ui={ui} />}
            {cues && <DispatchEffects cues={cues} project={project} ui={ui} scenic={scenic} />}
            {!performing && evidence && officePins && (
              <EvidenceMap
                action={evidence}
                arena={arena}
                project={project}
                scale={ui}
                markers={officePins.markers}
                onRoute={previewObjectiveRoute}
                canMove={canCommit && canMove}
                routes={approaches}
              />
            )}
            {!performing && securityDoor && (
              <SecurityDoorMap
                offset={officePins?.doorOffset}
                onInspect={evidence && canCommit ? onSecurityDoor : undefined}
                rect={securityDoor.rect}
                closed={securityDoorClosed}
                project={project}
                scale={ui}
              />
            )}
            {approach && spot && (
              <g className="combat-approach-overlay" pointerEvents="none" aria-hidden="true">
                {laterGoal && (
                  <>
                    <polyline
                      points={points(approach.continuation.map(project))}
                      className="combat-later-path"
                    />
                    <polygon
                      points={points(
                        squareCorners(tileOf(arena, approach.destination)).map(project),
                      )}
                      className="combat-later-goal"
                    />
                    {/* Keep a single label for destinations with their own pin. */}
                    {!evacuation && !officePins && (
                      <text
                        x={laterGoal.x}
                        y={laterGoal.y + 24 * ui}
                        textAnchor="middle"
                        style={{ fontSize: 14 * ui }}
                      >
                        {goalLabel}
                      </text>
                    )}
                  </>
                )}
                <circle
                  cx={project(spot).x}
                  cy={project(spot).y}
                  r={5 * ui}
                  className="combat-this-stop"
                />
              </g>
            )}
            {!performing && evacuation && (
              <EvacuationMap
                blocked={canCommit && canMove ? approaches?.blocked : undefined}
                onStop={
                  tool === "select"
                    ? (point) => clickSquare(tileOf(arena, point), "preview-stop")
                    : undefined
                }
                unitTop={scenic ? scenicUnitTop : 54}
                movement={movement}
                reserved={pinObstacles}
                boardSize={boardSize}
                toScreen={toScreen}
                actors={actors}
                stop={approach && spot ? spot : null}
                action={evacuation}
                arena={arena}
                project={project}
                scale={ui}
                plans={checkingStop && plannedRoutes ? plannedRoutes.plans : plans}
                selected={checkingStop && activeSignal ? activeSignal : selectedSignal}
              />
            )}
            {changes.map((c) => (
              <ProjectedPath
                key={c.after.id}
                next={
                  c.after.blocked && route?.ok ? { ...c.after, path: [route.position] } : c.after
                }
                project={project}
                ui={ui}
                risk={c.risk}
              />
            ))}
            {projected &&
              !projected.waiting &&
              !changes.some((c) => c.after.id === selectedPerson) && (
                <ProjectedPath
                  next={projected}
                  project={project}
                  ui={ui}
                  risk={projected.blocked}
                />
              )}
            {landmark && <LandmarkOutline place={landmark} project={project} />}
            {/* Who everybody is, in screen pixels and above everything standing:
                one readable size at every zoom, kept on screen and apart, and saying
                as much as each person's part in the fight calls for. */}
            {/* Keep the last-position arrow, but don't stack rescue text on the pickup pin. */}
            <ActorMarkersLayer
              speaker={performing ? playback?.actorId : undefined}
              cues={cues}
              controls={rescueLayout || evidence ? markerControls : []}
              movement={movement}
              actors={actors.filter(
                ({ actor, data }) =>
                  !data.safeRound || (performing && actor.id === playback?.actorId),
              )}
              lockedId={lockedId}
              pointedId={pointedId}
              hovered={hovered}
              focused={focused}
              project={project}
              scenic={scenic}
              scenicUnitTop={scenicUnitTop}
              toScreen={toScreen}
              boardSize={boardSize}
              blocker={blocker}
              cover={cover}
              ui={ui}
            />
            {(playback?.kind === "attack" || playback?.kind === "cover") &&
              impactPoint &&
              playbackActor && (
                <ShotPlayback
                  key={playback.sequence}
                  playback={playback}
                  impactPoint={impactPoint}
                  playbackActor={playbackActor}
                  project={project}
                  scenic={scenic}
                  scenicUnitTop={scenicUnitTop}
                  ui={ui}
                />
              )}
          </svg>
          {playback && onSkipPlayback && (
            <button className="combat-skip" onClick={onSkipPlayback}>
              <SkipForward size={14} /> Skip playback
            </button>
          )}
          {playback && performing && (
            <ReactionShot
              key={playback.sequence}
              frame={playback}
              actors={actors}
              portrait={playerPortrait}
            />
          )}
          {playback && !performing && (
            <div className="combat-playback-report" role="status" key={playback.sequence}>
              <span>{playbackHeading(playback)}</span>
              <p>{compactCombatFeedback(playback)}</p>
              {compactCombatFeedback(playback) !== playback.text && (
                <details>
                  <summary>Roll details</summary>
                  <p>{playback.text}</p>
                </details>
              )}
            </div>
          )}
          {!performing && offscreenActors > 0 && (
            <button type="button" className="combat-frame-notice" onClick={frameAction}>
              <Crosshair size={14} /> Frame {offscreenActors} offscreen{" "}
              {offscreenActors === 1 ? "participant" : "participants"}
            </button>
          )}
          <div
            hidden={!!evacuation?.walkOut && interaction.type === "idle" && !checkRecovery}
            data-move-preview={
              interaction.type === "move-preview" && !checkRecovery ? "" : undefined
            }
            className={`combat-map-hint ${feedback ? "has-feedback" : ""}`}
          >
            {!playback && checkRecovery}
            {feedback && !playback && (
              <div className="combat-feedback" role="status">
                <p>{feedback}</p>
                {feedbackDetail && feedbackDetail !== feedback && (
                  <details>
                    <summary>Roll details</summary>
                    <p>{feedbackDetail}</p>
                  </details>
                )}
              </div>
            )}
            {!playback && (
              <>
                <span className="combat-eyebrow">{hintTitle}</span>
                {resume && checkingStop && !showReadout && canCommit && onMoveTo && (
                  <button className="combat-confirm protect-confirm-move" onClick={confirmMove}>
                    Confirm move
                  </button>
                )}
                {hintBody}
              </>
            )}
          </div>
        </div>
        {callout && (
          <BattlefieldCallout
            anchor={calloutAnchor}
            under={calloutUnder}
            onDismiss={() => dispatch({ kind: "cancel" })}
            tone={callout.tone}
            title={callout.title}
            lines={callout.lines}
            hint={callout.hint}
            onConfirm={callout.confirm}
            passThrough={movementCallout}
            dockMove={
              !showReadout &&
              onMoveTo &&
              canCommit &&
              route?.ok &&
              interaction.type === "move-preview"
                ? confirmMove
                : undefined
            }
          >
            {callout.scout && (
              <button
                type="button"
                className="combat-callout-scout"
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch({ kind: "find-firing-position" });
                }}
              >
                {weapon?.melee ? "Find a closer square" : "Find firing position"}
              </button>
            )}
          </BattlefieldCallout>
        )}
        <CombatReadout
          readoutId={readoutId}
          showReadout={showReadout}
          openingRecap={openingRecap}
          live={live}
          openingRequest={openingRequest}
          dice={dice}
          inspectedCover={inspectedCover}
          spotTile={spotTile}
          route={route}
          endsTurn={endsTurn}
          consequences={consequences.length ? consequences.join(" · ") : null}
          spotSquares={spotSquares}
          objectiveAtDestination={
            [objectiveAtDestination, laterNote].filter(Boolean).join(" · ") || null
          }
          sheltered={sheltered}
          futureShot={futureShot}
          target={target}
          interaction={interaction}
          canCommit={canCommit}
          onMoveTo={onMoveTo}
          confirmMove={confirmMove}
          setDossier={setDossier}
          playerPortrait={playerPortrait}
          shot={shot}
          blockedByCover={blockedByCover}
          outOfRange={outOfRange}
          targetCover={targetCover}
          weapon={weapon}
          firingTiles={firingTiles}
          dispatch={dispatch}
          canMove={canMove}
          lockedId={lockedId}
          onAttack={onAttack}
          confirmShot={confirmShot}
          targets={listed}
          capability={capability}
          resolving={resolving}
          clickUnit={clickUnit}
        />
      </div>
      {!playback && (
        <HoldStrip
          watch={watch}
          live={live}
          risk={risk}
          preview={!!route?.ok}
          onStopShort={
            canCommit && interaction.type === "move-preview" && route?.ok && crossing > 1
              ? () =>
                  dispatch({ kind: "preview-stop", tile: tileOf(arena, route.path[crossing - 1]!) })
              : undefined
          }
        />
      )}
      <CombatCommand
        hold={
          <>
            {contact && (
              <ContactButton
                key={live.id + "-" + live.version + "-" + (contact.idea?.text ?? "")}
                live={live}
                controls={contact}
                enabled={canCommit}
                onInspect={() => dispatch({ kind: "cancel" })}
              />
            )}
            {onHold && capability && weapon && (
              <HoldButton
                key={live.version + "-" + weapon.itemId}
                live={live}
                capability={capability}
                weapon={weapon}
                enabled={canCommit}
                onHold={(choice) => {
                  dispatch({ kind: "cancel" });
                  onHold(choice);
                }}
              />
            )}
          </>
        }
        player={player}
        playerPortrait={playerPortrait}
        spotTile={spotTile}
        returnStep={returnStep?.cost ? returnStep : null}
        projectedLeft={route?.ok ? route.left : null}
        previewingMove={interaction.type === "move-preview"}
        canMove={canMove}
        dispatch={dispatch}
        lockedId={lockedId}
        canAct={canAct}
        resolving={resolving}
        onAttack={onAttack}
        targets={listed}
        remaining={remaining}
        dice={dice}
        reload={reload}
        onReload={onReload}
        weapon={weapon}
        improvisation={improvisation || !!protection}
        hasPlan={!!resume}
        setPanel={setPanel}
        weaponArt={weaponArt}
        failedWeaponArt={failedWeaponArt}
        setFailedWeaponArt={setFailedWeaponArt}
        busy={busy}
        onWeaponId={onWeaponId}
        capability={capability}
        canResume={canResume}
        onEndTurn={onEndTurn}
      />
      {typeof terrainDialog === "function"
        ? terrainDialog(canMove ? moveField : null, (at) => {
            setPreviewSignal(null);
            dispatch({ kind: "preview-stop", tile: tileOf(arena, at) });
          })
        : terrainDialog}
      {protection && planning && (
        <ProtectionDialog
          key={live.id + "-" + live.version}
          initial={planning}
          live={live}
          controls={protection}
          onDispatch={onDispatch}
          reach={canMove ? moveField : null}
          enabled={canCommit}
          close={() => {
            setPlan(null);
            setPin(null);
            protection.close();
          }}
          preview={(at, idea) => {
            setPlan(null);
            protection.close();
            setPreviewSignal(null);
            setPin({ idea, round: live.state.round, version: live.version, at });
            dispatch({ kind: "preview-stop", tile: tileOf(arena, at) });
          }}
        />
      )}
      <CombatDialogs
        cancelReview={cancelReview}
        dossierNpc={dossierNpc}
        setDossier={setDossier}
        panel={terrainDialog ? null : panel}
        setPanel={setPanel}
        improvisation={
          <>
            {protection && (
              <PlanButton
                resume={resume ? live.state.combatants[resume.personId ?? ""]?.name : undefined}
                open={() => {
                  setPanel(null);
                  dispatch({ kind: "cancel" });
                  setPlan({ version: live.version, idea: resume ?? { goal: "options", text: "" } });
                }}
              />
            )}
            {improvisation}
          </>
        }
        journal={journal}
      />
    </section>
  );
}
