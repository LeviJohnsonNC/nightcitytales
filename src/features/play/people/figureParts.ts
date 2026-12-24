/** Every outfit, head and weapon there is a moving figure of. */
export const FIGURE_PARTS = [
  "body-runner-w",
  "body-ganger-m",
  "body-merc-m",
  "body-longcoat-w",
  "body-suit-m",
  "head-undercut-w",
  "head-mohawk-m",
  "head-riot-m",
  "head-visor-w",
  "head-shades-m",
  "held-heavyPistol",
  "held-smg",
  "held-shotgun",
  "held-rifle",
  "held-sword",
] as const;
export type FigurePart = (typeof FIGURE_PARTS)[number];
export const figureUrl = (part: FigurePart) => `/images/people/figures/${part}.fig`;
/** Whose shoulders each of the bodies was cut for: the bones that move it are measured the
 * same way, and the tool that cuts them refuses to disagree. */
export const BUILT: Partial<Record<FigurePart, { woman: boolean; build: number }>> = {
  "body-runner-w": { woman: true, build: 1 },
  "body-ganger-m": { woman: false, build: 1.08 },
  "body-merc-m": { woman: false, build: 1.14 },
  "body-longcoat-w": { woman: true, build: 1 },
  "body-suit-m": { woman: false, build: 1 },
};
