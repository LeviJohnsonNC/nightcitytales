import { roleAtRest, leadGesture, type Gesture } from "../performance/roles";
import { phantomKeys } from "../performance/keys";
import { add, at, turned, WORLD, type Frame, type V } from "@/features/play/people/frames";
import {
  chestFrame,
  shoulderOffset,
  standingHeight,
  type Proportions,
} from "@/features/play/people/skeleton";
import { character } from "@/features/skirmish/figures/acting";
import { AT, poseOf, type Row, type Stand } from "@/features/skirmish/figures/pose";
import type { Bearing } from "@/features/skirmish/figures/bearing";
import type { CastId, Look } from "@/features/skirmish/skirmishCast";

/** Clothes, gestures and weight belong to the wearer. A stock character
 * and a saved face from the same source do not borrow one another's pose. */
export type Presence =
  CastId | "personal" | "visitor" | "inspection" | "bartender" | "shopkeeper" | "evening";
export function presenceOf(look: Look): Presence {
  if (look.likeness || look.style) return "personal";
  if (look.signature) return look.signature;
  if (look.wear === "bartender" || look.wear === "shopkeeper" || look.wear === "evening")
    return look.wear;
  return "visitor";
}

/** Lead a standing pivot with the eyes until the walking gait takes over. */
export function pivot(stand: Stand, turn: number): Stand {
  const lead = Math.tanh(turn);
  return {
    ...stand,
    head: [26 * lead, -5],
    yaw: 11 * lead,
    right: [0.246, 0.072 + 0.063 * lead, 0.909],
    left: [-0.246, 0.076 - 0.063 * lead, 0.9],
    aim: [0, 0.33, -1],
  };
}

/** Soles in metres and outward toe directions. The sign of the lateral
 * weight gives the supporting leg. Chest and gaze are angles in degrees. */
export type Rest = {
  feet: [rx: number, ry: number, lx: number, ly: number, rt: number, lt: number];
  weight: number;
  yaw: number;
  look: number;
  nod: number;
};

export const behindBack = (p: Bearing) =>
  p.presence !== "exec" && !roleAtRest(p) && p.load === 0 && !p.coat && p.injury !== "arm";

/** Plant the boots once. Solve the height of each hip over its ankle
 * using the actual tilt and separation of the sockets. Leave flex in
 * the straighter knee and a little reach for the breath and springs. */
function plant(
  row: Row,
  p: Bearing,
  spec: Proportions,
  rest: Rest,
  shift: number,
  gesture: number,
) {
  const { mood, load, hurt } = p;
  const [rx, ry, lx, ly, rt, lt] = rest.feet;
  const mark = p.offset === undefined ? 0 : Math.sin(8.7 * p.offset);
  const loose = mood === "loose",
    alert = mood === "watchful";
  const sore = p.injury === "leg";
  // Outside the mirror's walk and combat views the wearer can stand
  // taller in heavy gear. Keep the lead knee soft without a combat crouch.
  const inspect = p.presence === "inspection";
  const wide = (inspect ? 0.022 : 0.037) * load + (alert ? 0.018 : loose ? -0.011 : 0);
  const reach = (loose ? 0.022 : alert ? -0.012 : 0) * Math.sign(rest.weight) + 0.033 * mark;
  const toes = mark * 0.13;
  const freeRight = rest.weight < 0;
  // The light foot steps in as well as forward. A long, wide step
  // would straighten the knee on that side before the loaded one.
  row.set(
    [
      rx + wide - (freeRight ? 0.015 : 0),
      sore ? 0.15 : ry * (freeRight ? 0.73 : 0.92) - reach,
      0.08,
    ],
    AT.rightFoot,
  );
  row.set(
    [lx - wide + (freeRight ? 0 : 0.015), ly * (freeRight ? 0.92 : 0.73) + reach, 0.08],
    AT.leftFoot,
  );
  row.set([rt + toes, 1, 0], AT.rightToe);
  row.set([lt - toes, 1, 0], AT.leftToe);
  row.set([0.74 * (rt + toes), 1, 0], AT.rightKnee);
  row.set([0.74 * (lt - toes), 1, 0], AT.leftKnee);

  const settle = (loose ? 1.24 : alert ? 0.78 : 1) * (1 - load * 0.405);
  const weight = sore
    ? -0.057
    : Math.max(-0.101, Math.min(0.101, settle * (rest.weight + mark * 0.022) + 0.74 * shift));
  const hip = weight * (1 - 0.58 * gesture);
  row[AT.hip] = sore ? weight : hip;
  row[AT.hip + 1] = -0.016 - 0.072 * Math.abs(hip) + 0.014 * mark + 0.026 * gesture;
  row[AT.hipYaw] = -hip * 87 + mark * 4.5 + shift * 89;
  row[AT.hipRoll] = -7.5 * Math.tanh(24 * hip) * (1 - gesture);
  row[AT.hip + 2] =
    standingHeight(poseOf(row), spec, 0.008) -
    (inspect ? 0.004 : 0.018) * load -
    0.016 * hurt -
    (sore ? 0.026 : 0);
}

