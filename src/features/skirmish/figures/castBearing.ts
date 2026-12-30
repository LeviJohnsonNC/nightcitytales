/** Stage direction only. Borrow an appropriate set of movements for each
 * performer. This never assigns a Role, a condition or a weapon in a fight. */
import { chance } from "@/engine/outdoorScene";
import type { CharacterId, PersonId } from "@/engine/skirmish";
import type { Look } from "../skirmishCast";
import { resident } from "@/features/likeness/models/residents";
import { bearing, beltAllowance, HABITS, type Bearing } from "./bearing";
import type { Manner } from "./moves";

const habits: Record<Exclude<PersonId, "magpie">, CharacterId> = {
  saint: "rockerboy",
  deacon: "solo",
  bulwark: "solo",
  wisp: "netrunner",
  lund: "exec",
  mercy: "medtech",
  aegis: "lawman",
  trooper: "solo",
  oracle: "netrunner",
  vesper: "media",
  ox: "nomad",
  hound: "solo",
  kiln: "tech",
  coyote: "nomad",
  doc: "medtech",
  boyd: "lawman",
  reyes: "lawman",
  zero: "netrunner",
  noor: "exec",
  ash: "solo",
  rook: "solo",
  sparrow: "tech",
  jax: "rockerboy",
  lena: "rockerboy",
  tomas: "exec",
  meathook: "solo",
  maestro: "fixer",
};
const motion: Record<Manner, CharacterId> = {
  runner: "solo",
  rusher: "rockerboy",
  heavy: "solo",
  ghost: "netrunner",
  suit: "exec",
  shield: "lawman",
};
const civilian: Partial<Record<Look["wear"], CharacterId>> = {
  tech: "tech",
  worker: "tech",
  hivis: "tech",
  cook: "tech",
  nurse: "medtech",
  medic: "medtech",
  doctor: "medtech",
  sawbones: "medtech",
  cop: "lawman",
  guard: "lawman",
  media: "media",
  nomad: "nomad",
  clubber: "rockerboy",
  punk: "rockerboy",
  rocker: "rockerboy",
  ganger: "rockerboy",
  bartender: "fixer",
  shopkeeper: "fixer",
  furcoat: "fixer",
  evening: "fixer",
  office: "exec",
  suit: "exec",
};

export function castBearing(look: Look, manner: Manner, id = "", visitor?: CharacterId): Bearing {
  const { signature, wear, sitter, kit } = look;
  if (signature && Object.hasOwn(HABITS, signature)) return bearing(signature as CharacterId, kit);

  const habit =
    signature && Object.hasOwn(habits, signature)
      ? habits[signature as keyof typeof habits]
      : (civilian[wear] ?? motion[manner]);
  const p = bearing(visitor ?? habit, kit);
  // A matched pair of guards can wear the same thing. Offset their weight
  // transfers, breaths and eyelids without ever moving a footfall or shot.
  const seed = sitter?.seed ?? 0;
  const identity = (signature ?? sitter?.portrait ?? wear) + "/" + id;
  p.offset = chance(seed, "pause/" + identity) * 14.2;
  p.tempo = 0.91 + chance(seed, "pulse/" + identity) * 0.18;
  const build = resident(look)?.[2]?.build;
  if (build) p.waist = beltAllowance(build, look.build === "w");
  if (!kit) {
    p.coat =
      wear === "longcoat" ||
      wear === "furcoat" ||
      wear === "rough" ||
      wear === "robe" ||
      wear === "doctor";
    p.load =
      manner === "shield"
        ? 0.73
        : wear === "hauler"
          ? 0.84
          : wear === "breacher"
            ? 0.7
            : manner === "heavy"
              ? 0.45
              : wear === "merc" || wear === "guard"
                ? 0.34
                : p.coat
                  ? 0.17
                  : 0;
  }
  return p;
}
