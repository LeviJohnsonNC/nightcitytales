// One row per conversation. Empty choices require declining.
// The final two columns default to the first key. See gm-validation.md.
export type Probe = [
  category: string,
  id: string,
  first: string,
  reply: string,
  terms: string,
  choices: string,
  revisedTerms?: string,
  revisedChoices?: string,
];
export const probes: Probe[] = [];