/** Let the free arm hang from its own shoulder. Keep a slight bend in
 * the elbow and the palm beside the thigh as the collar turns. The
 * cuff of a coat and a belt holster need their own space. */
function freeArm(
  row: Row,
  p: Bearing,
  chest: Frame,
  spec: Proportions,
  side: 1 | -1,
  drift: number,
) {
  const right = side === 1;
  const joint = at(chest, [side * shoulderOffset(spec), -0.01, 0.108]);
  const kit = right ? p.beltRig : p.toolRoll;
  const pad = p.load * 0.042 + (p.coat ? 0.03 : 0);
  const width = p.waist ?? 0.115 * ((spec.build ?? 1) - 1);
  // Leave room for the raised grip on the drawing side. The other
  // wrist just has to clear the scanner or the thigh.
  const clearance = kit
    ? (right ? 0.312 : 0.286) + 0.72 * width
    : (spec.woman ? 0.253 : 0.246) + pad + 0.97 * width + (right ? 0 : 0.005);
  const x = Math.max(clearance - side * (joint[0] - row[AT.hip]!), 0.027 + pad);
  const y = (right ? 0.091 : 0.061) + 0.032 * p.load + side * drift;
  // A free hand can hang lower, with the elbow closer to the ribs.
  const hang = kit || p.coat || p.load ? 0 : 1;
  const length = (p.mood === "restless" ? 0.52 : 0.529) - 0.009 * p.load + 0.007 * hang;
  const drop = Math.sqrt(length ** 2 - x ** 2 - y ** 2);
  row.set([joint[0] + side * x, joint[1] + y, joint[2] - drop - 0.006], right ? AT.right : AT.left);
  row.set(
    [side * (0.49 + 0.11 * p.load - 0.16 * hang), -1, -0.3],
    right ? AT.rightElbow : AT.leftElbow,
  );
}

/** Chest contacts follow the jacket through glances. Measure both the
 * wrist and the bend of the elbow in the same frame as the garment. */
function fastener(row: Row, chest: Frame, side: "left" | "right", hand: V, elbow: V) {
  row.set(at(chest, hand), AT[side]);
  row.set(at({ ...chest, o: WORLD.o }, elbow), side === "left" ? AT.leftElbow : AT.rightElbow);
}

/** Lay one wrist over the other, following the chest through a nod. */
export function foldArms(row: Row, chest: Frame, pad: number) {
  fastener(row, chest, "left", [0.025, 0.216 + pad, -0.111], [-0.94, 0.67, -0.93]);
  fastener(row, chest, "right", [-0.044, 0.232 + pad, -0.028], [0.81, 0.72, -1]);
  row.set([-0.84, -0.85, 0.06], AT.aim);
}

// Hand, distance from the centreline, clearance over the outer layer
// and height relative to the chest. Keep the belt clear below it.
const strap = {
  rockerboy: ["right", 0.107, 0.031, -0.092],
  solo: ["left", -0.146, 0.028, -0.13],
  tech: ["left", -0.129, 0.034, -0.148],
  medtech: ["right", 0.121, 0.029, -0.047],
  media: ["right", 0.089, 0.052, -0.118],
  exec: ["right", 0.102, 0.037, -0.072],
  lawman: ["right", 0.085, 0.044, -0.084],
  fixer: ["right", 0.118, 0.042, -0.053],
  nomad: ["left", -0.143, 0.032, -0.098],
} as const;

/** Stay clear of a slung gun or packed belt. Each cuff moves with
 * the strap, plate or sleeve carrying the weight. */
