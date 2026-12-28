/** Keep the shared figures together. The additional room surfaces of
 * each measured head travel only with the person wearing them. */
export function boardFile(part: string) {
  return part.startsWith("fitted-") ? "board-" + part.split("-")[1] : "board";
}
/** Both tiers have separate fittings. A room can load only its
 * board file and a portrait only its detailed file. */
export function needsFittings(packs: ReadonlySet<string>) {
  for (const id of packs) if (id.startsWith("board-") || id.startsWith("fitted-")) return true;
  return false;
}

export function isBoardFile(id: string) {
  return id === "board" || id.startsWith("board-");
}

const outfits: Record<string, string> = {
  racer: "venues",
  apron: "venues",
  cardigan: "venues",
  host: "service",
  lapel: "service",
  salvage: "service",
  street: "outerwear",
  hoodie: "outerwear",
  field: "outerwear",
  shell: "outerwear",
  jersey: "basics",
  ribbed: "basics",
  worker: "basics",
  outlaw: "basics",
  satin: "nightlife",
  clubber: "nightlife",
  pulse: "nightlife",
  splice: "nightlife",
  formal: "evening",
  tailcoat: "evening",
  veil: "evening",
  duster: "evening",
  smock: "uniforms",
  triage: "uniforms",
  issue: "uniforms",
};
/** Independent files. A camera or a Tech's deployable never has to pull
 * a portrait, a uniform, or another machine into the same scene. */
export function isMachine(part: string) {
  return part === "thing-turret" || part === "thing-drone" || part === "thing-hunter";
}
export function detailFile(part: string) {
  if (isMachine(part)) return part;
  if (part.startsWith("fitted-")) {
    const id = part.split("-")[1];
    if (part.endsWith("-hair-braids")) return "fitted-" + id + "-braids";
    if (part.endsWith("-hair-bun")) return "fitted-" + id + "-bun";
    // Keep optional facial hair and equipment out of a bare portrait.
    const trim = part.includes("-beard-")
      ? "-whiskers"
      : /-(optic[LR]|eye[LR]|scope[LR]|tattoo)$/.test(part)
        ? "-optics"
        : "";
    return "fitted-" + id + trim;
  }
  // Only a weapon being held, shelved, on the sling, etc. can require
  // its high resolution parts. Keep their grip transforms independent.
  if (part.startsWith("helm-")) return "faceplates";
  if (/^(?:backShield|hipRig|scanner|comms|deck|railClip|wideLoop|bladeLoop)$/.test(part))
    return "loadout";
  if (part === "rifle") return "longarms";
  if (part.startsWith("held-")) {
    if (/^held-(pistol|heavyPistol|smg|zap)$/.test(part)) return "sidearms";
    if (/^held-(sword|scabbard|knife|knifesheath|club|bow|claws)$/.test(part)) return "edged";
    if (/^held-(tank|shield|gatling|flame|rail)$/.test(part)) return "support";
    return "longarms";
  }
  if (part === "vex" || part === "solo") return "signature";
  if (part === "base") return "likeness";
  if (/^hair-(?:tousled|swept|fall)$/.test(part)) return "waves";
  if (part === "hair-coils" || part === "hair-cascade") return "coils";
  if (part === "sunhat" || part === "plait-low") return "straw";
  if (part === "hair-pinned" || part === "knot" || part === "plait") return "pinned";
  if (part === "hair-braids") return "braids";
  if (part === "hair-long") return "lengths";
  if (part === "hair-bob") return "bob";
  if (part === "hair-sidecut" || part === "hair-sidefall") return part.slice(5);
  if (part === "hair-afro") return "afro";
  if (part === "hair-curls") return "curls";
  if (part === "hair-bun") return "ties";
  if (part === "hair-ponytail") return "ponytail";
  if (part === "hair-spikes" || part === "hair-mohawk") return "crests";
  if (part === "hair-fade") return "fade";
  if (part === "hair-crop") return "crop";
  if (part === "hair-undercut") return "salon";
  if (
    part === "hat-braids" ||
    part === "hat-bob" ||
    part === "hat-long" ||
    part === "tieback" ||
    part === "hat-curls"
  )
    return "tucked";
  if (part.startsWith("hair-")) return "cuts";
  if (part.startsWith("beard-")) return "beards";
  if (part === "rider" || part === "sleeves" || part === "sling-hide") return "leather";
  const cut = /^(?:coat|collar|sling|upper|cuff|fold)-([a-z]+)/.exec(part);
  if (cut && Object.hasOwn(outfits, cut[1]!)) return outfits[cut[1]!]!;
  if (/^(?:shell-|sling-|carrier$)/.test(part)) return "jackets";
  if (/^(?:pad-|servo$|knees$|tasset[LR]$)/.test(part)) return "guards";
  if (
    /^(?:optic|eye|scope|ear[LR]|array|seams|temples|jawBrace|boom|tattoo|bridge|septum|earrings)/.test(
      part,
    )
  )
    return "implants";
  if (/^(?:skate|leg|thruster)[LR]$/.test(part)) return "cyberlegs";
  if (/^(?:light-)?(?:platforms|trainers|heels)[LR]$/.test(part)) return "nightshoes";
  if (
    /^(?:pants|boots|riderBoot|reflector|shoes|light-boots|satchel|calf-|slim|pressed|plain)/.test(
      part,
    )
  )
    return "footwear";
  // The mirror and most portraits need a single pair of glasses.
  // Keep the helmet shell, rebreather and uniform fittings out of it.
  if (/^(?:goggles|wrap|lifted|rounds|glasses|patch|screen|shades)$/.test(part))
    return "spectacles";
  if (
    /^(?:ballistic|headRails|flakBand|shield|respirator|mandible|jaw|leathercap|kevlarcap|hood)$/.test(
      part,
    )
  )
    return "visors";
  if (/^(?:scrubMask|bandana|scrubcap|headscarf)$/.test(part)) return "headwraps";
  if (/^(?:cap|beanie|brim|brimBadge|peaked|hardhat|firehat|chef|catEars)$/.test(part))
    return "hats";
  if (/^(?:head|belt|fore|wrist[LR]|hand|metal|alloyHand|glove|seal|reader|bare|bionic)/.test(part))
    return "detail";
  return "accessories";
}

export const heldSurface = (part: string) => (part === "held-rifle" ? "rifle" : part);
