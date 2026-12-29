/** A single whole line in the room. Longer sentences wait until the readable,
 * scrollable passage. Never make the player wait for letters to appear. */
export function firstSentence(paragraph?: string): string | null {
  if (!paragraph) return null;
  const match = paragraph.match(/^.*?[.?!…]+[”’"']*(?=\s|$)/u);
  const line = match?.[0] ?? paragraph;
  if (line.length > 92) return null;
  return line;
}
