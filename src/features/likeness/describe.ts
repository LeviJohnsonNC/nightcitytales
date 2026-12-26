import { MAX_HEIGHT, MIN_HEIGHT, type Likeness } from "@/engine/likeness";

export const SKIN = [
  "#40221c",
  "#5c3329",
  "#784335",
  "#935741",
  "#af7351",
  "#c98b65",
  "#d59c76",
  "#dcad86",
  "#e7b295",
  "#f0c6a5",
  "#f6d4bb",
  "#ffe7d7",
];
export const SWATCHES = {
  black: "#17151e",
  brown: "#583427",
  chestnut: "#723f32",
  auburn: "#883424",
  ginger: "#c75629",
  blonde: "#ebc683",
  blond: "#ebc683",
  platinum: "#f3e3ce",
  white: "#fff5ee",
  silver: "#c6cedb",
  gray: "#8b8997",
  grey: "#8b8997",
  pink: "#ff499d",
  magenta: "#f62797",
  red: "#db2044",
  orange: "#ff732d",
  violet: "#8b49e6",
  purple: "#972fc9",
  green: "#4baa6b",
  emerald: "#2abc83",
  blue: "#3d7ade",
  teal: "#17b7ad",
  cyan: "#2fe8ff",
  turquoise: "#2cd9ce",
  ice: "#a6ffff",
  hazel: "#97814b",
  gold: "#efb044",
  golden: "#efb044",
  amber: "#ea8a25",
  copper: "#b55828",
  yellow: "#ffe245",
  crimson: "#ba1436",
};
const hues = Object.keys(SWATCHES).join("|");
const hairTerms =
  "hair|locks|braids?|mohawk|bob|ponytail|locs|afro|curls|undercut|spikes?|buzz cut|dreads?|bun";
const paint = (words: string, noun: string) => {
  const before = new RegExp(
    "\\b(" +
      hues +
      ")\\b(?: (?:straight|short|long|curly|wavy|hair|dyed|braided|cropped|buzz|spiked|asymmetric|layered|cybernetic|cyber|glowing|bright|neon|electric|pale|dark|light)){0,4} (?:" +
      noun +
      ")\\b",
  );
  const after = new RegExp(
    "\\b(?:" +
      noun +
      ") (?:is |are |dyed |of |glow |glowing |in |neon |electric ){0,3}(" +
      hues +
      ")\\b",
  );
  const match = before.exec(words) ?? after.exec(words);
  return match && SWATCHES[match[1] as keyof typeof SWATCHES];
};

/** Apply only the cues we recognise. Unmentioned choices, including the body
 * frame, stay under the player's control. Never derive complexion from ancestry. */
