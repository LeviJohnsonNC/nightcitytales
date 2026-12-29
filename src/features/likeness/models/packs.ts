/** The room and the combat board share a body and props. Hair is the
 * largest family of mutually exclusive pieces. Keep only worn cuts and
 * faces on each canvas, including when the player has visitors. */
export function boardFile(part: string) {
  if (part.startsWith("hair-")) return "room-" + part;
  return part.startsWith("fitted-") ? "board-" + part.split("-")[1] : "board";
}
/** Both tiers have separate fittings. A room can load only its
 * board file and a portrait only its detailed file. */
export function needsFittings(packs: ReadonlySet<string>) {
  for (const id of packs) if (id.startsWith("board-") || id.startsWith("fitted-")) return true;
  return false;
}

export function isBoardFile(id: string) {
  return id === "board" || id.startsWith("board-") || id.startsWith("room-hair-");
}

const outfits: Record<string, string> = {
  racer: "venues",
  apron: "venues",
  cardigan: "venues",
  host: "service",
  lapel: "service",
  salvage: "service",
  street: "street",
  hoodie: "outerwear",
  field: "field",
  shell: "outerwear",
  jersey: "basics",
  ribbed: "basics",
  worker: "worker",
  outlaw: "outlaw",
  satin: "nightlife",
  clubber: "clubber",
  pulse: "nightlife",
  splice: "nightlife",
  formal: "evening",
  tailcoat: "tailcoat",
  veil: "veil",
  duster: "duster",
  smock: "uniforms",
  triage: "triage",
  issue: "issue",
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
    if (part.endsWith("-beard-stubble")) return "fitted-" + id + "-stubble";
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
  if (part === "hair-swept" || part === "hair-fall") return "waves";
  if (
    /^hair-(?:coils|cascade|tousled|spikes|braids|bob|sidecut|sidefall|afro|curls|ponytail|fade|crop)$/.test(
      part,
    )
  )
    return part.slice(5);
  if (part === "sunhat" || part === "plait-low") return "straw";
  if (part === "hair-pinned" || part === "knot" || part === "plait") return "pinned";
  if (part === "hair-long") return "lengths";
  if (part === "hair-bun") return "ties";
  if (part === "hair-mohawk") return "crests";
  if (part === "hair-undercut") return "salon";
  if (part === "tieback") return "tieback";
  if (part === "hat-braids" || part === "hat-bob" || part === "hat-long" || part === "hat-curls")
    return "tucked";
  if (part.startsWith("hair-")) return "cuts";
  if (part === "satin-lapels") return "evening";
  if (part === "racing-trim" || part === "rider" || part === "sleeves" || part === "sling-hide")
    return "leather";
  const cut = /^(?:coat|collar|sling|upper|cuff|fold)-([a-z]+)/.exec(part);
  if (cut && Object.hasOwn(outfits, cut[1]!)) return outfits[cut[1]!]!;
  // A matching strap belongs to the same pack as its vest. Separate the
  // heavy shells and the soft caps from gear commonly seen on patrol.
  const vest = /^(?:shell|sling)-(kevlar|aegis|bunker)$/.exec(part);
  if (vest) return "vest-" + vest[1];
  if (/^(?:shell-|sling-|carrier$)/.test(part)) return "jackets";
  if (/^(?:pad-(?:strap|welt|contacts|powered)|servo)$/.test(part)) return "braces";
  if (/^(?:pad-|servo$|knees$|tasset[LR]$)/.test(part)) return "guards";
  if (
    /^(?:optic|eye|scope|ear[LR]|array|seams|temples|jawBrace|boom|tattoo|bridge|septum|earrings)/.test(
      part,
    )
  )
    return "implants";
  if (/^(?:skate|leg|thruster)[LR]$/.test(part)) return "cyberlegs";
  if (/^(?:light-)?trainers[LR]$/.test(part)) return "trainers";
  if (/^(?:light-)?(?:platforms|heels)[LR]$/.test(part)) return "nightshoes";
  if (
    /^(?:pants|boots|riderBoot|reflector|shoes|light-boots|satchel|calf-|slim|pressed|plain)/.test(
      part,
    )
  )
    return "footwear";
  // The mirror and most portraits need a single pair of glasses.
  // Keep the helmet shell, rebreather and uniform fittings out of it.
  if (/^(?:goggles|wrap|lifted)$/.test(part)) return "goggles";
  if (/^(?:rounds|glasses|patch|screen|shades)$/.test(part)) return "spectacles";
  if (part === "kevlarcap" || part === "leathercap") return "caps";
  if (/^(?:ballistic|headRails|flakBand|shield|respirator|mandible|jaw|hood)$/.test(part))
    return "visors";
  if (/^(?:scrubMask|bandana|scrubcap|headscarf)$/.test(part)) return "headwraps";
  if (/^(?:cap|beanie|brim|brimBadge|peaked|hardhat|firehat|chef|catEars)$/.test(part))
    return "hats";
  if (/^(?:head|belt|fore|wrist[LR]|hand|metal|alloyHand|glove|seal|reader|bare|bionic)/.test(part))
    return "detail";
  if (part === "fur" || part === "backpack") return part;
  return "accessories";
}

export const heldSurface = (part: string) => (part === "held-rifle" ? "rifle" : part);
