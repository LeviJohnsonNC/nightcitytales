export type EveningCommand = "load" | "say" | "confirm" | "nod" | "decline";
export type EveningView = {
  version: string;
  venue: string;
  area: string;
  description: string;
  people: { name: string; appearance: string }[];
  offer?: string;
  choice?: { accept: string; minutes: number; observers: string[] };
  held: string[];
  history: { action: string; reply: string; minutes: number; cost: number }[];
  pending?: { token: string; reply: string; confirm: string | null };
};
