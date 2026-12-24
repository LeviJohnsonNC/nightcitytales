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
