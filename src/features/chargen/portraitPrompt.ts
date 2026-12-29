/**
 * Portrait generation input and prompt.
 *
 * The player never writes the image prompt. It is put together from what the
 * character already is (`features/creator/painting.ts` gathers it). One house
 * look constant lives here so every character in the roster comes out of the
 * same art department.
 */
import { ageBand } from "@/engine";
import type { GenderRead } from "./selfDescription";

export const MAX_PORTRAIT_GENERATIONS = 6;

/** The size every portrait is generated at. The file's crop is worked out from it. */
export const PORTRAIT_SIZE = { width: 1024, height: 1536 };

/** The pictures creation takes: off the fixer's door, the morning after a bad night, and the
 * one that goes on the file. */
export const PORTRAIT_MOMENTS = ["door", "morning", "file"] as const;
export type PortraitMoment = (typeof PORTRAIT_MOMENTS)[number];

export type PortraitFacts = {
  handle: string;
  pronouns: string;
  gender: GenderRead;
  /** Years, so the face is drawn at the age the file says. */
  age: number | null;
  role: string | null;
  facts: { label: string; value: string }[];
  /** A word or two, never a number. */
  build: string | null;
  wardrobe: string[];
  /** Externally visible cyberware only. Internal implants stay invisible. */
  chrome: string[];
  /** Armor actually worn, by location. */
  armor: string[];
  /** One signature weapon, carried and never aimed at the camera. */
  weapon: string | null;
  /** How much of themselves the chrome has cost them, as a look. */
  humanity: string | null;
  /** Where they are caught, when it is not at their work. */
  moment?: PortraitMoment | null;
};

/** Cyberware categories a stranger on the street could actually see. */
export const VISIBLE_CYBERWARE = new Set([
  "cyberlimbs",
  "cyberoptics",
  "cyberaudio",
  "fashionware",
  "external",
  "borgware",
  "neuralware",
]);

export function humanityRead(loss: number): string | null {
  if (loss <= 0) return null;
  if (loss <= 10) return "lightly chromed; still warm-eyed and clearly human";
  if (loss <= 25) return "visibly chromed; the expression has cooled";
  return "heavily chromed; cold, hard-eyed, more machine than most people are comfortable with";
}

const HOUSE_LOOK = [
  "Painterly cyberpunk character portrait, rendered as digital oil painting with visible brush texture and matte-painting finish, not photorealism, not 3D render, not anime cel shading.",
  "Single subject, chest-up, facing the camera, in a tall 2:3 frame. It will be cropped to a square of the top two-thirds, so compose for that: the eyes sit on the upper-third line, there is a hand's width of clear headroom above the hair, and the shoulders and collar are fully in frame by the two-thirds line. Nothing important below it.",
  "Neon-noir palette keyed to the setting: deep shadow with the light sources the place actually has — a surgical lamp, a forge, stage lights, headlights, a boardroom's cold glass — rather than the same blue and magenta every time.",
  "Cinematic lighting: strong coloured rim light along the jaw and shoulders, soft bloom from the setting's own lights, deep shadow, worn metal catching the light.",
  "The backdrop is the place this person belongs, and it must be recognisable: real, specific objects and light sources behind the shoulders, in soft focus but legible at a glance, so the picture says who they are. Never a generic blurred skyline or empty neon bokeh.",
  "Grounded and lived-in: aging metal, patched infrastructure, grime, worn synthetic fabrics, believable urban wear. Retrofitted onto an old city, not freshly manufactured, not glossy utopian sci-fi.",
  "Spirit of late-1980s and 1990s cyberpunk atmosphere and Blade Runner neon noir, painted as high-end cinematic concept art.",
  "No text, no logos, no watermarks, no captions, no second person, no collage, no weapons aimed at the camera, no wide establishing shot.",
].join(" ");

/**
 * Where each Role is painted standing. The backdrop is the one place the
 * portrait can say what the character DOES, so every Role gets a setting of
 * its own instead of the generic megacity haze. Keyed by the Role's display
 * name from roles.json; an unknown Role falls back to the city.
 */
