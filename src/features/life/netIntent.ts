import { decisionWords } from "./jobIntent";

export type NetIntent = "jack" | "scan" | "cross" | "offline";

const jack =
  /^(?:jack[ -]?in(?:to)?(?! the box)|start (?:a |the )?netrun|enter (?:the )?net (?:architecture|via|through))\b/i;
const plug =
  /^(?:(?:connect|link) (?:my |the )?(?:cyber)?deck|plug (?:(?:my |the )?(?:cyber)?deck in(?:to)?|in (?:my |the )?(?:cyber)?deck))\b/i;
// A deck also plugs into ordinary equipment. Commit a bare command or one
// aimed at a reader. Leave other targets for Life to interpret.
function connectsDeck(action: string) {
  const start = plug.exec(action);
  if (!start) return false;
  const target = action.slice(start[0].length).trim();
  return (
    /^(?:[.!]*|now[.!]*)$/i.test(target) ||
    /^(?:(?:to|at|into) )?(?:the |this |that |a |an )?(?:[\w-]+ ){0,4}(?:reader|access point|data port|terminal|net|network|gate)\b/i.test(
      target,
    )
  );
}
const deferred =
  /\b(?:when|whenever|later|tomorrow|eventually|until|after|before|once (?=\w)|as soon as|in (?:a|\d+) (?:minute|hour|day)s?)\b/i;
const scan =
  /^(?:scan|search|check for|look for|probe|find|locate|detect|approach|walk up to|use (?:(?:my|a|the) )?scanner)\b.{0,64}\b(?:access points?|net (?:access|architecture|reader)|networks?|(?:gate|door|card) reader|reader with my (?:cyber)?deck)\b/i;
const command =
  /\b(?:pathfinder|eye-dee|net actions?|net architecture|backdoor (?:the |a )?password|jack out)\b/i;
const cross =
  /^(?:cross|(?:go|walk|head|slip|step|sneak|pass|move|follow) (?:through|past)) (?:the |that |this )?(?:open |unlocked )?(?:south )?(?:service )?gate\b(?! (?:reader|panel|lock|controls?|camera)\b)/i;

/** Only a direct commitment can spend the connection. Conversation, a quoted
 * instruction, a hypothetical and examining the physical lock are ordinary Life. */
export function netIntent(input: string, stadium: boolean): NetIntent | null {
  const words = decisionWords(input);
  const direct =
    /^(?:(?:ok(?:ay)?|please)[ ,]+)?(?:i (?:want to |try to |will )?|i'll |let me )?(?:now |quickly )?/i;
  const action = words.replace(direct, "");
  if (deferred.test(action)) return null;
  if (stadium && cross.test(action)) return "cross";
  if (
    jack.test(action) ||
    connectsDeck(action) ||
    (/^i\b/i.test(words) &&
      /\b(?:deck|plugs?|goggles|reader|access point)\b/i.test(words) &&
      /\b(?:and|then) (?:i )?jack[ -]?in(?:to)?\b/i.test(words) &&
      !/\b(?:ask|tell|say|text|call|explain)\b/i.test(words))
  )
    return "jack";
  if (
    (scan.test(action) &&
      !/\b(?:damage|wires?|wiring|tampering|fingerprints?|scratches|repairs?)\b/i.test(action)) ||
    /^(?:scan for (?:access|an? ap|aps?)|scanner|use (?:my )?scanner|approach (?:the )?reader)[.!]?$/i.test(
      action,
    )
  )
    return "scan";
  if (
    /^(?:can|could|may) i (?:jack[ -]?in|connect my (?:cyber)?deck)|^(?:is there|are there|where (?:is|are))\b.*\baccess points?\b|^jack[ -]?in\?$/i.test(
      input.trim(),
    )
  )
    return "scan";
  if (
    /^(?:use |run |activate |cast |try )?(?:pathfinder|eye-dee|backdoor|jack out|zap\b.*\bice|slide\b.*\bice)\b/i.test(
      action,
    ) ||
    (/^(?:map|scan|explore|probe|see|show me|what)\b/i.test(action) && command.test(action))
  )
    return "offline";
  return null;
}

/** The narrator can never turn a NET move into a regular skill check,
 * including a made-up skill that would otherwise fall back to Perception. */
export function inventedNet(turn: {
  scene: string;
  after: string;
  roll: { skill: string; win: string; lose: string } | null;
}) {
  const { roll, scene, after } = turn;
  return (
    !!(
      roll &&
      (/^(?:interface|netrunning|netrunner|pathfinder|backdoor|zap|slide|eye[ _-]?dee|net[ _-]?action)$/i.test(
        roll.skill.trim(),
      ) ||
        command.test([after, roll.win, roll.lose].join(" ")) ||
        /\b(?:jack(?:ing)? in|black ice|map (?:the |a )?(?:network|architecture))\b/i.test(
          roll.win,
        ))
    ) ||
    /\b(?:you(?:'re| are| have|’re|’ve)? (?:jack(?:ed)? (?:in|into)|(?:inside|enter) (?:the )?(?:net architecture|network))|your deck confirms (?:the )?link|your interface wakes up|(?:your |the )?pathfinder (?:reveals|maps|shows)|(?:the )?architecture (?:unfolds|resolves|opens) (?:in|across|before) your|route map across your goggles)\b/i.test(
      scene,
    )
  );
}