function inUniform(row: Row, p: Bearing, chest: Frame, breath: number, contact: number) {
  const depth = p.front ?? (p.coat ? 0.145 : 0.127 + 0.051 * p.load);
  const edge = depth + 0.043;
  const left = (point: V, bend: V) => {
    fastener(row, chest, "left", point, bend);
    row[AT.cuffs + 1] = contact;
  };
  const right = (point: V, bend: V) => {
    fastener(row, chest, "right", point, bend);
    row[AT.cuffs] = contact;
  };
  switch (p.role) {
    case "solo":
      // Keep the drawing hand clear of the holster.
      left([-0.15, edge - 0.014 + 0.022 * p.load, -0.034 + breath], [-0.355, -0.205, -1]);
      break;
    case "nomad":
      left(
        [-0.161, depth + 0.012 + Math.max(0, (p.waist ?? 0) * 0.26), -0.241],
        [-0.83, -0.82, -0.21],
      );
      break;
    case "lawman":
      foldArms(row, chest, Math.max(0.021, depth - 0.1));
      break;
    case "netrunner":
      if (phantomKeys(p)) {
        // The deck and holster occupy the drawing side. Catch the
        // opposite strap and let the right arm fall beside the belt.
        left([-0.122, edge - 0.011, -0.067 + breath], [-0.36, -0.28, -1]);
        break;
      }
      left([-0.105, edge - 0.017, -0.175], [-0.74, -0.09, -1]);
      right([-0.032, edge + 0.047, -0.137], [0.68, 0.031, -1]);
      break;
    case "exec":
      right([0.098, edge + 0.006, -0.043 + breath], [0.63, -0.32, -1]);
      break;
    case "media":
      right([0.144, depth - 0.01, -0.134 + breath], [0.75, -0.44, -1]);
      break;
    case "tech":
      right([-0.164, depth - 0.018 + 0.012 * p.load, -0.091], [0.56, 0.79, -0.68]);
      break;
    case "medtech":
      left([-0.039, edge + 0.024, -0.21 + breath], [-0.62, -0.46, -0.9]);
      right([0.052, edge - 0.029, -0.174], [0.56, -0.28, -1]);
      break;
    case "rockerboy":
      right([0.149, depth + 0.021, -0.037 + breath], [0.76, -0.27, -0.99]);
      break;
    case "fixer":
      left([-0.122, depth + 0.021, -0.068 + breath], [-0.66, -0.49, -0.93]);
      break;
  }
}

