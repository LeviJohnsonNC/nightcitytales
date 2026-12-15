/** Closed list only. Provider diagnostics can contain private player text. */
export const reviewIssues = {
  configuration: "AI review isn’t configured",
  access: "AI access denied",
  credits: "AI credit limit reached",
  busy: "AI review rate limit reached",
  model: "Review model unavailable",
  request: "Provider rejected the review request",
  timeout: "AI review timed out",
  incomplete: "AI reply cut short",
  format: "AI reply failed validation",
  provider: "AI service unavailable",
  unavailable: "AI review unavailable",
  rejected: "Couldn’t verify the interpretation",
  unmatched: "No matching interpretation",
} as const;
export type ReviewIssue = keyof typeof reviewIssues;
export type ReviewFailure = { failure: ReviewIssue };
