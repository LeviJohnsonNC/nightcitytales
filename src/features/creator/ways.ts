/**
 * The thirty ways to work, in one line each, and somewhere you would find each at it.
 *
 * The ways themselves, and the Skills they buy, are `skill-presets.json`. This is only
 * how the scene tells and shows them, until each has a painting of its own.
 */
type Shown = { line: string; at: string };
const way = (line: string, at: string): Shown => ({ line, at });

export const WAYS: Record<string, Record<string, Shown>> = {
  rockerboy: {
    headliner: way("Every room is a stage and you know where the light is.", "smash-cut"),
    street_poet: way("You know every block. Every block knows your words.", "the-chapel-steps"),
    riot: way("You play loud and you hit harder.", "metalstorm"),
  },
  solo: {
    gunslinger: way("Already moving when they reach for iron.", "the-weighbridge"),
    bodyguard: way("Nobody gets through the door.", "the-ledger"),
    blade: way("Quiet, close, and over before the alarm.", "the-verge"),
  },
  netrunner: {
    ghost: way("In, out, and nobody ever knew.", "zone-station"),
    archivist: way("Every secret leaves a record. You read it first.", "night-city-university"),
    tinkerer: way("If it has a port, it can learn new tricks.", "bitsnbolts"),
  },
  tech: {
    bench_genius: way("All you need is a week and a pile of scrap.", "the-tool-crib"),
    gearhead: way("Engines, rigs, anything with wheels.", "woodchippers-garage"),
    breaker: way("The building says no. You talk it round.", "1st-night-city-bank"),
  },
  medtech: {
    trauma_surgeon: way("They come in bleeding and they walk out.", "the-annex"),
    field_medic: way("You patch people up under fire, and shoot back.", "picket-line-clinic"),
    diagnostician: way("Symptoms, lies and wounds all tell a story.", "the-quiet-room"),
  },
  media: {
    investigator: way("There's always a story under the story.", "worldsat-offices"),
    face: way("A smile, a favor, a drink, and the quote is yours.", "la-lune-blue"),
    stringer: way("The shot nobody else got.", "old-combat-zone"),
  },
  exec: {
    dealmaker: way("Never walked out of a meeting poorer.", "lermitage"),
    operator: way("You know who signs it.", "ziggurat-offices"),
    shark: way("There's a pistol in the briefcase.", "the-aurelian-suite"),
  },
  lawman: {
    detective: way("Every crime scene talks. You listen longer.", "hall-of-justice"),
    enforcer: way("You go through the door first.", "redline"),
    tracker: way("Nobody runs far enough.", "the-underground"),
  },
  fixer: {
    broker: way("You know what everybody wants and who has it.", "ganymede-street-market"),
    street_fixer: way("Every corner owes you a favor.", "the-paper-lantern"),
    forger: way("Papers, locks and quiet exits.", "dragons-tooth-pawn"),
  },
  nomad: {
    road_warrior: way("Foot down, gun out, family in the back.", "chrome-cross"),
    scout: way("You come back with what's waiting out there.", "the-long-camp"),
    trader: way("Every town buys something. You know the price.", "the-swap"),
  },
};