export function fittedRest(
  row: Row,
  p: Bearing,
  rest: Rest,
  spec: Proportions,
  t: number,
  shift: number,
  turn: number,
  gesture: number,
  action?: Gesture,
) {
  const { load, hurt, mood, presence: id } = p;
  const role = roleAtRest(p);
  const style = character[mood];
  const scan = Math.sin(t * 0.79);
  const rise = Math.sin(t * 1.46);
  const lead = p.offset === undefined ? 0 : Math.cos(3.82 * p.offset);
  const open = Math.sign(rest.yaw) * (mood === "loose" ? 4 : mood === "watchful" ? 7 : 0);
  const inspect = id === "inspection";
  row[AT.lean] =
    2.85 + 0.54 * style.forward + (inspect ? 1.3 : 3.2) * load + 7 * hurt + 1.18 * lead;
  plant(row, p, spec, rest, shift, gesture);
  const yaw = rest.yaw + open + Math.sign(rest.yaw) * load * 5 + 6 * lead + 2.6 * scan;
  row[AT.yaw] = yaw + turn;
  row[AT.roll] = -0.48 * row[AT.hipRoll]! + 1.5 * lead + 0.49 * scan + 3 * hurt;
  const focus = mood === "watchful" ? -Math.sign(yaw) * 11 : 0;
  row[AT.head] = rest.look + focus - yaw + 5 * lead + 2.3 * scan;
  row[AT.head + 1] =
    rest.nod + 1.16 * rise - 2.25 * lead + 5 * hurt + (mood === "loose" ? -1.3 : 0);
  if (phantomKeys(p)) row[AT.head + 1]! -= 3.75;
  if (role) {
    // Keep the chin clear of a high collar. Ease the turn toward the
    // person in front of them before the first glance to either side.
    row[AT.head]! -= 0.74 * focus;
    if (role === "solo") row[AT.head]! -= 9;
    if (role === "media") row[AT.head]! -= 8;
    if (role === "rockerboy") row[AT.head]! += 12;
    row[AT.head + 1]! -= (mood === "restless" ? 3.45 : 2.15) + 1.4 * load;
  }
  if (action) leadGesture(row, p, action);
  // In the editor the player turns the face to a known angle and can
  // extend hardware from either forearm. Take the weight on one leg
  // but keep a straight sight line and both hands outside the jacket.
  if (inspect) {
    row[AT.yaw] = rest.yaw * 0.69;
    row[AT.roll] = -0.36 * row[AT.hipRoll]!;
    row[AT.head] = -row[AT.yaw]!;
    row[AT.head + 1] = -0.38 * row[AT.lean]!;
  }
  const hip: V = [row[AT.hip]!, row[AT.hip + 1]!, row[AT.hip + 2]!];
  const chest = chestFrame(hip, row[AT.yaw]!, row[AT.lean]!, row[AT.roll]!, row[AT.hipRoll]!);
  const drift = inspect
    ? 0.023 * Math.sign(rest.weight)
    : 0.27 * shift + 0.01 * scan + 0.024 * lead;
  freeArm(row, p, chest, spec, 1, drift);
  freeArm(row, p, chest, spec, -1, drift);
  row.set([0, 0.31, -1], AT.aim);
  row[AT.pocket] = 0;
  row[AT.cuffs] = row[AT.cuffs + 1] = 0;
  if (inspect || p.injury === "arm") return;

  // An active hand releases its own contact after fitting.
  const contact = action ? 1 : 1 - gesture;
  const strapped = p.coat || load > 0 || (phantomKeys(p) && p.beltRig);
  if (role && !p.injury && p.front !== undefined && (strapped || p.beltRig || p.toolRoll)) {
    // One hand can carry a strap while the other clears the occupied
    // belt. Account for the actual cut and plate rather than reaching
    // to the same point on a vest and a heavy coat.
    const [side, x, y, z] = strap[role];
    fastener(
      row,
      chest,
      side,
      [x, p.front + y, z + 0.003 * rise],
      [side === "right" ? 0.43 : -0.43, -0.35, -1],
    );
    row[AT.cuffs + Number(side === "left")] = contact;
    return;
  }
  if (!p.injury && strapped && (p.front !== undefined || id === "visitor")) {
    inUniform(row, p, chest, 0.004 * rise, contact);
    return;
  }

  // Ballistic plates and slung gear take priority over the empty
  // pocket poses. Keep both hands clear of a fully occupied belt.
  if (load >= 0.33) {
    if (id === "bulwark" || id === "aegis") {
      fastener(
        row,
        chest,
        "right",
        [0.117, 0.216, (id === "aegis" ? -0.026 : -0.095) + rise * 0.003],
        [0.53, -0.25, -1],
      );
      row.set([-0.47, -0.35, 0.86], AT.aim);
    } else if (id === "reyes" || id === "boyd") {
      const h = id === "boyd" ? -0.128 : -0.221;
      fastener(row, chest, "left", [-0.085, 0.221, h], [-0.54, -0.48, -0.88]);
      fastener(row, chest, "right", [0.046, 0.202, h - 0.053], [0.59, -0.45, -0.85]);
      row.set([-0.86, -0.31, 0.1], AT.aim);
    } else if (id === "ash" || id === "kiln" || id === "ox") {
      fastener(
        row,
        chest,
        "left",
        [-0.179, 0.167, id === "ox" ? -0.193 : -0.29],
        [-0.68, -0.52, -0.42],
      );
    }
    return;
  }
  if (!role && p.role === "lawman") {
    // Reach over the opposite forearm, with the elbows below the fold.
    const pad = 0.065 * load + (p.coat ? 0.02 : 0);
    foldArms(row, chest, pad);
    return;
  }
  if (p.role === "exec" && behindBack(p)) {
    fastener(row, chest, "right", [0.037, -0.226, -0.205], [0.81, -1, -0.58]);
    fastener(row, chest, "left", [-0.049, -0.15, -0.251], [-0.81, -1, -0.7]);
    row.set([-0.82, 0.55, -0.46], AT.aim);
    return;
  }
  if (p.coat || load || p.injury) return;
  const kit = p.beltRig || p.toolRoll;
  const width = p.waist ?? 0;
  const ease = width * (width > 0 ? 0.53 : 0.69);
  // The belt circles the pelvis, 107 mm above the hip joint. Place
  // the cuff above its edge. The thumb rests on the band while the
  // fingertips follow the diagonal opening of the trouser pocket.
  function pocket(side: 1 | -1, x: number, y: number, z: number, elbow: V) {
    const belt = turned(WORLD, hip, row[AT.hipYaw]!, row[AT.lean]! * 0.45, row[AT.hipRoll]!);
    const edge: V = [side * (x + ease), y + ease, z];
    row[AT.pocket] = side * contact;
    row.set(at(belt, edge), side > 0 ? AT.right : AT.left);
    // Send the elbow back before out. The tool roll needs more room.
    const flare = id === "tech" ? 1 : 0.56 + 2.7 * width;
    row.set([elbow[0] * flare, elbow[1], elbow[2]], side > 0 ? AT.rightElbow : AT.leftElbow);
  }
  if (role && !kit) {
    // The thumb follows the pelvis, a lapel follows the chest. Keep the
    // other elbow close to the ribs with the hand open at the thigh.
    const lapel = (x: number, depth: number, z: number) => {
      fastener(row, chest, "right", [x, depth, z + 0.003 * rise], [0.43, -0.34, -1]);
      row[AT.cuffs] = contact;
    };
    const edge = p.front ?? 0.132;
    switch (role) {
      case "rockerboy":
        pocket(1, 0.197, 0.066, 0.134, [0.51, -1, -0.2]);
        break;
      case "solo":
        // No visible harness on a shirt. Keep both hands available.
        row[AT.left + 1]! += 0.055;
        row[AT.left + 2]! += 0.029;
        break;
      case "tech":
        if (id === "tech") pocket(-1, 0.177, 0.177, 0.154, [-0.75, -1, -0.22]);
        else pocket(-1, 0.201, 0.067, 0.134, [-0.48, -1, -0.18]);
        break;
      case "medtech":
        fastener(
          row,
          chest,
          "left",
          [-0.135, edge + 0.023, -0.072 + 0.003 * rise],
          [-0.36, -0.41, -1],
        );
        row[AT.cuffs + 1] = contact;
        break;
      case "media":
        if (id === "media") lapel(0.08, 0.186, -0.112);
        else pocket(-1, 0.194, 0.08, 0.148, [-0.63, -1, -0.24]);
        break;
      case "exec":
        lapel(0.104, edge + 0.044, -0.073);
        break;
      case "lawman":
        pocket(1, 0.206, 0.069, 0.127, [0.46, -1, -0.25]);
        break;
      case "fixer":
        lapel(0.126, edge + 0.027, -0.049);
        if (id !== "fixer") pocket(-1, 0.206, 0.066, 0.131, [-0.63, -1, -0.13]);
        break;
      case "nomad":
        fastener(row, chest, "left", [-0.151, edge + 0.016, -0.21], [-0.6, -0.87, -0.45]);
        row[AT.cuffs + 1] = contact;
        break;
    }
    return;
  }
  // A dress or an apron covers the pocket. Keep the hands on the
  // clothes that are actually there. Vary the height of the contact.
  if (!kit && id === "bartender") {
    const fore = 0.185 + ease * 1.25;
    fastener(row, chest, "left", [-0.034, fore + 0.067, -0.236], [-0.63, -0.55, -0.85]);
    fastener(row, chest, "right", [0.076, fore, -0.22], [0.54, -0.39, -1]);
    row[AT.cuffs] = row[AT.cuffs + 1] = contact;
    row.set([-0.82, -0.56, -0.28], AT.aim);
  } else if (!kit && id === "shopkeeper") {
    fastener(row, chest, "left", [-0.096, 0.168 + ease, -0.107], [-0.44, -0.45, -1]);
    row[AT.cuffs + 1] = contact;
  } else if (!kit && id === "evening") {
    fastener(row, chest, "left", [-0.172, 0.11 + ease, -0.194], [-0.74, -0.85, -0.4]);
    row[AT.cuffs + 1] = contact;
  } else if (!kit && id === "mercy") {
    fastener(row, chest, "right", [0.138, 0.146, -0.042], [0.42, -0.22, -1]);
    row[AT.cuffs] = contact;
  } else if (!kit && id === "media") {
    // Hook the near camera strap, above the lens and clear of the housing.
    fastener(row, chest, "right", [0.067, 0.184, -0.1 + rise * 0.0035], [0.64, -0.58, -0.81]);
    row.set([-0.448, -0.42, 0.84], AT.aim);
  } else if (!kit && (id === "exec" || id === "fixer")) {
    const lapel: V = id === "exec" ? [0.127, 0.174, -0.077] : [0.119, 0.186, -0.053];
    fastener(row, chest, "right", add(lapel, [0, 0, rise * 0.0035]), [0.54, -0.57, -1]);
    row.set([-0.49, -0.25, 0.9], AT.aim);
  } else if (!kit && id === "tech") {
    // Tool pockets sit on the loose apron panel, forward of the belt.
    pocket(-1, 0.177, 0.177, 0.154, [-0.94, -0.9, -0.27]);
  } else if (!kit && id === "netrunner" && phantomKeys(p)) {
    fastener(row, chest, "left", [-0.108, 0.149, -0.05 + rise * 0.004], [-0.45, -0.28, -1]);
    row[AT.cuffs + 1] = contact;
  } else if (phantomKeys(p) && !p.beltRig) {
    // Thumb at the near pocket. Leave the other hand free to turn
    // palm up before the tapping hand leaves the belt.
    pocket(1, 0.201, 0.06, 0.127, [0.44, -1, -0.19]);
  } else if (
    !kit &&
    (p.role === "netrunner" || (mood === "restless" && (p.role === "tech" || p.role === "medtech")))
  ) {
    // The hand is resting on the opposite cuff. Both leave together
    // when the wearer looks down to type or calibrate their wrist.
    fastener(row, chest, "left", [-0.067, 0.169, -0.206], [-0.81, -0.125, -0.89]);
    fastener(row, chest, "right", [0.028, 0.219, -0.173], [0.78, 0.15, -0.81]);
    row.set([-0.86, -0.22, -0.33], AT.aim);
  } else if ((p.role === "solo" || p.role === "nomad") && !p.beltRig) {
    if (id === "nomad" || (p.role === "nomad" && mood === "watchful")) return; // Leave the thigh pouch clear.
    if ((lead < -0.46 || (p.role === "solo" && mood === "loose")) && !p.toolRoll) {
      pocket(-1, 0.206, 0.063, 0.126, [-0.65, -1, -0.22]);
    } else {
      pocket(1, 0.21, 0.057, 0.125, [0.77, -0.85, -0.25]);
      row.set([-0.54, -0.23, -1], AT.aim);
    }
  } else if (p.role === "tech" && !kit) {
    pocket(-1, 0.201, p.waist === undefined ? 0.099 : 0.067, 0.13, [-0.79, -0.856, -0.22]);
  } else if (
    (p.role === "rockerboy" || p.role === "fixer" || (p.role === "media" && p.mood === "loose")) &&
    !p.toolRoll
  ) {
    pocket(-1, 0.205, 0.063, 0.127, [-0.89, -0.87, -0.1]);
  } else if (p.role === "medtech" && !p.beltRig) {
    pocket(1, 0.212, 0.059, 0.125, [0.68, -0.93, -0.15]);
    row.set([-0.57, -0.72, -1], AT.aim);
  }
}