export function described(words: string): Partial<Likeness> {
  const t = words
    .slice(0, 3000)
    .toLowerCase()
    .replace(/[-‐‑–]/g, " ")
    .replace(/\s+/g, " ");
  const out: Partial<Likeness> = {};
  const pick = <K extends keyof Likeness>(key: K, choices: [RegExp, Likeness[K]][]) => {
    const match = choices.find(([pattern]) => pattern.test(t));
    if (match) out[key] = match[1];
  };
  pick("skin", [
    [/\b(?:very dark|ebony|deepest brown|black) (?:skin|complexion)/, SKIN[0]!],
    [/\b(?:deep brown|dark brown|dark|deep) (?:skin|complexion)|\bdark skinned/, SKIN[1]!],
    [/\b(?:rich brown|mahogany|chocolate) (?:skin|complexion)/, SKIN[2]!],
    [/\b(?:caramel|copper|light brown|medium brown) (?:skin|complexion)/, SKIN[4]!],
    [/\b(?:brown|bronze|brownish) (?:skin|complexion)/, SKIN[3]!],
    [/\b(?:tan|tanned|golden|olive|honey) (?:skin|complexion)/, SKIN[5]!],
    [/\b(?:warm|medium) (?:skin|complexion)/, SKIN[6]!],
    [/\b(?:pale|porcelain|ivory|very fair) (?:skin|complexion)/, SKIN[11]!],
    [/\b(?:fair|light) (?:skin|complexion)/, SKIN[9]!],
  ]);
  pick("build", [
    [/\b(broad|stocky|heavyset|bulky|massive|powerful build)\b/, "broad"],
    [/\b(muscular|athletic|toned|musclebound|ripped)\b/, "athletic"],
    [/\b(slim|lean|wiry|slender|slight|lanky|skinny)\b/, "lean"],
  ]);
  const cm = /\b(1\d\d|200)\s*cm\b/.exec(t);
  const feet = /\b([56])(?:['’]| feet | ft )\s*(\d{1,2})\b/.exec(t);
  const height = cm
    ? Number(cm[1])
    : feet
      ? Math.round((Number(feet[1]) * 12 + Number(feet[2])) * 2.54)
      : null;
  if (height && height >= MIN_HEIGHT && height <= MAX_HEIGHT) out.height = height;
  else
    pick("height", [
      [/\btall\b(?! mohawk)/, 190],
      [/\bpetite\b|\bshort (?:woman|man|person|stature)\b/, 160],
    ]);
  pick("hair", [
    [/\b(bald|shaved head|clean shaven head)\b/, "bald"],
    [/\b(mohawk|hawk|mohican)\b/, "mohawk"],
    [/\b(braids?|braided|locs|dreads?|dreadlocks|cornrows)\b/, "braids"],
    [/\b(ponytail|pony tail)\b/, "ponytail"],
    [/\b(top ?knot|bun)\b/, "bun"],
    [/\b(bob|chin length|jaw length)\b/, "bob"],
    [/\b(undercut|sidecut|shaved sides?|half shaved|striped)\b/, "undercut"],
    [/\b(afro|wild and all over)\b/, "afro"],
    [/\b(curls?|curly|coils|coily)\b/, "curls"],
    [/\b(spikes?|spiky|spiked)\b/, "spikes"],
    [/\bbuzz/, "buzz"],
    [/\bfade\b/, "fade"],
    [
      /\b(long and|long (?:\w+ ){0,2}hair|long straight|shoulder length|waist length|flowing)\b/,
      "long",
    ],
    [/\b(cropped|short (?:\w+ ){0,2}hair|neat and short|pixie|crew cut)\b/, "crop"],
  ]);
  pick("length", [
    [
      /\b(waist length|very long|long (?:\w+ )?(?:braids|ponytail|bob|spikes)|tall mohawk)\b/,
      "longer",
    ],
    [/\b(chin length|short (?:\w+ )?(?:braids|ponytail|bob|spikes|mohawk))\b/, "shorter"],
  ]);
  const hair = paint(t, hairTerms);
  if (hair) out.color = hair;
  const accent = paint(t, "tips?|streaks?|highlights?|stripes?|roots?");
  if (accent) out.accent = accent;
  const eyes = paint(t, "eyes?|irises|optics?|lenses|cybereyes?");
  if (eyes) out.iris = eyes;
  else if (/dark eyes/.test(t)) out.iris = "#382422";
  else if (/pale eyes/.test(t)) out.iris = "#96adb9";
  pick("eyes", [
    [/hooded|deep set/, "hooded"],
    [/wide (?:\w+ )?eyes/, "wide"],
    [/narrow (?:\w+ )?eyes/, "narrow"],
    [/almond/, "almond"],
  ]);
  pick("face", [
    [/square (?:jaw|face)/, "square"],
    [/round (?:face|cheeks)|soft jaw/, "round"],
    [/heart shaped/, "heart"],
    [/angular|sharp cheek|hollow cheek/, "angular"],
    [/long,? (?:narrow )?face/, "long"],
    [/oval face/, "oval"],
  ]);
  pick("nose", [
    [/(crooked|broken) nose/, "crooked"],
    [/(broad|wide) nose/, "wide"],
    [/narrow nose/, "narrow"],
  ]);
  pick("brow", [
    [/heavy brow|thick (?:eye)?brows/, "heavy"],
    [/arched (?:eye)?brows/, "arched"],
    [/thin (?:eye)?brows/, "fine"],
  ]);
  pick("optics", [
    [/mirror ?shades|sunglasses/, "mirrorshades"],
    [/cyber(?:netic)? (?:optics|eyes?)|cybereye|ocular implant/, "cybernetic"],
    [/glowing (?:\w+ )?eyes|eyes glow/, "luminous"],
  ]);
  pick("beard", [
    [/clean shaven|no beard|beardless/, "none"],
    [/goatee/, "goatee"],
    [/stubble|five o.clock shadow/, "stubble"],
    [/beard/, "full"],
    [/moustache|mustache/, "mustache"],
  ]);
  pick("ink", [
    [/no tattoos?/, "none"],
    [/tattoo(?:ed)? sleeves?|sleeve tattoo/, "sleeves"],
    [/teardrop|tattoo under/, "teardrop"],
    [/tattoo|face ink|circuit ink/, "circuit"],
  ]);
  pick("scar", [
    [/no scars?/, "none"],
    [/scar.{0,24}brow|brow.{0,12}scar/, "brow"],
    [/scar(?:red|s)?\b/, "cheek"],
  ]);
  pick("metal", [
    [/no piercings?/, "none"],
    [/septum|nose ring/, "septum"],
    [/earrings?|pierc(?:ed|ings?)/, "earrings"],
  ]);
  if (out.metal === "septum" && /earrings?/.test(t)) out.metal = "both";
  pick("makeup", [
    [/no makeup/, "none"],
    [/red lips|red lipstick|crimson lips/, "crimson"],
    [/plum lips|dark lipstick/, "plum"],
    [/\b(?:eye)?liner\b|smoky eyes|makeup/, "liner"],
  ]);
  if (/\bfreckl/.test(t)) out.freckles = !/no freckles/.test(t);
  pick("age", [
    [/weathered|elderly|wrinkl/, "weathered"],
    [/middle aged|mature/, "mature"],
  ]);
  return out;
}
