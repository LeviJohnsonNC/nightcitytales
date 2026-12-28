/** Four hashes of the same words, set out as a uuid. The same words are the same id. */
export function onceId(campaignId: string, what: string): string {
  const text = `${campaignId}|${what}`;
  const hex = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0xc2b2ae35]
    .map((seed) => {
      let h = seed;
      for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193 + (seed & 0xfffe));
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, "0");
    })
    .join("");
  // Version 8 is the one for ids somebody worked out for themselves.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}
