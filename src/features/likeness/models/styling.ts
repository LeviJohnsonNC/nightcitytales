import type { Likeness } from "@/engine/likeness";
import type { Look } from "@/features/skirmish/skirmishCast";

// Residents have their own salon choices. The mirror also varies the
// silhouette with length, always independently of character name.
const haircuts: Record<string, string> = {
  "street-thug": "coils",
  "street-thug-2": "sidefall",
  merle: "plait",
  "dakota-smith": "plait",
  "home@t7": "plait",
  inez: "knot",
  "ma-tsatsu": "knot",
  "priya-raghunathan": "knot",
  "wakako-okada": "knot",
  "dr-priya-raman": "knot",
  "guadalupe-mama-welles": "knot",
  "street@h4": "knot",
  "street@x5": "knot",
  "street@c2": "knot",
  "armorer@t2": "knot",
  "armorer@q5": "knot",
  winnie: "cascade",
  zuzu: "coils",
  "kit-mwangi": "coils",
  "teodora-teo-vasquez": "cascade",
  "sunny-okafor": "coils",
  "juno-adeyemi": "cascade",
  "lark-ferreira": "coils",
  olin: "tousled",
  gio: "tousled",
  harlan: "tousled",
  tavi: "sidecut",
  lenora: "swept",
  "ilsa-braun": "swept",
  "yuri-pastrana": "sidecut",
  "toshiro-bell": "tousled",
  "dr-halvor-ness": "swept",
  "wren-kovalenko": "tousled",
  "sasha-bright-ito": "sidecut-reverse",
  "vero-lindqvist": "swept",
  "rogue-amendiares": "swept",
  "regina-jones": "sidefall",
  "mirela-ionescu": "sidefall-reverse",
  "street@w1": "tousled",
  "street@r2": "swept",
  "gun_shop@i10": "sidecut-reverse",
  "street@f11": "tousled",
  "armorer@g15": "swept",
  "gun_shop@d3": "tousled",
  "home@r2": "swept",
};
export function haircut(look: Look, f: Likeness) {
  const id = look.sitter?.portrait;
  if (!look.likeness && !look.signature) {
    if (id && Object.hasOwn(haircuts, id)) return haircuts[id]!;
    if (look.head === "braid") return "plait";
    if (look.sitter?.curls) return f.hair;
    if (look.head.startsWith("messy")) return "tousled";
    if (look.head.startsWith("swept")) return "swept";
  }
  if (f.length === "shorter" && f.hair === "curls") return "coils";
  if (f.length === "longer") {
    if (f.hair === "curls") return "cascade";
    if (f.hair === "bun") return "knot";
    if (f.hair === "undercut") return "fall";
    if (f.hair === "crop") return "tousled";
  }
  return f.hair;
}
