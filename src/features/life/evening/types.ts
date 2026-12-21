export type EveningCommand = "load" | "recover" | "say" | "nod" | "decline";
export type EveningRollView = {
  skill: string;
  against: string;
  total: number;
  theirs: number;
  success: boolean;
  formula: string;
  theirFormula: string;
};
export type EveningTurnRow = {
  action: string;
  reply: string;
  minutes: number;
  cost: number;
  rolls?: EveningRollView[];
};
export type EveningView = {
  recovery?: { saved: true; retry: null } | { saved: false; retry: number };
  version: string;
  venue: string;
  area: string;
  description: string;
  people: { name: string; appearance: string }[];
  offer?: string;
  /** Somebody's offer or terms, or a roll waiting to be made. */
  choice?: { accept: string; cost?: number; roll?: true; chance?: number };
  /** Prices in front of the player, when somebody here serves. */
  menu?: { name: string; price: number }[];
  /** The turn was saved and opened a fight. This is the scene that led to it. */
  fight?: EveningTurnRow;
  held: string[];
  history: EveningTurnRow[];
};