const shoulder: Record<Bearing["role"], number> = {
  solo: 3,
  netrunner: -6,
  tech: -4,
  medtech: 5.5,
  rockerboy: -7.2,
  media: 4.8,
  lawman: 6,
  exec: 5,
  fixer: -5.5,
  nomad: -4,
};

/** A small counter-rotation while checking the room. Never touch the
 * aim track, muzzle, recorded action or combat positions. */
export function guardPosture(row: Row, p: Bearing, t: number, hold: number) {
  const breath = Math.sin(t * 1.22);
  const variation = p.offset === undefined ? 0 : Math.sin(3.82 * p.offset);
  const turn = (p.presence === "personal" ? 3 : shoulder[p.role]) + 2.85 * variation;
  // Leave slack for the check itself. A large twist with both hands on
  // the same prop drives the rear shoulder through the stock.
  const ease = 0.65 - 0.46 * hold;
  row[AT.yaw]! += turn * ease;
  row[AT.head]! -= (turn + breath * 2.2) * ease;
  row[AT.head + 1]! -= ease * (0.65 + breath * 1.4);
  row[AT.hipYaw]! += turn * 0.35 * ease;
  row[AT.roll]! += turn * 0.28 * ease;
  row[AT.lean]! += variation * (2.4 - p.load) * ease;
}
