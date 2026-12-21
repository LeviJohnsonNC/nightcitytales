export type EveningCommand = "load" | "recover" | "say" | "confirm" | "nod" | "decline";
export type EveningView = {
  canPreview?: boolean;
  reader?: "ordinary" | "expressive";
  recovery?: { saved: true; retry: null } | { saved: false; retry: number };
  version: string;
  venue: string;
  area: string;
  description: string;
  people: { name: string; appearance: string }[];
  offer?: string;
  choice?: { accept: string; minutes: number; observers: string[]; cost?: number };
  /** Prices in front of the player, when somebody here serves. */
  menu?: { name: string; price: number }[];
  /** The turn was saved and opened a fight. The battlefield takes the screen. */
  fight?: true;
  held: string[];
  history: { action: string; reply: string; minutes: number; cost: number }[];
  pending?: { token: string; reply: string; confirm: string | null };
};