const ROLE_BACKDROPS: Record<string, string> = {
  Rockerboy:
    "a stage moments before the set — microphone stand and amp stacks in shadow, a roaring crowd reduced to silhouettes and raised hands, harsh stage lighting and laser haze cutting through smoke",
  Solo: "a rain-slicked combat zone rooftop or checkpoint at night — muzzle-flash-orange emergency lights, spent casings, armored barriers and a burning barrel, the city held at gunpoint's distance",
  Netrunner:
    "a darkened server den — a nest of cables and coolant lines, stacked monitors and holo-displays throwing ghostly interface light across the gloom, a netrunner's chair and cyberdeck cables behind them",
  Tech: "a cluttered workshop bench — tool racks, half-disassembled tech, a welding torch's blue spark, parts bins and dangling work lights in oily shadow",
  Medtech:
    "a back-alley ripperdoc clinic — a surgical lamp's cold cone of light, a trauma kit and chrome instruments on a steel tray, medical monitors glowing softly behind a stained privacy curtain",
  Media:
    "a live news scene at night — camera rig and recording drone lights, a reporter's datapad glow, police barriers and distant sirens smeared into red-and-blue haze",
  Exec: "a corporate tower high above the city — floor-to-ceiling glass, a boardroom table's polished reflection, cold recessed lighting and the megacity spread out far below like a possession",
  Lawman:
    "a cordoned crime scene under NCPD lights — flickering police barricades, evidence markers, rain-slick asphalt catching red and blue flashers, a patrol vehicle looming in the dark",
  Fixer:
    "the back booth of a neon-lit night market bar — a deal half-made on the table, bottle glass and credstick glinting, hangers-on and goods crates blurred into warm smoky depth",
  Nomad:
    "the open road at the city's edge — a dusty caravan of patched vehicles and bikes, headlights and a campfire burning low, the badland horizon swallowing the last of the light",
};

const DEFAULT_BACKDROP =
  "a hazy megacity street — a few illuminated windows and restrained signage dissolving into fog";

/** Where they are caught instead, when creation asks for a picture of a moment. The last one has
 * no place of its own: it is them where they work, sat for and lit for it. */
const MOMENTS: Partial<Record<PortraitMoment, string>> = {
  door: "a doorway in from the rain at night, into a back room where a fixer is waiting — wet neon on the street behind them, a strip light over the door, a warm lamp ahead on their face. They have just walked in and are deciding whether to sit down",
  morning:
    "a street at first light after the worst night of their life — flat grey dawn, wet concrete, one sign still buzzing behind them. The same person, up all night: tired eyes, a fresh graze, clothes creased and stained with rain. Hard, cold, honest light, and not beaten",
};

/** What to make of the picture sent along, when there is one. */
const FROM_REFERENCE =
  "The attached picture is this exact person. Keep them: the same face, bone structure, skin tone, hair cut and hair color, tattoos, scars, piercings and clothes. It may be a rough computer model, so copy none of how it is made: not its rendering, its plastic skin, its stiffness, its plain background or its light. Paint a living person in oils, from scratch, in the scene described.";

/** The exact prompt sent to the image model. */
export function buildPortraitPrompt(facts: PortraitFacts, reference = false): string {
  const lines: string[] = [HOUSE_LOOK, ""];
  if (reference) lines.push(FROM_REFERENCE, "");
  const backdrop =
    (facts.moment && MOMENTS[facts.moment]) ||
    (facts.role && ROLE_BACKDROPS[facts.role]) ||
    DEFAULT_BACKDROP;
  lines.push(
    `Backdrop: ${backdrop}. Soft focus behind the subject, but the props and light sources stay recognisable.`,
  );
  if (facts.moment === "file")
    lines.push(
      "This is the finished picture, the one on their file: posed, a strong key light on the face, every piece of metal and cloth sharp.",
    );
  lines.push("");
  lines.push("Subject:");
  if (facts.role) lines.push(`- Occupation on The Street: ${facts.role}`);
  lines.push(`- Presents as: ${genderPhrase(facts.gender)} (pronouns ${facts.pronouns || "n/a"})`);
  if (facts.age !== null) {
    lines.push(
      `- Age: ${facts.age} (${ageBand(facts.age).label}) — let the face, skin and hair show exactly that age`,
    );
  }
  if (facts.build) lines.push(`- Build: ${facts.build}`);
  for (const f of facts.facts) lines.push(`- ${f.label}: ${f.value}`);
  if (facts.wardrobe.length) lines.push(`- Wearing: ${facts.wardrobe.join("; ")}`);
  if (facts.armor.length) lines.push(`- Armor: ${facts.armor.join("; ")}`);
  if (facts.chrome.length) {
    lines.push(`- Visible cybernetics, and only these: ${facts.chrome.join("; ")}`);
  }
  if (facts.humanity) lines.push(`- Chrome has cost them: ${facts.humanity}`);
  if (facts.weapon) {
    lines.push(`- Carries a ${facts.weapon}, holstered or slung, never pointed at the camera`);
  }
  lines.push("");
  lines.push(
    "Render exactly the person described. Do not add gear, tattoos, or cybernetics that were not described.",
  );
  return lines.join("\n");
}

function genderPhrase(gender: GenderRead): string {
  switch (gender) {
    case "female":
      return "a woman";
    case "male":
      return "a man";
    case "non-binary":
      return "androgynous, non-binary presentation";
    default:
      return "gender unspecified, ambiguous presentation";
  }
}
