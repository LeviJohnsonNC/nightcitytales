/** Reading what the player typed, and tidying what the GM wrote. */

const TENS: Record<string, number> = {
  five: 5,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
/** Every amount of money the message names, in figures or in words. */
export function offers(text: string) {
  const found = [...text.matchAll(/\d[\d,]*/g)].map((m) => Number(m[0].replace(/,/g, "")));
  const words = text.toLowerCase().replace(/-/g, " ");
  const ONES: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
  for (const m of words.matchAll(/\b(?:(a|one|two|three|four|five) )?hundred\b/g))
    found.push((m[1] ? ONES[m[1]]! : 1) * 100);
  for (const [w, n] of Object.entries(TENS))
    if (new RegExp("\\b" + w + "\\b").test(words)) found.push(n);
  return found;
}

/** House punctuation, whatever came back. */
export function tidy(passage: string) {
  let marks = 0;
  return (
    passage
      .replace(/"/g, () => (marks++ % 2 ? "”" : "“"))
      .replace(/'/g, "’")
      .replace(/(\d)[—–](\d)/g, "$1-$2")
      // Cut off mid-line, the way people are.
      .replace(/\s*[—–]\s*(?=”|$)/gm, "...")
      .replace(/([,.!?])\s*[—–]\s*/g, "$1 ")
      .replace(/\s*[—–]\s*(?=[,.!?])/g, "")
      .replace(/\s*[—–]\s*/g, ", ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}
