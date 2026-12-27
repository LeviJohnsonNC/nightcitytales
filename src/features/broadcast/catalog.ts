import type { Programme } from "./feed";

export const channels = {
  vellum: {
    station: "Vellum",
    kind: "Sponsor",
    seconds: 8,
    description: "A mirror-chrome hand signs in gold.",
    caption:
      "Vellum executive cyberhand. Your name. On everything. Signature rights retained by Vellum.",
    glow: [1, 0.12, 0.04],
  },
  sunspit: {
    station: "Sunspit",
    kind: "Sponsor",
    seconds: 7,
    description: "A tangerine reactor bursts through a spray of orange peel and ice.",
    caption: "Sunspit citrus soda. Contains no sun.",
    glow: [0.25, 0.86, 0.93],
  },
  sleepwalk: {
    station: "Sleepwalk",
    kind: "Sponsor",
    seconds: 9,
    description: "A tape with luminous moth wings.",
    caption: "Sleepwalk dream cassettes. Side B. Somebody else’s summer.",
    glow: [0.41, 0.38, 1],
  },
  ratwire: {
    station: "Ratwire",
    kind: "Pirate TV",
    seconds: 7,
    description: "A rat skull hijacks the Vellum spot and circles the fine print.",
    caption: "“Signature rights retained by Vellum.” Who owns your name?",
    glow: [0.88, 1, 0.08],
  },
  traffic: {
    station: "NC8",
    kind: "Traffic cam",
    seconds: 7,
    description: "A street camera looks across the skyline.",
    caption: "Night City Channel 8 · Traffic cam",
    glow: [0.23, 0.6, 0.92],
  },
  desk: {
    station: "NC8",
    kind: "City desk",
    seconds: 14,
    description: "From the Screamsheet",
    caption: "",
    glow: [0.86, 0.93, 0.98],
  },
} as const;

export type Spot = Exclude<Programme["show"], "desk" | "traffic">;

export const plate = (spot: Spot, small: boolean) =>
  `/images/night-city-broadcast/${spot}${small ? "-panel" : ""}.webp`;

/** A receiver owns its own stills. Start decoding only when a frame actually
 * needs one. A miss keeps the station's graphic under the photograph. */
export class Artwork {
  private readonly cache = new Map<string, HTMLImageElement>();
  constructor(private readonly repaint: () => void) {}
  get = (src: string) => {
    let image = this.cache.get(src);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.onload = this.repaint;
      image.src = src;
      this.cache.set(src, image);
    }
    return image.complete && image.naturalWidth > 0 ? image : null;
  };
  release() {
    for (const image of this.cache.values()) image.onload = null;
    this.cache.clear();
  }
}
