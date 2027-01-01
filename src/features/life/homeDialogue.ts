import type { Line } from "@/features/home/stage/guests/exchanges";
import { shortName } from "@/features/home/guestWords";
import { mentions, normalized, spokenLine } from "./homeAction";

type Who = { key: string; name: string; speaking?: boolean };
/** A single unambiguous quote may come from the GM's speaker. For
 * exchanges, insist on an explicit attribution for each separate voice. */
export function atHomeLines(prose: string, people: Who[]): Line[] {
  const only = (list: Who[]) => (list.length === 1 ? list[0] : undefined);
  const speaker = only(people.filter((p) => p.speaking));
  const names = (s: string) =>
    people.filter(
      (p) => mentions(normalized(s), p.name) || mentions(normalized(s), shortName(p.name)),
    );
  const one = spokenLine(prose);
  const lines: Line[] = [];
  const pieces = prose.split(/(?:“([^”]*)”|"([^"]*)")/g);
  for (let i = 0; i < pieces.length; i += 3) {
    const before = pieces[i]!.split(/[.!?\n]/)
      .at(-1)!
      .trim();
    const line = (pieces[i + 1] ?? pieces[i + 2])?.trim();
    if (!line || line.length > 94) continue;
    const after =
      pieces[i + 3]
        ?.split(/[.!?\n]/)[0]
        ?.replace(/^[,\s]+/, "")
        .trim() ?? "";
    const tag =
      /\b(?:says?|asks?|repl(?:y|ies)|adds?|tells?|jokes?|answers?|mutters?|calls?|whispers?|quips?|teases?|laughs?|shrugs?|nods?|grins?)\b/i;
    // “Yuri grins. ‘First hand?’ Sal says ...” has two possible
    // anchors. Prefer an explicit speech tag beside this quotation.
    const previous = pieces[i]!.trim()
      .split(/[.!?;\n]+/)
      .filter(Boolean)
      .at(-1)
      ?.trim();
    const speakerAfter =
      /\b(?:says?|asks?|repl(?:y|ies)|adds?|answers?|mutters?|calls?|whispers?)\b/i.test(after);
    const lead = tag.test(before)
      ? before
      : speakerAfter
        ? after
        : previous && tag.test(previous)
          ? previous
          : tag.test(after)
            ? after
            : "";
    if (
      /\byou\s+(?:say|ask|reply|add|tell|joke|answer|mutter|call|whisper|laugh|shrug|nod|grin)\b/i.test(
        lead,
      )
    )
      continue;
    const [subject = "", following = ""] = lead.split(tag);
    // The name after “asks” can be the listener. Only use a trailing
    // name for an inverted tag such as “says Sal”.
    const explicit = only(names(subject.trim() ? subject : following));
    const who =
      explicit ??
      ((!lead || /^(?:he|she|they)$/i.test(subject.trim())) && line === one ? speaker : undefined);
    if (!who) continue;
    const to = only(names(line + " " + lead).filter((p) => p.key !== who.key));
    const reaction = /\blaughs?\b/i.test(lead)
      ? "laugh"
      : /\bshrugs?\b/i.test(lead)
        ? "shrug"
        : /\bnods?\b/i.test(lead)
          ? "nod"
          : undefined;
    lines.push({ key: who.key, line, ...(to && { to: to.key }), ...(reaction && { reaction }) });
  }
  const outside = pieces.filter((_, i) => i % 3 === 0).join(" ");
  for (const who of people) {
    const first = shortName(who.name);
    if (
      !first ||
      lines.some((l) => l.key === who.key) ||
      people.some((p) => p !== who && shortName(p.name) === first)
    )
      continue;
    const clause = outside
      .split(/[.!?;\n]+/)
      .find((s) => normalized(s).startsWith(normalized(first) + " "));
    if (!clause) continue;
    const verb = normalized(clause)
      .slice(
        normalized(clause).startsWith(normalized(who.name) + " ")
          ? normalized(who.name).length
          : first.length,
      )
      .trim();
    const reaction = /^(laughs|chuckles|snorts)\b/.test(verb)
      ? "laugh"
      : /^shrugs\b/.test(verb)
        ? "shrug"
        : /^nods\b/.test(verb)
          ? "nod"
          : /^shakes (?:her|his|their) head\b/.test(verb)
            ? "disagree"
            : /^(smiles|grins)\b/.test(verb)
              ? "smile"
              : undefined;
    if (reaction) lines.push({ key: who.key, reaction });
  }
  return lines.slice(0, 4);
}
