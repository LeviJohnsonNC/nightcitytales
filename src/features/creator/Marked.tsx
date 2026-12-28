/** A line with the words that matter in **stars**, lit. */
export const Marked = ({ line }: { line: string }) =>
  line.split("**").map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
